// Cron schedules the periodic sweep that releases seats held by bookings which
// were created but never paid for.

const cron = require("node-cron");

const { BookingService } = require("../../services");
const { ServerConfig, Logger } = require("../../config");

function scheduleCrons() {
    const schedule = ServerConfig.CRON_SCHEDULE;

    if (!cron.validate(schedule)) {
        // A malformed expression would otherwise throw deep inside node-cron with
        // no indication of which variable was wrong.
        Logger.error(
            `CRON_SCHEDULE is not a valid cron expression; the expired-booking sweep is disabled`
        );
        return;
    }

    cron.schedule(schedule, async () => {
        await BookingService.cancelOldBooking();
    });
    Logger.info(`Scheduled the expired-booking sweep with '${schedule}'`);
}

module.exports = scheduleCrons;
