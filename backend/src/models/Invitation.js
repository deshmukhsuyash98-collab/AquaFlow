const { DataTypes } = require('sequelize');
const sequelize = require('../config/db');

const Invitation = sequelize.define('Invitation', {
  id: {
    type: DataTypes.BIGINT,
    primaryKey: true,
    autoIncrement: true
  },
  email: {
    type: DataTypes.STRING,
    allowNull: false,
    unique: true
  },
  fullName: {
    type: DataTypes.STRING,
    allowNull: false,
    field: 'full_name'
  },
  token: {
    type: DataTypes.STRING,
    allowNull: false,
    unique: true
  },
  expiryDate: {
    type: DataTypes.DATE,
    allowNull: false,
    field: 'expiry_date'
  },
  colonyName: {
    type: DataTypes.STRING,
    allowNull: true,
    field: 'colony_name'
  },
  apartmentBlock: {
    type: DataTypes.STRING,
    allowNull: true,
    field: 'apartment_block'
  },
  houseNumber: {
    type: DataTypes.STRING,
    allowNull: true,
    field: 'house_number'
  },
  status: {
    type: DataTypes.STRING,
    allowNull: false,
    defaultValue: 'PENDING'
  },
  invitedBy: {
    type: DataTypes.STRING,
    allowNull: true,
    field: 'invited_by'
  },
  meterId: {
    type: DataTypes.STRING,
    allowNull: true,
    field: 'meter_id'
  }
}, {
  tableName: 'invitations',
  timestamps: false
});

module.exports = Invitation;
