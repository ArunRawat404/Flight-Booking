const { successResponse, errorResponse } = require("./response_factory");

module.exports = {
    // Per-request envelope factories — use these. Every call returns a fresh object.
    successResponse,
    errorResponse,

    Enums: require("./enums"),
    Auth: require("./auth")
}
