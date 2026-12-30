import { describe, it, expect, afterEach } from "vitest";
import { createRequire } from "module";

const require = createRequire(import.meta.url);
const FlightMiddlewares = require("../../src/middlewares/flight_middlewares.js");
const AirplaneRepository = require("../../src/repositories/airplane_repository.js");
const FlightRepository = require("../../src/repositories/flight_repository.js");
const FlightService = require("../../src/services/flight_service.js");

const DAY = 24 * 60 * 60 * 1000;
const FLIGHT = {
    flightNumber: "AI-101",
    airplaneId: 1,
    departureAirportId: "DEL",
    arrivalAirportId: "BOM",
    departureTime: new Date(Date.now() + DAY).toISOString(),
    arrivalTime: new Date(Date.now() + DAY + 2 * 60 * 60 * 1000).toISOString(),
    price: 4000,
    totalSeats: 100
};

function validate(changes) {
    const result = { ok: false };
    const res = {
        status(code) { result.status = code; return this; },
        json(body) { result.explanation = String(body.error.explanation); return this; }
    };
    FlightMiddlewares.validateCreateRequest({ body: { ...FLIGHT, ...changes } }, res, () => { result.ok = true; });
    return result;
}

describe("validateCreateRequest", () => {
    it("accepts a correct flight", () => {
        expect(validate({}).ok).toBe(true);
    });

    it.each([
        ["same airport", { arrivalAirportId: "del" }, /cannot be the same/],
        ["negative price", { price: -500 }, /Price/],
        ["half a seat", { totalSeats: 1.5 }, /Total seats/],
        ["wrong date", { departureTime: "tomorrow" }, /valid dates/],
        ["flight in the past", { departureTime: "2020-01-01T09:00:00Z" }, /future/],
        ["arrival before departure", { arrivalTime: new Date(Date.now() + DAY - 1000).toISOString() }, /later than arrival/]
    ])("rejects %s", (name, changes, message) => {
        const result = validate(changes);
        expect(result.status).toBe(400);
        expect(result.explanation).toMatch(message);
    });
});

describe("createFlight", () => {
    const savedGet = AirplaneRepository.prototype.get;
    const savedCreate = FlightRepository.prototype.create;
    afterEach(() => {
        AirplaneRepository.prototype.get = savedGet;
        FlightRepository.prototype.create = savedCreate;
    });

    it("does not allow more seats than the airplane has", async () => {
        AirplaneRepository.prototype.get = async () => ({ id: 1, capacity: 180 });
        FlightRepository.prototype.create = async (data) => data;

        await expect(FlightService.createFlight({ ...FLIGHT, totalSeats: 181 }))
            .rejects.toMatchObject({ statusCode: 400, explanation: "This airplane has only 180 seats" });
        await expect(FlightService.createFlight({ ...FLIGHT, totalSeats: 180 })).resolves.toMatchObject({ totalSeats: 180 });
    });
});
