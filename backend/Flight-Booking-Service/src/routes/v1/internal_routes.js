const express = require("express");

const { InternalController } = require("../../controllers");
const { BookingMiddlewares, InternalAuthMiddleware } = require("../../middlewares");

const router = express.Router();

// Only for our own services, never for a request which comes from a user
router.use(InternalAuthMiddleware.checkInternalToken, InternalAuthMiddleware.refuseUsers);

// POST /api/v1/internal/flights/:id/cancel-bookings
router.post("/flights/:id/cancel-bookings",
    BookingMiddlewares.validateId,
    InternalController.cancelBookingsOfFlight);

module.exports = router;
