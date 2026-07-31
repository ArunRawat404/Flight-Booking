const path = require("path");
const dotenv = require("dotenv");

// Load a service-local .env when running on the host. In Docker the variables
// are injected by Compose, in which case there is no file and this is a no-op.
dotenv.config({ path: path.resolve(__dirname, "../../.env") });

const DB_HOST = process.env.DB_HOST || "localhost";
const DB_PORT = Number(process.env.DB_PORT) || 3306;
const DB_NAME = process.env.DB_NAME || "flight_service_db";
const DB_USER = process.env.DB_USER || "root";
const DB_PASSWORD = process.env.DB_PASSWORD || "";

const pool = {
  max: 5,
  min: 0,
  acquire: 30000,
  idle: 10000,
};

const retry = {
  max: 5,
};

const base = {
  username: DB_USER,
  password: DB_PASSWORD,
  host: DB_HOST,
  port: DB_PORT,
  dialect: "mysql",
  logging: false,
  pool,
  retry,
};

module.exports = {
  development: {
    ...base,
    database: DB_NAME,
  },
  test: {
    ...base,
    // The test suite runs against a dedicated schema so it can truncate freely.
    database: `${DB_NAME}_test`,
  },
  production: {
    ...base,
    database: DB_NAME,
  },
};
