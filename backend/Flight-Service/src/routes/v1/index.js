const express = require("express");

const { HealthController, InfoController } = require("../../controllers");
const { InternalAuthMiddleware } = require("../../middlewares");

const airplaneRoutes = require("./airplane_routes");
const cityRoutes = require("./city_routes");
const airportRoutes = require("./airport_routes");
const flightRoutes = require("./flight_routes");
const internalRoutes = require("./internal_routes");

const router = express.Router();

router.get("/health", HealthController.health);

router.use(InternalAuthMiddleware.setCaller);

router.use(InternalAuthMiddleware.protectWrites);

router.use("/internal", internalRoutes);

router.use("/airplanes", airplaneRoutes);

router.use("/cities", cityRoutes);

router.use("/airports", airportRoutes);

router.use("/flights", flightRoutes);

// /api/v1/info
router.get("/info", InfoController.info);

module.exports = router;
