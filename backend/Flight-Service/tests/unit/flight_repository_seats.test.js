import { describe, it, expect, beforeEach } from "vitest";
import { createRequire } from "node:module";
import path from "node:path";
import Module from "node:module";

const require = createRequire(import.meta.url);
const modelsPath = require.resolve("../../src/models");

// ---------------------------------------------------------------- stub models

let calls = [];
let storedSeats = 0;
let flightExists = true;
let transaction;

function makeTransaction() {
    const tx = {
        LOCK: { UPDATE: "UPDATE" },
        committed: false,
        rolledBack: false
    };
    tx.commit = async () => { tx.committed = true; calls.push({ op: "commit" }); };
    tx.rollback = async () => { tx.rolledBack = true; calls.push({ op: "rollback" }); };
    return tx;
}

const flightInstance = {
    id: 1,
    get totalSeats() { return storedSeats; },
    async decrement(field, options) {
        calls.push({ op: "decrement", field, options });
        storedSeats -= options.by;
    },
    async increment(field, options) {
        calls.push({ op: "increment", field, options });
        storedSeats += options.by;
    },
    async reload(options) {
        calls.push({ op: "reload", options });
    }
};

const modelsStub = {
    Flight: {
        name: "Flight",
        async findByPk(id, options) {
            calls.push({ op: "findByPk", id, options });
            return flightExists ? flightInstance : null;
        }
    },
    Airplane: { name: "Airplane" },
    Airport: { name: "Airport" },
    City: { name: "City" },
    sequelize: {
        async transaction() {
            transaction = makeTransaction();
            calls.push({ op: "transaction" });
            return transaction;
        },
        async query(sql, options) {
            calls.push({ op: "query", sql, options });
            return [];
        }
    }
};

const stubModule = new Module(modelsPath);
stubModule.exports = modelsStub;
stubModule.loaded = true;
stubModule.filename = modelsPath;
stubModule.paths = Module._nodeModulePaths(path.dirname(modelsPath));
require.cache[modelsPath] = stubModule;

const FlightRepository = require("../../src/repositories/flight_repository");
const AppError = require("../../src/utils/errors/app_error");

const repository = new FlightRepository();

function find(op) {
    return calls.find((call) => call.op === op);
}

beforeEach(() => {
    calls = [];
    storedSeats = 10;
    flightExists = true;
    transaction = undefined;
});

describe("updateRemainingSeats - one transaction", () => {
    it("carries the same transaction in the single options object of every database call", async () => {
        await repository.updateRemainingSeats(1, 3, true);

        const lock = find("query");
        expect(lock.sql).toBe("SELECT * FROM Flights WHERE Flights.id = ? FOR UPDATE;");
        expect(lock.options.replacements).toEqual([1]);
        expect(lock.options.type).toBe("SELECT");
        expect(lock.options.transaction).toBe(transaction);

        const read = find("findByPk");
        expect(read.options.transaction).toBe(transaction);
        expect(read.options.lock).toBe(true);

        const write = find("decrement");
        expect(write.options).toEqual({ by: 3, transaction });

        expect(find("reload").options.transaction).toBe(transaction);
        expect(transaction.committed).toBe(true);
        expect(transaction.rolledBack).toBe(false);
    });

    it("does not interpolate the flight id into the lock SQL", async () => {
        await repository.updateRemainingSeats("7 OR 1=1", 1, false);
        const lock = find("query");
        expect(lock.sql).not.toContain("1=1");
        expect(lock.options.replacements).toEqual(["7 OR 1=1"]);
    });

    it("rolls back and rethrows when the flight does not exist", async () => {
        flightExists = false;
        await expect(repository.updateRemainingSeats(999, 1, true)).rejects.toMatchObject({
            statusCode: 404
        });
        expect(transaction.rolledBack).toBe(true);
        expect(find("decrement")).toBeUndefined();
    });
});

describe("updateRemainingSeats - dec semantics", () => {
    it("decrements for 1, true, and \"1\"", async () => {
        for (const dec of [1, true, "1", "true"]) {
            calls = [];
            storedSeats = 10;
            await repository.updateRemainingSeats(1, 2, dec);
            expect(storedSeats).toBe(8);
            expect(find("decrement")).toBeDefined();
        }
    });

    it("increments for 0, false, \"0\", and null", async () => {
        for (const dec of [0, false, "0", "false", null]) {
            calls = [];
            storedSeats = 10;
            await repository.updateRemainingSeats(1, 2, dec);
            expect(storedSeats).toBe(12);
            expect(find("increment")).toBeDefined();
        }
    });

    it("returns the flight carrying the new remaining seat count", async () => {
        storedSeats = 10;
        const reserved = await repository.updateRemainingSeats(1, 4, true);
        expect(reserved.totalSeats).toBe(6);

        const restored = await repository.updateRemainingSeats(1, 4, false);
        expect(restored.totalSeats).toBe(10);
    });
});

describe("updateRemainingSeats - guards", () => {
    it("rejects a below-zero decrement with AppError 400 and leaves the count unchanged", async () => {
        storedSeats = 2;
        let thrown;
        try {
            await repository.updateRemainingSeats(1, 5, true);
        } catch (error) {
            thrown = error;
        }

        expect(thrown).toBeInstanceOf(AppError);
        expect(thrown.statusCode).toBe(400);
        expect(thrown.message).toBe("Not enough remaining seats");
        expect(storedSeats).toBe(2);
        expect(find("decrement")).toBeUndefined();
        expect(transaction.rolledBack).toBe(true);
        expect(transaction.committed).toBe(false);
    });

    it("allows a decrement that lands exactly on zero", async () => {
        storedSeats = 3;
        const flight = await repository.updateRemainingSeats(1, 3, true);
        expect(flight.totalSeats).toBe(0);
        expect(transaction.committed).toBe(true);
    });

    it("rejects a negative or non-numeric seat delta before opening a transaction", async () => {
        for (const seats of [-1, "abc", 1.5]) {
            calls = [];
            storedSeats = 10;
            await expect(repository.updateRemainingSeats(1, seats, true)).rejects.toMatchObject({
                statusCode: 400
            });
            expect(calls).toHaveLength(0);
            expect(storedSeats).toBe(10);
        }
    });
});
