const { StatusCodes } = require("http-status-codes");

const { errorResponse } = require("../utils/common");
const AppError = require("../utils/errors/app_error");

const SORTABLE_FIELDS = ["price", "departureTime", "arrivalTime", "totalSeats"];
const SORT_DIRECTIONS = ["ASC", "DESC"];

const AIRPORT_CODE_PATTERN = /^[A-Z0-9]{2,4}$/;

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const INTEGER_PATTERN = /^\d+$/;
const NUMBER_PATTERN = /^\d+(\.\d+)?$/;

function rejectQueryParam(res, parameterName, reason) {
    return res.status(StatusCodes.BAD_REQUEST)
        .json(errorResponse(
            new AppError(
                [`Invalid query parameter '${parameterName}': ${reason}`],
                StatusCodes.BAD_REQUEST
            ),
            "Something went wrong while fetching flights"
        ));
}

function isPresent(value) {
    return value !== undefined && value !== null && String(value).trim() !== "";
}

/**
 * `trips` = `<departureAirportCode>-<arrivalAirportCode>`
 */
function checkTrips(value) {
    const segments = String(value).trim().split("-");
    if (segments.length !== 2) {
        return "expected the format '<departureAirportCode>-<arrivalAirportCode>', for example 'DEL-BOM'";
    }
    const [departure, arrival] = segments;
    if (!AIRPORT_CODE_PATTERN.test(departure.toUpperCase())) {
        return `'${departure}' is not a valid departure airport code`;
    }
    if (!AIRPORT_CODE_PATTERN.test(arrival.toUpperCase())) {
        return `'${arrival}' is not a valid arrival airport code`;
    }
    return null;
}

/**
 * `price` = `<min>` (used as both bounds) or `<min>-<max>` with min <= max.
 */
function checkPrice(value) {
    const segments = String(value).trim().split("-");
    if (segments.length > 2) {
        return "expected the format '<min>' or '<min>-<max>' with non-negative numeric bounds";
    }
    for (const bound of segments) {
        if (!NUMBER_PATTERN.test(bound)) {
            return `'${bound}' is not a non-negative number`;
        }
    }
    if (segments.length === 2 && Number(segments[0]) > Number(segments[1])) {
        return `minimum ${segments[0]} cannot be greater than maximum ${segments[1]}`;
    }
    return null;
}

/**
 * `travelers` = positive integer.
 */
function checkTravelers(value) {
    const raw = String(value).trim();
    if (!INTEGER_PATTERN.test(raw) || Number(raw) < 1) {
        return `'${raw}' is not a positive integer`;
    }
    return null;
}

/**
 * `tripDate` = `YYYY-MM-DD`, and a real calendar date (2025-02-30 is rejected).
 */
function checkTripDate(value) {
    const raw = String(value).trim();
    if (!DATE_PATTERN.test(raw)) {
        return `'${raw}' does not match the format 'YYYY-MM-DD'`;
    }
    const [year, month, day] = raw.split("-").map(Number);
    const date = new Date(Date.UTC(year, month - 1, day));
    const isRealDate = date.getUTCFullYear() === year
        && date.getUTCMonth() === month - 1
        && date.getUTCDate() === day;
    if (!isRealDate) {
        return `'${raw}' is not a valid calendar date`;
    }
    return null;
}

/**
 * `sort` = comma-separated list of `<field>_<ASC|DESC>` terms.
 */
function checkSort(value) {
    const terms = String(value).trim().split(",");
    for (const term of terms) {
        const trimmedTerm = term.trim();
        if (trimmedTerm === "") {
            return "contains an empty sort term";
        }
        const separatorIndex = trimmedTerm.lastIndexOf("_");
        if (separatorIndex <= 0 || separatorIndex === trimmedTerm.length - 1) {
            return `'${trimmedTerm}' does not match the format '<field>_<ASC|DESC>'`;
        }
        const field = trimmedTerm.slice(0, separatorIndex);
        const direction = trimmedTerm.slice(separatorIndex + 1);
        if (!SORTABLE_FIELDS.includes(field)) {
            return `'${field}' is not a sortable field, expected one of ${SORTABLE_FIELDS.join(", ")}`;
        }
        if (!SORT_DIRECTIONS.includes(direction)) {
            return `'${direction}' is not a valid sort direction, expected ASC or DESC`;
        }
    }
    return null;
}

const QUERY_CHECKS = [
    ["trips", checkTrips],
    ["price", checkPrice],
    ["travelers", checkTravelers],
    ["tripDate", checkTripDate],
    ["sort", checkSort]
];

function validateGetAllFlightsQuery(req, res, next) {
    const query = req.query || {};
    for (const [parameterName, check] of QUERY_CHECKS) {
        const value = query[parameterName];
        if (!isPresent(value)) continue;
        if (typeof value !== "string" && typeof value !== "number") {
            return rejectQueryParam(res, parameterName, "expected a single value");
        }
        const reason = check(value);
        if (reason) {
            return rejectQueryParam(res, parameterName, reason);
        }
    }
    next();
}

module.exports = {
    validateGetAllFlightsQuery
}
