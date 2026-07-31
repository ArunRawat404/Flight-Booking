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

function validateCreateRequest(req, res, next) {
    if (!req.body?.name) {
        return rejectRequest(
            res,
            "Something went wrong while creating city",
            "City not found in the incoming request in correct form"
        );
    }
    next();
};

function validateUpdateRequest(req, res, next) {
    if (!req.body?.name) {
        return rejectRequest(
            res,
            "Something went wrong while updating city",
            "Name not given for updating"
        );
    }
    next();
};

module.exports = {
    validateCreateRequest,
    validateUpdateRequest
}
