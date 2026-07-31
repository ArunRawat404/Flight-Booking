const { StatusCodes } = require("http-status-codes");

const { errorResponse } = require("../utils/common");
const AppError = require("../utils/errors/app_error");
const { UserService } = require("../services");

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
        const userId = await UserService.isAuthenticated(req.headers["x-access-token"]);
        if (!userId) {
            return res.status(StatusCodes.UNAUTHORIZED)
                .json(errorResponse(
                    new AppError(
                        "The access token is invalid: it identifies no existing user",
                        StatusCodes.UNAUTHORIZED
                    ),
                    AUTH_FAILURE_MESSAGE
                ));
        }
        // setting user id in request object
        req.user = userId;
        return next();
    } catch (error) {
        return res.status(statusForAuthFailure(error))
            .json(errorResponse(
                new AppError(explainAuthFailure(error), statusForAuthFailure(error)),
                AUTH_FAILURE_MESSAGE
            ));
    }
}

async function isAdmin(req, res, next) {
    try {
        const allowed = await UserService.isAdmin(req.user);
        if (!allowed) {
            return res.status(StatusCodes.UNAUTHORIZED)
                .json(errorResponse(
                    new AppError(
                        "User is not authorized for this action: the 'admin' role is required",
                        StatusCodes.UNAUTHORIZED
                    ),
                    "Something went wrong while authorizing user"
                ));
        }
        return next();
    } catch (error) {
        const status = error?.statusCode ?? StatusCodes.INTERNAL_SERVER_ERROR;
        return res.status(status)
            .json(errorResponse(error, "Something went wrong while authorizing user"));
    }
}

module.exports = {
    validateAuthRequest,
    checkAuth,
    isAdmin
}
