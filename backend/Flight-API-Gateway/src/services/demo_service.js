const crypto = require("crypto");
const { StatusCodes } = require("http-status-codes");

const { ServerConfig, Logger } = require("../config");
const AppError = require("../utils/errors/app_error");
const { Auth, Enums } = require("../utils/common");
const { UserRepository, RoleRepository } = require("../repositories");
const DemoClientService = require("./demo_client_service");
const UserService = require("./user_service");

const { CUSTOMER, FLIGHT_COMPANY, DEMO } = Enums.USER_ROLES_ENUMS;

const userRepository = new UserRepository();
const roleRepository = new RoleRepository();

const MAX_REMOVED_AT_ONCE = 20;
let isRemoving = false;

/**
 * Every visitor gets an own temporary account, so visitors never see or change each other's trips.
 * It has the flight company role also, to try the admin page.
 */
async function createDemoUser() {
    removeOldDemoUsers();

    try {
        const user = await userRepository.create({
            email: `demo-${crypto.randomBytes(6).toString("hex")}@demo.invalid`,
            // nobody needs it, the token is the only way in
            password: crypto.randomBytes(16).toString("hex")
        });
        for (const name of [CUSTOMER, FLIGHT_COMPANY, DEMO]) {
            await user.addRole(await roleRepository.getRoleByName(name));
        }

        try {
            await DemoClientService.addSampleTrips(user.id);
        } catch (error) {
            // the demo is still usable without them
            Logger.error(`Could not add sample trips for demo user ${user.id}: ${error.message}`);
        }

        const identity = await UserService.loadIdentity(user.id);
        const token = Auth.createToken({ id: identity.id, email: identity.email }, `${ServerConfig.DEMO_LIFETIME_HOURS}h`);
        return { token, ...identity };
    } catch (error) {
        Logger.error(`Could not create a demo user: ${error.message}`);
        throw new AppError("Could not start the demo, please try again", StatusCodes.INTERNAL_SERVER_ERROR);
    }
}

// Runs whenever someone starts a demo, so no separate cron job is needed
async function removeOldDemoUsers() {
    if (isRemoving) return;
    isRemoving = true;
    try {
        const time = new Date(Date.now() - ServerConfig.DEMO_LIFETIME_HOURS * 60 * 60 * 1000);
        const users = await userRepository.getDemoUsersBefore(time, MAX_REMOVED_AT_ONCE);
        for (const user of users) {
            await DemoClientService.removeData(user.id);
            await user.setRoles([]);
            await user.destroy();
        }
        if (users.length > 0) Logger.info(`Removed ${users.length} old demo user(s)`);
    } catch (error) {
        Logger.error(`Could not remove old demo users: ${error.message}`);
    } finally {
        isRemoving = false;
    }
}

module.exports = {
    createDemoUser,
    removeOldDemoUsers
}
