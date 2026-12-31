const amqplib = require("amqplib");

const Logger = require("./logger_config");
const ServerConfig = require("./server_config");

const MAX_CONNECT_ATTEMPTS = 10;
const INITIAL_BACKOFF_MS = 500;
const MAX_BACKOFF_MS = 5000;

let connection = null;
let channel = null;
// Handler registered through `consume`. Kept so it can be re-registered after a
// reconnect without the caller having to notice the disconnect at all.
let messageHandler = null;
let connecting = false;
let reconnectTimer = null;
let closed = false;

function getQueueName() {
    return ServerConfig.NOTIFICATION_QUEUE;
}

function getRetryQueueName() {
    return `${getQueueName()}.retry`;
}

function getFailedQueueName() {
    return `${getQueueName()}.failed`;
}

function getBrokerUrl() {
    return ServerConfig.RABBITMQ_URL;
}

function sleep(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
}

function backoffFor(attempt) {
    // attempt is 1-based: 500, 1000, 2000, 4000, then capped at 5000 ms.
    return Math.min(INITIAL_BACKOFF_MS * Math.pow(2, attempt - 1), MAX_BACKOFF_MS);
}

function scheduleReconnect() {
    if (closed || reconnectTimer || connecting) return;
    reconnectTimer = setTimeout(async () => {
        reconnectTimer = null;
        try {
            await connectQueue();
            if (messageHandler) {
                await registerConsumer();
            }
        } catch (error) {
            Logger.error(`Queue reconnect failed: ${error.message}`);
            scheduleReconnect();
        }
    }, MAX_BACKOFF_MS);
    // Do not hold the event loop open purely for a pending reconnect.
    if (typeof reconnectTimer.unref === "function") reconnectTimer.unref();
}

function attachLifecycleHandlers(conn) {
    conn.on("close", () => {
        if (closed) return;
        Logger.error("Queue connection closed, scheduling reconnect");
        connection = null;
        channel = null;
        scheduleReconnect();
    });
    conn.on("error", (error) => {
        // `close` always follows `error`, so reconnect scheduling happens there.
        Logger.error(`Queue connection error: ${error.message}`);
    });
}

async function connectQueue() {
    if (channel) return channel;
    if (connecting) {
        // Another caller is already connecting; wait for it to settle.
        while (connecting) {
            await sleep(100);
        }
        if (channel) return channel;
    }

    connecting = true;
    closed = false;
    const url = getBrokerUrl();
    const queue = getQueueName();

    try {
        for (let attempt = 1; attempt <= MAX_CONNECT_ATTEMPTS; attempt++) {
            try {
                connection = await amqplib.connect(url);
                channel = await connection.createChannel();

                await channel.assertQueue(queue, { durable: true });
                // messages wait here until they expire, then RabbitMQ moves them back to the main queue
                await channel.assertQueue(getRetryQueueName(), {
                    durable: true,
                    deadLetterExchange: "",
                    deadLetterRoutingKey: queue
                });
                // emails which failed every time, kept so they can be checked and sent again by hand
                await channel.assertQueue(getFailedQueueName(), { durable: true });
                await channel.prefetch(1);

                attachLifecycleHandlers(connection);
                Logger.info(`Connected to broker and asserted queue ${queue}`);
                return channel;
            } catch (error) {
                connection = null;
                channel = null;
                const isLastAttempt = attempt === MAX_CONNECT_ATTEMPTS;
                Logger.error(
                    `Queue connection attempt ${attempt}/${MAX_CONNECT_ATTEMPTS} failed: ${error.message}`
                );
                if (isLastAttempt) throw error;
                await sleep(backoffFor(attempt));
            }
        }
    } finally {
        connecting = false;
    }
}

async function registerConsumer() {
    const queue = getQueueName();
    const activeChannel = await connectQueue();
    await activeChannel.consume(queue, async (message) => {
        // A null message means the consumer was cancelled by the broker.
        if (message === null) return;
        try {
            await messageHandler(message, activeChannel);
        } catch (error) {
            // The handler owns ack/nack; this only guards against a handler
            // that throws before settling so the connection is not torn down.
            Logger.error(`Unhandled error in queue message handler: ${error.message}`);
        }
    });
    Logger.info(`Consumer registered on queue ${queue}`);
}

async function consume(handler) {
    if (typeof handler !== "function") {
        throw new Error("consume requires a handler function");
    }
    messageHandler = handler;
    await registerConsumer();
}

function getChannel() {
    return channel;
}

function isConnected() {
    return Boolean(channel);
}

async function closeQueue() {
    closed = true;
    if (reconnectTimer) {
        clearTimeout(reconnectTimer);
        reconnectTimer = null;
    }
    try {
        if (channel) await channel.close();
        if (connection) await connection.close();
    } catch (error) {
        Logger.error(`Error while closing queue connection: ${error.message}`);
    } finally {
        channel = null;
        connection = null;
    }
}

module.exports = {
    connectQueue,
    consume,
    getChannel,
    getQueueName,
    getRetryQueueName,
    getFailedQueueName,
    isConnected,
    closeQueue
};
