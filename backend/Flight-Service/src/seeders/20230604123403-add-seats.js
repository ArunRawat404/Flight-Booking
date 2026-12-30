'use strict';

const ROWS = [1, 2];
const COLUMNS = ["A", "B", "C", "D", "E", "F"];

async function getAirplaneId(queryInterface) {
  return queryInterface.rawSelect(
    "Airplanes",
    { where: { modelNumber: "airbus340" } },
    ["id"]
  );
}

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    const airplaneId = await getAirplaneId(queryInterface);
    const seatId = await queryInterface.rawSelect("Seats", { where: { airplaneId } }, ["id"]);
    // Seeders run on every start, so skip if the seats are already there
    if (seatId !== null) return;

    const seats = ROWS.flatMap((row) => COLUMNS.map((col) => ({
      airplaneId,
      row,
      col,
      createdAt: new Date(),
      updatedAt: new Date(),
    })));
    await queryInterface.bulkInsert("Seats", seats);
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.bulkDelete("Seats", { airplaneId: await getAirplaneId(queryInterface) });
  }
};
