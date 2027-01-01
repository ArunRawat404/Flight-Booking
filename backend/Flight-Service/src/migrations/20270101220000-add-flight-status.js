'use strict';

const { Enums } = require("../utils/common");
const { SCHEDULED, CANCELLED } = Enums.FLIGHT_STATUS;

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.addColumn("Flights", "status", {
      type: Sequelize.ENUM,
      values: [SCHEDULED, CANCELLED],
      defaultValue: SCHEDULED,
      allowNull: false
    });
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.removeColumn("Flights", "status");
  }
};
