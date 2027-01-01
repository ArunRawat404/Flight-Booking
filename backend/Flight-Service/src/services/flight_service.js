// Controllers pass the request to the service. Services use repositories to interact with the database.

const { StatusCodes } = require("http-status-codes");
const { Op } = require("sequelize");

const { FlightRepository, AirplaneRepository } = require("../repositories");
const AppError = require("../utils/errors/app_error");
const toAppError = require("../utils/helpers/database_error");

const BookingClientService = require("./booking_client_service");
const { Enums } = require("../utils/common");

const { SCHEDULED, CANCELLED } = Enums.FLIGHT_STATUS;

const flightRepository = new FlightRepository();
const airplaneRepository = new AirplaneRepository();

async function createFlight(data) {
    try {
        const airplane = await airplaneRepository.get(data.airplaneId);
        if (data.totalSeats > airplane.capacity) {
            throw new AppError(
                `This airplane has only ${airplane.capacity} seats`,
                StatusCodes.BAD_REQUEST
            );
        }

        const flight = await flightRepository.create(data);
        return flight;
    } catch (error) {
        if (error.statusCode == StatusCodes.NOT_FOUND) {
            throw new AppError("The airplane for this flight is not present", StatusCodes.BAD_REQUEST);
        }
        throw toAppError(error, "Cannot create a new flight object");
    }
}

function buildFlightFilters(query) {
    const safeQuery = (query && typeof query === "object") ? query : {};
    const customFilter = {};
    let sortFilter = [];

    if (isPresent(safeQuery.trips)) {
        const segments = String(safeQuery.trips).trim().split("-");
        if (segments.length === 2) {
            const [departureAirportId, arrivalAirportId] = segments;
            customFilter.departureAirportId = departureAirportId.trim().toUpperCase();
            customFilter.arrivalAirportId = arrivalAirportId.trim().toUpperCase();
        }
    }

    if (isPresent(safeQuery.price)) {
        const bounds = String(safeQuery.price).trim().split("-");
        if (bounds.length === 1 || bounds.length === 2) {
            const minPrice = Number(bounds[0]);
            const maxPrice = (bounds.length === 2) ? Number(bounds[1]) : minPrice;
            if (Number.isFinite(minPrice) && Number.isFinite(maxPrice)) {
                customFilter.price = {
                    [Op.between]: [minPrice, maxPrice]
                };
            }
        }
    }

    // travelers=<count>: `totalSeats` holds the REMAINING seats, so a flight
    // qualifies when it still has at least that many seats left.
    if (isPresent(safeQuery.travelers)) {
        const travelers = Number(String(safeQuery.travelers).trim());
        if (Number.isFinite(travelers)) {
            customFilter.totalSeats = {
                [Op.gte]: travelers
            };
        }
    }

    if (isPresent(safeQuery.tripDate)) {
        const dayBounds = calendarDayBounds(String(safeQuery.tripDate).trim());
        if (dayBounds) {
            customFilter.departureTime = {
                [Op.between]: dayBounds
            };
        }
    }

    if (isPresent(safeQuery.sort)) {
        const terms = String(safeQuery.sort).trim().split(",");
        sortFilter = terms
            .map((term) => term.trim())
            .filter((term) => term !== "")
            .map((term) => {
                const separatorIndex = term.lastIndexOf("_");
                if (separatorIndex <= 0 || separatorIndex === term.length - 1) return null;
                return [term.slice(0, separatorIndex), term.slice(separatorIndex + 1).toUpperCase()];
            })
            .filter((pair) => pair !== null);
    }

    // only the admin page asks for the cancelled ones also
    if (String(safeQuery.includeCancelled) !== "true") {
        customFilter.status = SCHEDULED;
    }

    return { customFilter, sortFilter };
}

function isPresent(value) {
    return value !== undefined && value !== null && String(value).trim() !== "";
}

/**
 * `YYYY-MM-DD` -> `[startOfDay, endOfDay]` as local-time Date objects, or
 * `null` when the input is not a real calendar date.
 */
function calendarDayBounds(rawDate) {
    const parts = rawDate.split("-");
    if (parts.length !== 3) return null;
    const [year, month, day] = parts.map(Number);
    if (!Number.isInteger(year) || !Number.isInteger(month) || !Number.isInteger(day)) return null;
    const startOfDay = new Date(year, month - 1, day, 0, 0, 0, 0);
    const isRealDate = startOfDay.getFullYear() === year
        && startOfDay.getMonth() === month - 1
        && startOfDay.getDate() === day;
    if (!isRealDate) return null;
    const endOfDay = new Date(year, month - 1, day, 23, 59, 59, 999);
    return [startOfDay, endOfDay];
}

async function getAllFlights(query) {
    const { customFilter, sortFilter } = buildFlightFilters(query);

    try {
        const flights = await flightRepository.getAllFlights(
            customFilter,
            sortFilter.length > 0 ? sortFilter : undefined
        );
        return flights;
    } catch (error) {
        throw new AppError("Cannot fetch data of all the flights", StatusCodes.INTERNAL_SERVER_ERROR);
    }
}

async function getFlight(id) {
    try {
        const flight = await flightRepository.getFlightWithAssociations(id);
        return flight;
    } catch (error) {
        if (error.statusCode == StatusCodes.NOT_FOUND) {
            throw new AppError("The flight you requested is not present", error.statusCode);
        }
        throw new AppError("Cannot fetch data of the flight", StatusCodes.INTERNAL_SERVER_ERROR);
    }
}

async function getUpcomingFlight(id) {
    const flight = await flightRepository.getFlightWithAssociations(id);
    if (new Date(flight.departureTime) <= new Date()) {
        throw new AppError("This flight has already left", StatusCodes.BAD_REQUEST);
    }
    return flight;
}

// People who already booked keep the price they paid. To change the time or route, cancel the flight and add a new one
async function updateFlight(id, data) {
    try {
        const flight = await getUpcomingFlight(id);
        if (flight.status == CANCELLED) {
            throw new AppError("This flight is cancelled", StatusCodes.CONFLICT);
        }
        if (data.price !== undefined) flight.price = data.price;
        if (data.boardingGate !== undefined) flight.boardingGate = data.boardingGate;
        await flight.save();
        return flight;
    } catch (error) {
        throw toAppError(error, "Cannot update the flight data");
    }
}

async function cancelFlight(id) {
    try {
        const flight = await getUpcomingFlight(id);
        // First stop new bookings, then cancel the old ones. Calling it again is fine,
        // it finishes the bookings which could not be cancelled the first time
        flight.status = CANCELLED;
        await flight.save();

        const cancelledBookings = await BookingClientService.cancelBookingsOfFlight(flight.id);
        return { ...flight.toJSON(), cancelledBookings };
    } catch (error) {
        throw toAppError(error, "Cannot cancel the flight");
    }
}

async function updateSeats(data) {
    try {
        // `await` inside the try block: without it a repository rejection
        // escaped this catch as an unhandled promise rejection.
        const response = await flightRepository.updateRemainingSeats(
            data.flightId,
            data.seats,
            data.dec
        );
        return response;
    } catch (error) {
        if (error instanceof AppError) {
            throw error;
        }
        throw new AppError("Cannot update data of the flight", StatusCodes.INTERNAL_SERVER_ERROR);
    }
}

module.exports = {
    createFlight,
    getAllFlights,
    getFlight,
    updateFlight,
    cancelFlight,
    updateSeats,
    buildFlightFilters
}
