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

    it("lets anyone read but not write", () => {
        expect(run({ method: "GET", headers: {} }, InternalAuthMiddleware.protectWrites).called).toBe(true);
        expect(run({ method: "POST", headers: {} }, InternalAuthMiddleware.protectWrites).status).toBe(401);
        expect(run({ method: "PATCH", headers: { "x-internal-token": "right-key" } }, InternalAuthMiddleware.protectWrites).called).toBe(true);
    });
});
