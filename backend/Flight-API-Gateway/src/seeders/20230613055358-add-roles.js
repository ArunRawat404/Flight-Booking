'use strict';

const { Op } = require("sequelize");
const { USER_ROLES_ENUMS } = require("../utils/common/enums");

const { ADMIN, CUSTOMER, FLIGHT_COMPANY, DEMO } = USER_ROLES_ENUMS;

const ROLE_NAMES = [ADMIN, CUSTOMER, FLIGHT_COMPANY, DEMO];

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    const now = new Date();
    const rowsToInsert = [];

    for (const name of ROLE_NAMES) {
      const existingId = await queryInterface.rawSelect(
        "Roles",
        { where: { name } },
        ["id"]
      );

      if (existingId === null) {
        rowsToInsert.push({
          name,
          createdAt: now,
          updatedAt: now,
        });
      }
    }

    if (rowsToInsert.length > 0) {
      await queryInterface.bulkInsert("Roles", rowsToInsert, {});
    }
  },

  async down(queryInterface, Sequelize) {
    /**
     * Delete only the roles this seeder adds, never every row, so a
     * rollback cannot wipe roles created outside the seeder.
     */
    await queryInterface.bulkDelete(
      "Roles",
      { name: { [Op.in]: ROLE_NAMES } },
      {}
    );
  }
};
