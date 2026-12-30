const { StatusCodes } = require("http-status-codes");

const AppError = require("../errors/app_error");

/**
 * Converts a database error into a message and status the client can understand.
 * message is used only when we don't know what went wrong.
 */
function toAppError(error, message) {
    if (error instanceof AppError) return error;

    switch (error.name) {
        case "SequelizeValidationError":
            return new AppError(error.errors.map((err) => err.message), StatusCodes.BAD_REQUEST);
        case "SequelizeUniqueConstraintError":
            return new AppError(error.errors.map((err) => `${err.path} ${err.value} already exists`), StatusCodes.CONFLICT);
        case "SequelizeForeignKeyConstraintError":
            return new AppError(`${[].concat(error.fields).join(", ")} does not exist`, StatusCodes.BAD_REQUEST);
        default:
            return new AppError(message, StatusCodes.INTERNAL_SERVER_ERROR);
    }
}

module.exports = toAppError;
