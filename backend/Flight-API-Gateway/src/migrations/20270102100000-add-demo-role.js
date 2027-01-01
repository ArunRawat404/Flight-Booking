'use strict';

const { Enums } = require("../utils/common");
const { ADMIN, CUSTOMER, FLIGHT_COMPANY, DEMO } = Enums.USER_ROLES_ENUMS;

function changeRoles(queryInterface, Sequelize, names) {
  return queryInterface.changeColumn("Roles", "name", {
    type: Sequelize.ENUM,
    values: names,
    allowNull: false,
    defaultValue: CUSTOMER
  });
}

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await changeRoles(queryInterface, Sequelize, [ADMIN, CUSTOMER, FLIGHT_COMPANY, DEMO]);
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.sequelize.query(
      "DELETE User_Roles FROM User_Roles JOIN Roles ON Roles.id = User_Roles.RoleId WHERE Roles.name = :name",
      { replacements: { name: DEMO } }
    );
    await queryInterface.bulkDelete("Roles", { name: DEMO });
    await changeRoles(queryInterface, Sequelize, [ADMIN, CUSTOMER, FLIGHT_COMPANY]);
  }
};
