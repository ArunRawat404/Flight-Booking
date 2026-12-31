import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { createRequire } from "module";

process.env.GMAIL_EMAIL = "sender@example.com";
process.env.GMAIL_PASS = "test";
process.env.RABBITMQ_URL = "amqp://localhost";
process.env.EMAIL_MAX_ATTEMPTS = "3";

const require = createRequire(import.meta.url);
const EmailService = require("../../src/services/email_service.js");
const { handleNotification } = require("../../src/index.js");

const savedSend = EmailService.sendEmail;
let channel;

beforeEach(() => {
    channel = {
        sent: [],
        acked: 0,
        sendToQueue(queue, content, options) { this.sent.push({ queue, content: content.toString(), options }); },
        ack() { this.acked += 1; }
    };
});
afterEach(() => { EmailService.sendEmail = savedSend; });

function message(content, attempt) {
    return {
        content: Buffer.from(content),
        properties: { headers: attempt ? { "x-attempt": attempt } : {} }
    };
}
const EMAIL = JSON.stringify({ recipientEmail: "user@example.com", subject: "Flight Booked", text: "Booking 1" });

describe("handleNotification", () => {
    it("sends the email and removes the message", async () => {
        const emails = [];
        EmailService.sendEmail = async (...args) => { emails.push(args); };

        await handleNotification(message(EMAIL), channel);

        expect(emails).toEqual([["sender@example.com", "user@example.com", "Flight Booked", "Booking 1"]]);
        expect(channel.sent).toEqual([]);
        expect(channel.acked).toBe(1);
    });

    it("puts a failed email in the retry queue and counts the attempt", async () => {
        EmailService.sendEmail = async () => { throw new Error("Invalid login"); };

        await handleNotification(message(EMAIL, 2), channel);

        expect(channel.sent).toHaveLength(1);
        expect(channel.sent[0].queue).toBe("notification-queue.retry");
        expect(channel.sent[0].content).toBe(EMAIL);
        expect(channel.sent[0].options.headers).toEqual({ "x-attempt": 3 });
        expect(channel.acked).toBe(1);
    });

    it("moves the email to the failed queue after the last attempt", async () => {
        EmailService.sendEmail = async () => { throw new Error("Invalid login"); };

        await handleNotification(message(EMAIL, 3), channel);

        expect(channel.sent.map((m) => m.queue)).toEqual(["notification-queue.failed"]);
        expect(channel.acked).toBe(1);
    });

    it("does not retry a message that is not JSON", async () => {
        await handleNotification(message("not json"), channel);

        expect(channel.sent.map((m) => m.queue)).toEqual(["notification-queue.failed"]);
        expect(channel.acked).toBe(1);
    });
});
