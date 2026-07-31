const dotenv = require("dotenv");

dotenv.config();

const DB_HOST = process.env.DB_HOST || "localhost";
const DB_PORT = Number(process.env.DB_PORT || 3306);
const DB_NAME = process.env.DB_NAME || "flight_booking_db";
const DB_USER = process.env.DB_USER || "root";
const DB_PASSWORD = process.env.DB_PASSWORD || "";

// Retry transient connection errors while MySQL is still coming up.
const retry = {
    max: 5,
    match: [
        /ETIMEDOUT/,
        /EHOSTUNREACH/,
        /ECONNRESET/,
        /ECONNREFUSED/,
        /ENOTFOUND/,
        /EPIPE/,
        /SequelizeConnectionError/,
        /SequelizeConnectionRefusedError/,
        /SequelizeHostNotFoundError/,
        /SequelizeHostNotReachableError/,
        /SequelizeInvalidConnectionError/,
        /SequelizeConnectionTimedOutError/
    ]
};

const pool = {
    max: 5,
    min: 0,
    acquire: 30000,
    idle: 10000
};

/**
 * Builds one sequelize-cli / Sequelize env block.
 * @param {string} database schema name for this environment
 */
function buildConfig(database) {
    return {
        username: DB_USER,
        password: DB_PASSWORD,
        database,
        host: DB_HOST,
        port: DB_PORT,
        dialect: "mysql",
        logging: false,
        retry,
        pool
    };
}

module.exports = {
    development: buildConfig(DB_NAME),
    // Tests run against a dedicated schema so property/concurrency tests can
    // truncate tables without touching development data.
    test: buildConfig(`${DB_NAME}_test`),
    production: buildConfig(DB_NAME)
};
