const express = require("express");

const { BookingController } = require("../../controllers");
const { BookingMiddlewares, InternalAuthMiddleware } = require("../../middlewares");

const router = express.Router();

router.use(InternalAuthMiddleware.checkInternalToken);

router.get("/",
    BookingMiddlewares.validateGetBookingsRequest,
    BookingController.getBookings);

// POST /api/v1/bookings
router.post("/",
    BookingMiddlewares.validateCreateBookingRequest,
    BookingController.createBooking);

// POST /api/v1/bookings/payments
router.post("/payments",
    BookingMiddlewares.validatePaymentRequest,
    BookingController.makePayment);

module.exports = router;
