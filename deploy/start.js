// Runs more than one service in the same container, for hosting with a small number of containers.
//   SERVICES="gateway flight" node start.js
// When one of them stops, all stop, so the host starts the container again.
const { spawn } = require("child_process");
const path = require("path");

const SERVICES = {
    gateway: { folder: "Flight-API-Gateway", env: { PORT: "5000", DB_NAME: "flight_gateway_db" } },
    // flight times and the date filter are in Indian time
    flight: { folder: "Flight-Service", env: { PORT: "3000", DB_NAME: "flight_service_db", TZ: "Asia/Kolkata" } },
    booking: { folder: "Flight-Booking-Service", env: { PORT: "4000", DB_NAME: "flight_booking_db" } },
    notification: { folder: "Flight-Notification-Service", env: { PORT: "6000" } }
};
const STOP_TIMEOUT_MS = 8000;

const names = (process.env.SERVICES || "").split(/[\s,]+/).filter(Boolean);
const unknown = names.filter((name) => !SERVICES[name]);
if (names.length === 0 || unknown.length > 0) {
    console.error(`Set SERVICES to one or more of: ${Object.keys(SERVICES).join(", ")}`);
    process.exit(1);
}

const running = new Map();
let exitCode = null;

function stopAll(code) {
    if (exitCode !== null) return;
    exitCode = code;
    for (const child of running.values()) child.kill("SIGTERM");
    setTimeout(() => process.exit(exitCode), STOP_TIMEOUT_MS).unref();
}

for (const name of names) {
    const { folder, env } = SERVICES[name];
    const child = spawn("sh", ["docker/entrypoint.sh"], {
        cwd: path.join(__dirname, folder),
        env: { ...process.env, ...env },
        stdio: "inherit"
    });
    running.set(name, child);
    child.on("error", (error) => console.error(`Could not start ${name}: ${error.message}`));
    child.on("close", (code, signal) => {
        running.delete(name);
        if (exitCode === null) console.error(`${name} stopped (${signal || code}), stopping the container`);
        stopAll(1);
        if (running.size === 0) process.exit(exitCode);
    });
}

process.on("SIGTERM", () => stopAll(0));
process.on("SIGINT", () => stopAll(0));
