const path = require("path");
const dotenv = require("dotenv");

// sequelize-cli also reads this file, so load .env here too
dotenv.config({ path: path.resolve(__dirname, "../../.env") });

const DB_NAME = process.env.DB_NAME || "flight_service_db";

const baseConfig = {
    username: process.env.DB_USER || "root",
    password: process.env.DB_PASSWORD || "",
    host: process.env.DB_HOST || "localhost",
    port: Number(process.env.DB_PORT || 3306),
    dialect: "mysql",
    logging: false,
    // Without SSL, MySQL 8 first has to send a key to encrypt the password. That is fine on
    // localhost or inside the docker network, use DB_SSL=true for a database on the internet.
    dialectOptions: process.env.DB_SSL === "true"
        ? { ssl: { rejectUnauthorized: true } }
        : { allowPublicKeyRetrieval: true },
    pool: {
        max: 5,
        min: 0,
        acquire: 30000,
        idle: 10000
    },
    // try again only when the connection fails, a wrong query will fail every time
    retry: {
        max: 5,
        match: [/SequelizeConnection/, /SequelizeHost/, /ECONNRESET/, /ECONNREFUSED/, /ETIMEDOUT/]
    }
};

module.exports = {
    development: { ...baseConfig, database: DB_NAME },
    test: { ...baseConfig, database: `${DB_NAME}_test` },
    production: { ...baseConfig, database: DB_NAME }
};
