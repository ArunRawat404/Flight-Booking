function addRowLockOnFlights(flightId) {
    return {
        query: "SELECT * FROM Flights WHERE Flights.id = ? FOR UPDATE;",
        replacements: [flightId]
    };
}

module.exports = {
    addRowLockOnFlights
}
