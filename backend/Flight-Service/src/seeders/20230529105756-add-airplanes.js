'use strict';

const { Op } = require("sequelize");

const AIRPLANES = [
  { modelNumber: "airbus340", capacity: 900 },
  { modelNumber: "boeing777", capacity: 450 },
];

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    // Seeders run on every start, so add only what is missing
    for (const airplane of AIRPLANES) {
      const id = await queryInterface.rawSelect(
        "Airplanes",
        { where: { modelNumber: airplane.modelNumber } },
        ["id"]
      );
      if (id === null) {
        await queryInterface.bulkInsert("Airplanes", [
          { ...airplane, createdAt: new Date(), updatedAt: new Date() },
        ]);
      }
    }
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.bulkDelete("Airplanes", {
      modelNumber: { [Op.in]: AIRPLANES.map((airplane) => airplane.modelNumber) },
    });
  }
};
