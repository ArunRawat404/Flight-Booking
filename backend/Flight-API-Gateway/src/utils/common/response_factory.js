const SUCCESS_MESSAGE = "Successfully completed the request";
const ERROR_MESSAGE = "Something went wrong";

function successResponse(data, message) {
    return {
        success: true,
        message: message === undefined ? SUCCESS_MESSAGE : message,
        data: data === undefined ? {} : data,
        error: {}
    };
}

// Only the message and status go to the client. Copying the whole error can leak
// internal details, and some errors (like axios ones) cannot be converted to JSON.
function normalizeError(error) {
    if (typeof error === "string") {
        return { explanation: error };
    }

    const normalized = {
        explanation: error?.explanation ?? error?.message ?? ERROR_MESSAGE
    };
    if (error?.statusCode !== undefined) {
        normalized.statusCode = error.statusCode;
    }
    return normalized;
}

function errorResponse(error, message) {
    return {
        success: false,
        message: message === undefined ? ERROR_MESSAGE : message,
        data: {},
        error: normalizeError(error)
    };
}

module.exports = {
    successResponse,
    errorResponse,
    SUCCESS_MESSAGE,
    ERROR_MESSAGE
};
