import { describe, it, expect } from "vitest";
import { createRequire } from "module";

const require = createRequire(import.meta.url);
const { StatusCodes } = require("http-status-codes");
const HealthController = require("../../src/controllers/health_controller.js");
const v1Router = require("../../src/routes/v1/index.js");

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

/** The router layer matching an exact path for a given method. */
function layerFor(router, path, method) {
    return router.stack.find(
        (layer) => layer.route && layer.route.path === path && layer.route.methods[method]
    );
}

describe("health_controller", () => {
    it("returns 200 with a success envelope naming the service", () => {
        const res = mockResponse();

        HealthController.health({}, res);

        expect(res.statusCode).toBe(StatusCodes.OK);
        expect(res.body.success).toBe(true);
        expect(res.body.data.service).toBe("gateway");
        expect(res.body.error).toEqual({});
    });

    it("reports uptime as a non-negative number", () => {
        const res = mockResponse();

        HealthController.health({}, res);

        expect(typeof res.body.data.uptime).toBe("number");
        expect(res.body.data.uptime).toBeGreaterThanOrEqual(0);
    });

    it("exposes nothing beyond service, uptime, and timestamp", () => {
        // An unauthenticated endpoint must not describe the deployment: no env
        // values, no config, no dependency versions.
        const res = mockResponse();

        HealthController.health({}, res);

        expect(Object.keys(res.body.data).sort()).toEqual(["service", "timestamp", "uptime"]);
    });

    it("builds a fresh envelope per call", () => {
        const first = mockResponse();
        const second = mockResponse();

        HealthController.health({}, first);
        HealthController.health({}, second);

        expect(first.body).not.toBe(second.body);
        expect(first.body.data).not.toBe(second.body.data);
    });
});

describe("v1 router registration", () => {
    it("registers GET /health with no middleware ahead of the handler", () => {
        const layer = layerFor(v1Router, "/health", "get");

        expect(layer).toBeDefined();
        // Exactly one handler in the route stack means no checkAuth was attached.
        expect(layer.route.stack).toHaveLength(1);
    });

    it("leaves GET /info behind its auth middleware", () => {
        const layer = layerFor(v1Router, "/info", "get");

        expect(layer).toBeDefined();
        expect(layer.route.stack).toHaveLength(2);
        expect(layer.route.stack[0].name).toBe("checkAuth");
    });
});
