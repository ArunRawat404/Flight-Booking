const express = require("express");

const { InternalController } = require("../../controllers");
const { InternalAuthMiddleware } = require("../../middlewares");

const router = express.Router();

// Only for our own services, never for a request which comes from a user
router.use(InternalAuthMiddleware.checkService);

router.post("/demo-users/:id/flights", InternalController.addSampleFlight);

router.delete("/demo-users/:id/flights", InternalController.removeDemoFlights);

module.exports = router;
