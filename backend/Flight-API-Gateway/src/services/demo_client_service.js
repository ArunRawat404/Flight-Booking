const axios = require("axios");

const { ServerConfig } = require("../config");

const TIMEOUT_MS = 10000;

function call(method, url) {
    return axios({
        method: method,
        url: url,
        headers: { "x-internal-token": ServerConfig.INTERNAL_API_KEY, "x-service-call": "true" },
        timeout: TIMEOUT_MS
    });
}

// Gives a new demo user some trips, so the pages are not empty
async function addSampleTrips(userId) {
    await call("POST", `${ServerConfig.BOOKING_SERVICE}/api/v1/internal/demo-users/${userId}/trips`);
}

// Bookings first, as they give their seats back to the flights
async function removeData(userId) {
    await call("DELETE", `${ServerConfig.BOOKING_SERVICE}/api/v1/internal/demo-users/${userId}/trips`);
    await call("DELETE", `${ServerConfig.FLIGHT_SERVICE}/api/v1/internal/demo-users/${userId}/flights`);
}

module.exports = {
    addSampleTrips,
    removeData
}
