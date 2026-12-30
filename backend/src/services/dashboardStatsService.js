const { User, Household, Apartment, Bill, WaterUsageLog } = require('../models');
const { Op } = require('sequelize');

async function getAdminStats() {
  const totalUsers = await User.count({ where: { status: 'APPROVED' } });
  const totalHouseholds = await Household.count();
  const totalApartments = await Apartment.count();
  const totalCommunityAdmins = await User.count({
    where: {
      status: 'APPROVED',
      role: 'ROLE_COMMUNITY_ADMIN'
    }
  });
  const totalHouseholdUsers = await User.count({
    where: {
      status: 'APPROVED',
      role: {
        [Op.in]: ['ROLE_RESIDENT', 'ROLE_HOUSEHOLD_USER']
      }
    }
  });
  const totalBills = await Bill.count();
  const totalUsageLogs = await WaterUsageLog.count();

  // Revenue = PAID bills (amount + lateFeeAmount)
  const paidBills = await Bill.findAll({
    where: { status: 'PAID' },
    attributes: ['amount', 'lateFeeAmount']
  });
  const totalRevenue = paidBills.reduce((sum, b) => sum + (Number(b.amount) || 0) + (Number(b.lateFeeAmount) || 0), 0);

  // Pending = UNPAID or OVERDUE bills
  const pendingBills = await Bill.findAll({
    where: {
      status: { [Op.in]: ['UNPAID', 'OVERDUE'] }
    },
    attributes: ['amount', 'lateFeeAmount']
  });
  const totalPending = pendingBills.reduce((sum, b) => sum + (Number(b.amount) || 0) + (Number(b.lateFeeAmount) || 0), 0);

  return {
    totalUsers,
    totalHouseholds,
    totalApartments,
    totalCommunityAdmins,
    totalHouseholdUsers,
    totalBills,
    totalUsageLogs,
    totalRevenue: Math.round(totalRevenue * 100) / 100,
    totalPending: Math.round(totalPending * 100) / 100
  };
}

async function getCommunityAdminStats(apartmentBlock) {
  const totalHouseholds = await Household.count({ where: { block: apartmentBlock } });
  const totalResidents = await User.count({
    where: {
      status: 'APPROVED',
      apartmentBlock,
      role: { [Op.in]: ['ROLE_RESIDENT', 'ROLE_HOUSEHOLD_USER'] }
    }
  });

  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const monthStart = `${year}-${month}-01`;
  const monthEnd = now.toISOString().split('T')[0];

  const monthLogs = await WaterUsageLog.findAll({
    where: {
      apartmentBlock,
      readingDate: { [Op.between]: [monthStart, monthEnd] }
    },
    attributes: ['readingLiters']
  });
  const totalUsageThisMonth = monthLogs.reduce((sum, l) => sum + (Number(l.readingLiters) || 0), 0);

  const blockBills = await Bill.findAll({ where: { apartmentBlock } });
  const totalBills = blockBills.length;

  const unpaidBlockBills = blockBills.filter(b => b.status === 'UNPAID' || b.status === 'OVERDUE');
  const pendingCollections = unpaidBlockBills.reduce((sum, b) => sum + (Number(b.amount) || 0) + (Number(b.lateFeeAmount) || 0), 0);

  const admin = await User.findOne({
    where: {
      role: 'ROLE_COMMUNITY_ADMIN',
      apartmentBlock
    }
  });
  const waterRatePerLiter = admin ? admin.waterRatePerLiter : null;

  return {
    totalHouseholds,
    totalResidents,
    totalUsageThisMonth: Math.round(totalUsageThisMonth * 100) / 100,
    totalBills,
    pendingCollections: Math.round(pendingCollections * 100) / 100,
    waterRatePerLiter
  };
}

async function getHouseholdStats(houseNumber) {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const monthStart = `${year}-${month}-01`;
  const monthEnd = now.toISOString().split('T')[0];

  const monthLogs = await WaterUsageLog.findAll({
    where: {
      houseNumber,
      readingDate: { [Op.between]: [monthStart, monthEnd] }
    },
    attributes: ['readingLiters']
  });
  const monthlyUsage = monthLogs.reduce((sum, l) => sum + (Number(l.readingLiters) || 0), 0);

  const allLogs = await WaterUsageLog.findAll({
    where: { houseNumber },
    attributes: ['readingLiters']
  });
  const avgUsage = allLogs.length > 0
    ? allLogs.reduce((sum, l) => sum + (Number(l.readingLiters) || 0), 0) / allLogs.length
    : 0.0;

  const unpaidBills = await Bill.findAll({
    where: {
      houseNumber,
      status: { [Op.in]: ['UNPAID', 'OVERDUE'] }
    },
    attributes: ['amount', 'lateFeeAmount']
  });
  const unpaidBillAmount = unpaidBills.reduce((sum, b) => sum + (Number(b.amount) || 0) + (Number(b.lateFeeAmount) || 0), 0);

  const latestLog = await WaterUsageLog.findOne({
    where: { houseNumber },
    order: [['readingDate', 'DESC']]
  });

  return {
    monthlyUsage: Math.round(monthlyUsage * 100) / 100,
    averageDailyUsage: Math.round(avgUsage * 100) / 100,
    unpaidBillAmount: Math.round(unpaidBillAmount * 100) / 100,
    latestReading: latestLog ? latestLog.readingLiters : 0.0,
    latestReadingDate: latestLog ? latestLog.readingDate : 'N/A'
  };
}

module.exports = {
  getAdminStats,
  getCommunityAdminStats,
  getHouseholdStats
};
