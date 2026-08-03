import { describe, it, expect, beforeEach, afterAll } from "vitest";
import { createRequire } from "module";

const require = createRequire(import.meta.url);
const nock = require("nock");
const ServerConfig = require("../../src/config/server_config.js");
const UserLookupService = require("../../src/services/user_lookup_service.js");

const GATEWAY = ServerConfig.GATEWAY_INTERNAL_URL;

beforeEach(() => {
    nock.cleanAll();
});

afterAll(() => {
    nock.cleanAll();
    nock.enableNetConnect();
});

describe("getUserEmail success path", () => {
    it("returns the email from the envelope's data", async () => {
        nock(GATEWAY)
            .get("/api/v1/internal/users/7")
            .reply(200, { success: true, message: "ok", data: { id: 7, email: "owner@example.com" }, error: {} });

        await expect(UserLookupService.getUserEmail(7)).resolves.toBe("owner@example.com");
    });

    it("sends the configured shared secret in the x-internal-token header", async () => {
        const originalKey = ServerConfig.INTERNAL_API_KEY;
        ServerConfig.INTERNAL_API_KEY = "test-internal-key";
        let seenToken;
        nock(GATEWAY)
            .get("/api/v1/internal/users/7")
            .reply(function () {
                seenToken = this.req.headers["x-internal-token"];
                return [200, { success: true, data: { id: 7, email: "owner@example.com" }, error: {} }];
            });

        try {
            await UserLookupService.getUserEmail(7);
            expect(seenToken).toBe("test-internal-key");
        } finally {
            ServerConfig.INTERNAL_API_KEY = originalKey;
        }
    });

    it("omits the header entirely when INTERNAL_API_KEY is unset, so the Gateway fails closed", async () => {
        const originalKey = ServerConfig.INTERNAL_API_KEY;
        ServerConfig.INTERNAL_API_KEY = undefined;
        let sawHeader = true;
        nock(GATEWAY)
            .get("/api/v1/internal/users/7")
            .reply(function () {
                sawHeader = "x-internal-token" in this.req.headers;
                return [401, { success: false, data: {}, error: { explanation: "invalid token" } }];
            });

        try {
            await expect(UserLookupService.getUserEmail(7)).resolves.toBeNull();
            expect(sawHeader).toBe(false);
        } finally {
            ServerConfig.INTERNAL_API_KEY = originalKey;
        }
    });

    it("accepts a numeric string id", async () => {
        nock(GATEWAY)
            .get("/api/v1/internal/users/42")
            .reply(200, { success: true, data: { id: 42, email: "a@b.com" }, error: {} });

        await expect(UserLookupService.getUserEmail("42")).resolves.toBe("a@b.com");
    });
});

describe("getUserEmail returns null instead of throwing", () => {
    it("for a 401 from a missing or mismatched INTERNAL_API_KEY", async () => {
        nock(GATEWAY)
            .get("/api/v1/internal/users/7")
            .reply(401, { success: false, data: {}, error: { explanation: "invalid token" } });

        await expect(UserLookupService.getUserEmail(7)).resolves.toBeNull();
    });

    it("for a 404 unknown user", async () => {
        nock(GATEWAY)
            .get("/api/v1/internal/users/999")
            .reply(404, { success: false, data: {}, error: { explanation: "No user found" } });

        await expect(UserLookupService.getUserEmail(999)).resolves.toBeNull();
    });

    it("for a 500 from the Gateway", async () => {
        nock(GATEWAY).get("/api/v1/internal/users/7").reply(500, { success: false });

        await expect(UserLookupService.getUserEmail(7)).resolves.toBeNull();
    });

    it("for a refused connection", async () => {
        nock(GATEWAY)
            .get("/api/v1/internal/users/7")
            .replyWithError({ code: "ECONNREFUSED", message: "connect ECONNREFUSED" });

        await expect(UserLookupService.getUserEmail(7)).resolves.toBeNull();
    });

    it("for a success envelope carrying no email", async () => {
        nock(GATEWAY)
            .get("/api/v1/internal/users/7")
            .reply(200, { success: true, data: { id: 7 }, error: {} });

        await expect(UserLookupService.getUserEmail(7)).resolves.toBeNull();
    });

    it("for a success envelope whose email is blank or not a string", async () => {
        nock(GATEWAY)
            .get("/api/v1/internal/users/7")
            .reply(200, { success: true, data: { id: 7, email: "   " }, error: {} });
        await expect(UserLookupService.getUserEmail(7)).resolves.toBeNull();

        nock(GATEWAY)
            .get("/api/v1/internal/users/8")
            .reply(200, { success: true, data: { id: 8, email: 12345 }, error: {} });
        await expect(UserLookupService.getUserEmail(8)).resolves.toBeNull();
    });

    it("for an id that is not a positive integer, without issuing a request", async () => {
        // No nock interceptor is registered, so any HTTP call would itself fail
        // the test by throwing a "no match" error rather than resolving null.
        for (const bad of [0, -1, 1.5, "abc", "", null, undefined, {}]) {
            await expect(UserLookupService.getUserEmail(bad)).resolves.toBeNull();
        }
    });
});
