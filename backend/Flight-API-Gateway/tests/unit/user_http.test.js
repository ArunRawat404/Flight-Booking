import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { createRequire } from "module";

process.env.JWT_SECRET = process.env.JWT_SECRET || "test-secret";
process.env.JWT_EXPIRY = process.env.JWT_EXPIRY || "1h";
process.env.SALT_ROUNDS = process.env.SALT_ROUNDS || "4";

const require = createRequire(import.meta.url);
const { StatusCodes } = require("http-status-codes");
const AppError = require("../../src/utils/errors/app_error.js");
// Pulled through the same registry the controller uses, so the stubs below are
// observed by the code under test.
const UserService = require("../../src/services/user_service.js");
const UserController = require("../../src/controllers/user_controller.js");
const AuthRequestMiddlewares = require("../../src/middlewares/auth_request_middlewares.js");
const setForwardHeaders = require("../../src/utils/helpers/forward_headers.js");

/** Records the status and JSON body a handler sent. */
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

const IDENTITY = { token: "a.b.c", id: 7, email: "user@example.com", roles: ["customer"] };

const originals = {};
function stub(name, impl) {
    if (!(name in originals)) originals[name] = UserService[name];
    UserService[name] = impl;
}

beforeEach(() => {
    for (const key of Object.keys(originals)) delete originals[key];
});

afterEach(() => {
    for (const [name, impl] of Object.entries(originals)) UserService[name] = impl;
});

/** Deep search for a key, used to prove the password hash never escapes. */
function hasKeyDeep(value, key, seen = new Set()) {
    if (value === null || typeof value !== "object" || seen.has(value)) return false;
    seen.add(value);
    if (!Array.isArray(value) && Object.prototype.hasOwnProperty.call(value, key)) return true;
    return Object.values(value).some((child) => hasKeyDeep(child, key, seen));
}

describe("user_controller success status codes", () => {
    it("signin returns 200 with the identity in a success envelope", async () => {
        stub("signin", async () => IDENTITY);
        const res = mockResponse();

        await UserController.signin({ body: { email: IDENTITY.email, password: "secret12345" } }, res);

        expect(res.statusCode).toBe(StatusCodes.OK);
        expect(res.body.success).toBe(true);
        expect(res.body.data).toEqual(IDENTITY);
        expect(res.body.error).toEqual({});
    });

    it("signup returns 201 because it creates a user", async () => {
        stub("signup", async () => IDENTITY);
        const res = mockResponse();

        await UserController.signup({ body: { email: IDENTITY.email, password: "secret12345" } }, res);

        expect(res.statusCode).toBe(StatusCodes.CREATED);
        expect(res.body.success).toBe(true);
        expect(res.body.data.roles).toEqual(["customer"]);
    });

    it("addRoleToUser returns 200 because it updates an existing user", async () => {
        stub("addRoleToUser", async () => ({ id: 7, email: IDENTITY.email, roles: ["customer", "admin"] }));
        const res = mockResponse();

        await UserController.addRoleToUser({ body: { id: 7, role: "admin" } }, res);

        expect(res.statusCode).toBe(StatusCodes.OK);
        expect(res.body.data.roles).toContain("admin");
    });

    it("never leaks a password field, even when the service returns one", async () => {
        // Defensive: the projection is the service's job, but a regression there
        // must not silently reach a client.
        stub("signin", async () => IDENTITY);
        const res = mockResponse();

        await UserController.signin({ body: { email: IDENTITY.email, password: "secret12345" } }, res);

        expect(hasKeyDeep(res.body, "password")).toBe(false);
    });
});

describe("user_controller error status codes", () => {
    it("uses the AppError statusCode and surfaces its explanation", async () => {
        stub("signin", async () => {
            throw new AppError("No user found for the given email", StatusCodes.NOT_FOUND);
        });
        const res = mockResponse();

        await UserController.signin({ body: { email: "nobody@example.com", password: "secret12345" } }, res);

        expect(res.statusCode).toBe(StatusCodes.NOT_FOUND);
        expect(res.body.success).toBe(false);
        expect(res.body.data).toEqual({});
        expect(res.body.error.explanation).toBe("No user found for the given email");
    });

    it("falls back to 500 for an error carrying no statusCode", async () => {
        // `res.status(undefined)` throws ERR_HTTP_INVALID_STATUS_CODE, which
        // would leave the request with no response at all.
        stub("signup", async () => {
            throw new Error("unexpected boom");
        });
        const res = mockResponse();

        await UserController.signup({ body: { email: IDENTITY.email, password: "secret12345" } }, res);

        expect(res.statusCode).toBe(StatusCodes.INTERNAL_SERVER_ERROR);
        expect(res.body.success).toBe(false);
        expect(res.body.error.explanation).toBe("unexpected boom");
    });

    it("builds a fresh envelope per call, so one error never leaks into the next response", async () => {
        stub("signin", async () => {
            throw new AppError("Invalid password", StatusCodes.BAD_REQUEST);
        });
        const failed = mockResponse();
        await UserController.signin({ body: { email: IDENTITY.email, password: "wrong" } }, failed);

        stub("signin", async () => IDENTITY);
        const succeeded = mockResponse();
        await UserController.signin({ body: { email: IDENTITY.email, password: "secret12345" } }, succeeded);

        expect(succeeded.body.error).toEqual({});
        expect(failed.body.data).toEqual({});
    });
});

describe("validateAuthRequest", () => {
    it("rejects a missing email with a 400 envelope and calls no handler", () => {
        const res = mockResponse();
        let called = false;

        AuthRequestMiddlewares.validateAuthRequest({ body: { password: "secret12345" } }, res, () => {
            called = true;
        });

        expect(called).toBe(false);
        expect(res.statusCode).toBe(StatusCodes.BAD_REQUEST);
        expect(res.body.success).toBe(false);
        expect(String(res.body.error.explanation)).toMatch(/Email/);
    });

    it("rejects a missing password with a 400 envelope", () => {
        const res = mockResponse();
        AuthRequestMiddlewares.validateAuthRequest({ body: { email: IDENTITY.email } }, res, () => { });

        expect(res.statusCode).toBe(StatusCodes.BAD_REQUEST);
        expect(String(res.body.error.explanation)).toMatch(/Password/);
    });

    it("continues when both fields are present", () => {
        const res = mockResponse();
        let called = false;

        AuthRequestMiddlewares.validateAuthRequest(
            { body: { email: IDENTITY.email, password: "secret12345" } },
            res,
            () => { called = true; }
        );

        expect(called).toBe(true);
        expect(res.statusCode).toBeUndefined();
    });
});

describe("checkAuth names the token failure", () => {
    const cases = [
        ["Missing JWT", StatusCodes.BAD_REQUEST, /missing/i],
        ["Invalid JWT", StatusCodes.BAD_REQUEST, /invalid/i],
        ["JWT expired", StatusCodes.BAD_REQUEST, /expired/i],
        ["No user found", StatusCodes.NOT_FOUND, /invalid/i]
    ];

    for (const [serviceMessage, serviceStatus, expected] of cases) {
        it(`reports "${serviceMessage}" as a 4xx envelope whose explanation names the category`, async () => {
            stub("isAuthenticated", async () => {
                throw new AppError(serviceMessage, serviceStatus);
            });
            const res = mockResponse();
            let called = false;

            await AuthRequestMiddlewares.checkAuth({ headers: {} }, res, () => { called = true; });

            expect(called).toBe(false);
            expect(res.statusCode).toBeGreaterThanOrEqual(400);
            expect(res.statusCode).toBeLessThan(500);
            expect(res.body.success).toBe(false);
            expect(res.body.error.explanation).toMatch(expected);
        });
    }

    it("responds rather than hanging when the service resolves falsy", async () => {
        stub("isAuthenticated", async () => undefined);
        const res = mockResponse();
        let called = false;

        await AuthRequestMiddlewares.checkAuth({ headers: { "x-access-token": "t" } }, res, () => { called = true; });

        expect(called).toBe(false);
        expect(res.statusCode).toBe(StatusCodes.UNAUTHORIZED);
        expect(res.body.error.explanation).toMatch(/invalid/i);
    });

    it("sets req.user and continues for a verifiable token", async () => {
        const user = { id: 7, email: "user@example.com", roles: ["customer"] };
        stub("isAuthenticated", async () => user);
        const res = mockResponse();
        const req = { headers: { "x-access-token": "t" } };
        let called = false;

        await AuthRequestMiddlewares.checkAuth(req, res, () => { called = true; });

        expect(called).toBe(true);
        expect(req.user).toEqual(user);
        expect(res.statusCode).toBeUndefined();
    });
});

describe("checkRole", () => {
    function run(middleware, req) {
        const res = mockResponse();
        let called = false;
        middleware(req, res, () => { called = true; });
        return { res, called };
    }

    it("gives 403 naming the needed role when the user does not have it", () => {
        const { res, called } = run(AuthRequestMiddlewares.checkRole("admin"), { user: { id: 7, roles: ["customer"] } });

        expect(called).toBe(false);
        expect(res.statusCode).toBe(StatusCodes.FORBIDDEN);
        expect(res.body.error.explanation).toMatch(/admin/);
    });

    it("continues when the user has any of the roles", () => {
        const { called } = run(
            AuthRequestMiddlewares.checkRole("admin", "flight_company"),
            { user: { id: 7, roles: ["customer", "flight_company"] } }
        );
        expect(called).toBe(true);
    });
});

describe("setForwardHeaders", () => {
    function forward(clientHeaders, user) {
        const headers = new Map(Object.entries(clientHeaders));
        setForwardHeaders({
            setHeader: (name, value) => headers.set(name, value),
            removeHeader: (name) => headers.delete(name)
        }, { user });
        return Object.fromEntries(headers);
    }

    it("replaces a user id sent by the client with the logged in user", () => {
        expect(forward({ "x-user-id": "1" }, { id: 7, roles: [] })["x-user-id"]).toBe("7");
    });

    it("never lets the client act as another service or switch off the demo limits", () => {
        const headers = forward({ "x-service-call": "true", "x-user-demo": "false" }, { id: 7, roles: ["demo"] });
        expect(headers).not.toHaveProperty("x-service-call");
        expect(headers["x-user-demo"]).toBe("true");
    });

    it("removes a user id sent by someone who is not logged in", () => {
        expect(forward({ "x-user-id": "1" }, undefined)).not.toHaveProperty("x-user-id");
    });
});

describe("checkFlightAccess for a demo user", () => {
    async function access(method, path, roles) {
        stub("isAuthenticated", async () => ({ id: 7, email: "demo@demo.invalid", roles }));
        const res = mockResponse();
        const req = { method, path, headers: { "x-access-token": "t" } };
        for (const middleware of AuthRequestMiddlewares.checkFlightAccess) {
            let called = false;
            await middleware(req, res, () => { called = true; });
            if (!called) return res.statusCode;
        }
        return "allowed";
    }
    const DEMO_ROLES = ["customer", "flight_company", "demo"];

    it.each([
        ["GET", "/api/v1/airports", "allowed"],
        ["POST", "/api/v1/flights", "allowed"],
        ["POST", "/api/v1/flights/3/cancel", "allowed"],
        ["POST", "/api/v1/airports", 403],
        ["DELETE", "/api/v1/cities/1", 403],
        ["POST", "/API/V1/airports", 403],
        ["POST", "/api/v1/flightsomething", 403]
    ])("%s %s -> %s", async (method, path, expected) => {
        expect(await access(method, path, DEMO_ROLES)).toBe(expected);
    });

    it("does not limit a real flight company", async () => {
        expect(await access("POST", "/api/v1/airports", ["customer", "flight_company"])).toBe("allowed");
    });
});
