const { StatusCodes } = require("http-status-codes");

const { errorResponse, Enums } = require("../utils/common");
const AppError = require("../utils/errors/app_error");
const { UserService } = require("../services");

const { ADMIN, FLIGHT_COMPANY, DEMO } = Enums.USER_ROLES_ENUMS;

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

// Reading does not need a login. But if there is one, the service should know who it is,
// so a demo user can also see the flights they added
async function setUserIfLoggedIn(req, res, next) {
    const token = req.headers["x-access-token"];
    if (token) {
        try {
            req.user = await UserService.isAuthenticated(token);
        } catch (error) {
            // an old token should not stop anyone from searching flights
        }
    }
    return next();
}

// Demo users can add and change flights, but airports, cities and airplanes are shared by everyone
function checkDemoAccess(req, res, next) {
    const isFlight = /^\/api\/v1\/flights(\/|$)/.test(req.path);
    if (req.user.roles.includes(DEMO) && !isFlight) {
        return res.status(StatusCodes.FORBIDDEN)
            .json(errorResponse(
                new AppError("This is view only in the demo. You can add, edit and cancel flights", StatusCodes.FORBIDDEN)
            ));
    }
    return next();
}

const isRead = (req) => req.method === "GET" || req.method === "HEAD";

// Anyone can search flights, but only an admin or flight company can change them
const checkFlightAccess = [
    (req, res, next) => isRead(req) ? setUserIfLoggedIn(req, res, next) : checkAuth(req, res, next),
    (req, res, next) => isRead(req) ? next() : checkRole(ADMIN, FLIGHT_COMPANY)(req, res, next),
    (req, res, next) => isRead(req) ? next() : checkDemoAccess(req, res, next)
];

module.exports = {
    validateAuthRequest,
    checkAuth,
    checkRole,
    checkFlightAccess
}
