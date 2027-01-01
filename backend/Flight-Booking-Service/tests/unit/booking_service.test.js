import { describe, it, expect, beforeEach, afterEach, afterAll } from "vitest";
import { createRequire } from "module";

const require = createRequire(import.meta.url);
const nock = require("nock");

const ServerConfig = require("../../src/config/server_config.js");
const Queue = require("../../src/config/queue_config.js");
const BookingRepository = require("../../src/repositories/booking_repository.js");
const PaymentRepository = require("../../src/repositories/payment_repository.js");
const UserLookupService = require("../../src/services/user_lookup_service.js");
const db = require("../../src/models");
const BookingService = require("../../src/services/booking_service.js");
const { errorResponse } = require("../../src/utils/common");

const FLIGHT_SERVICE = "http://flight-service.test";
const GATEWAY = "http://gateway.test";
const TOMORROW = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();

/** A transaction that behaves like sequelize 6's, including its rough edges. */
function fakeTransaction({ commitFails = false } = {}) {
    return {
        finished: undefined,
        commits: 0,
        rollbacks: 0,
        async commit() {
            this.commits += 1;
            // Sequelize sets `finished` in a `finally`, so a FAILED commit is
            // still marked finished and a later rollback would throw.
            this.finished = "commit";
            if (commitFails) throw new Error("commit failed");
        },
        async rollback() {
            if (this.finished) {
                throw new Error(
                    `Transaction cannot be rolled back because it has been finished with state: ${this.finished}`
                );
            }
            this.rollbacks += 1;
            this.finished = "rollback";
        }
    };
}

const saved = {};
function patch(object, key, value) {
    const id = `${object === ServerConfig ? "cfg" : object === Queue ? "queue" : object === db.sequelize ? "db" : object === UserLookupService ? "lookup" : object === PaymentRepository.prototype ? "payments" : "repo"}:${key}`;
    if (!(id in saved)) saved[id] = [object, key, object[key]];
    object[key] = value;
}

function bookingRow(overrides = {}) {
    return {
        id: 11,
        flightId: 3,
        userId: 7,
        status: "initiated",
        noOfSeats: 2,
        totalCost: 4000,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        ...overrides
    };
}

beforeEach(() => {
    nock.cleanAll();
    patch(ServerConfig, "FLIGHT_SERVICE", FLIGHT_SERVICE);
    patch(ServerConfig, "GATEWAY_INTERNAL_URL", GATEWAY);
    patch(ServerConfig, "BOOKING_EXPIRY_MS", 300000);
    patch(PaymentRepository.prototype, "createPayment", async (data) => data);
    patch(PaymentRepository.prototype, "getByBookingId", async () => ({ idempotencyKey: "first-key" }));
    // Never touch a real broker from a unit test.
    patch(Queue, "sendData", async () => true);
});

afterEach(() => {
    for (const [object, key, value] of Object.values(saved)) object[key] = value;
    for (const key of Object.keys(saved)) delete saved[key];
    nock.cleanAll();
});

afterAll(() => {
    nock.cleanAll();
    nock.enableNetConnect();
});

describe("createBooking", () => {
    it("reserves seats with an explicit dec: 1 and bills seats x price", async () => {
        const transaction = fakeTransaction();
        patch(db.sequelize, "transaction", async () => transaction);

        let created;
        patch(BookingRepository.prototype, "createBooking", async (data) => {
            created = data;
            return bookingRow({ totalCost: data.totalCost });
        });

        let seatBody;
        nock(FLIGHT_SERVICE)
            .get("/api/v1/flights/3")
            .reply(200, { success: true, data: { id: 3, price: 2000, departureTime: TOMORROW, totalSeats: 150 }, error: {} })
            .patch("/api/v1/flights/3/seats", (body) => { seatBody = body; return true; })
            .reply(200, { success: true, data: {}, error: {} });

        const booking = await BookingService.createBooking({ flightId: 3, userId: 7, noOfSeats: 2 });

        expect(seatBody).toEqual({ seats: 2, dec: 1 });
        expect(created.totalCost).toBe(4000);
        expect(booking.totalCost).toBe(4000);
        expect(transaction.commits).toBe(1);
    });

    it("compensates with dec: 0 when the commit fails, then rethrows", async () => {
        const transaction = fakeTransaction({ commitFails: true });
        patch(db.sequelize, "transaction", async () => transaction);
        patch(BookingRepository.prototype, "createBooking", async () => bookingRow());

        const seatCalls = [];
        nock(FLIGHT_SERVICE)
            .get("/api/v1/flights/3")
            .reply(200, { success: true, data: { id: 3, price: 2000, departureTime: TOMORROW, totalSeats: 150 }, error: {} })
            .patch("/api/v1/flights/3/seats", (body) => { seatCalls.push(body); return true; })
            .times(2)
            .reply(200, { success: true, data: {}, error: {} });

        await expect(
            BookingService.createBooking({ flightId: 3, userId: 7, noOfSeats: 2 })
        ).rejects.toThrow("commit failed");

        expect(seatCalls).toEqual([{ seats: 2, dec: 1 }, { seats: 2, dec: 0 }]);
    });

    it("does not restore seats that were never reserved", async () => {
        const transaction = fakeTransaction();
        patch(db.sequelize, "transaction", async () => transaction);
        patch(BookingRepository.prototype, "createBooking", async () => { throw new Error("insert failed"); });

        let seatCalls = 0;
        nock(FLIGHT_SERVICE)
            .get("/api/v1/flights/3")
            .reply(200, { success: true, data: { id: 3, price: 2000, departureTime: TOMORROW, totalSeats: 150 }, error: {} })
            .patch("/api/v1/flights/3/seats")
            .reply(200, () => { seatCalls += 1; return { success: true }; });

        await expect(
            BookingService.createBooking({ flightId: 3, userId: 7, noOfSeats: 2 })
        ).rejects.toThrow("insert failed");

        expect(seatCalls).toBe(0);
        expect(transaction.rollbacks).toBe(1);
    });
});

describe("createBooking when the flight service says no", () => {
    it("passes on the reason and status instead of the raw axios error", async () => {
        const transaction = fakeTransaction();
        patch(db.sequelize, "transaction", async () => transaction);
        patch(BookingRepository.prototype, "createBooking", async () => bookingRow());

        // someone else took the last seat between the two calls
        nock(FLIGHT_SERVICE)
            .get("/api/v1/flights/3")
            .reply(200, { success: true, data: { id: 3, price: 2000, departureTime: TOMORROW, totalSeats: 2 }, error: {} })
            .patch("/api/v1/flights/3/seats")
            .reply(400, { success: false, data: {}, error: { explanation: "Not enough remaining seats" } });

        const error = await BookingService.createBooking({ flightId: 3, userId: 7, noOfSeats: 2 }).catch((e) => e);

        expect(error).toMatchObject({ statusCode: 400, explanation: "Not enough remaining seats" });
        expect(() => JSON.stringify(errorResponse(error))).not.toThrow();
        expect(transaction.rollbacks).toBe(1);
    });

    it("does not book a flight that already left", async () => {
        let transactions = 0;
        patch(db.sequelize, "transaction", async () => { transactions += 1; return fakeTransaction(); });
        nock(FLIGHT_SERVICE)
            .get("/api/v1/flights/3")
            .reply(200, { success: true, data: { id: 3, price: 2000, departureTime: "2020-01-01T09:00:00Z", totalSeats: 50 }, error: {} });

        await expect(
            BookingService.createBooking({ flightId: 3, userId: 7, noOfSeats: 1 })
        ).rejects.toMatchObject({ statusCode: 400, explanation: "This flight has already left" });
        expect(transactions).toBe(0);
    });

    it("gives 404 for a flight that does not exist", async () => {
        patch(db.sequelize, "transaction", async () => fakeTransaction());
        nock(FLIGHT_SERVICE)
            .get("/api/v1/flights/999")
            .reply(404, { success: false, data: {}, error: { explanation: "The flight you requested is not present" } });

        await expect(
            BookingService.createBooking({ flightId: 999, userId: 7, noOfSeats: 1 })
        ).rejects.toMatchObject({ statusCode: 404 });
    });

    it("gives 503 when the flight service is down", async () => {
        patch(db.sequelize, "transaction", async () => fakeTransaction());
        nock(FLIGHT_SERVICE).get("/api/v1/flights/3").replyWithError({ code: "ECONNREFUSED" });

        await expect(
            BookingService.createBooking({ flightId: 3, userId: 7, noOfSeats: 1 })
        ).rejects.toMatchObject({ statusCode: 503 });
    });
});

describe("makePayment", () => {
    it("returns the booking re-read AFTER the commit", async () => {
        const transaction = fakeTransaction();
        patch(db.sequelize, "transaction", async () => transaction);

        const reads = [];
        patch(BookingRepository.prototype, "get", async (id, tx) => {
            reads.push({ afterCommit: transaction.finished === "commit", tx });
            return bookingRow({ status: transaction.finished === "commit" ? "booked" : "initiated" });
        });
        patch(BookingRepository.prototype, "update", async () => [1]);
        patch(UserLookupService, "getUserEmail", async () => "owner@example.com");

        const result = await BookingService.makePayment({ bookingId: 11, userId: 7, totalCost: 4000 });

        expect(reads).toHaveLength(2);
        expect(reads[0].afterCommit).toBe(false);
        expect(reads[0].tx).toBe(transaction);
        // The second read happens after the commit and outside the transaction,
        // so it can only see committed state.
        expect(reads[1].afterCommit).toBe(true);
        expect(reads[1].tx).toBeUndefined();
        expect(result.status).toBe("booked");
    });

    it("names totalCost when the amount mismatches and leaves the status alone", async () => {
        const transaction = fakeTransaction();
        patch(db.sequelize, "transaction", async () => transaction);
        patch(BookingRepository.prototype, "get", async () => bookingRow({ totalCost: 4000 }));

        let updates = 0;
        patch(BookingRepository.prototype, "update", async () => { updates += 1; return [1]; });

        await expect(
            BookingService.makePayment({ bookingId: 11, userId: 7, totalCost: 1 })
        ).rejects.toMatchObject({ statusCode: 400, message: expect.stringContaining("totalCost") });

        expect(updates).toBe(0);
        expect(transaction.rollbacks).toBe(1);
    });

    it("notifies the booking OWNER, resolved through the Gateway lookup", async () => {
        const transaction = fakeTransaction();
        patch(db.sequelize, "transaction", async () => transaction);
        patch(BookingRepository.prototype, "get", async () => bookingRow({ userId: 42 }));
        patch(BookingRepository.prototype, "update", async () => [1]);

        nock(GATEWAY)
            .get("/api/v1/internal/users/42")
            .reply(200, { success: true, data: { id: 42, email: "owner42@example.com" }, error: {} });

        const published = [];
        patch(Queue, "sendData", async (payload) => { published.push(payload); return true; });

        await BookingService.makePayment({ bookingId: 11, userId: 42, totalCost: 4000 });

        expect(published).toHaveLength(1);
        expect(published[0].recipientEmail).toBe("owner42@example.com");
    });

    it("still succeeds when the recipient cannot be resolved or the queue fails", async () => {
        const transaction = fakeTransaction();
        patch(db.sequelize, "transaction", async () => transaction);
        patch(BookingRepository.prototype, "get", async () => bookingRow());
        patch(BookingRepository.prototype, "update", async () => [1]);

        // Unresolvable recipient: the lookup 404s, so no publish is attempted.
        nock(GATEWAY).get("/api/v1/internal/users/7").reply(404, { success: false, data: {}, error: {} });
        let publishes = 0;
        patch(Queue, "sendData", async () => { publishes += 1; throw new Error("no channel"); });

        await expect(
            BookingService.makePayment({ bookingId: 11, userId: 7, totalCost: 4000 })
        ).resolves.toMatchObject({ id: 11 });
        expect(publishes).toBe(0);

        // Resolvable recipient but a dead broker: the payment still succeeds.
        nock(GATEWAY)
            .get("/api/v1/internal/users/7")
            .reply(200, { success: true, data: { id: 7, email: "owner@example.com" }, error: {} });

        await expect(
            BookingService.makePayment({ bookingId: 11, userId: 7, totalCost: 4000 })
        ).resolves.toMatchObject({ id: 11 });
        expect(publishes).toBe(1);
    });

    it("cancels an expired booking and reports 400 'expired'", async () => {
        patch(ServerConfig, "BOOKING_EXPIRY_MS", 1000);
        const transactions = [];
        patch(db.sequelize, "transaction", async () => {
            const tx = fakeTransaction();
            transactions.push(tx);
            return tx;
        });

        const stale = bookingRow({ createdAt: new Date(Date.now() - 60000).toISOString() });
        patch(BookingRepository.prototype, "get", async () => stale);
        const updates = [];
        patch(BookingRepository.prototype, "update", async (id, data) => { updates.push(data); return [1]; });

        let seatBody;
        nock(FLIGHT_SERVICE)
            .patch("/api/v1/flights/3/seats", (body) => { seatBody = body; return true; })
            .reply(200, { success: true, data: {}, error: {} });

        await expect(
            BookingService.makePayment({ bookingId: 11, userId: 7, totalCost: 4000 })
        ).rejects.toMatchObject({ statusCode: 400, message: expect.stringContaining("expired") });

        expect(seatBody).toEqual({ seats: 2, dec: 0 });
        expect(updates).toEqual([{ status: "cancelled" }]);
        // The payment transaction rolled back; the cancellation committed.
        expect(transactions[0].rollbacks).toBe(1);
        expect(transactions[1].commits).toBe(1);
    });
});

describe("makePayment idempotency key", () => {
    it("saves the payment with its key in the same transaction", async () => {
        const transaction = fakeTransaction();
        patch(db.sequelize, "transaction", async () => transaction);
        patch(BookingRepository.prototype, "get", async () => bookingRow());
        patch(BookingRepository.prototype, "update", async () => [1]);
        patch(UserLookupService, "getUserEmail", async () => null);
        let saved;
        patch(PaymentRepository.prototype, "createPayment", async (data, tx) => { saved = { data, tx }; });

        await BookingService.makePayment({ bookingId: 11, userId: 7, totalCost: 4000, idempotencyKey: "k1" });

        expect(saved.data).toEqual({ bookingId: 11, userId: 7, amount: 4000, idempotencyKey: "k1" });
        expect(saved.tx).toBe(transaction);
    });

    it("gives the same booking back without a second payment or email when repeated", async () => {
        patch(db.sequelize, "transaction", async () => fakeTransaction());
        patch(BookingRepository.prototype, "get", async () => bookingRow({ status: "booked" }));
        let payments = 0, emails = 0;
        patch(PaymentRepository.prototype, "createPayment", async () => { payments += 1; });
        patch(Queue, "sendData", async () => { emails += 1; });

        const booking = await BookingService.makePayment({ bookingId: 11, userId: 7, totalCost: 4000, idempotencyKey: "first-key" });

        expect(booking.status).toBe("booked");
        expect(payments).toBe(0);
        expect(emails).toBe(0);
    });

    it("gives 409 when the key belongs to another payment", async () => {
        const transaction = fakeTransaction();
        patch(db.sequelize, "transaction", async () => transaction);
        patch(BookingRepository.prototype, "get", async () => bookingRow());
        patch(PaymentRepository.prototype, "createPayment", async () => {
            throw Object.assign(new Error("Validation error"), { name: "SequelizeUniqueConstraintError" });
        });

        await expect(
            BookingService.makePayment({ bookingId: 11, userId: 7, totalCost: 4000, idempotencyKey: "used" })
        ).rejects.toMatchObject({ statusCode: 409 });
        expect(transaction.rollbacks).toBe(1);
    });
});

describe("makePayment never changes a booking it should not", () => {
    const hourOld = new Date(Date.now() - 60 * 60 * 1000).toISOString();

    it.each([
        ["a paid booking again", bookingRow({ status: "booked" }), { userId: 7, totalCost: 4000 }, 409],
        ["an old paid booking again", bookingRow({ status: "booked", createdAt: hourOld }), { userId: 7, totalCost: 4000 }, 409],
        ["an old paid booking as another user", bookingRow({ status: "booked", createdAt: hourOld }), { userId: 99, totalCost: 1 }, 404],
        ["an old unpaid booking as another user", bookingRow({ createdAt: hourOld }), { userId: 99, totalCost: 4000 }, 404],
        ["a cancelled booking", bookingRow({ status: "cancelled" }), { userId: 7, totalCost: 4000 }, 400]
    ])("paying %s is refused", async (name, row, payment, statusCode) => {
        patch(db.sequelize, "transaction", async () => fakeTransaction());
        patch(BookingRepository.prototype, "get", async () => row);
        let updates = 0;
        patch(BookingRepository.prototype, "update", async () => { updates += 1; return [1]; });

        await expect(
            BookingService.makePayment({ bookingId: 11, ...payment })
        ).rejects.toMatchObject({ statusCode });

        expect(updates).toBe(0);
    });
});

describe("cancelBooking by the user", () => {
    function setup(row, { departureTime = TOMORROW, seatStatus = 200 } = {}) {
        const result = { transaction: fakeTransaction(), refunds: 0, emails: [], seats: null };
        let current = row;
        patch(db.sequelize, "transaction", async () => result.transaction);
        patch(BookingRepository.prototype, "get", async () => current);
        patch(BookingRepository.prototype, "update", async (id, data) => { current = { ...current, ...data }; return [1]; });
        patch(PaymentRepository.prototype, "markRefunded", async () => { result.refunds += 1; });
        patch(UserLookupService, "getUserEmail", async () => "owner@example.com");
        patch(Queue, "sendData", async (email) => { result.emails.push(email); });
        nock(FLIGHT_SERVICE)
            .get("/api/v1/flights/3").reply(200, { success: true, data: { id: 3, departureTime }, error: {} })
            .patch("/api/v1/flights/3/seats", (body) => { result.seats = body; return true; })
            .reply(seatStatus, { success: seatStatus === 200, data: {}, error: {} });
        return result;
    }
    const cancel = (userId = 7) => BookingService.cancelBooking({ bookingId: 11, userId });

    it("refunds a paid booking, returns the seats and sends an email", async () => {
        const result = setup(bookingRow({ status: "booked" }));

        await expect(cancel()).resolves.toMatchObject({ status: "cancelled" });

        expect(result.refunds).toBe(1);
        expect(result.seats).toEqual({ seats: 2, dec: 0 });
        expect(result.emails).toHaveLength(1);
        expect(result.emails[0].subject).toBe("Booking Cancelled");
        expect(result.transaction.commits).toBe(1);
    });

    it("does not refund or email for an unpaid booking", async () => {
        const result = setup(bookingRow());
        await cancel();
        expect(result.refunds).toBe(0);
        expect(result.emails).toEqual([]);
        expect(result.seats).toEqual({ seats: 2, dec: 0 });
    });

    it.each([
        ["booking of another user", bookingRow({ status: "booked" }), {}, 99, 404],
        ["flight that already left", bookingRow({ status: "booked" }), { departureTime: "2020-01-01T09:00:00Z" }, 7, 400],
        ["booking cancelled before", bookingRow({ status: "cancelled" }), {}, 7, 409]
    ])("refuses a %s", async (name, row, options, userId, statusCode) => {
        const result = setup(row, options);
        await expect(cancel(userId)).rejects.toMatchObject({ statusCode });
        expect(result.seats).toBeNull();
        expect(result.refunds).toBe(0);
    });

    it("keeps the booking when the seats cannot be returned", async () => {
        const result = setup(bookingRow({ status: "booked" }), { seatStatus: 500 });
        await expect(cancel()).rejects.toMatchObject({ statusCode: 503 });
        expect(result.transaction.commits).toBe(0);
        expect(result.transaction.rollbacks).toBe(1);
        expect(result.emails).toEqual([]);
    });
});

describe("cancelBookingsOfFlight", () => {
    it("cancels all, refunds only the paid ones and tells everyone", async () => {
        const rows = {
            1: bookingRow({ id: 1, status: "booked" }),
            2: bookingRow({ id: 2, status: "initiated" }),
            3: bookingRow({ id: 3, status: "cancelled" })   // the user cancelled it a moment ago
        };
        const refunds = [], emails = [];
        patch(db.sequelize, "transaction", async () => fakeTransaction());
        patch(BookingRepository.prototype, "getActiveByFlight", async () => [{ id: 1 }, { id: 2 }, { id: 3 }]);
        patch(BookingRepository.prototype, "get", async (id) => rows[id]);
        patch(BookingRepository.prototype, "update", async () => [1]);
        patch(PaymentRepository.prototype, "markRefunded", async (id) => { refunds.push(id); });
        patch(UserLookupService, "getUserEmail", async () => "user@example.com");
        patch(Queue, "sendData", async (email) => { emails.push(email.text); });

        await expect(BookingService.cancelBookingsOfFlight(3)).resolves.toBe(2);

        expect(refunds).toEqual([1]);
        expect(emails).toHaveLength(2);
        expect(emails[0]).toContain("refunded");
        expect(emails[1]).not.toContain("refunded");
    });
});

describe("cancelUnpaidBooking", () => {
    function setup(row) {
        const transaction = fakeTransaction();
        const updates = [];
        patch(db.sequelize, "transaction", async () => transaction);
        patch(BookingRepository.prototype, "get", async () => row);
        patch(BookingRepository.prototype, "update", async (id, data) => { updates.push(data); return [1]; });
        return { transaction, updates };
    }

    it("cancels the booking and returns its seats", async () => {
        const { transaction, updates } = setup(bookingRow({ noOfSeats: 3 }));
        let seatBody;
        nock(FLIGHT_SERVICE)
            .patch("/api/v1/flights/3/seats", (body) => { seatBody = body; return true; })
            .reply(200, { success: true, data: {}, error: {} });

        await expect(BookingService.cancelUnpaidBooking(11)).resolves.toBe(true);

        expect(seatBody).toEqual({ seats: 3, dec: 0 });
        expect(updates).toEqual([{ status: "cancelled" }]);
        expect(transaction.commits).toBe(1);
    });

    it("does not touch a booking that got paid in the meantime", async () => {
        const { updates } = setup(bookingRow({ status: "booked" }));

        await expect(BookingService.cancelUnpaidBooking(11)).resolves.toBe(false);

        expect(updates).toEqual([]);
    });

    it("rolls back when the seats cannot be returned, so the next run can retry", async () => {
        const { transaction } = setup(bookingRow());
        nock(FLIGHT_SERVICE).patch("/api/v1/flights/3/seats").replyWithError({ code: "ECONNREFUSED" });

        await expect(BookingService.cancelUnpaidBooking(11)).rejects.toMatchObject({ statusCode: 503 });

        expect(transaction.commits).toBe(0);
        expect(transaction.rollbacks).toBe(1);
    });

    it("still cancels when the flight does not exist anymore", async () => {
        const { transaction } = setup(bookingRow());
        nock(FLIGHT_SERVICE).patch("/api/v1/flights/3/seats").reply(404, { success: false, data: {}, error: {} });

        await expect(BookingService.cancelUnpaidBooking(11)).resolves.toBe(true);

        expect(transaction.commits).toBe(1);
    });
});

describe("cancelExpiredBookings", () => {
    it("continues with the other bookings when one of them fails", async () => {
        patch(db.sequelize, "transaction", async () => fakeTransaction());
        patch(BookingRepository.prototype, "getUnpaidBefore", async () => [{ id: 1 }, { id: 2 }]);
        patch(BookingRepository.prototype, "get", async (id) => bookingRow({ id, flightId: id }));
        patch(BookingRepository.prototype, "update", async () => [1]);
        nock(FLIGHT_SERVICE)
            .patch("/api/v1/flights/1/seats").replyWithError({ code: "ECONNREFUSED" })
            .patch("/api/v1/flights/2/seats").reply(200, { success: true, data: {}, error: {} });

        await expect(BookingService.cancelExpiredBookings()).resolves.toBe(1);
    });
});

describe("getBookingsByUser", () => {
    it("asks for at most 100 rows and enriches one request per DISTINCT flightId", async () => {
        let seenArgs;
        patch(BookingRepository.prototype, "getByUserId", async (userId, limit) => {
            seenArgs = { userId, limit };
            return [
                bookingRow({ id: 1, flightId: 3 }),
                bookingRow({ id: 2, flightId: 3 }),
                bookingRow({ id: 3, flightId: 4 })
            ];
        });

        let flight3Calls = 0;
        let flight4Calls = 0;
        nock(FLIGHT_SERVICE)
            .get("/api/v1/flights/3")
            .reply(200, () => { flight3Calls += 1; return { success: true, data: { id: 3, flightNumber: "AI-1" }, error: {} }; })
            .get("/api/v1/flights/4")
            .reply(200, () => { flight4Calls += 1; return { success: true, data: { id: 4, flightNumber: "AI-2" }, error: {} }; });

        const bookings = await BookingService.getBookingsByUser(7);

        expect(seenArgs).toEqual({ userId: 7, limit: 100 });
        // Three bookings, two distinct flights, two requests.
        expect(flight3Calls).toBe(1);
        expect(flight4Calls).toBe(1);
        expect(bookings.map((b) => b.flight.flightNumber)).toEqual(["AI-1", "AI-1", "AI-2"]);
    });

    it("omits `flight` for a failed lookup and still returns the bookings", async () => {
        patch(BookingRepository.prototype, "getByUserId", async () => [
            bookingRow({ id: 1, flightId: 3 }),
            bookingRow({ id: 2, flightId: 4 })
        ]);

        nock(FLIGHT_SERVICE)
            .get("/api/v1/flights/3")
            .replyWithError({ code: "ECONNREFUSED" })
            .get("/api/v1/flights/4")
            .reply(200, { success: true, data: { id: 4, flightNumber: "AI-2" }, error: {} });

        const bookings = await BookingService.getBookingsByUser(7);

        expect(bookings).toHaveLength(2);
        expect("flight" in bookings[0]).toBe(false);
        expect(bookings[0].id).toBe(1);
        expect(bookings[1].flight.flightNumber).toBe("AI-2");
    });

    it("returns an empty array without any flight lookup when the user has no bookings", async () => {
        patch(BookingRepository.prototype, "getByUserId", async () => []);
        // No nock interceptor is registered: any outbound request would fail.
        await expect(BookingService.getBookingsByUser(7)).resolves.toEqual([]);
    });
});
