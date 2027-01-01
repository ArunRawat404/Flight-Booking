const crypto = require("crypto");
const { StatusCodes } = require("http-status-codes");

const { ServerConfig } = require("../config");
const { errorResponse } = require("../utils/common");
const AppError = require("../utils/errors/app_error");

// hashing gives both values the same length, which timingSafeEqual needs
function isSame(a, b) {
    const hash = (value) => crypto.createHash("sha256").update(value).digest();
    return crypto.timingSafeEqual(hash(a), hash(b));
}

// Only the gateway and our own services know this key, so a request without it did not come from them
function checkInternalToken(req, res, next) {
    const token = req.headers["x-internal-token"];
    const key = ServerConfig.INTERNAL_API_KEY;

    if (!token || !key || !isSame(token, key)) {
        return res.status(StatusCodes.UNAUTHORIZED)
            .json(errorResponse(
                new AppError("This request is allowed only through the api gateway", StatusCodes.UNAUTHORIZED)
            ));
    }
    return next();
}

// Gateway sends the id of the logged in user after checking the token
function setUser(req, res, next) {
    const id = Number(req.headers["x-user-id"]);
    if (!Number.isInteger(id) || id <= 0) {
        return res.status(StatusCodes.UNAUTHORIZED)
            .json(errorResponse(
                new AppError("Please sign in first", StatusCodes.UNAUTHORIZED)
            ));
    }
    req.user = { id: id };
    return next();
}

// The gateway adds the internal token to user requests also, but always together with the user id
function refuseUsers(req, res, next) {
    if (req.headers["x-user-id"]) {
        return res.status(StatusCodes.FORBIDDEN)
            .json(errorResponse(
                new AppError("This api is only for internal use", StatusCodes.FORBIDDEN)
            ));
    }
    return next();
}

module.exports = {
    refuseUsers,
    checkInternalToken,
    setUser
}
