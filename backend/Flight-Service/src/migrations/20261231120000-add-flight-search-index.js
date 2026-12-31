'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    // flight search is always by route, mostly with a date
    await queryInterface.addIndex("Flights", {
      name: "flights_route_departure_index",
      fields: ["departureAirportId", "arrivalAirportId", "departureTime"]
    });
  },

  async down(queryInterface, Sequelize) {
    // MySQL needs an index for the foreign key, so add one back before removing ours
    await queryInterface.addIndex("Flights", {
      name: "departureAirportId",
      fields: ["departureAirportId"]
    });
    await queryInterface.removeIndex("Flights", "flights_route_departure_index");
  }
};
