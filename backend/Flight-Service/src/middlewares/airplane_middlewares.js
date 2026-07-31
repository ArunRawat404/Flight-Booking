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
    if (!req.body?.modelNumber) {
        return rejectRequest(
            res,
            "Something went wrong while creating airplane",
            "Model Number not found in the incoming request in correct form"
        );
    };
    // If user sends the Model Number properly without any fail then we will call the next middleware (i.e. the controller) using the next() function
    next();
};

function validateUpdateRequest(req, res, next) {
    // if no value will be given
    if (!(req.body?.modelNumber) && !(req.body?.capacity)) {
        return rejectRequest(
            res,
            "Something went wrong while updating airplane",
            "Model Number not given for updating"
        );
    };
    next();
};

module.exports = {
    validateCreateRequest,
    validateUpdateRequest
}
