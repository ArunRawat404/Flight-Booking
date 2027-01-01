// Controllers interact with the service and structure the output response

const { StatusCodes } = require("http-status-codes");

const { FlightService } = require("../services");

const { successResponse, errorResponse } = require("../utils/common");

function statusFor(error) {
    return error?.statusCode ?? StatusCodes.INTERNAL_SERVER_ERROR;
}

async function createFlight(req, res) {
    try {
        const flight = await FlightService.createFlight({
            flightNumber: req.body.flightNumber,
            airplaneId: req.body.airplaneId,
            departureAirportId: req.body.departureAirportId,
            arrivalAirportId: req.body.arrivalAirportId,
            arrivalTime: req.body.arrivalTime,
            departureTime: req.body.departureTime,
            price: req.body.price,
            boardingGate: req.body.boardingGate,
            totalSeats: req.body.totalSeats,
        }, req.caller);
        return res.status(StatusCodes.CREATED)
            .json(successResponse(flight, "Successfully created the flight"));
    } catch (error) {
        return res.status(statusFor(error))
            .json(errorResponse(error, "Something went wrong while creating the flight"));
    }
}

async function getAllFlights(req, res) {
    try {
        const flights = await FlightService.getAllFlights(req.query, req.caller);
        return res.status(StatusCodes.OK)
            .json(successResponse(flights, "Successfully fetched the flights"));
    } catch (error) {
        return res.status(statusFor(error))
            .json(errorResponse(error, "Something went wrong while fetching the flights"));
    }
}

async function getFlight(req, res) {
    try {
        const flight = await FlightService.getFlight(req.params.id, req.caller);
        return res.status(StatusCodes.OK)
            .json(successResponse(flight, "Successfully fetched the flight"));
    } catch (error) {
        return res.status(statusFor(error))
            .json(errorResponse(error, "Something went wrong while fetching the flight"));
    }
}

async function updateSeats(req, res) {
    try {
        const response = await FlightService.updateSeats({
            flightId: req.params.id,
            seats: req.body.seats,
            dec: req.body.dec
        });
        return res.status(StatusCodes.OK)
            .json(successResponse(response, "Successfully updated the seats"));
    } catch (error) {
        return res.status(statusFor(error))
            .json(errorResponse(error, "Something went wrong while updating the seats"));
    }
}

async function updateFlight(req, res) {
    try {
        const flight = await FlightService.updateFlight(req.params.id, {
            price: req.body.price,
            boardingGate: req.body.boardingGate
        }, req.caller);
        return res.status(StatusCodes.OK)
            .json(successResponse(flight, "Successfully updated the flight"));
    } catch (error) {
        return res.status(statusFor(error))
            .json(errorResponse(error, "Something went wrong while updating the flight"));
    }
}

async function cancelFlight(req, res) {
    try {
        const flight = await FlightService.cancelFlight(req.params.id, req.caller);
        return res.status(StatusCodes.OK)
            .json(successResponse(flight, "Successfully cancelled the flight"));
    } catch (error) {
        return res.status(statusFor(error))
            .json(errorResponse(error, "Something went wrong while cancelling the flight"));
    }
}

module.exports = {
    updateFlight,
    cancelFlight,
    createFlight,
    getAllFlights,
    getFlight,
    updateSeats
}
