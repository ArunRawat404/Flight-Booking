const crypto = require("crypto");
const { StatusCodes } = require("http-status-codes");

const { errorResponse } = require("../utils/common");
const AppError = require("../utils/errors/app_error");
const { ServerConfig } = require("../config");

const INTERNAL_FAILURE_MESSAGE = "Something went wrong while authenticating the internal caller";

/** Every rejection returns this same explanation, so nothing is distinguishable. */
const REJECTION_EXPLANATION =
    "The internal API token is missing or invalid: send it in the 'x-internal-token' header";

const INTERNAL_TOKEN_HEADER = "x-internal-token";

/** A blank value is as good as absent: an empty shared secret is no secret. */
function isBlank(value) {
    return value === undefined || value === null || String(value).trim() === "";
}

/** Fixed-width digest, so the comparison below is constant-time for any input. */
function digest(value) {
    return crypto.createHash("sha256").update(String(value), "utf8").digest();
}

function secretsMatch(presented, configured) {
    return crypto.timingSafeEqual(digest(presented), digest(configured));
}

function reject(res) {
    return res.status(StatusCodes.UNAUTHORIZED)
        .json(errorResponse(
            new AppError(REJECTION_EXPLANATION, StatusCodes.UNAUTHORIZED),
            INTERNAL_FAILURE_MESSAGE
        ));
}

function checkInternalToken(req, res, next) {
    const configured = ServerConfig.INTERNAL_API_KEY;

    if (isBlank(configured)) {
        console.error(
            "[internal-auth] INTERNAL_API_KEY is not configured: refusing every internal request"
        );
        return reject(res);
    }

    const presented = req.headers?.[INTERNAL_TOKEN_HEADER];
    if (isBlank(presented)) {
        return reject(res);
    }

    // A repeated header arrives as an array; only a single string value can match.
    if (typeof presented !== "string") {
        return reject(res);
    }

    if (!secretsMatch(presented, configured)) {
        return reject(res);
    }

    return next();
}

module.exports = {
    checkInternalToken,
    INTERNAL_TOKEN_HEADER
};
