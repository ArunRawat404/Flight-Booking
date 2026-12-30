const { StatusCodes } = require("http-status-codes");

const { CityRepository } = require("../repositories");

const AppError = require("../utils/errors/app_error");
const toAppError = require("../utils/helpers/database_error");

const cityRepository = new CityRepository();

async function createCity(data) {
    try {
        const city = await cityRepository.create(data);
        return city
    } catch (error) {
        throw toAppError(error, "Cannot create a new city object");
    }
}

async function getCities() {
    try {
        const cities = await cityRepository.getAll();
        return cities;
    } catch (error) {
        throw new AppError("Cannot fetch data of all the cities", StatusCodes.INTERNAL_SERVER_ERROR);
    }
}

async function destroyCity(id) {
    try {
        const response = await cityRepository.destroy(id);
        return response;
    } catch (error) {
        if (error.statusCode == StatusCodes.NOT_FOUND) {
            throw new AppError("The city you requested to delete is not present", error.statusCode);
        }
        throw new AppError("Cannot delete data of the city you requested", StatusCodes.INTERNAL_SERVER_ERROR);
    }
}

async function updateCity(id, data) {
    try {
        const response = await cityRepository.update(data, id);
        return response;
    } catch (error) {
        if (error.statusCode == StatusCodes.NOT_FOUND) {
            throw new AppError("The city you requested to update is not present", error.statusCode);
        }
        throw toAppError(error, "Cannot update the city data");
    }
}

module.exports = {
    createCity,
    getCities,
    destroyCity,
    updateCity
};
