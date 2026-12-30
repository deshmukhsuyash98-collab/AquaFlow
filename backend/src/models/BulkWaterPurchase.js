const { DataTypes } = require('sequelize');
const sequelize = require('../config/db');

const BulkWaterPurchase = sequelize.define('BulkWaterPurchase', {
  id: {
    type: DataTypes.BIGINT,
    primaryKey: true,
    autoIncrement: true
  },
  apartmentId: {
    type: DataTypes.BIGINT,
    allowNull: true,
    field: 'apartment_id'
  },
  sourceType: {
    type: DataTypes.STRING,
    allowNull: false,
    field: 'source_type'
  },
  volumeLiters: {
    type: DataTypes.DOUBLE,
    allowNull: false,
    field: 'volume_liters'
  },
  totalCost: {
    type: DataTypes.DOUBLE,
    allowNull: false,
    field: 'total_cost'
  },
  unitCostPerLiter: {
    type: DataTypes.DOUBLE,
    allowNull: true,
    field: 'unit_cost_per_liter'
  },
  purchaseDate: {
    type: DataTypes.DATEONLY,
    allowNull: false,
    field: 'purchase_date'
  },
  vendorName: {
    type: DataTypes.STRING,
    allowNull: true,
    field: 'vendor_name'
  },
  notes: {
    type: DataTypes.STRING,
    allowNull: true
  },
  apartmentBlock: {
    type: DataTypes.STRING,
    allowNull: true,
    field: 'apartment_block'
  },
  billingMonth: {
    type: DataTypes.STRING,
    allowNull: true,
    field: 'billing_month'
  },
  billingCycleId: {
    type: DataTypes.BIGINT,
    allowNull: true,
    field: 'billing_cycle_id'
  }
}, {
  tableName: 'bulk_water_purchases',
  timestamps: false
});

module.exports = BulkWaterPurchase;
