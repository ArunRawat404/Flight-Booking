const dotenv = require("dotenv");

dotenv.config();

module.exports = {
    NODE_ENV: process.env.NODE_ENV || "development",

    // Default matches the design's port assignment (Notification service 6000).
    // Without one, `app.listen(undefined)` binds a random free port.
    PORT: process.env.PORT || "6000",

    GMAIL_PASS: process.env.GMAIL_PASS,
    GMAIL_EMAIL: process.env.GMAIL_EMAIL,

    NOTIFICATION_SENDER_EMAIL:
        process.env.NOTIFICATION_SENDER_EMAIL || process.env.GMAIL_EMAIL,

    RABBITMQ_URL: process.env.RABBITMQ_URL,
    NOTIFICATION_QUEUE: process.env.NOTIFICATION_QUEUE || "notification-queue"
};
