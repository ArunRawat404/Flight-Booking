'use strict';
const {
  Model
} = require('sequelize');

const { Enums } = require("../utils/common");
const { PAID, REFUNDED } = Enums.PAYMENT_STATUS;

module.exports = (sequelize, DataTypes) => {
  class Payment extends Model {
    static associate(models) {
      this.belongsTo(models.Booking, { foreignKey: "bookingId" });
    }
  }
  Payment.init({
    bookingId: {
      type: DataTypes.INTEGER,
      allowNull: false,
      unique: true
    },
    userId: {
      type: DataTypes.INTEGER,
      allowNull: false
    },
    amount: {
      type: DataTypes.INTEGER,
      allowNull: false
    },
    idempotencyKey: {
      type: DataTypes.STRING(100),
      allowNull: false,
      unique: true
    },
    status: {
      type: DataTypes.ENUM,
      values: [PAID, REFUNDED],
      defaultValue: PAID,
      allowNull: false
    }
  }, {
    sequelize,
    modelName: 'Payment',
  });
  return Payment;
};
