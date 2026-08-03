import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { createRequire } from "module";

const require = createRequire(import.meta.url);
const { StatusCodes } = require("http-status-codes");
const AppError = require("../../src/utils/errors/app_error.js");
const BookingService = require("../../src/services/booking_service.js");
const BookingController = require("../../src/controllers/booking_controller.js");
const BookingMiddlewares = require("../../src/middlewares/booking_middlewares.js");
const IdempotencyStore = require("../../src/utils/common/idempotency_store.js");

function mockResponse() {
    return {
        statusCode: undefined,
        body: undefined,
        status(code) { this.statusCode = code; return this; },
        json(payload) { this.body = payload; return this; }
    };
}

const BOOKING = {
    id: 11, flightId: 3, userId: 7, status: "booked",
    noOfSeats: 2, totalCost: 9798,
    createdAt: "2026-08-01T10:00:00.000Z", updatedAt: "2026-08-01T10:01:00.000Z"
};

const originals = {};
function stub(name, impl) {
    if (!(name in originals)) originals[name] = BookingService[name];
    BookingService[name] = impl;
}

beforeEach(() => {
    IdempotencyStore.clear();
});

afterEach(() => {
    for (const [name, impl] of Object.entries(originals)) BookingService[name] = impl;
    for (const key of Object.keys(originals)) delete originals[key];
});

/** Run a middleware and report whether it called next(). */
function runMiddleware(mw, req) {
    const res = mockResponse();
    let called = false;
    mw(req, res, () => { called = true; });
    return { res, called };
}

describe("validateGetBookingsRequest — the data-isolation boundary", () => {
    it("accepts a positive integer userId", () => {
        const { called } = runMiddleware(BookingMiddlewares.validateGetBookingsRequest, { query: { userId: "7" } });
        expect(called).toBe(true);
    });

    it("rejects absent, blank, zero, negative, fractional, and non-numeric userIds", () => {
        for (const userId of [undefined, "", "   ", "0", "-3", "1.5", "abc", "7abc"]) {
            const { res, called } = runMiddleware(
                BookingMiddlewares.validateGetBookingsRequest,
                { query: { userId } }
            );
            expect(called, `userId=${JSON.stringify(userId)}`).toBe(false);
            expect(res.statusCode).toBe(StatusCodes.BAD_REQUEST);
            expect(String(res.body.error.explanation)).toMatch(/userId/);
        }
    });
});

describe("validateCreateBookingRequest", () => {
    it("accepts a well-formed body", () => {
        const { called } = runMiddleware(
            BookingMiddlewares.validateCreateBookingRequest,
            { body: { flightId: 3, userId: 7, noOfSeats: 2 } }
        );
        expect(called).toBe(true);
    });

    it("names the offending field", () => {
        const { res } = runMiddleware(
            BookingMiddlewares.validateCreateBookingRequest,
            { body: { flightId: 3, userId: 7, noOfSeats: 0 } }
        );
        expect(res.statusCode).toBe(StatusCodes.BAD_REQUEST);
        expect(String(res.body.error.explanation)).toMatch(/noOfSeats/);
    });
});

describe("validatePaymentRequest", () => {
    it("allows a totalCost of zero but rejects a negative one", () => {
        expect(runMiddleware(
            BookingMiddlewares.validatePaymentRequest,
            { body: { bookingId: 1, userId: 7, totalCost: 0 } }
        ).called).toBe(true);

        expect(runMiddleware(
            BookingMiddlewares.validatePaymentRequest,
            { body: { bookingId: 1, userId: 7, totalCost: -5 } }
        ).called).toBe(false);
    });
});

describe("createBooking", () => {
    it("returns 201 with the created booking", async () => {
        stub("createBooking", async () => BOOKING);
        const res = mockResponse();

        await BookingController.createBooking({ body: { flightId: 3, userId: 7, noOfSeats: 2 } }, res);

        expect(res.statusCode).toBe(StatusCodes.CREATED);
        expect(res.body.success).toBe(true);
        expect(res.body.data).toEqual(BOOKING);
    });

    it("propagates the error's own status code instead of forcing 500", async () => {
        stub("createBooking", async () => {
            throw new AppError("Not enough seats available", StatusCodes.BAD_REQUEST);
        });
        const res = mockResponse();

        await BookingController.createBooking({ body: {} }, res);

        expect(res.statusCode).toBe(StatusCodes.BAD_REQUEST);
        expect(res.body.error.explanation).toBe("Not enough seats available");
    });

    it("falls back to 500 for an error carrying no status code", async () => {
        stub("createBooking", async () => { throw new Error("boom"); });
        const res = mockResponse();

        await BookingController.createBooking({ body: {} }, res);

        expect(res.statusCode).toBe(StatusCodes.INTERNAL_SERVER_ERROR);
        expect(res.body.error.explanation).toBe("boom");
    });
});

describe("getBookings", () => {
    it("returns 200 with the booking list and passes userId as a number", async () => {
        let seen;
        stub("getBookingsByUser", async (userId) => { seen = userId; return [BOOKING]; });
        const res = mockResponse();

        await BookingController.getBookings({ query: { userId: "7" } }, res);

        expect(seen).toBe(7);
        expect(res.statusCode).toBe(StatusCodes.OK);
        expect(res.body.data).toEqual([BOOKING]);
    });

    it("returns 200 with an empty array when the user has no bookings", async () => {
        stub("getBookingsByUser", async () => []);
        const res = mockResponse();

        await BookingController.getBookings({ query: { userId: "7" } }, res);

        expect(res.statusCode).toBe(StatusCodes.OK);
        expect(res.body.data).toEqual([]);
    });
});

describe("makePayment idempotency ordering", () => {
    const body = { bookingId: 11, userId: 7, totalCost: 9798 };

    it("returns the committed booking as data on success", async () => {
        stub("makePayment", async () => BOOKING);
        const res = mockResponse();

        await BookingController.makePayment({ headers: { "x-idempotency-key": "k1" }, body }, res);

        expect(res.statusCode).toBe(StatusCodes.OK);
        expect(res.body.data).toEqual(BOOKING);
        expect(res.body.data.status).toBe("booked");
    });

    it("rejects an absent or blank key with 400", async () => {
        stub("makePayment", async () => BOOKING);

        for (const headers of [{}, { "x-idempotency-key": "" }, { "x-idempotency-key": "   " }]) {
            const res = mockResponse();
            await BookingController.makePayment({ headers, body }, res);

            expect(res.statusCode).toBe(StatusCodes.BAD_REQUEST);
            expect(String(res.body.error.explanation)).toMatch(/x-idempotency-key/);
        }
    });

    it("refuses a replay of a key that already succeeded", async () => {
        let calls = 0;
        stub("makePayment", async () => { calls += 1; return BOOKING; });

        const first = mockResponse();
        await BookingController.makePayment({ headers: { "x-idempotency-key": "k2" }, body }, first);
        const second = mockResponse();
        await BookingController.makePayment({ headers: { "x-idempotency-key": "k2" }, body }, second);

        expect(first.statusCode).toBe(StatusCodes.OK);
        expect(second.statusCode).toBe(StatusCodes.BAD_REQUEST);
        expect(String(second.body.error.explanation)).toMatch(/cannot retry/i);
        // The service was invoked exactly once: no second booking update.
        expect(calls).toBe(1);
    });

    it("leaves the key REUSABLE after a failed attempt", async () => {
        stub("makePayment", async () => {
            throw new AppError("The payment amount doesn't match the booking", StatusCodes.BAD_REQUEST);
        });
        const failed = mockResponse();
        await BookingController.makePayment({ headers: { "x-idempotency-key": "k3" }, body }, failed);

        expect(failed.statusCode).toBe(StatusCodes.BAD_REQUEST);
        expect(IdempotencyStore.has("k3")).toBe(false);

        // Same key, corrected request, now succeeds.
        stub("makePayment", async () => BOOKING);
        const retried = mockResponse();
        await BookingController.makePayment({ headers: { "x-idempotency-key": "k3" }, body }, retried);

        expect(retried.statusCode).toBe(StatusCodes.OK);
        expect(retried.body.data).toEqual(BOOKING);
    });

    it("surfaces an expired booking as 400 rather than 500", async () => {
        stub("makePayment", async () => {
            throw new AppError("The booking has expired", StatusCodes.BAD_REQUEST);
        });
        const res = mockResponse();

        await BookingController.makePayment({ headers: { "x-idempotency-key": "k4" }, body }, res);

        expect(res.statusCode).toBe(StatusCodes.BAD_REQUEST);
        expect(res.body.error.explanation).toBe("The booking has expired");
    });

    it("builds a fresh envelope per request", async () => {
        stub("makePayment", async () => { throw new AppError("nope", StatusCodes.BAD_REQUEST); });
        const failed = mockResponse();
        await BookingController.makePayment({ headers: { "x-idempotency-key": "k5" }, body }, failed);

        stub("makePayment", async () => BOOKING);
        const succeeded = mockResponse();
        await BookingController.makePayment({ headers: { "x-idempotency-key": "k6" }, body }, succeeded);

        // No leakage in either direction.
        expect(succeeded.body.error).toEqual({});
        expect(failed.body.data).toEqual({});
    });
});
