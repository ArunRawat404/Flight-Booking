'use strict';
const {
  Model
} = require('sequelize');
module.exports = (sequelize, DataTypes) => {
  class Airport extends Model {
    static associate(models) {
      this.belongsTo(models.City, {
        foreignKey: "cityId",
        as: "city",
        onDelete: "RESTRICT",
      });
      this.hasMany(models.Flight, {
        foreignKey: "departureAirportId",
        onDelete: "RESTRICT",
      });
      this.hasMany(models.Flight, {
        foreignKey: "arrivalAirportId",
        onDelete: "RESTRICT",
      });
    }
  }
  Airport.init({
    name: {
      type: DataTypes.STRING,
      allowNull: false,
      unique: true
    },
    code: {
      type: DataTypes.STRING,
      allowNull: false,
      unique: true
    },
    address: {
      type: DataTypes.STRING,
      unique: true
    },
    cityId: {
      type: DataTypes.INTEGER,
      allowNull: false,
    }
  }, {
    sequelize,
    modelName: 'Airport',
  });
  return Airport;
};
