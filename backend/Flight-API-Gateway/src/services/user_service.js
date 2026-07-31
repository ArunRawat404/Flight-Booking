const { StatusCodes } = require("http-status-codes");

const AppError = require("../utils/errors/app_error");
const { Auth, Enums } = require("../utils/common");
const { ServerConfig } = require("../config");
const { UserRepository, RoleRepository } = require("../repositories");

const userRepository = new UserRepository();
const roleRepository = new RoleRepository();

function assertIdentityConfig() {
    const missing = [];
    if (!ServerConfig.JWT_SECRET) missing.push("JWT_SECRET");
    if (!ServerConfig.JWT_EXPIRY) missing.push("JWT_EXPIRY");
    if (!Number.isInteger(Number(ServerConfig.SALT_ROUNDS)) || Number(ServerConfig.SALT_ROUNDS) <= 0) {
        missing.push("SALT_ROUNDS");
    }
    if (missing.length > 0) {
        throw new AppError(
            `Identity configuration is invalid: ${missing.join(", ")}`,
            StatusCodes.INTERNAL_SERVER_ERROR
        );
    }
}

function saltRounds() {
    return Number(ServerConfig.SALT_ROUNDS);
}

function toIdentity(user) {
    return {
        id: user.id,
        email: user.email,
        roles: (user.roles ?? []).map((role) => role.name)
    };
}

/** Sign an access token for an identity (`JWT_SECRET` / `JWT_EXPIRY`). */
function tokenFor(identity) {
    return Auth.createToken({ id: identity.id, email: identity.email });
}

/**
 * Re-read a user with their roles and build the identity payload.
 * Used after every write so the response reflects committed state.
 */
async function loadIdentity(idOrEmail) {
    const user = await userRepository.getUserWithRoles(idOrEmail);
    if (!user) {
        throw new AppError("No user found for the given identity", StatusCodes.NOT_FOUND);
    }
    return toIdentity(user);
}

async function signup(data) {
    try {
        assertIdentityConfig();
        const user = await userRepository.create(data);
        const role = await roleRepository.getRoleByName(Enums.USER_ROLES_ENUMS.CUSTOMER);
        if (!role) {
            throw new AppError(
                `The default role '${Enums.USER_ROLES_ENUMS.CUSTOMER}' is not seeded`,
                StatusCodes.INTERNAL_SERVER_ERROR
            );
        }
        // Awaited: the join row must exist before the re-read below.
        await user.addRole(role);

        const identity = await loadIdentity(user.id);
        return { token: tokenFor(identity), ...identity };
    } catch (error) {
        if (error.name == "SequelizeValidationError" || error.name == "SequelizeUniqueConstraintError") {
            let explanation = [];
            error.errors.forEach((err) => {
                explanation.push(err.message);
            });
            throw new AppError(explanation, StatusCodes.BAD_REQUEST)
        }
        if (error instanceof AppError) throw error;
        throw new AppError("Cannot create a new user object", StatusCodes.INTERNAL_SERVER_ERROR);
    }
}

async function signin(data) {
    try {
        assertIdentityConfig();
        const user = await userRepository.getUserByEmail(data.email);
        if (!user) {
            throw new AppError("No user found for the given email", StatusCodes.NOT_FOUND);
        }
        const passwordMatch = await Auth.checkPassword(data.password, user.password);
        if (!passwordMatch) {
            throw new AppError("Invalid password", StatusCodes.BAD_REQUEST);
        }

        const identity = await loadIdentity(user.id);
        return { token: tokenFor(identity), ...identity };
    } catch (error) {
        if (error instanceof AppError) throw error;
        throw new AppError("Something went wrong", StatusCodes.INTERNAL_SERVER_ERROR);
    }
}

async function isAuthenticated(token) {
    try {
        if (!token) {
            throw new AppError("Missing JWT", StatusCodes.BAD_REQUEST);
        }
        const response = Auth.verifyToken(token);
        // Loaded through `getUserWithRoles` so the hash is never read on the
        // hot path of every authenticated request.
        const user = await userRepository.getUserWithRoles(response.id);
        if (!user) {
            throw new AppError("No user found", StatusCodes.NOT_FOUND);
        }
        return user.id;
    } catch (error) {
        if (error instanceof AppError) throw error
        if (error.name == "JsonWebTokenError") {
            throw new AppError("Invalid JWT", StatusCodes.BAD_REQUEST);
        }
        if (error.name == "TokenExpiredError") {
            throw new AppError("JWT expired", StatusCodes.BAD_REQUEST);
        }
        throw new AppError("Something went wrong", StatusCodes.INTERNAL_SERVER_ERROR);
    }
}

/**
 * Assign a role to a user and return the updated identity without a token
 * (`{ id, email, roles }`).
 */
async function addRoleToUser(data) {
    try {
        const user = await userRepository.get(data.id);
        if (!user) {
            throw new AppError("No user found for the given id", StatusCodes.NOT_FOUND);
        }
        const role = await roleRepository.getRoleByName(data.role);
        if (!role) {
            throw new AppError("No role found for the given name", StatusCodes.NOT_FOUND);
        }
        // Awaited so the re-read below observes the new join row.
        await user.addRole(role);

        return await loadIdentity(user.id);
    } catch (error) {
        if (error instanceof AppError) throw error;
        throw new AppError("Something went wrong", StatusCodes.INTERNAL_SERVER_ERROR);
    }
}

async function isAdmin(id) {
    try {
        const user = await userRepository.get(id);
        if (!user) {
            throw new AppError("No user found for the given id", StatusCodes.NOT_FOUND);
        }
        const adminRole = await roleRepository.getRoleByName(Enums.USER_ROLES_ENUMS.ADMIN);
        if (!adminRole) {
            throw new AppError("No role found for the given name", StatusCodes.NOT_FOUND);
        }
        return await user.hasRole(adminRole);
    } catch (error) {
        if (error instanceof AppError) throw error;
        throw new AppError("Something went wrong", StatusCodes.INTERNAL_SERVER_ERROR);
    }
}

async function getUserById(id) {
    try {
        const user = await userRepository.getUserWithRoles(id);
        if (!user) {
            throw new AppError("No user found for the given id", StatusCodes.NOT_FOUND);
        }
        return { id: user.id, email: user.email };
    } catch (error) {
        if (error instanceof AppError) throw error;
        throw new AppError("Something went wrong", StatusCodes.INTERNAL_SERVER_ERROR);
    }
}

module.exports = {
    signup,
    signin,
    isAuthenticated,
    addRoleToUser,
    isAdmin,
    getUserById,
    // Exported for tests and for callers that need the configured bcrypt cost.
    saltRounds
}
