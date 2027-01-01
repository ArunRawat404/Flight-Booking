const { BookingRepository, PaymentRepository } = require("../repositories");
const BookingService = require("./booking_service");
const FlightClientService = require("./flight_client_service");

const bookingRepository = new BookingRepository();
const paymentRepository = new PaymentRepository();

// One paid and one cancelled trip on a flight of the demo user.
// It can be cancelled from the admin page also, to see how the paid trip gets refunded
async function addSampleTrips(userId) {
    const flight = await FlightClientService.addSampleFlight(userId);

    const paid = await BookingService.createBooking({ flightId: flight.id, userId: userId, noOfSeats: 2 });
    await BookingService.makePayment({
        bookingId: paid.id,
        userId: userId,
        totalCost: paid.totalCost,
        idempotencyKey: `demo-${paid.id}`
    });

    const cancelled = await BookingService.createBooking({ flightId: flight.id, userId: userId, noOfSeats: 1 });
    await BookingService.cancelBooking({ bookingId: cancelled.id, userId: userId });
}

async function removeTrips(userId) {
    await BookingService.cancelAllOfUser(userId);
    await paymentRepository.destroyByUser(userId);
    return bookingRepository.destroyByUser(userId);
}

module.exports = {
    addSampleTrips,
    removeTrips
}
