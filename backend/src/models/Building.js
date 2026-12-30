const { DataTypes } = require('sequelize');
const sequelize = require('../config/db');

const Building = sequelize.define('Building', {
  id: {
    type: DataTypes.BIGINT,
    primaryKey: true,
    autoIncrement: true
  },
  buildingName: {
    type: DataTypes.STRING,
    allowNull: false,
    field: 'building_name'
  },
  colonyId: {
    type: DataTypes.BIGINT,
    allowNull: false,
    field: 'colony_id'
  }
}, {
  tableName: 'buildings',
  timestamps: false,
  indexes: [
    {
      unique: true,
      fields: ['building_name', 'colony_id']
    }
  ]
});

module.exports = Building;
