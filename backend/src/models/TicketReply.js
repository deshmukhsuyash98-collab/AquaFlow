const { DataTypes } = require('sequelize');
const sequelize = require('../config/db');

const TicketReply = sequelize.define('TicketReply', {
  id: {
    type: DataTypes.BIGINT,
    primaryKey: true,
    autoIncrement: true
  },
  ticketId: {
    type: DataTypes.BIGINT,
    allowNull: false,
    field: 'ticket_id'
  },
  senderName: {
    type: DataTypes.STRING,
    allowNull: false,
    field: 'sender_name'
  },
  senderRole: {
    type: DataTypes.STRING,
    allowNull: false,
    field: 'sender_role'
  },
  senderEmail: {
    type: DataTypes.STRING,
    allowNull: true,
    field: 'sender_email'
  },
  message: {
    type: DataTypes.TEXT,
    allowNull: false
  },
  createdAt: {
    type: DataTypes.DATE,
    allowNull: false,
    defaultValue: DataTypes.NOW,
    field: 'created_at'
  }
}, {
  tableName: 'ticket_replies',
  timestamps: false
});

module.exports = TicketReply;
