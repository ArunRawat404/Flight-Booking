const { Sequelize, QueryTypes } = require("sequelize");
const { StatusCodes } = require("http-status-codes");
const db = require("../models");
const { addRowLockOnFlights } = require("./queries");

const CrudRepository = require("./crud_repository");
const AppError = require("../utils/errors/app_error");

const { Flight, Airplane, Airport, City } = require("../models");

const { Enums } = require("../utils/common");
const { CANCELLED } = Enums.FLIGHT_STATUS;

function buildFlightAssociationIncludes() {
    return [
        {
            model: Airplane,
            required: false,
            as: "airplaneDetails",
        },
        {
            model: Airport,
            required: false,
            as: "departureAirport",
            on: {
                col1: Sequelize.where(Sequelize.col("Flight.departureAirportId"), "=", Sequelize.col("departureAirport.code"))
            },
            include: {
                model: City,
                required: false,
                as: "city",
            }
        },
        {
            model: Airport,
            required: false,
            as: "arrivalAirport",
            on: {
                col1: Sequelize.where(Sequelize.col("Flight.arrivalAirportId"), "=", Sequelize.col("arrivalAirport.code"))
            },
            include: {
                model: City,
                required: false,
                as: "city",
            }
        }
    ];
}

function normaliseDecrementFlag(dec) {
    if (dec === true || dec === 1) return true;
    if (typeof dec === "string") {
        const normalised = dec.trim().toLowerCase();
        return normalised === "1" || normalised === "true";
    }
    return false;
}

class FlightRepository extends CrudRepository {
    constructor() {
        // calling the constructor of the parent class or invoke a superclass"s constructor.
        super(Flight);
    }

    async getAllFlights(filter, sort) {
        const response = await Flight.findAll({
            where: filter,
            order: sort,
            // to get Airplane, City, Departure Airport and Arrival Airport data in same query(using join internally)
            include: buildFlightAssociationIncludes()
        });
        return response
    };

    /**
     * Fetch one flight with exactly the same association projection as
     * `getAllFlights`, so the detail endpoint and the list endpoint agree.
     */
    async getFlightWithAssociations(id) {
        const response = await Flight.findOne({
            where: { id: id },
            include: buildFlightAssociationIncludes()
        });
        if (!response) {
            throw new AppError("Not able to find the resource", StatusCodes.NOT_FOUND);
        }
        return response;
    }

    async destroyDemoFlights(demoUserId) {
        return Flight.destroy({ where: { demoUserId: demoUserId } });
    }

    async updateRemainingSeats(flightId, seats, dec) {
        const seatDelta = Number(seats);
        if (!Number.isInteger(seatDelta) || seatDelta < 0) {
            throw new AppError("Seats must be a non-negative integer", StatusCodes.BAD_REQUEST);
        }

        const shouldDecrement = normaliseDecrementFlag(dec);
        const transaction = await db.sequelize.transaction();

        try {
            // Row lock, held for the rest of the transaction. Parameterised:
            // the id is bound, never interpolated into the SQL string.
            const rowLock = addRowLockOnFlights(flightId);
            await db.sequelize.query(rowLock.query, {
                replacements: rowLock.replacements,
                type: QueryTypes.SELECT,
                transaction: transaction
            });

            const flight = await Flight.findByPk(flightId, {
                transaction: transaction,
                lock: true
            });
            if (!flight) {
                throw new AppError("Not able to find the resource", StatusCodes.NOT_FOUND);
            }

            const currentSeats = Number(flight.totalSeats);

            if (shouldDecrement && flight.status == CANCELLED) {
                throw new AppError("This flight is cancelled", StatusCodes.BAD_REQUEST);
            }
            if (shouldDecrement && currentSeats - seatDelta < 0) {
                throw new AppError("Not enough remaining seats", StatusCodes.BAD_REQUEST);
            }

            if (shouldDecrement) {
                await flight.decrement("totalSeats", { by: seatDelta, transaction: transaction });
            } else {
                await flight.increment("totalSeats", { by: seatDelta, transaction: transaction });
            }

            await flight.reload({ transaction: transaction });

            await transaction.commit();
            return flight;
        } catch (error) {
            await transaction.rollback();
            throw error;
        }
    }
}

module.exports = FlightRepository;
