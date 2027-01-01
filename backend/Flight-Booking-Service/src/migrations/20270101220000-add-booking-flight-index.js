'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    // all bookings of a flight, needed when the flight is cancelled
    await queryInterface.addIndex("Bookings", {
      name: "bookings_flight_index",
      fields: ["flightId"]
    });
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.removeIndex("Bookings", "bookings_flight_index");
  }
};
