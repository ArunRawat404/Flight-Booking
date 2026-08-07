import { describe, it, expect, beforeAll, afterAll } from "vitest";
import fc from "fast-check";
import { createRequire } from "node:module";
import path from "node:path";
import dotenv from "dotenv";

const require = createRequire(import.meta.url);

dotenv.config({ path: path.resolve(__dirname, "../../../../.env") });

process.env.NODE_ENV = "test";
process.env.DB_HOST = process.env.DB_HOST || "127.0.0.1";
process.env.DB_PORT = process.env.DB_PORT || process.env.DB_HOST_PORT || "3307";
process.env.DB_NAME = process.env.DB_NAME || process.env.FLIGHT_DB_NAME || "flight_service_db";

// Requires happen AFTER the environment is in place: config.js reads
// process.env at require time and `test` resolves the `_test` schema.
const db = require("../../src/models");
const FlightRepository = require("../../src/repositories/flight_repository");
const flightService = require("../../src/services/flight_service");

const repository = new FlightRepository();

const TOKEN = `P31${process.pid}${Date.now().toString().slice(-6)}`;

let flightId;
const created = { cityId: null, airportIds: [], airplaneId: null, flightId: null };

/** Read the stored count straight from the table, bypassing every instance cache. */
async function storedSeats() {
    const [row] = await db.sequelize.query(
        "SELECT totalSeats FROM Flights WHERE id = ?",
        { replacements: [flightId], type: db.Sequelize.QueryTypes.SELECT }
    );
    return Number(row.totalSeats);
}

/** Put the fixture row back to a known starting count without going through the repository. */
async function setSeats(seats) {
    await db.sequelize.query(
        "UPDATE Flights SET totalSeats = ? WHERE id = ?",
        { replacements: [seats, flightId], type: db.Sequelize.QueryTypes.UPDATE }
    );
}

const reserve = (seats) => repository.updateRemainingSeats(flightId, seats, 1);
const release = (seats) => repository.updateRemainingSeats(flightId, seats, 0);

beforeAll(async () => {
    try {
        await db.sequelize.authenticate();
    } catch (error) {
        throw new Error(
            `This test needs the real ${process.env.DB_NAME}_test schema on ` +
            `${process.env.DB_HOST}:${process.env.DB_PORT}. Start the stack and run ` +
            `NODE_ENV=test npx sequelize-cli db:migrate. Underlying error: ${error.message}`
        );
    }

    const city = await db.City.create({ name: `City ${TOKEN}` });
    created.cityId = city.id;

    const departure = await db.Airport.create({
        name: `Departure ${TOKEN}`, code: `D${TOKEN}`, address: `dep-${TOKEN}`, cityId: city.id
    });
    const arrival = await db.Airport.create({
        name: `Arrival ${TOKEN}`, code: `A${TOKEN}`, address: `arr-${TOKEN}`, cityId: city.id
    });
    created.airportIds = [departure.id, arrival.id];

    const airplane = await db.Airplane.create({ modelNumber: `MDL${TOKEN}`, capacity: 1000 });
    created.airplaneId = airplane.id;

    const flight = await db.Flight.create({
        flightNumber: `FN${TOKEN}`,
        airplaneId: airplane.id,
        departureAirportId: departure.code,
        arrivalAirportId: arrival.code,
        departureTime: new Date(Date.now() + 86400000),
        arrivalTime: new Date(Date.now() + 90000000),
        price: 4200,
        boardingGate: "G1",
        totalSeats: 100
    });
    created.flightId = flight.id;
    flightId = flight.id;
}, 60000);

afterAll(async () => {
    if (created.flightId) await db.Flight.destroy({ where: { id: created.flightId } });
    if (created.airplaneId) await db.Airplane.destroy({ where: { id: created.airplaneId } });
    if (created.airportIds.length) await db.Airport.destroy({ where: { id: created.airportIds } });
    if (created.cityId) await db.City.destroy({ where: { id: created.cityId } });
    await db.sequelize.close();
}, 60000);

describe("Seat conservation", () => {
    it("dec:1 decreases the stored count by k and dec:0 increases it by k", async () => {
        await fc.assert(
            fc.asyncProperty(
                fc.integer({ min: 0, max: 400 }),
                fc.integer({ min: 0, max: 400 }),
                async (start, k) => {
                    const seats = Math.min(k, start); // a decrement within range
                    await setSeats(start);

                    const reserved = await reserve(seats);
                    expect(Number(reserved.totalSeats)).toBe(start - seats);
                    expect(await storedSeats()).toBe(start - seats);

                    const restored = await release(seats);
                    expect(Number(restored.totalSeats)).toBe(start);
                    // reserve-then-restore returns to S
                    expect(await storedSeats()).toBe(start);
                }
            ),
            { numRuns: 100 }
        );
    }, 180000);

    it("treats an absent dec as an increment", async () => {
        await fc.assert(
            fc.asyncProperty(
                fc.integer({ min: 0, max: 400 }),
                fc.integer({ min: 0, max: 50 }),
                async (start, k) => {
                    await setSeats(start);
                    const updated = await flightService.updateSeats({ flightId, seats: k });
                    expect(Number(updated.totalSeats)).toBe(start + k);
                    expect(await storedSeats()).toBe(start + k);
                }
            ),
            { numRuns: 100 }
        );
    }, 180000);

    it("rejects a below-zero decrement with 400 and leaves the stored count unchanged", async () => {
        await fc.assert(
            fc.asyncProperty(
                fc.integer({ min: 0, max: 200 }),
                fc.integer({ min: 1, max: 200 }),
                async (start, overshoot) => {
                    await setSeats(start);

                    let thrown;
                    try {
                        await reserve(start + overshoot);
                    } catch (error) {
                        thrown = error;
                    }

                    expect(thrown).toBeDefined();
                    expect(thrown.statusCode).toBe(400);
                    expect(thrown.message).toBe("Not enough remaining seats");
                    expect(await storedSeats()).toBe(start);
                }
            ),
            { numRuns: 100 }
        );
    }, 180000);

    it("conserves seats under concurrent reserve batches and never goes negative", async () => {
        await fc.assert(
            fc.asyncProperty(
                fc.array(fc.integer({ min: 1, max: 20 }), { minLength: 2, maxLength: 5 }),
                fc.integer({ min: 0, max: 50 }),
                async (deltas, slack) => {
                    const demand = deltas.reduce((sum, d) => sum + d, 0);
                    const start = demand + slack;
                    await setSeats(start);

                    const reserved = await Promise.all(deltas.map(reserve));
                    for (const flight of reserved) {
                        expect(Number(flight.totalSeats)).toBeGreaterThanOrEqual(0);
                    }
                    expect(await storedSeats()).toBe(start - demand);

                    // reserve-then-restore returns to S
                    const restored = await Promise.all(deltas.map(release));
                    for (const flight of restored) {
                        expect(Number(flight.totalSeats)).toBeGreaterThanOrEqual(0);
                    }
                    expect(await storedSeats()).toBe(start);
                }
            ),
            { numRuns: 40 }
        );
    }, 300000);

    it("never oversells under a concurrent batch that exceeds the remaining seats", async () => {
        await fc.assert(
            fc.asyncProperty(
                fc.array(fc.integer({ min: 1, max: 10 }), { minLength: 2, maxLength: 5 }),
                fc.integer({ min: 0, max: 15 }),
                async (deltas, start) => {
                    await setSeats(start);

                    const outcomes = await Promise.all(deltas.map(
                        (seats) => reserve(seats).then(
                            (flight) => ({ ok: true, seats, remaining: Number(flight.totalSeats) }),
                            (error) => ({ ok: false, seats, statusCode: error.statusCode })
                        )
                    ));

                    let consumed = 0;
                    for (const outcome of outcomes) {
                        if (outcome.ok) {
                            consumed += outcome.seats;
                            // no observed count is ever negative
                            expect(outcome.remaining).toBeGreaterThanOrEqual(0);
                        } else {
                            expect(outcome.statusCode).toBe(400);
                        }
                    }

                    // Exactly the successful reservations were applied, nothing
                    // more and nothing less, and the row never went below zero.
                    const finalSeats = await storedSeats();
                    expect(consumed).toBeLessThanOrEqual(start);
                    expect(finalSeats).toBe(start - consumed);
                    expect(finalSeats).toBeGreaterThanOrEqual(0);

                    // Restoring every successful reservation returns to S.
                    for (const outcome of outcomes.filter((o) => o.ok)) {
                        await release(outcome.seats);
                    }
                    expect(await storedSeats()).toBe(start);
                }
            ),
            { numRuns: 40 }
        );
    }, 300000);
});
