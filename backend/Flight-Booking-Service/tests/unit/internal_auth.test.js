import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { createRequire } from "module";

const require = createRequire(import.meta.url);
const ServerConfig = require("../../src/config/server_config.js");
const InternalAuthMiddleware = require("../../src/middlewares/internal_auth_middleware.js");

const savedKey = ServerConfig.INTERNAL_API_KEY;

beforeEach(() => { ServerConfig.INTERNAL_API_KEY = "right-key"; });
afterEach(() => { ServerConfig.INTERNAL_API_KEY = savedKey; });

function run(req, middleware = InternalAuthMiddleware.checkInternalToken) {
    const result = { called: false };
    const res = {
        status(code) { result.status = code; return this; },
        json(body) { result.body = body; return this; }
    };
    middleware(req, res, () => { result.called = true; });
    return result;
}

describe("internal token", () => {
    it("continues with the right key", () => {
        expect(run({ headers: { "x-internal-token": "right-key" } }).called).toBe(true);
    });

    it("gives 401 for a missing or wrong key", () => {
        expect(run({ headers: {} }).status).toBe(401);
        expect(run({ headers: { "x-internal-token": "wrong" } }).status).toBe(401);
    });

    it("refuses everything when the service has no key configured", () => {
        ServerConfig.INTERNAL_API_KEY = undefined;
        expect(run({ headers: { "x-internal-token": "right-key" } }).status).toBe(401);
    });
});

describe("refuseUsers", () => {
    it("lets our services in but not a request of a user", () => {
        expect(run({ headers: {} }, InternalAuthMiddleware.refuseUsers).called).toBe(true);
        expect(run({ headers: { "x-user-id": "7" } }, InternalAuthMiddleware.refuseUsers).status).toBe(403);
    });
});

describe("setUser", () => {
    it("takes the user from the gateway header", () => {
        const req = { headers: { "x-user-id": "7" } };
        expect(run(req, InternalAuthMiddleware.setUser).called).toBe(true);
        expect(req.user).toEqual({ id: 7 });
    });

    it("gives 401 when nobody is logged in", () => {
        for (const id of [undefined, "", "0", "-1", "abc"]) {
            expect(run({ headers: { "x-user-id": id } }, InternalAuthMiddleware.setUser).status).toBe(401);
        }
    });
});
