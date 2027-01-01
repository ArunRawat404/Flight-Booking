const { StatusCodes } = require("http-status-codes");
const { Op } = require("sequelize");

const CrudRepository = require("./crud_repository");
const AppError = require("../utils/errors/app_error");
const { Booking, Payment } = require("../models");

const { Enums } = require("../utils/common");
const { INITIATED, PENDING, CANCELLED } = Enums.BOOKING_STATUS;

class BookingRepository extends CrudRepository {
    constructor() {
        super(Booking);
    }

    async createBooking(data, transaction) {
        const response = await Booking.create(data, { transaction: transaction });
        return response;
    }

    async get(data, transaction) {
        // inside a transaction the row is read to be changed, so lock it.
        // Two payments for the same booking will wait for each other.
        const response = await Booking.findByPk(data, {
            transaction: transaction,
            lock: Boolean(transaction)
        });
        if (!response) {
            throw new AppError("Not able to find the booking", StatusCodes.NOT_FOUND);
        }
        return response;
    }

    async update(id, data, transaction) {
        // Sequelize takes a single options object: passing `{ where }` and
        // `{ transaction }` as two arguments silently drops the transaction.
        const response = await Booking.update(data, {
            where: {
                id: id
            },
            transaction: transaction
        });
        if (response[0] == 0) {
            throw new AppError("Not able to update the resource", StatusCodes.NOT_FOUND);
        }
        return response;
    }

    async getByUserId(userId, limit = 100) {
        const response = await Booking.findAll({
            where: {
                userId: userId
            },
            // paid or refunded, null when it was never paid
            include: [{ model: Payment, as: "payment", attributes: ["status"] }],
            order: [["createdAt", "DESC"]],
            limit: limit
        });
        return response;
    }

    async getActiveByUser(userId) {
        const response = await Booking.findAll({
            attributes: ["id"],
            where: {
                userId: userId,
                status: { [Op.ne]: CANCELLED }
            }
        });
        return response;
    }

    async destroyByUser(userId) {
        return Booking.destroy({ where: { userId: userId } });
    }

    async getActiveByFlight(flightId, transaction) {
        // The lock makes this wait for a booking which is being saved right now, otherwise we would miss it
        const response = await Booking.findAll({
            attributes: ["id"],
            where: {
                flightId: flightId,
                status: { [Op.ne]: CANCELLED }
            },
            transaction: transaction,
            lock: true
        });
        return response;
    }

    async getUnpaidBefore(time, limit) {
        const response = await Booking.findAll({
            attributes: ["id"],
            where: {
                status: { [Op.in]: [INITIATED, PENDING] },
                createdAt: { [Op.lt]: time }
            },
            order: [["createdAt", "ASC"]],
            limit: limit
        });
        return response;
    }
}

module.exports = BookingRepository;
