const { DataTypes } = require('sequelize');
const sequelize = require('../config/db');

const BillingCycle = sequelize.define('BillingCycle', {
  id: {
    type: DataTypes.BIGINT,
    primaryKey: true,
    autoIncrement: true
  },
  cycleName: {
    type: DataTypes.STRING,
    allowNull: false,
    field: 'cycle_name'
  },
  startDate: {
    type: DataTypes.DATEONLY,
    allowNull: false,
    field: 'start_date'
  },
  endDate: {
    type: DataTypes.DATEONLY,
    allowNull: false,
    field: 'end_date'
  },
  status: {
    type: DataTypes.STRING,
    allowNull: false,
    defaultValue: 'OPEN'
  },
  apartmentId: {
    type: DataTypes.BIGINT,
    allowNull: false,
    field: 'apartment_id'
  },
  totalConsumptionLiters: {
    type: DataTypes.DOUBLE,
    allowNull: false,
    defaultValue: 0.0,
    field: 'total_consumption_liters'
  },
  totalBilledAmount: {
    type: DataTypes.DOUBLE,
    allowNull: false,
    defaultValue: 0.0,
    field: 'total_billed_amount'
  },
  sharedAreaCost: {
    type: DataTypes.DOUBLE,
    allowNull: false,
    defaultValue: 0.0,
    field: 'shared_area_cost'
  },
  finalizedDate: {
    type: DataTypes.DATEONLY,
    allowNull: true,
    field: 'finalized_date'
  },
  apartmentBlock: {
    type: DataTypes.STRING,
    allowNull: true,
    field: 'apartment_block'
  },
  createdByRole: {
    type: DataTypes.STRING,
    allowNull: true,
    field: 'created_by_role'
  }
}, {
  tableName: 'billing_cycles',
  timestamps: false
});

module.exports = BillingCycle;
