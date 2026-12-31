'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    // my trips page: bookings of one user, newest first
    await queryInterface.addIndex("Bookings", {
      name: "bookings_user_created_index",
      fields: ["userId", "createdAt"]
    });
    // cron job: unpaid bookings older than 5 minutes
    await queryInterface.addIndex("Bookings", {
      name: "bookings_status_created_index",
      fields: ["status", "createdAt"]
    });
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.removeIndex("Bookings", "bookings_user_created_index");
    await queryInterface.removeIndex("Bookings", "bookings_status_created_index");
  }
};
