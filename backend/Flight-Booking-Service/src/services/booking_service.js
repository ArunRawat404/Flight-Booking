"use strict";

const axios = require("axios");
const { StatusCodes } = require("http-status-codes");

const AppError = require("../utils/errors/app_error");
const { BookingRepository } = require("../repositories");
const { ServerConfig, Queue, Logger } = require("../config");
const UserLookupService = require("./user_lookup_service");

const db = require("../models");

const { Enums } = require("../utils/common");
const { BOOKED, CANCELLED } = Enums.BOOKING_STATUS;

const bookingRepository = new BookingRepository();

/** Every cross-service HTTP call is bounded; a hung upstream must not hang us. */
const HTTP_TIMEOUT_MS = ServerConfig.FLIGHT_SERVICE_TIMEOUT_MS;

const MAX_BOOKINGS_RETURNED = 100;

const RESERVE_SEATS = 1;
const RESTORE_SEATS = 0;

function flightUrl(flightId) {
    return `${ServerConfig.FLIGHT_SERVICE}/api/v1/flights/${flightId}`;
}

function seatsUrl(flightId) {
    return `${flightUrl(flightId)}/seats`;
}

async function updateFlightSeats(flightId, seats, dec) {
    return axios.patch(
        seatsUrl(flightId),
        { seats, dec },
        { timeout: HTTP_TIMEOUT_MS }
    );
}

const settledTransactions = new WeakSet();

async function safeRollback(transaction) {
    if (settledTransactions.has(transaction) || transaction.finished === "commit") {
        return;
    }
    settledTransactions.add(transaction);
    try {
        await transaction.rollback();
    } catch (rollbackError) {
        Logger.error(`Could not roll the transaction back: ${rollbackError.message}`);
    }
}

async function createBooking(data) {
    const transaction = await db.sequelize.transaction();
    let seatsReserved = false;

    try {
        const flight = await axios.get(flightUrl(data.flightId), { timeout: HTTP_TIMEOUT_MS });
        const flightData = flight.data.data;
        if (!flightData) {
            throw new AppError("The flight you requested is not present", StatusCodes.NOT_FOUND);
        }
        if (data.noOfSeats > flightData.totalSeats) {
            throw new AppError("Not enough seats available", StatusCodes.BAD_REQUEST);
        }

        const totalBillingAmount = data.noOfSeats * flightData.price;
        const bookingPayload = { ...data, totalCost: totalBillingAmount };
        const booking = await bookingRepository.createBooking(bookingPayload, transaction);

        await updateFlightSeats(data.flightId, data.noOfSeats, RESERVE_SEATS);
        seatsReserved = true;

        await transaction.commit();
        return booking;
    } catch (error) {
        // Must not throw: the compensation below is the whole point of this catch.
        await safeRollback(transaction);

        if (seatsReserved) {
            // The booking row is gone but the seats are not. Put them back.
            try {
                await updateFlightSeats(data.flightId, data.noOfSeats, RESTORE_SEATS);
                Logger.info(
                    `Compensated a failed booking: restored ${data.noOfSeats} seat(s) on flight ${data.flightId}`
                );
            } catch (compensationError) {
                Logger.error(
                    `SEAT LEAK: could not restore ${data.noOfSeats} seat(s) on flight ${data.flightId} after a failed booking: ${compensationError.message}`
                );
            }
        }
        throw error;
    }
}

async function makePayment(data) {
    const transaction = await db.sequelize.transaction();

    try {
        const bookingDetails = await bookingRepository.get(data.bookingId, transaction);

        if (bookingDetails.status == CANCELLED) {
            throw new AppError("The booking has expired", StatusCodes.BAD_REQUEST);
        }

        const bookingTime = new Date(bookingDetails.createdAt);
        const handledAt = new Date();
        if (handledAt - bookingTime > ServerConfig.BOOKING_EXPIRY_MS) {
            await safeRollback(transaction);
            try {
                await cancelBooking(data.bookingId);
            } catch (cancelError) {
                Logger.error(
                    `Could not cancel expired booking ${data.bookingId}: ${cancelError.message}`
                );
            }
            throw new AppError("The booking has expired", StatusCodes.BAD_REQUEST);
        }

        if (bookingDetails.totalCost != data.totalCost) {
            throw new AppError(
                `The payment amount doesn't match the booking: expected totalCost ${bookingDetails.totalCost}`,
                StatusCodes.BAD_REQUEST
            );
        }
        if (bookingDetails.userId != data.userId) {
            throw new AppError(
                "The userId doesn't match the user this booking belongs to",
                StatusCodes.BAD_REQUEST
            );
        }

        // Payment is assumed successful — there is no real payment integration.
        await bookingRepository.update(data.bookingId, { status: BOOKED }, transaction);

        await transaction.commit();
    } catch (error) {
        // The expiry branch already rolled back; safeRollback tolerates that and a
        // failed commit, neither of which may replace the error being reported.
        await safeRollback(transaction);
        throw error;
    }

    const confirmedBooking = await bookingRepository.get(data.bookingId);

    // Best-effort notification: never fails the payment.
    await publishBookingNotification(confirmedBooking);

    return confirmedBooking;
}

async function publishBookingNotification(booking) {
    try {
        const recipientEmail = await UserLookupService.getUserEmail(booking.userId);
        if (!recipientEmail) {
            Logger.error(
                `Booking ${booking.id} is confirmed but its owner's email could not be resolved; no notification sent`
            );
            return;
        }

        await Queue.sendData({
            recipientEmail,
            subject: "Flight Booked",
            text: `Booking successfully done for the booking ${booking.id}`
        });
        Logger.info(`Queued a confirmation notification for booking ${booking.id}`);
    } catch (error) {
        // `sendData` throws when the broker channel is unavailable, precisely so
        // this is logged rather than silently dropped.
        Logger.error(
            `Booking ${booking.id} is confirmed but the notification could not be queued: ${error.message}`
        );
    }
}

async function cancelBooking(bookingId) {
    const transaction = await db.sequelize.transaction();
    try {
        const bookingDetails = await bookingRepository.get(bookingId, transaction);
        if (bookingDetails.status == CANCELLED) {
            await transaction.commit();
            return true;
        }

        try {
            await updateFlightSeats(bookingDetails.flightId, bookingDetails.noOfSeats, RESTORE_SEATS);
        } catch (seatError) {
            Logger.error(
                `SEAT LEAK: could not restore ${bookingDetails.noOfSeats} seat(s) on flight ${bookingDetails.flightId} while cancelling booking ${bookingId}: ${seatError.message}`
            );
        }

        await bookingRepository.update(bookingId, { status: CANCELLED }, transaction);
        // Awaited: an unawaited commit let a rejection escape as an unhandled
        // rejection while the caller believed the cancellation had persisted.
        await transaction.commit();
        return true;
    } catch (error) {
        await safeRollback(transaction);
        throw error;
    }
}

async function cancelOldBooking() {
    try {
        const time = new Date(Date.now() - ServerConfig.BOOKING_EXPIRY_MS);
        const response = await bookingRepository.cancelOldBooking(time);
        return response;
    } catch (error) {
        Logger.error(`The expired-booking sweep failed: ${error.message}`);
    }
}

async function getBookingsByUser(userId) {
    let bookings;
    try {
        bookings = await bookingRepository.getByUserId(userId, MAX_BOOKINGS_RETURNED);
    } catch (error) {
        // Log the cause before flattening it: the AppError the controller renders
        // deliberately says nothing about the schema or the query.
        Logger.error(`Could not read the bookings for user ${userId}: ${error.message}`);
        throw new AppError("Cannot fetch the bookings for this user", StatusCodes.INTERNAL_SERVER_ERROR);
    }

    if (bookings.length === 0) return [];

    const flightsById = await fetchFlightsFor(bookings);

    return bookings.map((booking) => {
        const plain = typeof booking.toJSON === "function" ? booking.toJSON() : { ...booking };
        const flight = flightsById.get(String(plain.flightId));
        if (flight) plain.flight = flight;
        return plain;
    });
}

/**
 * Resolve the distinct flights referenced by a set of bookings.
 * Failures are logged and simply absent from the returned map.
 */
async function fetchFlightsFor(bookings) {
    const distinctIds = [...new Set(bookings.map((booking) => String(booking.flightId)))];

    const results = await Promise.all(
        distinctIds.map(async (flightId) => {
            try {
                const response = await axios.get(flightUrl(flightId), { timeout: HTTP_TIMEOUT_MS });
                return [flightId, response.data?.data ?? null];
            } catch (error) {
                Logger.error(
                    `Could not attach flight ${flightId} to a booking list (${error.code || error.message}); returning the bookings without it`
                );
                return [flightId, null];
            }
        })
    );

    return new Map(results.filter(([, flight]) => flight !== null));
}

module.exports = {
    createBooking,
    makePayment,
    cancelBooking,
    cancelOldBooking,
    getBookingsByUser
}
