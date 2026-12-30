const { DataTypes } = require('sequelize');
const sequelize = require('../config/db');

const Colony = sequelize.define('Colony', {
  id: {
    type: DataTypes.BIGINT,
    primaryKey: true,
    autoIncrement: true
  },
  colonyName: {
    type: DataTypes.STRING,
    allowNull: false,
    unique: true,
    field: 'colony_name'
  },
  address: {
    type: DataTypes.STRING,
    allowNull: true
  }
}, {
  tableName: 'colonies',
  timestamps: false
});

module.exports = Colony;
