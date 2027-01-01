const axios = require("axios");
const { StatusCodes } = require("http-status-codes");

const { ServerConfig, Logger } = require("../config");
const AppError = require("../utils/errors/app_error");

const TIMEOUT_MS = 12000;

// Cancels and refunds every booking of a flight, returns how many were cancelled
async function cancelBookingsOfFlight(flightId) {
    try {
        const response = await axios.post(
            `${ServerConfig.BOOKING_SERVICE}/api/v1/internal/flights/${flightId}/cancel-bookings`,
            {},
            {
                headers: { "x-internal-token": ServerConfig.INTERNAL_API_KEY, "x-service-call": "true" },
                timeout: TIMEOUT_MS
            }
        );
        return response.data.data.cancelled;
    } catch (error) {
        Logger.error(`Could not cancel bookings of flight ${flightId}: ${error.code || error.message}`);
        throw new AppError(
            "The flight is cancelled, but not all of its bookings are. Please cancel it again to finish",
            StatusCodes.SERVICE_UNAVAILABLE
        );
    }
}

module.exports = {
    cancelBookingsOfFlight
}
