const dotenv = require("dotenv");

dotenv.config();

// The service cannot work without these, so stop at startup instead of failing later
const REQUIRED = [
    "JWT_SECRET",
    "FLIGHT_SERVICE",
    "BOOKING_SERVICE",
    "INTERNAL_API_KEY"
];

function validateEnv() {
    const missing = REQUIRED.filter((name) => !process.env[name]?.trim());
    if (missing.length > 0) {
        console.error(`Missing required environment variables: ${missing.join(", ")}`);
        process.exit(1);
    }
}

module.exports = {
    validateEnv
};
