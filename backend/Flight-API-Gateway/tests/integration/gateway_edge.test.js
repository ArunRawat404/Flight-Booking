import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { spawn } from "child_process";

const PORT = 5188;
const BASE = `http://127.0.0.1:${PORT}`;
const ORIGIN = "http://localhost:5173";
const MAX_REQUESTS = 4;

let child;

/** Resolve once the child logs that it is listening, or reject on exit. */
function waitForBoot(proc) {
    return new Promise((resolve, reject) => {
        const timer = setTimeout(() => reject(new Error("gateway did not start in 15s")), 15000);
        proc.stdout.on("data", (chunk) => {
            if (String(chunk).includes("Server is up and running")) {
                clearTimeout(timer);
                resolve();
            }
        });
        proc.on("exit", (code) => {
            clearTimeout(timer);
            reject(new Error(`gateway exited early with code ${code}`));
        });
    });
}

beforeAll(async () => {
    child = spawn("node", ["src/index.js"], {
        cwd: new URL("../..", import.meta.url).pathname,
        env: {
            ...process.env,
            PORT: String(PORT),
            JWT_SECRET: "test-secret",
            FLIGHT_SERVICE: "http://127.0.0.1:39001",
            BOOKING_SERVICE: "http://127.0.0.1:39002",
            INTERNAL_API_KEY: "test-internal-key",
            CORS_ALLOWED_ORIGIN: "",
            RATE_LIMIT_MAX_REQUESTS: String(MAX_REQUESTS),
            RATE_LIMIT_WINDOW_MS: "120000"
        }
    });
    await waitForBoot(child);
}, 20000);

afterAll(() => {
    if (child) child.kill("SIGKILL");
});

describe("CORS headers", () => {
    it("echoes the exact configured origin, never a wildcard, on a 4xx response", async () => {
        // An unknown path returns 404 — a non-2xx status must still carry the header.
        const res = await fetch(`${BASE}/api/v1/nope`, { headers: { Origin: ORIGIN } });

        expect(res.status).toBe(404);
        expect((await res.json()).success).toBe(false);
        expect(res.headers.get("access-control-allow-origin")).toBe(ORIGIN);
        expect(res.headers.get("access-control-allow-origin")).not.toBe("*");
        expect(res.headers.get("access-control-allow-credentials")).toBe("true");
    });
});

describe("Errors are always JSON", () => {
    it("for a broken body, without showing file paths", async () => {
        const res = await fetch(`${BASE}/api/v1/user/signin`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: "{broken"
        });
        const text = await res.text();

        expect(res.status).toBe(400);
        expect(JSON.parse(text).error.explanation).toBe("Request body is not valid JSON");
        expect(text).not.toContain("node_modules");
    });
});

describe("Preflight handling", () => {
    it("answers OPTIONS on a proxy path with 204, an empty body, and the allow lists", async () => {
        const started = Date.now();
        const res = await fetch(`${BASE}/flightsService/api/v1/flights`, {
            method: "OPTIONS",
            headers: {
                Origin: ORIGIN,
                "Access-Control-Request-Method": "POST",
                "Access-Control-Request-Headers": "content-type,x-access-token,x-idempotency-key"
            }
        });
        const elapsed = Date.now() - started;
        const body = await res.text();

        // 204 + empty body proves the Gateway answered it rather than the upstream
        // (nothing is listening on the configured upstream ports).
        expect(res.status).toBe(204);
        expect(body).toBe("");
        expect(elapsed).toBeLessThan(1000);

        const allowedHeaders = res.headers.get("access-control-allow-headers").toLowerCase();
        for (const header of ["content-type", "x-access-token", "x-idempotency-key"]) {
            expect(allowedHeaders).toContain(header);
        }

        const allowedMethods = res.headers.get("access-control-allow-methods").toUpperCase();
        for (const method of ["GET", "POST", "PATCH", "DELETE", "OPTIONS"]) {
            expect(allowedMethods).toContain(method);
        }
    });
});

describe("Rate limiting", () => {
    it("does not count OPTIONS against the budget", async () => {
        for (let i = 0; i < MAX_REQUESTS + 2; i += 1) {
            const res = await fetch(`${BASE}/api/v1/health`, {
                method: "OPTIONS",
                headers: { Origin: ORIGIN, "Access-Control-Request-Method": "GET" }
            });
            expect(res.status).toBe(204);
        }

        // Budget untouched: the first counted request still gets through.
        const counted = await fetch(`${BASE}/api/v1/health`, { headers: { Origin: ORIGIN } });
        expect(counted.status).not.toBe(429);
    });

    it("returns 429 with an API envelope and CORS headers once the budget is spent", async () => {
        let last;
        // One counted request was already spent by the test above.
        for (let i = 0; i < MAX_REQUESTS + 1; i += 1) {
            last = await fetch(`${BASE}/api/v1/health`, { headers: { Origin: ORIGIN } });
        }

        expect(last.status).toBe(429);
        expect(last.headers.get("access-control-allow-origin")).toBe(ORIGIN);

        const envelope = await last.json();
        expect(envelope.success).toBe(false);
        expect(envelope.data).toEqual({});
        expect(envelope.error.explanation).toMatch(/limit exceeded/i);
    });
});
