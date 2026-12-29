const { StatusCodes } = require("http-status-codes");

const { errorResponse, Enums } = require("../utils/common");
const AppError = require("../utils/errors/app_error");
const { UserService } = require("../services");

const { ADMIN, FLIGHT_COMPANY } = Enums.USER_ROLES_ENUMS;

const AUTH_FAILURE_MESSAGE = "Something went wrong while authenticating user";

function explainAuthFailure(error) {
    const raw = String(error?.explanation ?? error?.message ?? "");

    if (raw.includes("Missing")) {
        return "The access token is missing: send it in the 'x-access-token' header";
    }
    if (raw.includes("expired")) {
        return "The access token is expired: sign in again to obtain a new one";
    }
    if (raw.includes("Invalid")) {
        return "The access token is invalid: it failed signature verification";
    }
    if (raw.includes("No user found")) {
        return "The access token is invalid: it identifies no existing user";
    }
    return "The access token is invalid: it could not be verified";
}

function statusForAuthFailure(error) {
    const status = error?.statusCode;
    if (typeof status === "number" && status >= 400 && status < 500) {
        return StatusCodes.UNAUTHORIZED;
    }
    // An unexpected internal failure is not an authentication verdict.
    return status ?? StatusCodes.INTERNAL_SERVER_ERROR;
}

function validateAuthRequest(req, res, next) {
    if (!req.body?.email) {
        return res.status(StatusCodes.BAD_REQUEST)
            .json(errorResponse(
                new AppError(
                    ["Email not found in the incoming request in correct form"],
                    StatusCodes.BAD_REQUEST
                ),
                AUTH_FAILURE_MESSAGE
            ));
    }
    if (!req.body?.password) {
        return res.status(StatusCodes.BAD_REQUEST)
            .json(errorResponse(
                new AppError(
                    ["Password not found in the incoming request in correct form"],
                    StatusCodes.BAD_REQUEST
                ),
                AUTH_FAILURE_MESSAGE
            ));
    }
    return next();
};

async function checkAuth(req, res, next) {
    try {
        const user = await UserService.isAuthenticated(req.headers["x-access-token"]);
        if (!user) {
            return res.status(StatusCodes.UNAUTHORIZED)
                .json(errorResponse(
                    new AppError(
                        "The access token is invalid: it identifies no existing user",
                        StatusCodes.UNAUTHORIZED
                    ),
                    AUTH_FAILURE_MESSAGE
                ));
        }
        // setting id, email and roles of the user in request object
        req.user = user;
        return next();
    } catch (error) {
        return res.status(statusForAuthFailure(error))
            .json(errorResponse(
                new AppError(explainAuthFailure(error), statusForAuthFailure(error)),
                AUTH_FAILURE_MESSAGE
            ));
    }
}

// Use it after checkAuth, as it needs req.user
function checkRole(...allowedRoles) {
    return (req, res, next) => {
        if (!req.user.roles.some((role) => allowedRoles.includes(role))) {
            return res.status(StatusCodes.FORBIDDEN)
                .json(errorResponse(
                    new AppError(
                        `You are not allowed to do this, it needs one of these roles: ${allowedRoles.join(", ")}`,
                        StatusCodes.FORBIDDEN
                    ),
                    "Something went wrong while authorizing user"
                ));
        }
        return next();
    };
}

function exceptReads(middleware) {
    return (req, res, next) => {
        if (req.method === "GET" || req.method === "HEAD") return next();
        return middleware(req, res, next);
    };
}

// Anyone can search flights, but only an admin or flight company can change them
const checkFlightAccess = [
    exceptReads(checkAuth),
    exceptReads(checkRole(ADMIN, FLIGHT_COMPANY))
];

module.exports = {
    validateAuthRequest,
    checkAuth,
    checkRole,
    checkFlightAccess
}
