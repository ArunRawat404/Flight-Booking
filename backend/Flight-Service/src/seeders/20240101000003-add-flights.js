'use strict';

const { Op } = require("sequelize");

const FLIGHTS = [
  // --- DEL -> BOM, four on the same day at different times and prices -------
  { flightNumber: "SKY-101", from: "DEL", to: "BOM", dayOffset: 2, hour: 6, minute: 15, durationMinutes: 130, modelNumber: "boeing777", seatsOffered: 180, price: 4899, boardingGate: "A12" },
  { flightNumber: "SKY-102", from: "DEL", to: "BOM", dayOffset: 2, hour: 14, minute: 40, durationMinutes: 135, modelNumber: "airbus340", seatsOffered: 320, price: 6450, boardingGate: "B07" },
  { flightNumber: "SKY-103", from: "DEL", to: "BOM", dayOffset: 2, hour: 21, minute: 5, durationMinutes: 125, modelNumber: "boeing777", seatsOffered: 150, price: 3999, boardingGate: "C03" },
  { flightNumber: "SKY-104", from: "DEL", to: "BOM", dayOffset: 5, hour: 9, minute: 30, durationMinutes: 130, modelNumber: "airbus340", seatsOffered: 340, price: 5250, boardingGate: "A04" },
  { flightNumber: "SKY-105", from: "DEL", to: "BOM", dayOffset: 9, hour: 7, minute: 50, durationMinutes: 135, modelNumber: "boeing777", seatsOffered: 200, price: 4499, boardingGate: "D11" },

  // --- return leg BOM -> DEL ------------------------------------------------
  { flightNumber: "SKY-106", from: "BOM", to: "DEL", dayOffset: 2, hour: 8, minute: 20, durationMinutes: 135, modelNumber: "boeing777", seatsOffered: 190, price: 5100, boardingGate: "B02" },
  { flightNumber: "SKY-107", from: "BOM", to: "DEL", dayOffset: 6, hour: 18, minute: 10, durationMinutes: 140, modelNumber: "airbus340", seatsOffered: 300, price: 4750, boardingGate: "A09" },

  // --- DEL <-> BLR ---------------------------------------------------------
  { flightNumber: "SKY-108", from: "DEL", to: "BLR", dayOffset: 3, hour: 5, minute: 45, durationMinutes: 165, modelNumber: "airbus340", seatsOffered: 360, price: 5990, boardingGate: "A15" },
  { flightNumber: "SKY-109", from: "DEL", to: "BLR", dayOffset: 3, hour: 16, minute: 25, durationMinutes: 170, modelNumber: "boeing777", seatsOffered: 210, price: 7250, boardingGate: "B12" },
  { flightNumber: "SKY-110", from: "BLR", to: "DEL", dayOffset: 4, hour: 10, minute: 5, durationMinutes: 170, modelNumber: "boeing777", seatsOffered: 175, price: 6100, boardingGate: "C08" },

  // --- BOM <-> BLR ---------------------------------------------------------
  { flightNumber: "SKY-111", from: "BOM", to: "BLR", dayOffset: 7, hour: 12, minute: 35, durationMinutes: 95, modelNumber: "boeing777", seatsOffered: 165, price: 3450, boardingGate: "A02" },
  { flightNumber: "SKY-112", from: "BLR", to: "BOM", dayOffset: 8, hour: 19, minute: 15, durationMinutes: 100, modelNumber: "airbus340", seatsOffered: 310, price: 3890, boardingGate: "D04" },

  // --- DEL <-> MAA ---------------------------------------------------------
  { flightNumber: "SKY-113", from: "DEL", to: "MAA", dayOffset: 10, hour: 6, minute: 55, durationMinutes: 175, modelNumber: "airbus340", seatsOffered: 330, price: 6890, boardingGate: "B05" },
  { flightNumber: "SKY-114", from: "MAA", to: "DEL", dayOffset: 11, hour: 20, minute: 40, durationMinutes: 180, modelNumber: "boeing777", seatsOffered: 185, price: 7150, boardingGate: "C12" },

  // --- CCU and HYD so all six seeded airports appear on some route ----------
  { flightNumber: "SKY-115", from: "DEL", to: "CCU", dayOffset: 12, hour: 11, minute: 20, durationMinutes: 130, modelNumber: "boeing777", seatsOffered: 195, price: 4599, boardingGate: "A07" },
  { flightNumber: "SKY-116", from: "CCU", to: "HYD", dayOffset: 13, hour: 13, minute: 45, durationMinutes: 145, modelNumber: "airbus340", seatsOffered: 305, price: 5199, boardingGate: "B09" },
  { flightNumber: "SKY-117", from: "DEL", to: "HYD", dayOffset: 6, hour: 7, minute: 10, durationMinutes: 130, modelNumber: "airbus340", seatsOffered: 315, price: 4990, boardingGate: "D02" },
  { flightNumber: "SKY-118", from: "HYD", to: "DEL", dayOffset: 8, hour: 9, minute: 40, durationMinutes: 135, modelNumber: "boeing777", seatsOffered: 205, price: 5350, boardingGate: "A11" },
];

const FLIGHT_NUMBERS = FLIGHTS.map((flight) => flight.flightNumber);

function departureDateFor({ dayOffset, hour, minute }, now) {
  const departure = new Date(now.getTime());
  departure.setDate(departure.getDate() + dayOffset);
  departure.setHours(hour, minute, 0, 0);
  return departure;
}

function arrivalDateFor(departure, durationMinutes) {
  return new Date(departure.getTime() + durationMinutes * 60 * 1000);
}

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    const now = new Date();
    const rowsToInsert = [];

    /**
     * Airplane ids and capacities are looked up once per distinct model
     * instead of once per flight, since 18 flights share two airplanes.
     */
    const airplaneCache = new Map();

    async function resolveAirplane(modelNumber) {
      if (airplaneCache.has(modelNumber)) {
        return airplaneCache.get(modelNumber);
      }

      const id = await queryInterface.rawSelect(
        "Airplanes",
        { where: { modelNumber } },
        ["id"]
      );

      if (id === null) {
        throw new Error(
          `Cannot seed flights: airplane "${modelNumber}" not found in Airplanes. ` +
          `Run the airplanes seeder (20230529105756-add-airplanes) first, e.g. \`npx sequelize-cli db:seed:all\`.`
        );
      }

      const capacity = await queryInterface.rawSelect(
        "Airplanes",
        { where: { modelNumber } },
        ["capacity"]
      );

      const resolved = { id, capacity: Number(capacity) };
      airplaneCache.set(modelNumber, resolved);
      return resolved;
    }

    const airportCache = new Map();

    async function assertAirportExists(code) {
      if (airportCache.has(code)) {
        return;
      }

      const id = await queryInterface.rawSelect(
        "Airports",
        { where: { code } },
        ["id"]
      );

      if (id === null) {
        throw new Error(
          `Cannot seed flights: airport code "${code}" not found in Airports. ` +
          `Run the airports seeder (20240101000002-add-airports) first, e.g. \`npx sequelize-cli db:seed:all\`.`
        );
      }

      airportCache.set(code, id);
    }

    for (const flight of FLIGHTS) {
      const departureTime = departureDateFor(flight, now);
      const arrivalTime = arrivalDateFor(departureTime, flight.durationMinutes);

      const existingId = await queryInterface.rawSelect(
        "Flights",
        { where: { flightNumber: flight.flightNumber } },
        ["id"]
      );

      if (existingId !== null) {
        const storedDepartureTime = await queryInterface.rawSelect(
          "Flights",
          { where: { flightNumber: flight.flightNumber } },
          ["departureTime"]
        );

        const storedDeparture = new Date(storedDepartureTime);
        const isStale = Number.isNaN(storedDeparture.getTime())
          || storedDeparture.getTime() <= now.getTime();

        if (isStale) {
          await queryInterface.bulkUpdate(
            "Flights",
            { departureTime, arrivalTime, updatedAt: now },
            { flightNumber: flight.flightNumber }
          );
        }

        continue;
      }

      await assertAirportExists(flight.from);
      await assertAirportExists(flight.to);
      const airplane = await resolveAirplane(flight.modelNumber);

      /**
       * `totalSeats` is remaining seats and must never exceed capacity, so the
       * intended figure is clamped to the airplane's real capacity.
       */
      const totalSeats = Math.min(flight.seatsOffered, airplane.capacity);

      rowsToInsert.push({
        flightNumber: flight.flightNumber,
        airplaneId: airplane.id,
        departureAirportId: flight.from,
        arrivalAirportId: flight.to,
        departureTime,
        arrivalTime,
        price: flight.price,
        boardingGate: flight.boardingGate,
        totalSeats,
        createdAt: now,
        updatedAt: now,
      });
    }

    if (rowsToInsert.length > 0) {
      await queryInterface.bulkInsert("Flights", rowsToInsert, {});
    }
  },

  async down(queryInterface, Sequelize) {
    /**
     * Delete only the flights this seeder adds, never every row, so a rollback
     * cannot wipe flights created through the API.
     */
    await queryInterface.bulkDelete(
      "Flights",
      { flightNumber: { [Op.in]: FLIGHT_NUMBERS } },
      {}
    );
  }
};
