try {
    require("dotenv").config();
} catch (error) {
    // no-op: rely on the ambient environment
}

const DB_HOST = process.env.DB_HOST || "localhost";
const DB_PORT = Number(process.env.DB_PORT || 3306);
const DB_NAME = process.env.DB_NAME || "flight_gateway_db";
const DB_USER = process.env.DB_USER || "root";
const DB_PASSWORD = process.env.DB_PASSWORD || "";

// Connection pool sized for a local stack; `retry` covers the transient
// connection failures seen while the MySQL container is still coming up.
const pool = {
    max: 5,
    min: 0,
    acquire: 30000,
    idle: 10000
};

const retry = {
    max: 5
};

const baseConfig = {
    username: DB_USER,
    password: DB_PASSWORD,
    database: DB_NAME,
    host: DB_HOST,
    port: DB_PORT,
    dialect: "mysql",
    logging: false,
    pool,
    retry
};

module.exports = {
    development: {
        ...baseConfig
    },
    // Integration and concurrency tests target a separate `_test` schema on the
    // same server so they never clobber development data.
    test: {
        ...baseConfig,
        database: `${DB_NAME}_test`
    },
    production: {
        ...baseConfig
    }
};
