'use strict';

const { Enums } = require("../utils/common");
const { ADMIN, CUSTOMER, FLIGHT_COMPANY, DEMO } = Enums.USER_ROLES_ENUMS;

const {
  Model
} = require('sequelize');
module.exports = (sequelize, DataTypes) => {
  class Role extends Model {
    static associate(models) {
      this.belongsToMany(models.User, { through: "User_Role", as: "users" });
    }
  }
  Role.init({
    name: {
      type: DataTypes.ENUM({
        values: [ADMIN, CUSTOMER, FLIGHT_COMPANY, DEMO]
      }),
      allowNull: false,
      defaultValue: CUSTOMER
    }
  }, {
    sequelize,
    modelName: 'Role',
  });
  return Role;
};
