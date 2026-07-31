const dotenv = require("dotenv");

dotenv.config();

/** Positive integer coercion with a fallback for absent or malformed values. */
function toPositiveInt(value, fallback) {
    const parsed = Number.parseInt(value, 10);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

module.exports = {
    NODE_ENV: process.env.NODE_ENV || "development",

    PORT: process.env.PORT || "4000",

    FLIGHT_SERVICE: process.env.FLIGHT_SERVICE,
    FLIGHT_SERVICE_TIMEOUT_MS: toPositiveInt(process.env.FLIGHT_SERVICE_TIMEOUT_MS, 5000),

    GATEWAY_INTERNAL_URL: process.env.GATEWAY_INTERNAL_URL || "http://localhost:5000",
    // Shared secret for that endpoint. No default on purpose: a known key would
    // make an internal-only endpoint effectively public.
    INTERNAL_API_KEY: process.env.INTERNAL_API_KEY,

    RABBITMQ_URL: process.env.RABBITMQ_URL,
    NOTIFICATION_QUEUE: process.env.NOTIFICATION_QUEUE || "notification-queue",

    // Booking expiry sweep. A booking older than BOOKING_EXPIRY_MS is treated as
    // expired; CRON_SCHEDULE drives how often the sweep runs.
    BOOKING_EXPIRY_MS: toPositiveInt(process.env.BOOKING_EXPIRY_MS, 300000),
    CRON_SCHEDULE: process.env.CRON_SCHEDULE || "*/5 * * * *",

    DB_HOST: process.env.DB_HOST || "localhost",
    DB_PORT: process.env.DB_PORT || "3306",
    DB_NAME: process.env.DB_NAME || "flight_booking_db",
    DB_USER: process.env.DB_USER || "root",
    DB_PASSWORD: process.env.DB_PASSWORD || ""
};
