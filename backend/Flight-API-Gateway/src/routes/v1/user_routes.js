const express = require("express");

const { UserController } = require("../../controllers");
const { AuthRequestMiddlewares } = require("../../middlewares");
const { Enums } = require("../../utils/common");

const router = express.Router();

router.post("/signup",
    AuthRequestMiddlewares.validateAuthRequest,
    UserController.signup);

router.post("/signin",
    AuthRequestMiddlewares.validateAuthRequest,
    UserController.signin);

router.post("/role",
    AuthRequestMiddlewares.checkAuth,
    AuthRequestMiddlewares.checkRole(Enums.USER_ROLES_ENUMS.ADMIN),
    UserController.addRoleToUser);

module.exports = router;
