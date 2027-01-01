const { StatusCodes } = require("http-status-codes");

const { FlightService } = require("../services");
const { successResponse, errorResponse } = require("../utils/common");

async function addSampleFlight(req, res) {
    try {
        const flight = await FlightService.addSampleFlight(Number(req.params.id));
        return res.status(StatusCodes.CREATED).json(successResponse(flight));
    } catch (error) {
        return res.status(error.statusCode ?? StatusCodes.INTERNAL_SERVER_ERROR).json(errorResponse(error));
    }
}

async function removeDemoFlights(req, res) {
    try {
        const removed = await FlightService.removeDemoFlights(Number(req.params.id));
        return res.status(StatusCodes.OK).json(successResponse({ removed }));
    } catch (error) {
        return res.status(error.statusCode ?? StatusCodes.INTERNAL_SERVER_ERROR).json(errorResponse(error));
    }
}

module.exports = {
    addSampleFlight,
    removeDemoFlights
}
