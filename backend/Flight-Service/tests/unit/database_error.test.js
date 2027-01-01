import { describe, it, expect } from "vitest";
import { createRequire } from "module";

const require = createRequire(import.meta.url);
const AppError = require("../../src/utils/errors/app_error.js");
const toAppError = require("../../src/utils/helpers/database_error.js");

describe("toAppError", () => {
    it.each([
        ["validation error", { name: "SequelizeValidationError", errors: [{ message: "name is required" }] }, 400, ["name is required"]],
        ["duplicate value", { name: "SequelizeUniqueConstraintError", errors: [{ path: "code", value: "DEL" }] }, 409, ["code DEL already exists"]],
        ["unknown airport", { name: "SequelizeForeignKeyConstraintError", fields: ["departureAirportId"] }, 400, "departureAirportId does not exist"],
        ["record which is in use", { name: "SequelizeForeignKeyConstraintError", fields: ["code"], parent: { errno: 1451 } }, 409, "It is still used by a flight or airport, so it cannot be changed or deleted"],
        ["anything else", new Error("connect ECONNREFUSED 10.0.0.4"), 500, "Cannot create flight"]
    ])("%s", (name, error, statusCode, explanation) => {
        expect(toAppError(error, "Cannot create flight")).toMatchObject({ statusCode, explanation });
    });

    it("keeps an AppError as it is", () => {
        const error = new AppError("Not found", 404);
        expect(toAppError(error, "x")).toBe(error);
    });
});
