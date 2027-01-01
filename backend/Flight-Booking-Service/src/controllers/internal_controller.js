const { StatusCodes } = require("http-status-codes");

const { BookingService, DemoService } = require("../services");
const { successResponse, errorResponse } = require("../utils/common");

async function cancelBookingsOfFlight(req, res) {
    try {
        const cancelled = await BookingService.cancelBookingsOfFlight(req.params.id);
        return res.status(StatusCodes.OK)
            .json(successResponse({ cancelled }, "Successfully cancelled the bookings of the flight"));
    } catch (error) {
        return res.status(error.statusCode ?? StatusCodes.INTERNAL_SERVER_ERROR)
            .json(errorResponse(error, "Something went wrong while cancelling the bookings of the flight"));
    }
}

async function addSampleTrips(req, res) {
    try {
        await DemoService.addSampleTrips(Number(req.params.id));
        return res.status(StatusCodes.CREATED).json(successResponse({}));
    } catch (error) {
        return res.status(error.statusCode ?? StatusCodes.INTERNAL_SERVER_ERROR).json(errorResponse(error));
    }
}

async function removeTrips(req, res) {
    try {
        const removed = await DemoService.removeTrips(Number(req.params.id));
        return res.status(StatusCodes.OK).json(successResponse({ removed }));
    } catch (error) {
        return res.status(error.statusCode ?? StatusCodes.INTERNAL_SERVER_ERROR).json(errorResponse(error));
    }
}

module.exports = {
    addSampleTrips,
    removeTrips,
    cancelBookingsOfFlight
}
