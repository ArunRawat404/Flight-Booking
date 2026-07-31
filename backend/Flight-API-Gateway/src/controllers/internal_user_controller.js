const { StatusCodes } = require("http-status-codes");

const { UserService } = require("../services");
const { successResponse, errorResponse } = require("../utils/common");
const AppError = require("../utils/errors/app_error");

const LOOKUP_FAILURE_MESSAGE = "Something went wrong while looking up the user";

function statusFor(error) {
    return error?.statusCode ?? StatusCodes.INTERNAL_SERVER_ERROR;
}

function parseUserId(raw) {
    if (typeof raw !== "string" || raw.trim() === "") return null;
    const parsed = Number(raw);
    if (!Number.isInteger(parsed) || parsed <= 0) return null;
    return parsed;
}

async function getUserById(req, res) {
    const id = parseUserId(req.params?.id);
    if (id === null) {
        return res.status(StatusCodes.BAD_REQUEST)
            .json(errorResponse(
                new AppError(
                    "The user id in the path must be a positive integer",
                    StatusCodes.BAD_REQUEST
                ),
                LOOKUP_FAILURE_MESSAGE
            ));
    }

    try {
        // The service already projects to `{ id, email }` and throws a 404
        // AppError for an unknown id, so both contract halves come from there.
        const user = await UserService.getUserById(id);
        return res.status(StatusCodes.OK)
            .json(successResponse(user, "Successfully fetched the user"));
    } catch (error) {
        return res.status(statusFor(error))
            .json(errorResponse(error, LOOKUP_FAILURE_MESSAGE));
    }
}

module.exports = {
    getUserById
};
