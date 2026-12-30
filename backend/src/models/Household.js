const { DataTypes } = require('sequelize');
const sequelize = require('../config/db');

const Household = sequelize.define('Household', {
  id: {
    type: DataTypes.BIGINT,
    primaryKey: true,
    autoIncrement: true
  },
  houseNumber: {
    type: DataTypes.STRING,
    allowNull: false,
    unique: true,
    field: 'house_number'
  },
  block: {
    type: DataTypes.STRING,
    allowNull: false
  },
  flatSizeSqft: {
    type: DataTypes.DOUBLE,
    allowNull: false,
    field: 'flat_size_sqft'
  },
  occupancy: {
    type: DataTypes.INTEGER,
    allowNull: false
  },
  apartmentId: {
    type: DataTypes.BIGINT,
    allowNull: false,
    field: 'apartment_id'
  }
}, {
  tableName: 'households',
  timestamps: false
});

module.exports = Household;
