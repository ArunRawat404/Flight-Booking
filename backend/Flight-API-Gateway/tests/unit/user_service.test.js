import { describe, it, expect, beforeAll, beforeEach } from "vitest";
import { createRequire } from "module";

process.env.JWT_SECRET = process.env.JWT_SECRET || "test-secret";
process.env.JWT_EXPIRY = process.env.JWT_EXPIRY || "1h";
process.env.SALT_ROUNDS = process.env.SALT_ROUNDS || "4";

const require = createRequire(import.meta.url);
const bcrypt = require("bcrypt");
const UserRepository = require("../../src/repositories/user_repository.js");
const RoleRepository = require("../../src/repositories/role_repository.js");
const { User } = require("../../src/models/index.js");
const AppError = require("../../src/utils/errors/app_error.js");
const Auth = require("../../src/utils/common/auth.js");
const { StatusCodes } = require("http-status-codes");
const UserService = require("../../src/services/user_service.js");

/** Seeded roles, matching `20230613055358-add-roles.js`. */
const ROLES = [
    { id: 1, name: "admin" },
    { id: 2, name: "customer" },
    { id: 3, name: "flight_company" }
];

/** In-memory user rows keyed by id. */
const store = new Map();
let nextId = 1;

function findByEmail(email) {
    return [...store.values()].find((row) => row.email === email) ?? null;
}

/**
 * A stand-in for a Sequelize user instance: the password hash plus the
 * `addRole` / `hasRole` mixins the service calls.
 */
function buildRow(email, hashedPassword) {
    const row = {
        id: nextId++,
        email,
        password: hashedPassword,
        roleIds: [],
        async addRole(role) {
            if (!this.roleIds.includes(role.id)) this.roleIds.push(role.id);
        },
        async hasRole(role) {
            return this.roleIds.includes(role.id);
        }
    };
    store.set(row.id, row);
    return row;
}

/** Mirrors `getUserWithRoles`: eager-loaded `roles`, no `password` key at all. */
function projectWithRoles(row) {
    return {
        id: row.id,
        email: row.email,
        roles: row.roleIds.map((id) => ({ id, name: ROLES.find((r) => r.id === id).name })),
        addRole: row.addRole.bind(row),
        hasRole: row.hasRole.bind(row)
    };
}

beforeAll(() => {
    UserRepository.prototype.create = async function (data) {
        // Real model validators (email format, password length 8..40).
        await User.build({ email: data.email, password: data.password }).validate();
        if (findByEmail(data.email)) {
            const error = new Error("duplicate");
            error.name = "SequelizeUniqueConstraintError";
            error.errors = [{ message: "email must be unique" }];
            throw error;
        }
        // Same hashing the `User.beforeCreate` hook performs.
        return buildRow(data.email, bcrypt.hashSync(data.password, UserService.saltRounds()));
    };

    UserRepository.prototype.get = async function (id) {
        const row = store.get(id);
        if (!row) throw new AppError("Not able to find the resource", StatusCodes.NOT_FOUND);
        return row;
    };

    UserRepository.prototype.getUserByEmail = async function (email) {
        return findByEmail(email);
    };

    UserRepository.prototype.getUserWithRoles = async function (idOrEmail) {
        const row = typeof idOrEmail === "number" ? store.get(idOrEmail) : findByEmail(idOrEmail);
        return row ? projectWithRoles(row) : null;
    };

    RoleRepository.prototype.getRoleByName = async function (name) {
        return ROLES.find((role) => role.name === name) ?? null;
    };
});

beforeEach(() => {
    store.clear();
    nextId = 1;
});

describe("signup", () => {
    it("returns { token, id, email, roles } with customer assigned", async () => {
        const result = await UserService.signup({ email: "a@example.com", password: "secret12345" });

        expect(Object.keys(result).sort()).toEqual(["email", "id", "roles", "token"]);
        expect(result.id).toBeGreaterThan(0);
        expect(result.email).toBe("a@example.com");
        expect(result.roles).toEqual(["customer"]);
        expect(typeof result.token).toBe("string");
    });

    it("issues a token that verifies and carries the id and email", async () => {
        const result = await UserService.signup({ email: "b@example.com", password: "secret12345" });
        const payload = Auth.verifyToken(result.token);

        expect(payload.id).toBe(result.id);
        expect(payload.email).toBe("b@example.com");
        expect(payload.exp).toBeGreaterThan(payload.iat);
    });

    it("never exposes the password hash", async () => {
        const result = await UserService.signup({ email: "c@example.com", password: "secret12345" });

        expect(result.password).toBeUndefined();
        expect(JSON.stringify(result)).not.toContain("$2b$");
    });

    it("surfaces the model's password length validation as a 400", async () => {
        await expect(UserService.signup({ email: "d@example.com", password: "short" }))
            .rejects.toMatchObject({ statusCode: 400 });
    });

    it("assigns the role before returning so a later signin sees it", async () => {
        const created = await UserService.signup({ email: "e@example.com", password: "secret12345" });
        const signedIn = await UserService.signin({ email: "e@example.com", password: "secret12345" });

        expect(signedIn.roles).toEqual(created.roles);
        expect(signedIn.roles).toContain("customer");
    });
});

describe("signin", () => {
    it("returns { token, id, email, roles } for correct credentials", async () => {
        await UserService.signup({ email: "f@example.com", password: "secret12345" });
        const result = await UserService.signin({ email: "f@example.com", password: "secret12345" });

        expect(Object.keys(result).sort()).toEqual(["email", "id", "roles", "token"]);
        expect(result.roles).toEqual(["customer"]);
        expect(JSON.stringify(result)).not.toContain("$2b$");
    });

    it("rejects a wrong password with 400 and returns no token or user", async () => {
        await UserService.signup({ email: "g@example.com", password: "secret12345" });

        const error = await UserService.signin({ email: "g@example.com", password: "wrongpassword" })
            .then(() => null, (e) => e);

        expect(error).not.toBeNull();
        expect(error.statusCode).toBe(400);
        expect(error.token).toBeUndefined();
        expect(error.id).toBeUndefined();
    });

    it("rejects an unknown email with 404", async () => {
        await expect(UserService.signin({ email: "nobody@example.com", password: "secret12345" }))
            .rejects.toMatchObject({ statusCode: 404 });
    });
});

describe("addRoleToUser", () => {
    it("returns { id, email, roles } including the new role and no token", async () => {
        const created = await UserService.signup({ email: "h@example.com", password: "secret12345" });
        const result = await UserService.addRoleToUser({ id: created.id, role: "admin" });

        expect(Object.keys(result).sort()).toEqual(["email", "id", "roles"]);
        expect(result.roles).toEqual(expect.arrayContaining(["customer", "admin"]));
        expect(result.token).toBeUndefined();
    });

    it("rejects an unknown role with 404", async () => {
        const created = await UserService.signup({ email: "i@example.com", password: "secret12345" });

        await expect(UserService.addRoleToUser({ id: created.id, role: "wizard" }))
            .rejects.toMatchObject({ statusCode: 404 });
    });
});

describe("isAdmin", () => {
    it("resolves to a boolean, true only after the admin role is assigned", async () => {
        const created = await UserService.signup({ email: "j@example.com", password: "secret12345" });

        expect(await UserService.isAdmin(created.id)).toBe(false);
        await UserService.addRoleToUser({ id: created.id, role: "admin" });
        expect(await UserService.isAdmin(created.id)).toBe(true);
    });
});

describe("getUserById", () => {
    it("returns exactly { id, email }", async () => {
        const created = await UserService.signup({ email: "k@example.com", password: "secret12345" });
        const result = await UserService.getUserById(created.id);

        expect(result).toEqual({ id: created.id, email: "k@example.com" });
    });

    it("rejects an unknown id with 404", async () => {
        await expect(UserService.getUserById(9999)).rejects.toMatchObject({ statusCode: 404 });
    });
});

describe("identity configuration", () => {
    it("applies the numeric SALT_ROUNDS from the environment as the bcrypt cost", async () => {
        expect(UserService.saltRounds()).toBe(Number(process.env.SALT_ROUNDS));

        await UserService.signup({ email: "l@example.com", password: "secret12345" });
        const stored = findByEmail("l@example.com").password;
        // bcrypt encodes the cost as the zero-padded second field of the hash.
        expect(stored.split("$")[2]).toBe(String(UserService.saltRounds()).padStart(2, "0"));
    });
});
