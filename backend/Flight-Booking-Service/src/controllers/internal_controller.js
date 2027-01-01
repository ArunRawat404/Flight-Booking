const { StatusCodes } = require("http-status-codes");

const { BookingService } = require("../services");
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

module.exports = {
    cancelBookingsOfFlight
}
