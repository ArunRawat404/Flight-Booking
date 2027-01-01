const express = require("express");
const rateLimit = require("express-rate-limit");
const { StatusCodes } = require("http-status-codes");

const { UserController } = require("../../controllers");
const { AuthRequestMiddlewares } = require("../../middlewares");
const { Enums, errorResponse } = require("../../utils/common");
const { ServerConfig } = require("../../config");

const router = express.Router();

router.post("/signup",
    AuthRequestMiddlewares.validateAuthRequest,
    UserController.signup);

router.post("/signin",
    AuthRequestMiddlewares.validateAuthRequest,
    UserController.signin);

// each demo adds some rows in all services, so limit it more than other apis
router.post("/demo",
    rateLimit({
        windowMs: 60 * 60 * 1000,
        max: ServerConfig.DEMO_MAX_PER_HOUR,
        handler: (req, res) => res.status(StatusCodes.TOO_MANY_REQUESTS).json(errorResponse({
            explanation: "Too many demos were started from your network. Please try again after some time",
            statusCode: StatusCodes.TOO_MANY_REQUESTS
        }))
    }),
    UserController.startDemo);

router.post("/role",
    AuthRequestMiddlewares.checkAuth,
    AuthRequestMiddlewares.checkRole(Enums.USER_ROLES_ENUMS.ADMIN),
    UserController.addRoleToUser);

module.exports = router;
