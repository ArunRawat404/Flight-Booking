const axios = require("axios");

const { ServerConfig, Logger } = require("../config");

/** Milliseconds to wait for the Gateway before giving up. */
const LOOKUP_TIMEOUT_MS = ServerConfig.FLIGHT_SERVICE_TIMEOUT_MS;

async function getUserEmail(userId) {
    const id = Number(userId);
    if (!Number.isInteger(id) || id <= 0) {
        Logger.error(`Cannot resolve a notification recipient: '${userId}' is not a valid user id`);
        return null;
    }

    const url = `${ServerConfig.GATEWAY_INTERNAL_URL}/api/v1/internal/users/${id}`;

    try {
        const response = await axios.get(url, {
            headers: { "x-internal-token": ServerConfig.INTERNAL_API_KEY },
            timeout: LOOKUP_TIMEOUT_MS,
            // Resolve every status so a 401 or 404 lands in the `null` branch
            // below rather than arriving as a thrown axios error.
            validateStatus: () => true
        });

        if (response.status !== 200) {
            Logger.error(
                `User lookup for id ${id} returned HTTP ${response.status}; skipping the notification`
            );
            return null;
        }

        // demo users do not have a real email
        if (response.data?.data?.isDemo) return null;

        const email = response.data?.data?.email;
        if (typeof email !== "string" || email.trim() === "") {
            Logger.error(
                `User lookup for id ${id} succeeded but carried no email address; skipping the notification`
            );
            return null;
        }
        return email;
    } catch (error) {
        // Covers ECONNREFUSED, ETIMEDOUT/ECONNABORTED, DNS failures, and any
        // non-2xx that axios chose to reject. The payment is unaffected.
        Logger.error(`User lookup for id ${id} failed (${error.code || error.message}); skipping the notification`);
        return null;
    }
}

module.exports = {
    getUserEmail
};
