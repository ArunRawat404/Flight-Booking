'use strict';

const { Op } = require("sequelize");

const CITY_NAMES = [
  "Delhi",
  "Mumbai",
  "Bengaluru",
  "Chennai",
  "Kolkata",
  "Hyderabad",
];

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    const now = new Date();
    const rowsToInsert = [];

    for (const name of CITY_NAMES) {
      const existingId = await queryInterface.rawSelect(
        "Cities",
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
      await queryInterface.bulkInsert("Cities", rowsToInsert, {});
    }
  },

  async down(queryInterface, Sequelize) {
    /**
     * Delete only the six cities this seeder adds, never every row, so a
     * rollback cannot wipe cities created through the API.
     */
    await queryInterface.bulkDelete(
      "Cities",
      { name: { [Op.in]: CITY_NAMES } },
      {}
    );
  }
};
