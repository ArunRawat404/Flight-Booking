import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { createRequire } from "module";

const require = createRequire(import.meta.url);
const { StatusCodes } = require("http-status-codes");
const AppError = require("../../src/utils/errors/app_error.js");
const ServerConfig = require("../../src/config/server_config.js");
const UserService = require("../../src/services/user_service.js");
const InternalAuthMiddleware = require("../../src/middlewares/internal_auth_middleware.js");
const InternalUserController = require("../../src/controllers/internal_user_controller.js");
const v1Router = require("../../src/routes/v1/index.js");

const VALID_KEY = "s3cret-internal-key";

function mockResponse() {
    return {
        statusCode: undefined,
        body: undefined,
        status(code) {
            this.statusCode = code;
            return this;
        },
        json(payload) {
            this.body = payload;
            return this;
        }
    };
}

/** Runs the middleware and reports whether it called `next()`. */
function runMiddleware(headers) {
    const res = mockResponse();
    let called = false;
    InternalAuthMiddleware.checkInternalToken({ headers }, res, () => { called = true; });
    return { res, called };
}

const originalKey = ServerConfig.INTERNAL_API_KEY;
const originalGetUserById = UserService.getUserById;

beforeEach(() => {
    ServerConfig.INTERNAL_API_KEY = VALID_KEY;
});

afterEach(() => {
    ServerConfig.INTERNAL_API_KEY = originalKey;
    UserService.getUserById = originalGetUserById;
});

describe("checkInternalToken", () => {
    it("continues when the presented token matches INTERNAL_API_KEY", () => {
        const { res, called } = runMiddleware({ "x-internal-token": VALID_KEY });

        expect(called).toBe(true);
        expect(res.statusCode).toBeUndefined();
    });

    it("rejects a wrong token with a 401 envelope", () => {
        const { res, called } = runMiddleware({ "x-internal-token": "wrong-key" });

        expect(called).toBe(false);
        expect(res.statusCode).toBe(StatusCodes.UNAUTHORIZED);
        expect(res.body.success).toBe(false);
        expect(res.body.data).toEqual({});
        expect(res.body.error.explanation).toMatch(/x-internal-token/);
    });

    it("rejects a token of a different length without throwing", () => {
        // `timingSafeEqual` throws on differing buffer lengths; hashing both
        // sides to a fixed width is what keeps this a 401 rather than a 500.
        expect(() => runMiddleware({ "x-internal-token": "x" })).not.toThrow();
        expect(() => runMiddleware({ "x-internal-token": VALID_KEY + VALID_KEY })).not.toThrow();

        expect(runMiddleware({ "x-internal-token": "x" }).res.statusCode)
            .toBe(StatusCodes.UNAUTHORIZED);
    });

    it("rejects an absent token", () => {
        const { res, called } = runMiddleware({});

        expect(called).toBe(false);
        expect(res.statusCode).toBe(StatusCodes.UNAUTHORIZED);
    });

    it("rejects a blank token", () => {
        expect(runMiddleware({ "x-internal-token": "" }).called).toBe(false);
        expect(runMiddleware({ "x-internal-token": "   " }).called).toBe(false);
    });

    it("rejects a repeated header arriving as an array", () => {
        const { res, called } = runMiddleware({ "x-internal-token": [VALID_KEY, "other"] });

        expect(called).toBe(false);
        expect(res.statusCode).toBe(StatusCodes.UNAUTHORIZED);
    });

    it("rejects EVERY request when INTERNAL_API_KEY is unset — fail closed", () => {
        // The classic fail-open bug would read an absent secret as "no auth
        // required", publishing every user's email to any caller.
        for (const unset of [undefined, "", "   "]) {
            ServerConfig.INTERNAL_API_KEY = unset;

            expect(runMiddleware({ "x-internal-token": VALID_KEY }).called).toBe(false);
            expect(runMiddleware({}).called).toBe(false);
            // An empty presented token must not "match" an empty configured key.
            expect(runMiddleware({ "x-internal-token": "" }).called).toBe(false);
            expect(runMiddleware({ "x-internal-token": String(unset) }).called).toBe(false);
        }
    });

    it("gives the same 401 explanation whether the token is missing, wrong, or unconfigured", () => {
        const wrong = runMiddleware({ "x-internal-token": "wrong-key" }).res.body.error.explanation;
        const missing = runMiddleware({}).res.body.error.explanation;
        ServerConfig.INTERNAL_API_KEY = undefined;
        const unconfigured = runMiddleware({ "x-internal-token": VALID_KEY }).res.body.error.explanation;

        expect(missing).toBe(wrong);
        expect(unconfigured).toBe(wrong);
    });

    it("never echoes the configured or presented secret into the response", () => {
        const { res } = runMiddleware({ "x-internal-token": "wrong-key" });
        const serialised = JSON.stringify(res.body);

        expect(serialised).not.toContain(VALID_KEY);
        expect(serialised).not.toContain("wrong-key");
    });
});

describe("internal_user_controller", () => {
    it("returns 200 with exactly { id, email } for a known id", () => {
        UserService.getUserById = async () => ({ id: 7, email: "owner@example.com" });
        const res = mockResponse();

        return InternalUserController.getUserById({ params: { id: "7" } }, res).then(() => {
            expect(res.statusCode).toBe(StatusCodes.OK);
            expect(res.body.success).toBe(true);
            expect(res.body.data).toEqual({ id: 7, email: "owner@example.com" });
            expect(Object.keys(res.body.data).sort()).toEqual(["email", "id"]);
        });
    });

    it("passes the id to the service as a number", async () => {
        let received;
        UserService.getUserById = async (id) => {
            received = id;
            return { id, email: "owner@example.com" };
        };

        await InternalUserController.getUserById({ params: { id: "42" } }, mockResponse());

        expect(received).toBe(42);
    });

    it("returns 404 for an unknown id", async () => {
        UserService.getUserById = async () => {
            throw new AppError("No user found for the given id", StatusCodes.NOT_FOUND);
        };
        const res = mockResponse();

        await InternalUserController.getUserById({ params: { id: "999" } }, res);

        expect(res.statusCode).toBe(StatusCodes.NOT_FOUND);
        expect(res.body.success).toBe(false);
        expect(res.body.error.explanation).toBe("No user found for the given id");
    });

    it("returns 400 for a non-numeric id without touching the service", async () => {
        // A non-numeric primary key reaches the ORM as a driver error and would
        // otherwise surface as a 500 for what is a malformed request.
        let called = false;
        UserService.getUserById = async () => { called = true; };

        for (const bad of ["abc", "1.5", "0", "-3", "", "  ", "12abc", "1e3x"]) {
            const res = mockResponse();
            await InternalUserController.getUserById({ params: { id: bad } }, res);

            expect(res.statusCode, `id="${bad}"`).toBe(StatusCodes.BAD_REQUEST);
            expect(res.body.error.explanation).toMatch(/positive integer/);
        }
        expect(called).toBe(false);
    });

    it("falls back to 500 for an error carrying no statusCode", async () => {
        UserService.getUserById = async () => {
            throw new Error("unexpected boom");
        };
        const res = mockResponse();

        await InternalUserController.getUserById({ params: { id: "7" } }, res);

        expect(res.statusCode).toBe(StatusCodes.INTERNAL_SERVER_ERROR);
        expect(res.body.error.explanation).toBe("unexpected boom");
    });
});

describe("v1 router registration of /internal", () => {
    /** The mounted sub-router for a path prefix. */
    function mountFor(prefix) {
        return v1Router.stack.find(
            (layer) => !layer.route && layer.regexp && layer.regexp.test(prefix)
        );
    }

    it("mounts the internal router so the full path is /api/v1/internal/users/:id", () => {
        const mount = mountFor("/internal");

        expect(mount).toBeDefined();
        const route = mount.handle.stack.find((layer) => layer.route);
        expect(route.route.path).toBe("/users/:id");
        expect(route.route.methods.get).toBe(true);
    });

    it("gates the internal router on checkInternalToken and not on checkAuth", () => {
        const mount = mountFor("/internal");
        const names = mount.handle.stack.map((layer) => layer.name);

        expect(names).toContain("checkInternalToken");
        expect(names).not.toContain("checkAuth");
    });
});
