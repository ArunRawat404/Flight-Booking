const { StatusCodes } = require("http-status-codes");

const AppError = require("../errors/app_error");

// MySQL error number when other rows still point to the row we want to delete or change
const ROW_IS_REFERENCED = 1451;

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
            if (error.parent?.errno === ROW_IS_REFERENCED) {
                return new AppError("It is still used by a flight or airport, so it cannot be changed or deleted", StatusCodes.CONFLICT);
            }
            return new AppError(`${[].concat(error.fields).join(", ")} does not exist`, StatusCodes.BAD_REQUEST);
        default:
            return new AppError(message, StatusCodes.INTERNAL_SERVER_ERROR);
    }
}

module.exports = toAppError;
