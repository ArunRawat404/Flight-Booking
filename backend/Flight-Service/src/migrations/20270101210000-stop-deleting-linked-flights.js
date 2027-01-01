'use strict';

// Deleting an airport, airplane or city was also deleting all its flights.
// With RESTRICT the database refuses it while something still uses them.
const LINKS = [
  { table: "Airports", column: "cityId", target: "Cities", field: "id" },
  { table: "Flights", column: "airplaneId", target: "Airplanes", field: "id" },
  { table: "Flights", column: "departureAirportId", target: "Airports", field: "code" },
  { table: "Flights", column: "arrivalAirportId", target: "Airports", field: "code" }
];

async function changeOnDelete(queryInterface, onDelete) {
  for (const { table, column, target, field } of LINKS) {
    const keys = await queryInterface.getForeignKeyReferencesForTable(table);
    const key = keys.find((k) => k.columnName === column);
    if (key) await queryInterface.removeConstraint(table, key.constraintName);

    await queryInterface.addConstraint(table, {
      type: "FOREIGN KEY",
      name: `${table}_${column}_fkey`,
      fields: [column],
      references: { table: target, field: field },
      onDelete: onDelete
    });
  }
}

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await changeOnDelete(queryInterface, "RESTRICT");
  },

  async down(queryInterface, Sequelize) {
    await changeOnDelete(queryInterface, "CASCADE");
  }
};
