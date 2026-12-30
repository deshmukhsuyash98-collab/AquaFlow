const { DataTypes } = require('sequelize');
const sequelize = require('../config/db');

const SupportTicket = sequelize.define('SupportTicket', {
  id: {
    type: DataTypes.BIGINT,
    primaryKey: true,
    autoIncrement: true
  },
  ticketNumber: {
    type: DataTypes.STRING,
    allowNull: false,
    unique: true,
    field: 'ticket_number'
  },
  title: {
    type: DataTypes.STRING,
    allowNull: false
  },
  description: {
    type: DataTypes.TEXT,
    allowNull: false
  },
  category: {
    type: DataTypes.STRING,
    allowNull: false
  },
  priority: {
    type: DataTypes.STRING,
    allowNull: false,
    defaultValue: 'MEDIUM'
  },
  status: {
    type: DataTypes.STRING,
    allowNull: false,
    defaultValue: 'OPEN'
  },
  createdByRole: {
    type: DataTypes.STRING,
    allowNull: true,
    field: 'created_by_role'
  },
  createdByName: {
    type: DataTypes.STRING,
    allowNull: true,
    field: 'created_by_name'
  },
  createdByEmail: {
    type: DataTypes.STRING,
    allowNull: true,
    field: 'created_by_email'
  },
  houseNumber: {
    type: DataTypes.STRING,
    allowNull: true,
    field: 'house_number'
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
  userId: {
    type: DataTypes.BIGINT,
    allowNull: true,
    field: 'user_id'
  },
  screenshotUrl: {
    type: DataTypes.TEXT('long'),
    allowNull: true,
    field: 'screenshot_url'
  },
  escalatedToSuperAdmin: {
    type: DataTypes.BOOLEAN,
    allowNull: false,
    defaultValue: false,
    field: 'escalated_to_super_admin'
  },
  escalatedByName: {
    type: DataTypes.STRING,
    allowNull: true,
    field: 'escalated_by_name'
  },
  escalationReason: {
    type: DataTypes.TEXT,
    allowNull: true,
    field: 'escalation_reason'
  },
  createdAt: {
    type: DataTypes.DATE,
    allowNull: false,
    defaultValue: DataTypes.NOW,
    field: 'created_at'
  },
  updatedAt: {
    type: DataTypes.DATE,
    allowNull: false,
    defaultValue: DataTypes.NOW,
    field: 'updated_at'
  },
  resolvedAt: {
    type: DataTypes.DATE,
    allowNull: true,
    field: 'resolved_at'
  }
}, {
  tableName: 'support_tickets',
  timestamps: false
});

module.exports = SupportTicket;
