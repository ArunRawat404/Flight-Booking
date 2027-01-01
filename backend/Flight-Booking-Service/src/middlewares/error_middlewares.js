const { StatusCodes } = require("http-status-codes");

const { Logger } = require("../config");
const { errorResponse } = require("../utils/common");
const AppError = require("../utils/errors/app_error");

// Express sends an HTML page for these two cases by default, but our clients expect JSON

function notFound(req, res) {
    return res.status(StatusCodes.NOT_FOUND)
        .json(errorResponse(new AppError(`${req.method} ${req.originalUrl.split("?")[0]} does not exist`, StatusCodes.NOT_FOUND)));
}

// Express finds out that this is an error handler from the 4 arguments, so keep next
function handleError(error, req, res, next) {
    if (res.headersSent) return next(error);

    if (error.type === "entity.parse.failed") {
        return res.status(StatusCodes.BAD_REQUEST)
            .json(errorResponse(new AppError("Request body is not valid JSON", StatusCodes.BAD_REQUEST)));
    }
    if (error.status >= 400 && error.status < 500) {
        return res.status(error.status)
            .json(errorResponse(new AppError(error.message, error.status)));
    }

    Logger.error(`${req.method} ${req.originalUrl} failed: ${error.stack}`);
    return res.status(StatusCodes.INTERNAL_SERVER_ERROR)
        .json(errorResponse(new AppError("Something went wrong", StatusCodes.INTERNAL_SERVER_ERROR)));
}

module.exports = {
    notFound,
    handleError
}
