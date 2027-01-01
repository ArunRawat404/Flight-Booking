import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { createRequire } from "module";

const require = createRequire(import.meta.url);
const FlightRepository = require("../../src/repositories/flight_repository.js");
const FlightService = require("../../src/services/flight_service.js");
const { buildSchedule, DAILY_FLIGHTS } = require("../../src/utils/common/sample_flights.js");

const savedGet = FlightRepository.prototype.getFlightWithAssociations;
let flight;
beforeEach(() => {
    flight = { id: 3, price: 4000, status: "scheduled", demoUserId: 7, departureTime: new Date(Date.now() + 86400000), async save() {} };
    FlightRepository.prototype.getFlightWithAssociations = async () => flight;
});
afterEach(() => { FlightRepository.prototype.getFlightWithAssociations = savedGet; });

const demo = (demoUserId) => ({ isService: false, demoUserId });

describe("flights of a demo user", () => {
    it("are visible only to that user and to our services", async () => {
        await expect(FlightService.getFlight(3, demo(7))).resolves.toBe(flight);
        await expect(FlightService.getFlight(3, { isService: true, demoUserId: null })).resolves.toBe(flight);
        await expect(FlightService.getFlight(3, demo(8))).rejects.toMatchObject({ statusCode: 404 });
        await expect(FlightService.getFlight(3)).rejects.toMatchObject({ statusCode: 404 });
    });

    it("are the only ones a demo user can change", async () => {
        await expect(FlightService.updateFlight(3, { price: 1 }, demo(7))).resolves.toMatchObject({ price: 1 });
        flight.demoUserId = null;
        await expect(FlightService.updateFlight(3, { price: 1 }, demo(7))).rejects.toMatchObject({ statusCode: 403 });
        await expect(FlightService.cancelFlight(3, demo(7))).rejects.toMatchObject({ statusCode: 403 });
        await expect(FlightService.updateFlight(3, { price: 2 })).resolves.toMatchObject({ price: 2 });
    });
});

describe("sample flights", () => {
    it("cover every day and leave out flights which already left", () => {
        const now = new Date(2027, 0, 1, 12, 0);
        const schedule = buildSchedule(now, 3);
        const perDay = [1, 2, 3].map((day) => schedule.filter((f) => f.departureTime.getDate() === day).length);

        expect(perDay[0]).toBeLessThan(DAILY_FLIGHTS.length);
        expect(perDay.slice(1)).toEqual([DAILY_FLIGHTS.length, DAILY_FLIGHTS.length]);
        const prices = new Set(buildSchedule(now, 14).filter((f) => f.flightNumber === "SKY-101").map((f) => f.price));
        expect(prices.size).toBeGreaterThan(3);
        expect(buildSchedule(now, 14)).toEqual(buildSchedule(now, 14));
        expect(schedule.every((f) => f.departureTime > now && f.arrivalTime > f.departureTime)).toBe(true);
    });
});
