const express = require("express");

const { HealthController, InfoController } = require("../../controllers")
const bookingRoutes = require("./booking_routes");

const router = express.Router();

router.get("/health", HealthController.health);

// /api/v1/info
router.get("/info", InfoController.info);

router.use("/bookings", bookingRoutes);

module.exports = router;
