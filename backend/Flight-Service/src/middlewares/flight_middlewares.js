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

function validateCreateRequest(req, res, next) {
    const body = req.body || {};

    for (const [field, explanation] of REQUIRED_CREATE_FIELDS) {
        if (!body[field]) {
            return rejectRequest(res, CREATE_FAILURE_MESSAGE, explanation);
        }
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
    validateUpdateSeatsRequest
}
