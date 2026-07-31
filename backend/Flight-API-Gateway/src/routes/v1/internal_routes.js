const express = require("express");

const { InternalUserController } = require("../../controllers");
const { InternalAuthMiddleware } = require("../../middlewares");

const router = express.Router();

router.use(InternalAuthMiddleware.checkInternalToken);

// GET /api/v1/internal/users/:id → { id, email }
router.get("/users/:id", InternalUserController.getUserById);

module.exports = router;
