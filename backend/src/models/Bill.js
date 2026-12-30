const { DataTypes } = require('sequelize');
const sequelize = require('../config/db');

const Bill = sequelize.define('Bill', {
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
    allowNull: true,
    field: 'apartment_block'
  },
  baseCharge: {
    type: DataTypes.DOUBLE,
    allowNull: false,
    defaultValue: 0.0,
    field: 'base_charge'
  },
  sharedAreaCharge: {
    type: DataTypes.DOUBLE,
    allowNull: false,
    defaultValue: 0.0,
    field: 'shared_area_charge'
  },
  fixedCharge: {
    type: DataTypes.DOUBLE,
    allowNull: false,
    defaultValue: 0.0,
    field: 'fixed_charge'
  },
  adjustments: {
    type: DataTypes.DOUBLE,
    allowNull: false,
    defaultValue: 0.0
  },
  amount: {
    type: DataTypes.DOUBLE,
    allowNull: false
  },
  consumptionLiters: {
    type: DataTypes.DOUBLE,
    allowNull: false,
    defaultValue: 0.0,
    field: 'consumption_liters'
  },
  dueDate: {
    type: DataTypes.DATEONLY,
    allowNull: false,
    field: 'due_date'
  },
  status: {
    type: DataTypes.STRING,
    allowNull: true
  },
  billingCycleId: {
    type: DataTypes.BIGINT,
    allowNull: true,
    field: 'billing_cycle_id'
  },
  generatedDate: {
    type: DataTypes.DATEONLY,
    allowNull: true,
    field: 'generated_date'
  },
  meterId: {
    type: DataTypes.STRING,
    allowNull: true,
    field: 'meter_id'
  },
  withinLimitLiters: {
    type: DataTypes.DOUBLE,
    allowNull: false,
    defaultValue: 0.0,
    field: 'within_limit_liters'
  },
  excessLiters: {
    type: DataTypes.DOUBLE,
    allowNull: false,
    defaultValue: 0.0,
    field: 'excess_liters'
  },
  baseRatePerLiter: {
    type: DataTypes.DOUBLE,
    allowNull: false,
    defaultValue: 0.0,
    field: 'base_rate_per_liter'
  },
  excessRatePerLiter: {
    type: DataTypes.DOUBLE,
    allowNull: false,
    defaultValue: 0.0,
    field: 'excess_rate_per_liter'
  },
  excessCharge: {
    type: DataTypes.DOUBLE,
    allowNull: false,
    defaultValue: 0.0,
    field: 'excess_charge'
  },
  monthlyLimitLiters: {
    type: DataTypes.DOUBLE,
    allowNull: false,
    defaultValue: 0.0,
    field: 'monthly_limit_liters'
  },
  billingPeriod: {
    type: DataTypes.STRING,
    allowNull: true,
    field: 'billing_period'
  },
  lateFeePerMonth: {
    type: DataTypes.DOUBLE,
    allowNull: false,
    defaultValue: 0.0,
    field: 'late_fee_per_month'
  },
  lateFeeAmount: {
    type: DataTypes.DOUBLE,
    allowNull: false,
    defaultValue: 0.0,
    field: 'late_fee_amount'
  },
  monthsOverdue: {
    type: DataTypes.INTEGER,
    allowNull: false,
    defaultValue: 0,
    field: 'months_overdue'
  }
}, {
  tableName: 'bills',
  timestamps: false
});

module.exports = Bill;
