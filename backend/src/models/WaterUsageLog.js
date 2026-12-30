const { DataTypes } = require('sequelize');
const sequelize = require('../config/db');

const WaterUsageLog = sequelize.define('WaterUsageLog', {
  id: {
    type: DataTypes.BIGINT,
    primaryKey: true,
    autoIncrement: true
  },
  houseNumber: {
    type: DataTypes.STRING,
    allowNull: false,
    field: 'house_number'
  },
  apartmentBlock: {
    type: DataTypes.STRING,
    allowNull: false,
    field: 'apartment_block'
  },
  readingDate: {
    type: DataTypes.DATEONLY,
    allowNull: false,
    field: 'reading_date'
  },
  readingLiters: {
    type: DataTypes.DOUBLE,
    allowNull: false,
    field: 'reading_liters'
  },
  status: {
    type: DataTypes.STRING,
    allowNull: true
  },
  source: {
    type: DataTypes.STRING,
    allowNull: false,
    defaultValue: 'MANUAL'
  },
  logType: {
    type: DataTypes.STRING,
    allowNull: false,
    defaultValue: 'DAILY',
    field: 'log_type'
  }
}, {
  tableName: 'water_usage_logs',
  timestamps: false
});

module.exports = WaterUsageLog;
