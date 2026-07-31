const dotenv = require("dotenv");

dotenv.config();

/** Positive integer coercion with a fallback for absent or malformed values. */
function toPositiveInt(value, fallback) {
    const parsed = Number.parseInt(value, 10);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

module.exports = {
    NODE_ENV: process.env.NODE_ENV || "development",

    PORT: process.env.PORT || "5000",

    // Identity
    SALT_ROUNDS: process.env.SALT_ROUNDS || "10",
    JWT_SECRET: process.env.JWT_SECRET,
    JWT_EXPIRY: process.env.JWT_EXPIRY || "1h",

    FLIGHT_SERVICE: process.env.FLIGHT_SERVICE,
    BOOKING_SERVICE: process.env.BOOKING_SERVICE,

    CORS_ALLOWED_ORIGIN: process.env.CORS_ALLOWED_ORIGIN || "http://localhost:5173",
    RATE_LIMIT_MAX_REQUESTS: toPositiveInt(process.env.RATE_LIMIT_MAX_REQUESTS, 300),
    RATE_LIMIT_WINDOW_MS: toPositiveInt(process.env.RATE_LIMIT_WINDOW_MS, 120000),

    INTERNAL_API_KEY: process.env.INTERNAL_API_KEY,

    // Database. Mirrors src/config/config.js so both the Sequelize layer and any
    // diagnostic surface report the same effective values.
    DB_HOST: process.env.DB_HOST || "localhost",
    DB_PORT: process.env.DB_PORT || "3306",
    DB_NAME: process.env.DB_NAME || "flight_gateway_db",
    DB_USER: process.env.DB_USER || "root",
    DB_PASSWORD: process.env.DB_PASSWORD || ""
};
