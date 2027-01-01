const CrudRepository = require("./crud_repository");
const { Payment } = require("../models");

const { Enums } = require("../utils/common");
const { REFUNDED } = Enums.PAYMENT_STATUS;

class PaymentRepository extends CrudRepository {
    constructor() {
        super(Payment);
    }

    async createPayment(data, transaction) {
        const response = await Payment.create(data, { transaction: transaction });
        return response;
    }

    async markRefunded(bookingId, transaction) {
        const response = await Payment.update({ status: REFUNDED }, {
            where: { bookingId: bookingId },
            transaction: transaction
        });
        return response;
    }

    async destroyByUser(userId) {
        return Payment.destroy({ where: { userId: userId } });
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
