import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { createRequire } from "module";

const require = createRequire(import.meta.url);
const FlightMiddlewares = require("../../src/middlewares/flight_middlewares.js");
const FlightRepository = require("../../src/repositories/flight_repository.js");
const BookingClientService = require("../../src/services/booking_client_service.js");
const FlightService = require("../../src/services/flight_service.js");

const savedGet = FlightRepository.prototype.getFlightWithAssociations;
const savedCancel = BookingClientService.cancelBookingsOfFlight;
let flight;

beforeEach(() => {
    flight = {
        id: 3, price: 4000, boardingGate: "A1", status: "scheduled", saves: 0,
        departureTime: new Date(Date.now() + 86400000),
        async save() { this.saves += 1; },
        toJSON() { return { id: this.id, status: this.status }; }
    };
    FlightRepository.prototype.getFlightWithAssociations = async () => flight;
    BookingClientService.cancelBookingsOfFlight = async () => 2;
});
afterEach(() => {
    FlightRepository.prototype.getFlightWithAssociations = savedGet;
    BookingClientService.cancelBookingsOfFlight = savedCancel;
});

describe("updateFlight", () => {
    it("changes only what is sent", async () => {
        await expect(FlightService.updateFlight(3, { price: 4500 })).resolves.toMatchObject({ price: 4500, boardingGate: "A1" });
        expect(flight.saves).toBe(1);
    });

    it("does not change a cancelled or finished flight", async () => {
        flight.status = "cancelled";
        await expect(FlightService.updateFlight(3, { price: 1 })).rejects.toMatchObject({ statusCode: 409 });
        flight.status = "scheduled";
        flight.departureTime = new Date("2020-01-01");
        await expect(FlightService.updateFlight(3, { price: 1 })).rejects.toMatchObject({ statusCode: 400 });
        expect(flight.saves).toBe(0);
    });

    it.each([[{}], [{ price: 0 }], [{ price: "abc" }], [{ boardingGate: 12 }], [{ boardingGate: "much too long gate" }]])("refuses %o", (body) => {
        let status, called = false;
        const res = { status(code) { status = code; return this; }, json() { return this; } };
        FlightMiddlewares.validateUpdateRequest({ body }, res, () => { called = true; });
        expect(called).toBe(false);
        expect(status).toBe(400);
    });
});

describe("cancelFlight", () => {
    it("stops new bookings before cancelling the old ones", async () => {
        let statusWhenCalled;
        BookingClientService.cancelBookingsOfFlight = async () => { statusWhenCalled = flight.status; return 2; };

        await expect(FlightService.cancelFlight(3)).resolves.toEqual({ id: 3, status: "cancelled", cancelledBookings: 2 });
        expect(statusWhenCalled).toBe("cancelled");
        expect(flight.saves).toBe(1);
    });

    it("can be repeated when the bookings could not be cancelled the first time", async () => {
        flight.status = "cancelled";
        await expect(FlightService.cancelFlight(3)).resolves.toMatchObject({ cancelledBookings: 2 });
    });
});
