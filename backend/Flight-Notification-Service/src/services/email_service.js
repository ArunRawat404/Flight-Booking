const { Mailer } = require("../config");

async function sendEmail(mailFrom, mailTo, subject, text) {
    const response = await Mailer.sendMail({
        from: mailFrom,
        to: mailTo,
        subject: subject,
        text: text
    });
    return response;
}

module.exports = {
    sendEmail
};
