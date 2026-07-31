// Controllers interact with the service and structure the output response

const { StatusCodes } = require("http-status-codes");

const { AirplaneService } = require("../services");

const { successResponse, errorResponse } = require("../utils/common");

function statusFor(error) {
    return error?.statusCode ?? StatusCodes.INTERNAL_SERVER_ERROR;
}

async function createAirplane(req, res) {
    try {
        const airplane = await AirplaneService.createAirplane({
            modelNumber: req.body.modelNumber,
            capacity: req.body.capacity
        });
        return res.status(StatusCodes.CREATED)
            .json(successResponse(airplane, "Successfully created the airplane"));
    } catch (error) {
        return res.status(statusFor(error))
            .json(errorResponse(error, "Something went wrong while creating the airplane"));
    }
}

async function getAirplanes(req, res) {
    try {
        const response = await AirplaneService.getAirplanes();
        return res.status(StatusCodes.OK)
            .json(successResponse(response, "Successfully fetched the airplanes"));
    } catch (error) {
        return res.status(statusFor(error))
            .json(errorResponse(error, "Something went wrong while fetching the airplanes"));
    }
}

async function getAirplane(req, res) {
    try {
        // The req.params property is an object containing properties mapped to the named route “parameters”. For example, if you have the route /airplanes/:id, then the “id” property is available as req.params.id. 
        const response = await AirplaneService.getAirplane(req.params.id);
        return res.status(StatusCodes.OK)
            .json(successResponse(response, "Successfully fetched the airplane"));
    } catch (error) {
        return res.status(statusFor(error))
            .json(errorResponse(error, "Something went wrong while fetching the airplane"));
    }
}

async function destroyAirplane(req, res) {
    try {
        const response = await AirplaneService.destroyAirplane(req.params.id);
        return res.status(StatusCodes.OK)
            .json(successResponse(response, "Successfully deleted the airplane"));
    } catch (error) {
        return res.status(statusFor(error))
            .json(errorResponse(error, "Something went wrong while deleting the airplane"));
    }
}

async function updateAirplane(req, res) {
    try {
        const response = await AirplaneService.updateAirplane(req.body, req.params.id);
        return res.status(StatusCodes.OK)
            .json(successResponse(response, "Successfully updated the airplane"));
    } catch (error) {
        return res.status(statusFor(error))
            .json(errorResponse(error, "Something went wrong while updating the airplane"));
    }
}

module.exports = {
    createAirplane,
    getAirplanes,
    getAirplane,
    destroyAirplane,
    updateAirplane
}
