const { StatusCodes } = require("http-status-codes");

const { successResponse } = require("../utils/common");

function health(req, res) {
    return res.status(StatusCodes.OK).json(
        successResponse(
            {
                service: "flight-service",
                uptime: process.uptime(),
                timestamp: new Date().toISOString()
            },
            "Flight service is healthy"
        )
    );
}

module.exports = {
    health
};
