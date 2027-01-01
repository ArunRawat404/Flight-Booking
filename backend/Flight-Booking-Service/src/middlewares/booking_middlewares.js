const { StatusCodes } = require("http-status-codes");

const { errorResponse } = require("../utils/common");
const AppError = require("../utils/errors/app_error");

function reject(res, message, explanation) {
    return res.status(StatusCodes.BAD_REQUEST)
        .json(errorResponse(
            new AppError([explanation], StatusCodes.BAD_REQUEST),
            message
        ));
}

/** A positive integer, accepting the numeric strings that arrive over HTTP. */
function isPositiveInteger(value) {
    if (value === undefined || value === null || String(value).trim() === "") return false;
    const parsed = Number(value);
    return Number.isInteger(parsed) && parsed > 0;
}

const MAX_SEATS_PER_BOOKING = 9;
const CREATE_FAILURE_MESSAGE = "Something went wrong while creating the booking";

const REQUIRED_CREATE_FIELDS = [
    ["flightId", "flightId must be a positive integer"],
    ["noOfSeats", "noOfSeats must be a positive integer"]
];

function validateCreateBookingRequest(req, res, next) {
    const body = req.body || {};

    for (const [field, explanation] of REQUIRED_CREATE_FIELDS) {
        if (!isPositiveInteger(body[field])) {
            return reject(res, CREATE_FAILURE_MESSAGE, explanation);
        }
    }
    if (Number(body.noOfSeats) > MAX_SEATS_PER_BOOKING) {
        return reject(res, CREATE_FAILURE_MESSAGE, `You can book up to ${MAX_SEATS_PER_BOOKING} seats at once`);
    }
    return next();
}

const MAX_KEY_LENGTH = 100;
const PAYMENT_FAILURE_MESSAGE = "Something went wrong while making the payment";

function validatePaymentRequest(req, res, next) {
    const body = req.body || {};
    const idempotencyKey = req.headers["x-idempotency-key"]?.trim();

    if (!idempotencyKey || idempotencyKey.length > MAX_KEY_LENGTH) {
        return reject(
            res,
            PAYMENT_FAILURE_MESSAGE,
            `Send a new 'x-idempotency-key' header for every payment, up to ${MAX_KEY_LENGTH} characters`
        );
    }

    if (!isPositiveInteger(body.bookingId)) {
        return reject(res, PAYMENT_FAILURE_MESSAGE, "bookingId must be a positive integer");
    }
    // totalCost may legitimately be 0 for a free fare, so it is checked as a
    // non-negative number rather than a positive integer.
    const totalCost = Number(body.totalCost);
    if (body.totalCost === undefined || body.totalCost === null || !Number.isFinite(totalCost) || totalCost < 0) {
        return reject(res, PAYMENT_FAILURE_MESSAGE, "totalCost must be a non-negative number");
    }
    return next();
}

function validateId(req, res, next) {
    if (!isPositiveInteger(req.params.id)) {
        return reject(res, "Something went wrong", "The id in the url must be a positive integer");
    }
    return next();
}

module.exports = {
    validateId,
    validateCreateBookingRequest,
    validatePaymentRequest
}
