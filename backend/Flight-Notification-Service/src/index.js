const { validateEnv } = require("./config/env_validator");

validateEnv();

const express = require("express");

const { ServerConfig, Logger, Queue } = require("./config");
const { EmailService } = require("./services");
const apiRoutes = require("./routes");

const CONSUMER_RETRY_MS = 5000;

function retryLater(message, channel, attempt) {
    channel.sendToQueue(Queue.getRetryQueueName(), message.content, {
        persistent: true,
        expiration: ServerConfig.EMAIL_RETRY_DELAY_MS,
        headers: { "x-attempt": attempt + 1 }
    });
}

function moveToFailed(message, channel) {
    channel.sendToQueue(Queue.getFailedQueueName(), message.content, { persistent: true });
}

async function handleNotification(message, channel) {
    const attempt = message.properties?.headers?.["x-attempt"] ?? 1;

    let payload;
    try {
        payload = JSON.parse(message.content.toString());
    } catch (error) {
        Logger.error(`Notification is not valid JSON, moving it to the failed queue: ${error.message}`);
        moveToFailed(message, channel);
        channel.ack(message);
        return;
    }

    try {
        await EmailService.sendEmail(
            ServerConfig.NOTIFICATION_SENDER_EMAIL,
            payload.recipientEmail,
            payload.subject,
            payload.text
        );
        Logger.info(`Notification email sent to ${payload.recipientEmail}`);
    } catch (error) {
        const result = `Email to ${payload.recipientEmail} failed (${attempt}/${ServerConfig.EMAIL_MAX_ATTEMPTS}): ${error.message}`;
        if (attempt < ServerConfig.EMAIL_MAX_ATTEMPTS) {
            retryLater(message, channel, attempt);
            Logger.error(`${result}. Trying again in ${ServerConfig.EMAIL_RETRY_DELAY_MS / 1000}s`);
        } else {
            moveToFailed(message, channel);
            Logger.error(`${result}. Moved to the failed queue`);
        }
    }
    // the message is sent or saved in another queue by now, so remove it from this one
    channel.ack(message);
}

async function startConsumer() {
    try {
        await Queue.connectQueue();
        await Queue.consume(handleNotification);
        Logger.info(`Consuming notifications from queue ${Queue.getQueueName()}`);
    } catch (error) {
        Logger.error(
            `Could not start the notification consumer: ${error.message}; retrying in ${CONSUMER_RETRY_MS}ms`
        );
        setTimeout(startConsumer, CONSUMER_RETRY_MS);
    }
}

const app = express();

// app.use() is going to register a middleware for all the upcoming routes that are mentioned below it.

// By default ExpressJS does not know how to read the req.body, we need to mention ExpressJS that in the incoming request, if there is a `req.body` read it like a JSON
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// whenever we get a url that starts with /api will redirect all request to apiRoutes
app.use("/api", apiRoutes);

// Only bind the port when run as the entry point, so the settlement handler can
// be required and exercised directly without starting a server or a consumer.
if (require.main === module) {
    app.listen(ServerConfig.PORT, async () => {
        Logger.info(`Server is up and running on PORT ${ServerConfig.PORT}`);
        await startConsumer();
    });
}

module.exports = {
    app,
    handleNotification,
    startConsumer
};
