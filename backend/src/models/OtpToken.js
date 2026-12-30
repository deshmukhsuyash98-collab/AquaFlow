const { DataTypes } = require('sequelize');
const sequelize = require('../config/db');

const OtpToken = sequelize.define('OtpToken', {
  id: {
    type: DataTypes.BIGINT,
    primaryKey: true,
    autoIncrement: true
  },
  email: {
    type: DataTypes.STRING,
    allowNull: false
  },
  otpCode: {
    type: DataTypes.STRING,
    allowNull: false,
    field: 'otp_code'
  },
  expiryDate: {
    type: DataTypes.DATE,
    allowNull: false,
    field: 'expiry_date'
  },
  createdAt: {
    type: DataTypes.DATE,
    allowNull: false,
    defaultValue: DataTypes.NOW,
    field: 'created_at'
  },
  verified: {
    type: DataTypes.BOOLEAN,
    allowNull: false,
    defaultValue: false
  }
}, {
  tableName: 'otp_tokens',
  timestamps: false
});

module.exports = OtpToken;
