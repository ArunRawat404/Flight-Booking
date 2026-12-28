const { StatusCodes } = require("http-status-codes");
const { Op } = require("sequelize");

const CrudRepository = require("./crud_repository");
const AppError = require("../utils/errors/app_error");
const { Booking } = require("../models");

const { Enums } = require("../utils/common");
const { BOOKED, CANCELLED } = Enums.BOOKING_STATUS;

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
            throw new AppError("Not able to find the resource", StatusCodes.NOT_FOUND);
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
            order: [["createdAt", "DESC"]],
            limit: limit
        });
        return response;
    }

    async cancelOldBooking(timeStamp) {
        const response = await Booking.update({ status: CANCELLED }, {
            where: {
                [Op.and]: [
                    {
                        createdAt: {
                            [Op.lt]: timeStamp
                        }
                    },
                    {
                        status: {
                            [Op.ne]: BOOKED
                        }
                    },
                    {
                        status: {
                            [Op.ne]: CANCELLED
                        }
                    }
                ]

            }
        });
        return response;
    }
}

module.exports = BookingRepository;
