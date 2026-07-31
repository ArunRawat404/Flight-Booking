const { StatusCodes } = require("http-status-codes");

const { errorResponse } = require("../utils/common");
const AppError = require("../utils/errors/app_error");

function rejectRequest(res, message, explanation) {
    return res.status(StatusCodes.BAD_REQUEST)
        .json(errorResponse(
            new AppError([explanation], StatusCodes.BAD_REQUEST),
            message
        ));
}

const CREATE_FAILURE_MESSAGE = "Something went wrong while creating airport";

function validateCreateRequest(req, res, next) {
    if (!req.body?.name) {
        return rejectRequest(
            res,
            CREATE_FAILURE_MESSAGE,
            "Name not found in the incoming request in correct form"
        );
    };
    if (!req.body?.code) {
        return rejectRequest(
            res,
            CREATE_FAILURE_MESSAGE,
            "Airport Code not found in the incoming request in correct form"
        );
    };
    if (!req.body?.cityId) {
        return rejectRequest(
            res,
            CREATE_FAILURE_MESSAGE,
            "City Id not found in the incoming request in correct form"
        );
    };
    next();
};

function validateUpdateRequest(req, res, next) {
    // if no value will be given
    if (!(req.body?.name) && !(req.body?.code) && !(req.body?.cityId)) {
        return rejectRequest(
            res,
            "Something went wrong while updating airport",
            "Data not given for updating"
        );
    }
    next();
};

module.exports = {
    validateCreateRequest,
    validateUpdateRequest
}
