const sequelize = require('../config/db');
const User = require('./User');
const Apartment = require('./Apartment');
const Household = require('./Household');
const Colony = require('./Colony');
const Building = require('./Building');
const WaterUsageLog = require('./WaterUsageLog');
const WaterUsageAuditLog = require('./WaterUsageAuditLog');
const Bill = require('./Bill');
const BillingCycle = require('./BillingCycle');
const BulkWaterPurchase = require('./BulkWaterPurchase');
const TariffPlan = require('./TariffPlan');
const SupportTicket = require('./SupportTicket');
const TicketReply = require('./TicketReply');
const Notification = require('./Notification');
const Invitation = require('./Invitation');
const OtpToken = require('./OtpToken');
const RefreshToken = require('./RefreshToken');
const UserDocument = require('./UserDocument');

// Associations
Apartment.hasMany(Household, { foreignKey: 'apartmentId', as: 'households', onDelete: 'CASCADE' });
Household.belongsTo(Apartment, { foreignKey: 'apartmentId', as: 'apartment' });

Colony.hasMany(Building, { foreignKey: 'colonyId', as: 'buildings', onDelete: 'CASCADE' });
Building.belongsTo(Colony, { foreignKey: 'colonyId', as: 'colony' });

SupportTicket.hasMany(TicketReply, { foreignKey: 'ticketId', as: 'replies', onDelete: 'CASCADE' });
TicketReply.belongsTo(SupportTicket, { foreignKey: 'ticketId', as: 'ticket' });

SupportTicket.belongsTo(User, { foreignKey: 'userId', as: 'createdBy' });

module.exports = {
  sequelize,
  User,
  Apartment,
  Household,
  Colony,
  Building,
  WaterUsageLog,
  WaterUsageAuditLog,
  Bill,
  BillingCycle,
  BulkWaterPurchase,
  TariffPlan,
  SupportTicket,
  TicketReply,
  Notification,
  Invitation,
  OtpToken,
  RefreshToken,
  UserDocument
};
