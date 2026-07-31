const { StatusCodes } = require("http-status-codes");

const { CityService } = require("../services");

const { successResponse, errorResponse } = require("../utils/common");

function statusFor(error) {
    return error?.statusCode ?? StatusCodes.INTERNAL_SERVER_ERROR;
}

async function createCity(req, res) {
    try {
        const city = await CityService.createCity({
            name: req.body.name
        });
        return res.status(StatusCodes.CREATED)
            .json(successResponse(city, "Successfully created the city"));
    } catch (error) {
        return res.status(statusFor(error))
            .json(errorResponse(error, "Something went wrong while creating the city"));
    }
}

async function getCities(req, res) {
    try {
        const cities = await CityService.getCities();
        return res.status(StatusCodes.OK)
            .json(successResponse(cities));
    } catch (error) {
        return res.status(error.statusCode ?? StatusCodes.INTERNAL_SERVER_ERROR)
            .json(errorResponse(error));
    }
}

async function destroyCity(req, res) {
    try {
        const response = await CityService.destroyCity(req.params.id);
        return res.status(StatusCodes.OK)
            .json(successResponse(response, "Successfully deleted the city"));
    } catch (error) {
        return res.status(statusFor(error))
            .json(errorResponse(error, "Something went wrong while deleting the city"));
    }
}

async function updateCity(req, res) {
    try {
        const response = await CityService.updateCity(req.body, req.params.id);
        return res.status(StatusCodes.OK)
            .json(successResponse(response, "Successfully updated the city"));
    } catch (error) {
        return res.status(statusFor(error))
            .json(errorResponse(error, "Something went wrong while updating the city"));
    }
}

module.exports = {
    createCity,
    getCities,
    destroyCity,
    updateCity
}
