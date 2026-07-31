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

function normalizeError(error) {
    if (error === undefined || error === null) {
        return { explanation: ERROR_MESSAGE };
    }

    if (typeof error === "string") {
        return { explanation: error };
    }

    if (typeof error !== "object") {
        return { explanation: String(error) };
    }

    // Copy own enumerable properties so nothing is shared with the caller's error.
    const normalized = { ...error };

    const explanation = error.explanation !== undefined && error.explanation !== null
        ? error.explanation
        : error.message;
    normalized.explanation = explanation === undefined || explanation === null
        ? ERROR_MESSAGE
        : explanation;

    if (error.statusCode !== undefined && normalized.statusCode === undefined) {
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
