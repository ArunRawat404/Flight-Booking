const axios = require("axios");
const { StatusCodes } = require("http-status-codes");

const { ServerConfig, Logger } = require("../config");
const AppError = require("../utils/errors/app_error");

// "dec" tells the flight service to take seats (1) or to give them back (0)
const RESERVE_SEATS = 1;
const RELEASE_SEATS = 0;

async function callFlightService(method, path, data) {
    try {
        const response = await axios({
            method: method,
            url: `${ServerConfig.FLIGHT_SERVICE}/api/v1/${path}`,
            data: data,
            headers: { "x-internal-token": ServerConfig.INTERNAL_API_KEY, "x-service-call": "true" },
            timeout: ServerConfig.FLIGHT_SERVICE_TIMEOUT_MS
        });
        return response.data.data;
    } catch (error) {
        const status = error.response?.status;
        // the flight service refused it for a reason (not enough seats, unknown flight), so pass that reason on
        if (status >= 400 && status < 500) {
            throw new AppError(
                error.response.data?.error?.explanation ?? "Flight service did not accept the request",
                status
            );
        }
        Logger.error(`Flight service call ${method} /${path} failed: ${error.code || error.message}`);
        throw new AppError("Flight service is not available right now, please try again", StatusCodes.SERVICE_UNAVAILABLE);
    }
}

async function getFlight(flightId) {
    return callFlightService("GET", `flights/${flightId}`);
}

async function reserveSeats(flightId, seats) {
    return callFlightService("PATCH", `flights/${flightId}/seats`, { seats: seats, dec: RESERVE_SEATS });
}

async function releaseSeats(flightId, seats) {
    return callFlightService("PATCH", `flights/${flightId}/seats`, { seats: seats, dec: RELEASE_SEATS });
}

async function addSampleFlight(demoUserId) {
    return callFlightService("POST", `internal/demo-users/${demoUserId}/flights`);
}

module.exports = {
    addSampleFlight,
    getFlight,
    reserveSeats,
    releaseSeats
}
