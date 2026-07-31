const express = require("express");

const { HealthController, InfoController } = require("../../controllers");
const { AuthRequestMiddlewares } = require("../../middlewares")
const userRoutes = require("./user_routes")
const internalRoutes = require("./internal_routes")

const router = express.Router();

router.get("/health", HealthController.health);

// /api/v1/info — stays behind checkAuth; its authenticated contract is unchanged.
router.get("/info",
    AuthRequestMiddlewares.checkAuth,
    InfoController.info);

// /api/v1/user
router.use("/user", userRoutes);

router.use("/internal", internalRoutes);

module.exports = router;
