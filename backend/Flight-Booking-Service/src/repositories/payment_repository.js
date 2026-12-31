const CrudRepository = require("./crud_repository");
const { Payment } = require("../models");

class PaymentRepository extends CrudRepository {
    constructor() {
        super(Payment);
    }

    async createPayment(data, transaction) {
        const response = await Payment.create(data, { transaction: transaction });
        return response;
    }

    async getByBookingId(bookingId, transaction) {
        const response = await Payment.findOne({
            where: { bookingId: bookingId },
            transaction: transaction
        });
        return response;
    }
}

module.exports = PaymentRepository;
