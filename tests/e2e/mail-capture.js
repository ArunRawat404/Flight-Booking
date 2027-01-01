// Loaded before the notification service starts. Saves emails to a file instead of sending them.
// Create captured/FAIL to make every email fail, like a wrong Gmail password would.
const fs = require("fs");
const nodemailer = require("/app/node_modules/nodemailer");

nodemailer.createTransport = () => ({
    async sendMail(mail) {
        if (fs.existsSync("/captured/FAIL")) throw new Error("Invalid login");
        fs.appendFileSync("/captured/emails.jsonl", JSON.stringify(mail) + "\n");
    }
});
