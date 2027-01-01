const path = require("path");
const dotenv = require("dotenv");

// Match src/config/config.js: load the service-local .env when running on the
// host. Under Compose the variables are already injected and this is a no-op.
dotenv.config({ path: path.resolve(__dirname, "../../.env") });
dotenv.config();

module.exports = {
    NODE_ENV: process.env.NODE_ENV || "development",

    PORT: process.env.PORT || "3000",

    // shared with gateway and booking service
    INTERNAL_API_KEY: process.env.INTERNAL_API_KEY,

    BOOKING_SERVICE: process.env.BOOKING_SERVICE,

    // adds sample flights for the next 14 days, set to false when you have real flights
    SAMPLE_FLIGHTS: process.env.SAMPLE_FLIGHTS !== "false",

    DB_HOST: process.env.DB_HOST || "localhost",
    DB_PORT: process.env.DB_PORT || "3306",
    DB_NAME: process.env.DB_NAME || "flight_service_db",
    DB_USER: process.env.DB_USER || "root",
    DB_PASSWORD: process.env.DB_PASSWORD || ""
};
