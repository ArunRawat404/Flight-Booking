'use strict';
const {
  Model
} = require('sequelize');
module.exports = (sequelize, DataTypes) => {
  class User_Role extends Model {
    static associate(models) {
      // define association here
    }
  }
  User_Role.init({
    UserId: {
      type: DataTypes.INTEGER,
      allowNull: false
    },
    RoleId: {
      type: DataTypes.INTEGER,
      allowNull: false
    }
  }, {
    sequelize,
    modelName: 'User_Role',
  });
  return User_Role;
};
