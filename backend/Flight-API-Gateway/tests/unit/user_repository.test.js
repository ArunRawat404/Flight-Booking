import { describe, it, expect, beforeAll, beforeEach } from "vitest";
import UserRepository from "../../src/repositories/user_repository.js";

let capturedSql = [];
let repository;
let User;

beforeAll(() => {
    repository = new UserRepository();
    User = repository.model;
    // Stub through the same instance the repository will use.
    User.sequelize.query = async function (sql) {
        capturedSql.push(typeof sql === "string" ? sql : sql.query);
        return [];
    };
});

beforeEach(() => {
    capturedSql = [];
});

/** Run a lookup, tolerating the hydration failure caused by the stub. */
async function lookup(idOrEmail) {
    try {
        return await repository.getUserWithRoles(idOrEmail);
    } catch (error) {
        return undefined;
    }
}

const lastSql = () => capturedSql[capturedSql.length - 1].replace(/\s+/g, " ");

describe("User <-> Role association", () => {
    it("is aliased as roles so eager loads serialise under `roles`", () => {
        expect(Object.keys(User.associations)).toContain("roles");
        expect(Object.keys(User.associations)).not.toContain("role");
    });

    it("joins through the User_Roles table created by the migration", () => {
        expect(User.associations.roles.through.model.getTableName()).toBe("User_Roles");
    });

    it("keeps the addRole and hasRole mixins user_service depends on", () => {
        expect(typeof User.prototype.addRole).toBe("function");
        expect(typeof User.prototype.hasRole).toBe("function");
        expect(typeof User.prototype.getRoles).toBe("function");
    });
});

describe("UserRepository.getUserWithRoles", () => {
    it("eager-loads roles and never projects the password hash", async () => {
        await lookup(7);
        const sql = lastSql();
        expect(sql).toContain("`Roles` AS `roles`");
        expect(sql).toContain("`roles`.`name` AS `roles.name`");
        expect(sql).not.toContain("password");
    });

    it("treats a numeric argument as the primary key", async () => {
        await lookup(7);
        expect(lastSql()).toContain("`User`.`id` = 7");
    });

    it("treats a numeric string as the primary key", async () => {
        await lookup("42");
        expect(lastSql()).toContain("`User`.`id` = 42");
    });

    it("treats a non-numeric string as the email", async () => {
        await lookup("arun@example.com");
        expect(lastSql()).toContain("`User`.`email` = 'arun@example.com'");
    });

    it("returns null without querying for an unusable argument", async () => {
        expect(await lookup("   ")).toBeNull();
        expect(await lookup(undefined)).toBeNull();
        expect(await lookup(null)).toBeNull();
        expect(capturedSql).toHaveLength(0);
    });
});
