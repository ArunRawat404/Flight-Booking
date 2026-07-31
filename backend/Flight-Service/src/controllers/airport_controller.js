// Controllers interact with the service and structure the output response

const { StatusCodes } = require("http-status-codes");

const { AirportService } = require("../services");

const { successResponse, errorResponse } = require("../utils/common");

function statusFor(error) {
    return error?.statusCode ?? StatusCodes.INTERNAL_SERVER_ERROR;
}

async function createAirport(req, res) {
    try {
        const airport = await AirportService.createAirport({
            name: req.body.name,
            code: req.body.code,
            address: req.body.address,
            cityId: req.body.cityId
        });
        return res.status(StatusCodes.CREATED)
            .json(successResponse(airport, "Successfully created the airport"));
    } catch (error) {
        return res.status(statusFor(error))
            .json(errorResponse(error, "Something went wrong while creating the airport"));
    }
}

async function getAirports(req, res) {
    try {
        const response = await AirportService.getAirports();
        return res.status(StatusCodes.OK)
            .json(successResponse(response, "Successfully fetched the airports"));
    } catch (error) {
        return res.status(statusFor(error))
            .json(errorResponse(error, "Something went wrong while fetching the airports"));
    }
}

async function getAirport(req, res) {
    try {
        const response = await AirportService.getAirport(req.params.id);
        return res.status(StatusCodes.OK)
            .json(successResponse(response, "Successfully fetched the airport"));
    } catch (error) {
        return res.status(statusFor(error))
            .json(errorResponse(error, "Something went wrong while fetching the airport"));
    }
}

async function destroyAirport(req, res) {
    try {
        const response = await AirportService.destroyAirport(req.params.id);
        return res.status(StatusCodes.OK)
            .json(successResponse(response, "Successfully deleted the airport"));
    } catch (error) {
        return res.status(statusFor(error))
            .json(errorResponse(error, "Something went wrong while deleting the airport"));
    }
}

async function updateAirport(req, res) {
    try {
        const response = await AirportService.updateAirport(req.body, req.params.id);
        return res.status(StatusCodes.OK)
            .json(successResponse(response, "Successfully updated the airport"));
    } catch (error) {
        return res.status(statusFor(error))
            .json(errorResponse(error, "Something went wrong while updating the airport"));
    }
}

module.exports = {
    createAirport,
    getAirports,
    getAirport,
    destroyAirport,
    updateAirport
}
