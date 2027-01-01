const { StatusCodes } = require("http-status-codes");

const { UserService, DemoService } = require("../services");

const { successResponse, errorResponse } = require("../utils/common");

function statusFor(error) {
    return error?.statusCode ?? StatusCodes.INTERNAL_SERVER_ERROR;
}

async function signup(req, res) {
    try {
        const user = await UserService.signup({
            email: req.body.email,
            password: req.body.password
        });
        return res.status(StatusCodes.CREATED)
            .json(successResponse(user, "Successfully registered the user"));
    } catch (error) {
        return res.status(statusFor(error))
            .json(errorResponse(error, "Something went wrong while registering the user"));
    }
}

async function signin(req, res) {
    try {
        const user = await UserService.signin({
            email: req.body.email,
            password: req.body.password
        });
        return res.status(StatusCodes.OK)
            .json(successResponse(user, "Successfully signed in the user"));
    } catch (error) {
        return res.status(statusFor(error))
            .json(errorResponse(error, "Something went wrong while signing in the user"));
    }
}

async function addRoleToUser(req, res) {
    try {
        const user = await UserService.addRoleToUser({
            role: req.body.role,
            id: req.body.id
        });
        return res.status(StatusCodes.OK)
            .json(successResponse(user, "Successfully added the role to the user"));
    } catch (error) {
        return res.status(statusFor(error))
            .json(errorResponse(error, "Something went wrong while adding the role to the user"));
    }
}

async function startDemo(req, res) {
    try {
        const user = await DemoService.createDemoUser();
        return res.status(StatusCodes.CREATED)
            .json(successResponse(user, "Successfully started the demo"));
    } catch (error) {
        return res.status(statusFor(error))
            .json(errorResponse(error, "Something went wrong while starting the demo"));
    }
}

module.exports = {
    startDemo,
    signup,
    signin,
    addRoleToUser
}
