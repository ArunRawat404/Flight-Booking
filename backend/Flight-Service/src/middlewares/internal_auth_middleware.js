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

function hasInternalToken(req) {
    const token = req.headers["x-internal-token"];
    const key = ServerConfig.INTERNAL_API_KEY;
    return Boolean(token && key && isSame(token, key));
}

// Only the gateway and our own services know this key, so a request without it did not come from them
function checkInternalToken(req, res, next) {
    if (!hasInternalToken(req)) {
        return res.status(StatusCodes.UNAUTHORIZED)
            .json(errorResponse(
                new AppError("This request is allowed only through the api gateway", StatusCodes.UNAUTHORIZED)
            ));
    }
    return next();
}

// Demo users see and change only their own flights, our services can see all of them
function setCaller(req, res, next) {
    const trusted = hasInternalToken(req);
    req.caller = {
        isService: trusted && req.headers["x-service-call"] === "true",
        demoUserId: trusted && req.headers["x-user-demo"] === "true" ? Number(req.headers["x-user-id"]) : null
    };
    return next();
}

function checkService(req, res, next) {
    if (!req.caller.isService) {
        return res.status(StatusCodes.FORBIDDEN)
            .json(errorResponse(
                new AppError("This api is only for internal use", StatusCodes.FORBIDDEN)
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
    setCaller,
    checkService,
    protectWrites
}
