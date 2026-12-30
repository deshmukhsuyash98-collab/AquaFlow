const { DataTypes } = require('sequelize');
const sequelize = require('../config/db');

const WaterUsageAuditLog = sequelize.define('WaterUsageAuditLog', {
  id: {
    type: DataTypes.BIGINT,
    primaryKey: true,
    autoIncrement: true
  },
  originalLogId: {
    type: DataTypes.BIGINT,
    allowNull: true,
    field: 'original_log_id'
  },
  houseNumber: {
    type: DataTypes.STRING,
    allowNull: true,
    field: 'house_number'
  },
  apartmentBlock: {
    type: DataTypes.STRING,
    allowNull: true,
    field: 'apartment_block'
  },
  action: {
    type: DataTypes.STRING,
    allowNull: true
  },
  oldReadingLiters: {
    type: DataTypes.DOUBLE,
    allowNull: true,
    field: 'old_reading_liters'
  },
  newReadingLiters: {
    type: DataTypes.DOUBLE,
    allowNull: true,
    field: 'new_reading_liters'
  },
  actionTime: {
    type: DataTypes.DATE,
    allowNull: false,
    defaultValue: DataTypes.NOW,
    field: 'action_time'
  },
  performedBy: {
    type: DataTypes.STRING,
    allowNull: true,
    field: 'performed_by'
  }
}, {
  tableName: 'water_usage_audit_logs',
  timestamps: false
});

module.exports = WaterUsageAuditLog;
