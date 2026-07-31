const amqplib = require("amqplib");

const { RABBITMQ_URL, NOTIFICATION_QUEUE } = require("./server_config");
const Logger = require("./logger_config");

// Bounded retry with exponential backoff, capped so a long broker outage does
// not turn into a multi-minute sleep between attempts.
const MAX_CONNECT_ATTEMPTS = 10;
const INITIAL_BACKOFF_MS = 250;
const MAX_BACKOFF_MS = 5000;

let connection = null;
let channel = null;
let connecting = null;
let reconnectTimer = null;

function backoffFor(attempt) {
    return Math.min(INITIAL_BACKOFF_MS * 2 ** (attempt - 1), MAX_BACKOFF_MS);
}

function sleep(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Drops the current connection/channel handles and schedules another connect
 * attempt, so a broker restart recovers without restarting this service.
 */
function scheduleReconnect() {
    channel = null;
    connection = null;
    if (reconnectTimer) return;
    reconnectTimer = setTimeout(() => {
        reconnectTimer = null;
        connectQueue().catch((error) => {
            Logger.error(`Queue reconnect failed: ${error.message}`);
            scheduleReconnect();
        });
    }, MAX_BACKOFF_MS);
    // Do not hold the event loop open just for the retry timer.
    if (typeof reconnectTimer.unref === "function") reconnectTimer.unref();
}

function attachHandlers(conn) {
    // `close` and `error` both mean the channel handle is dead. Null it out so
    // sendData fails loudly instead of writing into a closed channel.
    conn.on("close", () => {
        Logger.error("Queue connection closed, scheduling reconnect");
        scheduleReconnect();
    });
    conn.on("error", (error) => {
        Logger.error(`Queue connection error: ${error.message}`);
        scheduleReconnect();
    });
}

async function establish() {
    let lastError;
    for (let attempt = 1; attempt <= MAX_CONNECT_ATTEMPTS; attempt++) {
        try {
            connection = await amqplib.connect(RABBITMQ_URL);
            channel = await connection.createChannel();
            await channel.assertQueue(NOTIFICATION_QUEUE, { durable: true });
            attachHandlers(connection);
            Logger.info(`Connected to broker and asserted queue ${NOTIFICATION_QUEUE}`);
            return;
        } catch (error) {
            lastError = error;
            connection = null;
            channel = null;
            const wait = backoffFor(attempt);
            Logger.error(
                `Broker connect attempt ${attempt}/${MAX_CONNECT_ATTEMPTS} failed (${error.message}); retrying in ${wait}ms`
            );
            if (attempt < MAX_CONNECT_ATTEMPTS) await sleep(wait);
        }
    }
    throw new Error(
        `Unable to connect to the broker after ${MAX_CONNECT_ATTEMPTS} attempts: ${lastError && lastError.message}`
    );
}

/**
 * Connects to the broker and asserts the notification queue. Throws when every
 * retry is exhausted; the caller decides whether that is fatal.
 */
async function connectQueue() {
    if (channel) return channel;
    if (connecting) return connecting;
    connecting = establish()
        .then(() => channel)
        .finally(() => {
            connecting = null;
        });
    return connecting;
}

/**
 * Publishes a notification payload. Throws when no channel is available so the
 * caller can log the dropped notification instead of losing it silently.
 */
async function sendData(data) {
    if (!channel) {
        throw new Error("Queue channel is not available, notification not published");
    }
    return channel.sendToQueue(
        NOTIFICATION_QUEUE,
        Buffer.from(JSON.stringify(data)),
        { persistent: true }
    );
}

module.exports = {
    connectQueue,
    sendData
};
