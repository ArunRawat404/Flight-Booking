const { StatusCodes } = require("http-status-codes");

const { successResponse } = require("../utils/common");

function health(req, res) {
    return res.status(StatusCodes.OK).json(
        successResponse(
            {
                service: "booking-service",
                uptime: process.uptime(),
                timestamp: new Date().toISOString()
            },
            "Booking service is healthy"
        )
    );
}

module.exports = {
    health
};
