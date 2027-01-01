'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    // Set only for flights added by a demo user, they are visible only to that user
    await queryInterface.addColumn("Flights", "demoUserId", {
      type: Sequelize.INTEGER,
      allowNull: true
    });
    await queryInterface.addIndex("Flights", {
      name: "flights_demo_user_index",
      fields: ["demoUserId"]
    });
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.removeIndex("Flights", "flights_demo_user_index");
    await queryInterface.removeColumn("Flights", "demoUserId");
  }
};
