// Makes one database per service and lets the app user in. Run it once on a new MySQL server,
// with DB_HOST, DB_PORT, DB_USER and the admin login in DB_ADMIN_USER and DB_ADMIN_PASSWORD.
const mysql = require("./Flight-Service/node_modules/mysql2/promise");

const DATABASES = ["flight_gateway_db", "flight_service_db", "flight_booking_db"];

(async () => {
    const connection = await mysql.createConnection({
        host: process.env.DB_HOST,
        port: Number(process.env.DB_PORT || 3306),
        user: process.env.DB_ADMIN_USER,
        password: process.env.DB_ADMIN_PASSWORD,
        ssl: process.env.DB_SSL === "true" ? { rejectUnauthorized: true } : undefined
    });
    for (const name of DATABASES) {
        await connection.query("CREATE DATABASE IF NOT EXISTS ??", [name]);
        await connection.query("GRANT ALL PRIVILEGES ON ??.* TO ?@'%'", [name, process.env.DB_USER]);
        console.log(`${name} is ready`);
    }
    await connection.end();
})().catch((error) => {
    console.error(`Could not make the databases: ${error.message}`);
    process.exit(1);
});
