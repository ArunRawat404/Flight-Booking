const { validateEnv } = require("./config/env_validator");

validateEnv();

const express = require("express");

const { ServerConfig, Logger, Queue } = require("./config");
const { EmailService } = require("./services");
const apiRoutes = require("./routes");

const CONSUMER_RETRY_MS = 5000;

async function handleNotification(message, channel) {
    const raw = message.content.toString();

    let payload;
    try {
        payload = JSON.parse(raw);
    } catch (error) {
        Logger.error(
            `Discarding notification message that is not valid JSON (${error.message}); raw content: ${raw}`
        );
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
        channel.ack(message);
        Logger.info(`Notification email sent to ${payload.recipientEmail}`);
    } catch (error) {
        // not requeued, otherwise one bad email would block all the others
        channel.nack(message, false, false);
        Logger.error(
            `Dropping notification for ${payload.recipientEmail} after send failure: ${error.message}`
        );
    }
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
