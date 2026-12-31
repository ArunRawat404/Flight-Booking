const { StatusCodes } = require("http-status-codes");

const { BookingService } = require("../services");
const { successResponse, errorResponse } = require("../utils/common");

function statusFor(error) {
    return error?.statusCode ?? StatusCodes.INTERNAL_SERVER_ERROR;
}

async function createBooking(req, res) {
    try {
        const response = await BookingService.createBooking({
            flightId: req.body.flightId,
            userId: req.user.id,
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
        const bookings = await BookingService.getBookingsByUser(req.user.id);
        return res.status(StatusCodes.OK)
            .json(successResponse(bookings, "Successfully fetched the bookings"));
    } catch (error) {
        return res.status(statusFor(error))
            .json(errorResponse(error, "Something went wrong while fetching the bookings"));
    }
}

async function makePayment(req, res) {
    try {
        const booking = await BookingService.makePayment({
            totalCost: req.body.totalCost,
            userId: req.user.id,
            bookingId: req.body.bookingId,
            idempotencyKey: req.headers["x-idempotency-key"]
        });
        return res.status(StatusCodes.OK)
            .json(successResponse(booking, "Successfully completed the payment"));
    } catch (error) {
        return res.status(statusFor(error))
            .json(errorResponse(error, "Something went wrong while making the payment"));
    }
}

async function cancelBooking(req, res) {
    try {
        const booking = await BookingService.cancelBooking({
            bookingId: req.params.id,
            userId: req.user.id
        });
        return res.status(StatusCodes.OK)
            .json(successResponse(booking, "Successfully cancelled the booking"));
    } catch (error) {
        return res.status(statusFor(error))
            .json(errorResponse(error, "Something went wrong while cancelling the booking"));
    }
}

module.exports = {
    cancelBooking,
    createBooking,
    getBookings,
    makePayment
}
