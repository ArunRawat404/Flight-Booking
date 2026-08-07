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

// Requires happen AFTER the environment is in place: config.js reads process.env
// at require time and `test` resolves the `_test` schema.
const db = require("../../src/models");
const flightService = require("../../src/services/flight_service");

const TOKEN = `P30${process.pid}${Date.now().toString().slice(-6)}`;

const LANE_COUNT = 4;
const BAND_WIDTH = 1000;

/** Local-time Date for `day` days from now at `hour`:00. */
function dayAt(day, hour) {
    const date = new Date();
    date.setDate(date.getDate() + day);
    date.setHours(hour, 0, 0, 0);
    return date;
}

/** `YYYY-MM-DD` in LOCAL time, matching how the service reads `tripDate`. */
function localDateString(date) {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
}

function sameCalendarDay(a, b) {
    return localDateString(new Date(a)) === localDateString(new Date(b));
}

const CODE_ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";

async function freshAirportCode(claimed) {
    for (let attempt = 0; attempt < 50; attempt += 1) {
        let code = "";
        for (let i = 0; i < 4; i += 1) {
            code += CODE_ALPHABET[Math.floor(Math.random() * CODE_ALPHABET.length)];
        }
        if (claimed.has(code)) continue;
        const existing = await db.Airport.findOne({ where: { code } });
        if (existing) continue;
        claimed.add(code);
        return code;
    }
    throw new Error("Could not allocate an unused airport code for the fixture");
}

/** Fixture bookkeeping, so teardown removes exactly what this run created. */
const created = { cityId: null, airplaneId: null, airportIds: [], flightIds: [] };

/** lane index -> { departureCode, arrivalCode, bandMin, bandMax, tripDate } */
const lanes = [];

/** Every fixture flight, as a plain reference record for the local predicate. */
const fixtureFlights = [];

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

    const airplane = await db.Airplane.create({ modelNumber: `MDL${TOKEN}`, capacity: 1000 });
    created.airplaneId = airplane.id;

    const claimedCodes = new Set();

    for (let lane = 0; lane < LANE_COUNT; lane += 1) {
        const departureCode = await freshAirportCode(claimedCodes);
        const arrivalCode = await freshAirportCode(claimedCodes);

        const departureAirport = await db.Airport.create({
            name: `Dep ${lane} ${TOKEN}`,
            code: departureCode,
            address: `dep-${lane}-${TOKEN}`,
            cityId: city.id
        });
        const arrivalAirport = await db.Airport.create({
            name: `Arr ${lane} ${TOKEN}`,
            code: arrivalCode,
            address: `arr-${lane}-${TOKEN}`,
            cityId: city.id
        });
        created.airportIds.push(departureAirport.id, arrivalAirport.id);

        const bandMin = 2000 + lane * 2 * BAND_WIDTH;
        const bandMax = bandMin + BAND_WIDTH - 1;
        // Each lane departs on its own calendar day, so `tripDate` is a second
        // independent axis of disjointness alongside the route and the price band.
        const tripDate = dayAt(lane + 1, 6);

        lanes.push({ lane, departureCode, arrivalCode, bandMin, bandMax, tripDate });

        const plan = [
            { price: bandMin + 100, totalSeats: 90, departure: dayAt(lane + 1, 6) },
            { price: bandMin + 300, totalSeats: 40, departure: dayAt(lane + 1, 10) },
            { price: bandMin + 700, totalSeats: 10, departure: dayAt(lane + 1, 15) },
            { price: bandMax + 500, totalSeats: 90, departure: dayAt(lane + 1, 18) },
            { price: bandMin + 500, totalSeats: 90, departure: dayAt(lane + 6, 9) }
        ];

        for (const [index, row] of plan.entries()) {
            const flight = await db.Flight.create({
                flightNumber: `FN${lane}${index}${TOKEN}`,
                airplaneId: airplane.id,
                departureAirportId: departureCode,
                arrivalAirportId: arrivalCode,
                departureTime: row.departure,
                arrivalTime: new Date(row.departure.getTime() + 2 * 3600 * 1000),
                price: row.price,
                boardingGate: "G1",
                totalSeats: row.totalSeats
            });
            created.flightIds.push(flight.id);
            fixtureFlights.push({
                id: flight.id,
                lane,
                departureAirportId: departureCode,
                arrivalAirportId: arrivalCode,
                price: row.price,
                totalSeats: row.totalSeats,
                departureTime: row.departure
            });
        }
    }
}, 120000);

afterAll(async () => {
    if (created.flightIds.length) await db.Flight.destroy({ where: { id: created.flightIds } });
    if (created.airplaneId) await db.Airplane.destroy({ where: { id: created.airplaneId } });
    if (created.airportIds.length) await db.Airport.destroy({ where: { id: created.airportIds } });
    if (created.cityId) await db.City.destroy({ where: { id: created.cityId } });
    await db.sequelize.close();
}, 60000);

function matchesOwnFilters(flight, search) {
    if (flight.departureAirportId !== search.departureCode) return false;
    if (flight.arrivalAirportId !== search.arrivalCode) return false;
    if (flight.price < search.priceMin || flight.price > search.priceMax) return false;
    if (flight.totalSeats < search.travelers) return false;
    if (search.tripDate && !sameCalendarDay(flight.departureTime, search.tripDate)) return false;
    return true;
}

/** Turn a generated search into the query object the HTTP layer would hand the service. */
function toQuery(search) {
    const query = {
        trips: `${search.departureCode}-${search.arrivalCode}`,
        price: `${search.priceMin}-${search.priceMax}`,
        travelers: String(search.travelers)
    };
    if (search.tripDate) query.tripDate = localDateString(search.tripDate);
    if (search.sortDirection) query.sort = `price_${search.sortDirection}`;
    return query;
}

function searchArbitrary(lane) {
    return fc.record({
        priceOffsets: fc.tuple(
            fc.integer({ min: 0, max: BAND_WIDTH - 1 }),
            fc.integer({ min: 0, max: BAND_WIDTH - 1 })
        ),
        travelers: fc.integer({ min: 1, max: 100 }),
        withTripDate: fc.boolean(),
        sortDirection: fc.constantFrom(undefined, "ASC", "DESC")
    }).map(({ priceOffsets, travelers, withTripDate, sortDirection }) => {
        const [low, high] = [...priceOffsets].sort((a, b) => a - b);
        return {
            lane: lane.lane,
            departureCode: lane.departureCode,
            arrivalCode: lane.arrivalCode,
            priceMin: lane.bandMin + low,
            priceMax: lane.bandMin + high,
            travelers,
            tripDate: withTripDate ? lane.tripDate : null,
            sortDirection
        };
    });
}

describe("Flight filtering does not leak between requests", () => {
    it("gives every concurrent search exactly the flights matching its OWN filters", async () => {
        await fc.assert(
            fc.asyncProperty(
                // At least two searches, or there is no interleaving to observe.
                fc.uniqueArray(fc.integer({ min: 0, max: LANE_COUNT - 1 }), { minLength: 2, maxLength: LANE_COUNT })
                    .chain((laneIndexes) => fc.tuple(...laneIndexes.map((index) => searchArbitrary(lanes[index])))),
                async (searches) => {
                    const responses = await Promise.all(
                        searches.map((search) => flightService.getAllFlights(toQuery(search)))
                    );

                    for (const [index, search] of searches.entries()) {
                        const returned = responses[index].map((flight) => ({
                            id: flight.id,
                            departureAirportId: flight.departureAirportId,
                            arrivalAirportId: flight.arrivalAirportId,
                            price: Number(flight.price),
                            totalSeats: Number(flight.totalSeats),
                            departureTime: flight.departureTime
                        }));

                        // 1. Soundness: nothing in the response violates this request's
                        //    own filters.
                        for (const flight of returned) {
                            expect(matchesOwnFilters(flight, search)).toBe(true);
                        }

                        const foreignLaneIds = new Set(
                            fixtureFlights.filter((flight) => flight.lane !== search.lane).map((flight) => flight.id)
                        );
                        for (const flight of returned) {
                            expect(foreignLaneIds.has(flight.id)).toBe(false);
                        }

                        const expectedIds = fixtureFlights
                            .filter((flight) => matchesOwnFilters(flight, search))
                            .map((flight) => flight.id)
                            .sort((a, b) => a - b);
                        const returnedIds = returned.map((flight) => flight.id).sort((a, b) => a - b);
                        expect(returnedIds).toEqual(expectedIds);

                        // 4. The order is this request's own `sort` term.
                        if (search.sortDirection) {
                            const prices = returned.map((flight) => flight.price);
                            const sorted = [...prices].sort((a, b) => (
                                search.sortDirection === "ASC" ? a - b : b - a
                            ));
                            expect(prices).toEqual(sorted);
                        }
                    }
                }
            ),
            { numRuns: 30 }
        );
    }, 300000);

    it("does not let a concurrent narrow search filter an unfiltered search", async () => {
        const allFixtureIds = fixtureFlights.map((flight) => flight.id).sort((a, b) => a - b);

        await fc.assert(
            fc.asyncProperty(
                fc.uniqueArray(fc.integer({ min: 0, max: LANE_COUNT - 1 }), { minLength: 1, maxLength: LANE_COUNT })
                    .chain((laneIndexes) => fc.tuple(...laneIndexes.map((index) => searchArbitrary(lanes[index])))),
                async (searches) => {
                    const [unfiltered, ...filtered] = await Promise.all([
                        flightService.getAllFlights({}),
                        ...searches.map((search) => flightService.getAllFlights(toQuery(search)))
                    ]);

                    const unfilteredIds = new Set(unfiltered.map((flight) => flight.id));
                    for (const id of allFixtureIds) {
                        expect(unfilteredIds.has(id)).toBe(true);
                    }

                    // And the narrow searches are still correct next to it.
                    for (const [index, search] of searches.entries()) {
                        for (const flight of filtered[index]) {
                            expect(matchesOwnFilters({
                                departureAirportId: flight.departureAirportId,
                                arrivalAirportId: flight.arrivalAirportId,
                                price: Number(flight.price),
                                totalSeats: Number(flight.totalSeats),
                                departureTime: flight.departureTime
                            }, search)).toBe(true);
                        }
                    }
                }
            ),
            { numRuns: 20 }
        );
    }, 300000);
});
