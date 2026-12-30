const { DataTypes } = require('sequelize');
const sequelize = require('../config/db');

const Apartment = sequelize.define('Apartment', {
  id: {
    type: DataTypes.BIGINT,
    primaryKey: true,
    autoIncrement: true
  },
  name: {
    type: DataTypes.STRING,
    allowNull: false,
    unique: true
  },
  address: {
    type: DataTypes.STRING,
    allowNull: false
  }
}, {
  tableName: 'apartments',
  timestamps: false
});

module.exports = Apartment;
