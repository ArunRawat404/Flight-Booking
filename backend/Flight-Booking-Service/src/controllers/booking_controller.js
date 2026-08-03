"use strict";

const { StatusCodes } = require("http-status-codes");

const { BookingService } = require("../services");
const { successResponse, errorResponse } = require("../utils/common");
const IdempotencyStore = require("../utils/common/idempotency_store");

function statusFor(error) {
    return error?.statusCode ?? StatusCodes.INTERNAL_SERVER_ERROR;
}

async function createBooking(req, res) {
    try {
        const response = await BookingService.createBooking({
            flightId: req.body.flightId,
            userId: req.body.userId,
            noOfSeats: req.body.noOfSeats
        });
        return res.status(StatusCodes.CREATED)
            .json(successResponse(response, "Successfully created the booking"));
    } catch (error) {
        return res.status(statusFor(error))
            .json(errorResponse(error, "Something went wrong while creating the booking"));
    }
}

async function getBookings(req, res) {
    try {
        const bookings = await BookingService.getBookingsByUser(Number(req.query.userId));
        return res.status(StatusCodes.OK)
            .json(successResponse(bookings, "Successfully fetched the bookings"));
    } catch (error) {
        return res.status(statusFor(error))
            .json(errorResponse(error, "Something went wrong while fetching the bookings"));
    }
}

async function makePayment(req, res) {
    const idempotencyKey = req.headers["x-idempotency-key"];

    if (typeof idempotencyKey !== "string" || idempotencyKey.trim() === "") {
        return res.status(StatusCodes.BAD_REQUEST)
            .json(errorResponse(
                {
                    explanation: "The 'x-idempotency-key' header is missing: send a key generated once per payment attempt",
                    statusCode: StatusCodes.BAD_REQUEST
                },
                "Something went wrong while making the payment"
            ));
    }

    if (IdempotencyStore.has(idempotencyKey)) {
        return res.status(StatusCodes.BAD_REQUEST)
            .json(errorResponse(
                {
                    explanation: "Cannot retry a successful payment: this idempotency key has already been used",
                    statusCode: StatusCodes.BAD_REQUEST
                },
                "Something went wrong while making the payment"
            ));
    }

    try {
        const booking = await BookingService.makePayment({
            totalCost: req.body.totalCost,
            userId: req.body.userId,
            bookingId: req.body.bookingId
        });

        IdempotencyStore.record(idempotencyKey);

        return res.status(StatusCodes.OK)
            .json(successResponse(booking, "Successfully completed the payment"));
    } catch (error) {
        return res.status(statusFor(error))
            .json(errorResponse(error, "Something went wrong while making the payment"));
    }
}

module.exports = {
    createBooking,
    getBookings,
    makePayment
}
