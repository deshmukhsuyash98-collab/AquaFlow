const { DataTypes } = require('sequelize');
const sequelize = require('../config/db');

const TariffPlan = sequelize.define('TariffPlan', {
  id: {
    type: DataTypes.BIGINT,
    primaryKey: true,
    autoIncrement: true
  },
  planName: {
    type: DataTypes.STRING,
    allowNull: false,
    field: 'plan_name'
  },
  tier1LimitKL: {
    type: DataTypes.DOUBLE,
    allowNull: false,
    field: 'tier1_limit_kl'
  },
  tier1RatePerKL: {
    type: DataTypes.DOUBLE,
    allowNull: false,
    field: 'tier1_rate_per_kl'
  },
  tier2RatePerKL: {
    type: DataTypes.DOUBLE,
    allowNull: false,
    field: 'tier2_rate_per_kl'
  },
  tier3LimitKL: {
    type: DataTypes.DOUBLE,
    allowNull: true,
    field: 'tier3_limit_kl'
  },
  tier3RatePerKL: {
    type: DataTypes.DOUBLE,
    allowNull: true,
    field: 'tier3_rate_per_kl'
  },
  fixedCharge: {
    type: DataTypes.DOUBLE,
    allowNull: false,
    field: 'fixed_charge'
  },
  apartmentId: {
    type: DataTypes.BIGINT,
    allowNull: true,
    field: 'apartment_id'
  },
  isActive: {
    type: DataTypes.BOOLEAN,
    allowNull: false,
    defaultValue: true,
    field: 'is_active'
  }
}, {
  tableName: 'tariff_plans',
  timestamps: false
});

module.exports = TariffPlan;
