const { DataTypes } = require('sequelize');
const sequelize = require('../config/db');

const User = sequelize.define('User', {
  id: {
    type: DataTypes.BIGINT,
    primaryKey: true,
    autoIncrement: true
  },
  username: {
    type: DataTypes.STRING(50),
    allowNull: false,
    unique: true
  },
  email: {
    type: DataTypes.STRING,
    allowNull: false,
    unique: true
  },
  password: {
    type: DataTypes.STRING,
    allowNull: false
  },
  initialPassword: {
    type: DataTypes.STRING,
    allowNull: true
  },
  role: {
    type: DataTypes.STRING,
    allowNull: false
  },
  houseNumber: {
    type: DataTypes.STRING,
    allowNull: true
  },
  colonyName: {
    type: DataTypes.STRING,
    allowNull: true
  },
  apartmentBlock: {
    type: DataTypes.STRING,
    allowNull: true
  },
  gender: {
    type: DataTypes.STRING,
    allowNull: true
  },
  status: {
    type: DataTypes.STRING,
    allowNull: false,
    defaultValue: 'PENDING'
  },
  verificationStatus: {
    type: DataTypes.STRING,
    allowNull: false,
    defaultValue: 'NOT_SUBMITTED'
  },
  verificationRejectReason: {
    type: DataTypes.STRING,
    allowNull: true
  },
  waterRatePerLiter: {
    type: DataTypes.DOUBLE,
    allowNull: true
  },
  fullName: {
    type: DataTypes.STRING,
    allowNull: true
  },
  mobileNumber: {
    type: DataTypes.STRING,
    allowNull: true
  },
  whatsAppNumber: {
    type: DataTypes.STRING,
    allowNull: true
  },
  meterId: {
    type: DataTypes.STRING,
    allowNull: true
  },
  monthlyLimitLiters: {
    type: DataTypes.DOUBLE,
    allowNull: true
  },
  excessRatePerLiter: {
    type: DataTypes.DOUBLE,
    allowNull: true
  },
  lateFeePerMonth: {
    type: DataTypes.DOUBLE,
    allowNull: true
  },
  gracePeriodDays: {
    type: DataTypes.INTEGER,
    allowNull: true,
    defaultValue: 20
  }
}, {
  tableName: 'users',
  timestamps: false
});

module.exports = User;
