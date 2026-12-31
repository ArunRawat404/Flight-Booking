const dotenv = require("dotenv");

dotenv.config();

module.exports = {
    NODE_ENV: process.env.NODE_ENV || "development",

    PORT: process.env.PORT || "6000",

    GMAIL_PASS: process.env.GMAIL_PASS,
    GMAIL_EMAIL: process.env.GMAIL_EMAIL,

    NOTIFICATION_SENDER_EMAIL:
        process.env.NOTIFICATION_SENDER_EMAIL || process.env.GMAIL_EMAIL,

    RABBITMQ_URL: process.env.RABBITMQ_URL,
    NOTIFICATION_QUEUE: process.env.NOTIFICATION_QUEUE || "notification-queue",

    EMAIL_MAX_ATTEMPTS: Number(process.env.EMAIL_MAX_ATTEMPTS) || 3,
    EMAIL_RETRY_DELAY_MS: Number(process.env.EMAIL_RETRY_DELAY_MS) || 30000
};
