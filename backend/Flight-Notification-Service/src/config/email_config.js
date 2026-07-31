const nodemailer = require("nodemailer");

const { GMAIL_EMAIL, GMAIL_PASS } = require("./server_config");

const SMTP_TIMEOUT_MS = 10000;

const mailSender = nodemailer.createTransport({
    service: "Gmail",
    auth: {
        user: GMAIL_EMAIL,
        pass: GMAIL_PASS
    },
    pool: true,
    connectionTimeout: SMTP_TIMEOUT_MS,
    greetingTimeout: SMTP_TIMEOUT_MS,
    socketTimeout: SMTP_TIMEOUT_MS
});

module.exports = mailSender;
