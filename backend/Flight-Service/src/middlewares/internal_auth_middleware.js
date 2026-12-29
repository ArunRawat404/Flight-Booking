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

// Reading flights is public, changing anything is not
function protectWrites(req, res, next) {
    if (req.method === "GET" || req.method === "HEAD") return next();
    return checkInternalToken(req, res, next);
}

module.exports = {
    checkInternalToken,
    protectWrites
}
