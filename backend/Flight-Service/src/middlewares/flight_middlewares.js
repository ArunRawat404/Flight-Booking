const { StatusCodes } = require("http-status-codes");

const { errorResponse } = require("../utils/common");
const AppError = require("../utils/errors/app_error");
const compareTime = require("../utils/helpers/datetime_helper")

function rejectRequest(res, message, explanation) {
    return res.status(StatusCodes.BAD_REQUEST)
        .json(errorResponse(
            new AppError([explanation], StatusCodes.BAD_REQUEST),
            message
        ));
}

const CREATE_FAILURE_MESSAGE = "Something went wrong while creating flight";

/**
 * Required create fields, checked in declaration order so the first missing one
 * is the one reported.
 */
const REQUIRED_CREATE_FIELDS = [
    ["flightNumber", "Flight Number not found in the incoming request in correct form"],
    ["airplaneId", "Airplane Id not found in the incoming request in correct form"],
    ["departureAirportId", "Departure Airport Id not found in the incoming request in correct form"],
    ["arrivalAirportId", "Arrival Airport Id not found in the incoming request in correct form"],
    ["arrivalTime", "Arrival Time not found in the incoming request in correct form"],
    ["departureTime", "Departure Time not found in the incoming request in correct form"],
    ["price", "Price not found in the incoming request in correct form"],
    ["totalSeats", "Total Seats not found in the incoming request in correct form"]
];

function isPositiveInteger(value) {
    return Number.isInteger(Number(value)) && Number(value) > 0;
}

function isValidDate(value) {
    return !Number.isNaN(new Date(value).getTime());
}

function validateCreateRequest(req, res, next) {
    const body = req.body || {};

    for (const [field, explanation] of REQUIRED_CREATE_FIELDS) {
        if (!body[field]) {
            return rejectRequest(res, CREATE_FAILURE_MESSAGE, explanation);
        }
    }

    if (!isPositiveInteger(body.price)) {
        return rejectRequest(res, CREATE_FAILURE_MESSAGE, "Price should be a whole number greater than 0");
    }
    if (!isPositiveInteger(body.totalSeats)) {
        return rejectRequest(res, CREATE_FAILURE_MESSAGE, "Total seats should be a whole number greater than 0");
    }
    if (String(body.departureAirportId).toUpperCase() === String(body.arrivalAirportId).toUpperCase()) {
        return rejectRequest(res, CREATE_FAILURE_MESSAGE, "Departure and arrival airport cannot be the same");
    }
    if (!isValidDate(body.departureTime) || !isValidDate(body.arrivalTime)) {
        return rejectRequest(res, CREATE_FAILURE_MESSAGE, "Departure and arrival time should be valid dates");
    }
    if (compareTime(new Date(), body.departureTime)) {
        return rejectRequest(res, CREATE_FAILURE_MESSAGE, "Departure time should be in the future");
    }

    // Checking if departure time is earlier than arrival time
    if (compareTime(body.departureTime, body.arrivalTime)) {
        return rejectRequest(
            res,
            CREATE_FAILURE_MESSAGE,
            "Departure time cannot be later than arrival time"
        );
    };
    next();
};

function validateUpdateRequest(req, res, next) {
    const { price, boardingGate } = req.body || {};
    const message = "Something went wrong while updating flight";

    if (price === undefined && boardingGate === undefined) {
        return rejectRequest(res, message, "Send a new price or boarding gate");
    }
    if (price !== undefined && !isPositiveInteger(price)) {
        return rejectRequest(res, message, "Price should be a whole number greater than 0");
    }
    if (boardingGate !== undefined && (typeof boardingGate !== "string" || boardingGate.length > 10)) {
        return rejectRequest(res, message, "Boarding gate should be a text of up to 10 characters");
    }
    next();
}

function validateUpdateSeatsRequest(req, res, next) {
    if (!req.body?.seats) {
        return rejectRequest(
            res,
            "Something went wrong while updating flight",
            "Seats not found in the incoming request in correct form"
        );
    };
    next();
}

module.exports = {
    validateCreateRequest,
    validateUpdateRequest,
    validateUpdateSeatsRequest
}
