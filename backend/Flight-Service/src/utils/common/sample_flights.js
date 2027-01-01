// Sample flights for every day, so a search always finds something
const DAYS_AHEAD = 14;

// number, from, to, departure, minutes, airplane, seats, price, gate
const DAILY_FLIGHTS = [
    ["SKY-101", "DEL", "BOM", "06:15", 130, "boeing777", 180, 4899, "A12"],
    ["SKY-102", "DEL", "BOM", "14:40", 135, "airbus340", 320, 6450, "B07"],
    ["SKY-103", "DEL", "BOM", "21:05", 125, "boeing777", 150, 3999, "C03"],
    ["SKY-104", "DEL", "BOM", "09:30", 130, "airbus340", 340, 5250, "A04"],
    ["SKY-105", "DEL", "BOM", "07:50", 135, "boeing777", 200, 4499, "D11"],
    ["SKY-106", "BOM", "DEL", "08:20", 135, "boeing777", 190, 5100, "B02"],
    ["SKY-107", "BOM", "DEL", "18:10", 140, "airbus340", 300, 4750, "A09"],
    ["SKY-108", "DEL", "BLR", "05:45", 165, "airbus340", 360, 5990, "A15"],
    ["SKY-109", "DEL", "BLR", "16:25", 170, "boeing777", 210, 7250, "B12"],
    ["SKY-110", "BLR", "DEL", "10:05", 170, "boeing777", 175, 6100, "C08"],
    ["SKY-111", "BOM", "BLR", "12:35", 95, "boeing777", 165, 3450, "A02"],
    ["SKY-112", "BLR", "BOM", "19:15", 100, "airbus340", 310, 3890, "D04"],
    ["SKY-113", "DEL", "MAA", "06:55", 175, "airbus340", 330, 6890, "B05"],
    ["SKY-114", "MAA", "DEL", "20:40", 180, "boeing777", 185, 7150, "C12"],
    ["SKY-115", "DEL", "CCU", "11:20", 130, "boeing777", 195, 4599, "A07"],
    ["SKY-116", "CCU", "HYD", "13:45", 145, "airbus340", 305, 5199, "B09"],
    ["SKY-117", "DEL", "HYD", "07:10", 130, "airbus340", 315, 4990, "D02"],
    ["SKY-118", "HYD", "DEL", "09:40", 135, "boeing777", 205, 5350, "A11"],
    ["SKY-119", "CCU", "DEL", "17:30", 135, "boeing777", 190, 4699, "B06"],
    ["SKY-120", "HYD", "CCU", "15:10", 145, "airbus340", 295, 5099, "C05"],
    ["SKY-121", "BLR", "MAA", "08:45", 65, "boeing777", 170, 2499, "A06"],
    ["SKY-122", "MAA", "BLR", "19:20", 65, "boeing777", 170, 2599, "D07"],
    ["SKY-123", "BLR", "DEL", "18:50", 170, "airbus340", 320, 5799, "B03"],
    ["SKY-124", "BLR", "HYD", "07:35", 75, "boeing777", 180, 2899, "A10"],
    ["SKY-125", "HYD", "BLR", "21:15", 75, "boeing777", 180, 2799, "C09"],
];

/**
 * Prices of the same flight change from day to day, like for a real airline: weekends and the next days cost more.
 * It depends only on the flight and the day, so running it again gives the same price.
 */
function priceOn(basePrice, date, daysAhead) {
    const weekday = date.getDay();
    const weekend = { 5: 0.18, 6: 0.06, 0: 0.2 }[weekday] ?? (weekday === 2 || weekday === 3 ? -0.1 : 0);
    const lastMinute = daysAhead <= 2 ? 0.14 : 0;
    const demand = (((date.getDate() * 31 + basePrice) % 13) - 6) / 100;
    return Math.round((basePrice * (1 + weekend + lastMinute + demand)) / 50) * 50 - 1;
}

/** All sample flights from today for the given number of days, leaving out the ones which already left. */
function buildSchedule(now = new Date(), days = DAYS_AHEAD) {
    const flights = [];
    for (let day = 0; day < days; day++) {
        for (const [flightNumber, from, to, time, minutes, modelNumber, totalSeats, price, boardingGate] of DAILY_FLIGHTS) {
            const [hours, mins] = time.split(":").map(Number);
            const departureTime = new Date(now.getFullYear(), now.getMonth(), now.getDate() + day, hours, mins);
            if (departureTime <= now) continue;

            flights.push({
                flightNumber,
                modelNumber,
                departureAirportId: from,
                arrivalAirportId: to,
                departureTime,
                arrivalTime: new Date(departureTime.getTime() + minutes * 60 * 1000),
                price: priceOn(price, departureTime, day),
                boardingGate,
                totalSeats
            });
        }
    }
    return flights;
}

const keyOf = (flight) => `${flight.flightNumber} ${new Date(flight.departureTime).toISOString()}`;

/** Adds the sample flights which are not there yet, so it is safe to run any number of times. */
async function addSampleFlights() {
    const { Airplane, Flight } = require("../../models");
    const { Op } = require("sequelize");

    const existing = await Flight.findAll({
        attributes: ["flightNumber", "departureTime"],
        where: {
            flightNumber: DAILY_FLIGHTS.map(([flightNumber]) => flightNumber),
            departureTime: { [Op.gt]: new Date() }
        }
    });
    const existingKeys = new Set(existing.map(keyOf));

    const airplanes = await Airplane.findAll();
    const airplaneIds = new Map(airplanes.map((airplane) => [airplane.modelNumber, airplane.id]));

    const missing = buildSchedule()
        .filter((flight) => !existingKeys.has(keyOf(flight)) && airplaneIds.has(flight.modelNumber))
        .map(({ modelNumber, ...flight }) => ({ ...flight, airplaneId: airplaneIds.get(modelNumber) }));

    await Flight.bulkCreate(missing);
    return missing.length;
}

module.exports = {
    DAILY_FLIGHTS,
    buildSchedule,
    addSampleFlights
}
