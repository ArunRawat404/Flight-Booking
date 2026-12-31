const { StatusCodes } = require("http-status-codes");

const AppError = require("../utils/errors/app_error");
const { BookingRepository, PaymentRepository } = require("../repositories");
const { ServerConfig, Queue, Logger } = require("../config");
const FlightClientService = require("./flight_client_service");
const UserLookupService = require("./user_lookup_service");

const db = require("../models");

const { Enums } = require("../utils/common");
const { BOOKED, CANCELLED } = Enums.BOOKING_STATUS;

const bookingRepository = new BookingRepository();
const paymentRepository = new PaymentRepository();

const MAX_BOOKINGS_RETURNED = 100;
const MAX_EXPIRED_PER_RUN = 100;

// Sequelize throws if a finished transaction is rolled back again, and that error would hide the real one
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
    // check the flight first, no need to keep a database connection busy for that
    const flightData = await FlightClientService.getFlight(data.flightId);
    if (new Date(flightData.departureTime) <= new Date()) {
        throw new AppError("This flight has already left", StatusCodes.BAD_REQUEST);
    }
    if (data.noOfSeats > flightData.totalSeats) {
        throw new AppError("Not enough seats available", StatusCodes.BAD_REQUEST);
    }

    const transaction = await db.sequelize.transaction();
    let seatsReserved = false;

    try {
        const totalBillingAmount = data.noOfSeats * flightData.price;
        const bookingPayload = { ...data, totalCost: totalBillingAmount };
        const booking = await bookingRepository.createBooking(bookingPayload, transaction);

        await FlightClientService.reserveSeats(data.flightId, data.noOfSeats);
        seatsReserved = true;

        await transaction.commit();
        return booking;
    } catch (error) {
        await safeRollback(transaction);

        if (seatsReserved) {
            // the booking was not saved but its seats are already taken, so give them back
            try {
                await FlightClientService.releaseSeats(data.flightId, data.noOfSeats);
            } catch (releaseError) {
                Logger.error(
                    `Could not return ${data.noOfSeats} seat(s) to flight ${data.flightId} after a failed booking: ${releaseError.message}`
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

        // check the owner and status first, a wrong request should never change the booking
        // same reply as for an unknown booking, so nobody can find out which ids exist
        if (bookingDetails.userId != data.userId) {
            throw new AppError("Not able to find the booking", StatusCodes.NOT_FOUND);
        }
        if (bookingDetails.status == BOOKED) {
            const payment = await paymentRepository.getByBookingId(bookingDetails.id, transaction);
            // Same key means the client is repeating a payment that already went through,
            // for example when the first reply got lost. Give the same answer again.
            if (payment?.idempotencyKey === data.idempotencyKey) {
                await safeRollback(transaction);
                return bookingDetails;
            }
            throw new AppError("This booking is already paid", StatusCodes.CONFLICT);
        }
        if (bookingDetails.status == CANCELLED) {
            throw new AppError("The booking has expired", StatusCodes.BAD_REQUEST);
        }
        if (bookingDetails.totalCost != data.totalCost) {
            throw new AppError(
                `The payment amount doesn't match the booking: expected totalCost ${bookingDetails.totalCost}`,
                StatusCodes.BAD_REQUEST
            );
        }

        const bookingTime = new Date(bookingDetails.createdAt);
        if (Date.now() - bookingTime > ServerConfig.BOOKING_EXPIRY_MS) {
            // release the lock on this booking before cancelling it in its own transaction
            await safeRollback(transaction);
            try {
                await cancelUnpaidBooking(data.bookingId);
            } catch (cancelError) {
                Logger.error(
                    `Could not cancel expired booking ${data.bookingId}: ${cancelError.message}`
                );
            }
            throw new AppError("The booking has expired", StatusCodes.BAD_REQUEST);
        }

        // There is no real payment gateway yet, so the payment is assumed successful
        await paymentRepository.createPayment({
            bookingId: bookingDetails.id,
            userId: bookingDetails.userId,
            amount: bookingDetails.totalCost,
            idempotencyKey: data.idempotencyKey
        }, transaction);
        await bookingRepository.update(data.bookingId, { status: BOOKED }, transaction);

        await transaction.commit();
    } catch (error) {
        // The expiry branch already rolled back; safeRollback tolerates that and a
        // failed commit, neither of which may replace the error being reported.
        await safeRollback(transaction);
        if (error.name == "SequelizeUniqueConstraintError") {
            throw new AppError("This idempotency key is already used for another payment", StatusCodes.CONFLICT);
        }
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

async function releaseSeats(booking) {
    try {
        await FlightClientService.releaseSeats(booking.flightId, booking.noOfSeats);
    } catch (error) {
        // the flight itself is gone, so there are no seats to give back
        if (error.statusCode != StatusCodes.NOT_FOUND) throw error;
    }
}

async function cancelUnpaidBooking(bookingId) {
    const transaction = await db.sequelize.transaction();
    try {
        const booking = await bookingRepository.get(bookingId, transaction);
        // it can be paid or cancelled by the time we get the lock
        if (booking.status == BOOKED || booking.status == CANCELLED) {
            await safeRollback(transaction);
            return false;
        }

        await bookingRepository.update(bookingId, { status: CANCELLED }, transaction);
        // If this fails the booking stays unpaid and the next run tries again, so seats are never lost
        await releaseSeats(booking);

        await transaction.commit();
        return true;
    } catch (error) {
        await safeRollback(transaction);
        throw error;
    }
}

async function cancelExpiredBookings() {
    const expiryTime = new Date(Date.now() - ServerConfig.BOOKING_EXPIRY_MS);
    const bookings = await bookingRepository.getUnpaidBefore(expiryTime, MAX_EXPIRED_PER_RUN);

    let cancelled = 0;
    for (const booking of bookings) {
        try {
            if (await cancelUnpaidBooking(booking.id)) cancelled++;
        } catch (error) {
            Logger.error(`Could not cancel expired booking ${booking.id}: ${error.message}`);
        }
    }
    return cancelled;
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
                return [flightId, await FlightClientService.getFlight(flightId)];
            } catch (error) {
                Logger.error(
                    `Could not attach flight ${flightId} to a booking list (${error.message}); returning the bookings without it`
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
    cancelUnpaidBooking,
    cancelExpiredBookings,
    getBookingsByUser
}
