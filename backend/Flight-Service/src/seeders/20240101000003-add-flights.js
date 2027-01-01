'use strict';

const { Op } = require("sequelize");
const { ServerConfig } = require("../config");
const { DAILY_FLIGHTS, addSampleFlights } = require("../utils/common/sample_flights");

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    if (!ServerConfig.SAMPLE_FLIGHTS) return;
    await addSampleFlights();
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.bulkDelete("Flights", {
      flightNumber: { [Op.in]: DAILY_FLIGHTS.map(([flightNumber]) => flightNumber) }
    });
  }
};
