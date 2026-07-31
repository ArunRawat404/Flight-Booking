'use strict';

const { Op } = require("sequelize");

const AIRPORTS = [
  {
    name: "Indira Gandhi International Airport",
    code: "DEL",
    address: "New Delhi, Delhi 110037",
    cityName: "Delhi",
  },
  {
    name: "Chhatrapati Shivaji Maharaj International Airport",
    code: "BOM",
    address: "Navpada, Vile Parle East, Mumbai, Maharashtra 400099",
    cityName: "Mumbai",
  },
  {
    name: "Kempegowda International Airport",
    code: "BLR",
    address: "KIAL Road, Devanahalli, Bengaluru, Karnataka 560300",
    cityName: "Bengaluru",
  },
  {
    name: "Chennai International Airport",
    code: "MAA",
    address: "Airport Road, Meenambakkam, Chennai, Tamil Nadu 600027",
    cityName: "Chennai",
  },
  {
    name: "Netaji Subhas Chandra Bose International Airport",
    code: "CCU",
    address: "Jessore Road, Dum Dum, Kolkata, West Bengal 700052",
    cityName: "Kolkata",
  },
  {
    name: "Rajiv Gandhi International Airport",
    code: "HYD",
    address: "Shamshabad, Hyderabad, Telangana 500409",
    cityName: "Hyderabad",
  },
];

const AIRPORT_CODES = AIRPORTS.map((airport) => airport.code);

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    const now = new Date();
    const rowsToInsert = [];

    for (const airport of AIRPORTS) {
      const existingId = await queryInterface.rawSelect(
        "Airports",
        { where: { code: airport.code } },
        ["id"]
      );

      if (existingId !== null) {
        continue;
      }

      const cityId = await queryInterface.rawSelect(
        "Cities",
        { where: { name: airport.cityName } },
        ["id"]
      );

      if (cityId === null) {
        throw new Error(
          `Cannot seed airport ${airport.code}: city "${airport.cityName}" not found in Cities. ` +
          `Run the cities seeder (20240101000001-add-cities) first, e.g. \`npx sequelize-cli db:seed:all\`.`
        );
      }

      rowsToInsert.push({
        name: airport.name,
        code: airport.code,
        address: airport.address,
        cityId,
        createdAt: now,
        updatedAt: now,
      });
    }

    if (rowsToInsert.length > 0) {
      await queryInterface.bulkInsert("Airports", rowsToInsert, {});
    }
  },

  async down(queryInterface, Sequelize) {
    /**
     * Delete only the six airports this seeder adds, never every row, so a
     * rollback cannot wipe airports created through the API.
     */
    await queryInterface.bulkDelete(
      "Airports",
      { code: { [Op.in]: AIRPORT_CODES } },
      {}
    );
  }
};
