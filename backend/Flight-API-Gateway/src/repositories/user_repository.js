const CrudRepository = require("./crud_repository");
const { Op } = require("sequelize");
const { User, Role } = require("../models");

const { Enums } = require("../utils/common");
const { DEMO } = Enums.USER_ROLES_ENUMS;

class UserRepository extends CrudRepository {
    constructor() {
        super(User);
    }

    async getUserByEmail(email) {
        const user = await User.findOne({ where: { email: email } });
        return user;
    }

    async getDemoUsersBefore(time, limit) {
        const users = await User.findAll({
            attributes: ["id"],
            where: { createdAt: { [Op.lt]: time } },
            include: [{ model: Role, as: "roles", where: { name: DEMO }, attributes: [], through: { attributes: [] } }],
            order: [["createdAt", "ASC"]],
            limit: limit,
            subQuery: false
        });
        return users;
    }

    async getUserWithRoles(idOrEmail) {
        const where = this.#buildIdentityFilter(idOrEmail);
        if (!where) return null;

        const user = await User.findOne({
            where: where,
            attributes: { exclude: ["password"] },
            include: [
                {
                    model: Role,
                    as: "roles",
                    attributes: ["id", "name"],
                    // The join row carries nothing the caller needs.
                    through: { attributes: [] }
                }
            ]
        });
        return user;
    }

    #buildIdentityFilter(idOrEmail) {
        if (typeof idOrEmail === "number" && Number.isInteger(idOrEmail)) {
            return { id: idOrEmail };
        }
        if (typeof idOrEmail === "string") {
            const trimmed = idOrEmail.trim();
            if (trimmed.length === 0) return null;
            if (/^\d+$/.test(trimmed)) return { id: Number(trimmed) };
            return { email: trimmed };
        }
        return null;
    }
}

module.exports = UserRepository;
