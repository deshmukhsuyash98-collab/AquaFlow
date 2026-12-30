const { BulkWaterPurchase, User, Bill } = require('../models');
const { Op } = require('sequelize');

// LOG or update bulk water purchase
exports.logPurchase = async (req, res) => {
  try {
    const { callerUsername } = req.query;
    const body = req.body || {};

    if (callerUsername) {
      const user = await User.findOne({ where: { username: callerUsername } });
      if (user) {
        if (user.apartmentBlock && !body.apartmentBlock) {
          body.apartmentBlock = user.apartmentBlock;
        }
        if (!body.apartmentId && user.id) {
          body.apartmentId = user.id;
        }
      }
    }
    if (!body.apartmentId) body.apartmentId = 1;

    const volume = body.volumeLiters != null ? Number(body.volumeLiters) : 0;
    const total = body.totalCost != null ? Number(body.totalCost) : 0;
    let unitCost = body.unitCostPerLiter != null ? Number(body.unitCostPerLiter) : null;

    if (volume > 0) {
      if (total > 0) {
        unitCost = total / volume;
      } else if (unitCost > 0) {
        body.totalCost = volume * unitCost;
      }
    }
    body.unitCostPerLiter = unitCost;

    if (!body.purchaseDate) {
      body.purchaseDate = new Date().toISOString().split('T')[0];
    }

    const saved = await BulkWaterPurchase.create(body);
    res.json(saved);
  } catch (err) {
    console.error('Error logging bulk purchase:', err);
    res.status(500).json({ error: `Failed to save purchase: ${err.message}` });
  }
};

// GET all bulk purchases
exports.getAllPurchases = async (req, res) => {
  try {
    const { callerUsername, apartmentBlock, billingMonth } = req.query;
    let blockToUse = apartmentBlock;

    if (!blockToUse && callerUsername) {
      const user = await User.findOne({ where: { username: callerUsername } });
      if (user) blockToUse = user.apartmentBlock;
    }

    const whereClause = {};
    if (blockToUse) whereClause.apartmentBlock = blockToUse;
    if (billingMonth) whereClause.billingMonth = billingMonth;

    const list = await BulkWaterPurchase.findAll({
      where: whereClause,
      order: [['purchaseDate', 'DESC']]
    });

    res.json(list);
  } catch (err) {
    console.error('Error in getAllPurchases:', err);
    res.json([]);
  }
};

// GET P&L Summary
exports.getProfitAndLossSummary = async (req, res) => {
  try {
    const { callerUsername, apartmentBlock, billingMonth } = req.query;
    let blockToUse = apartmentBlock;

    if (!blockToUse && callerUsername) {
      const user = await User.findOne({ where: { username: callerUsername } });
      if (user) blockToUse = user.apartmentBlock;
    }

    // 1. Fetch bulk water purchase logs
    const purchaseWhere = {};
    if (blockToUse) purchaseWhere.apartmentBlock = blockToUse;
    if (billingMonth) purchaseWhere.billingMonth = billingMonth;

    const purchases = await BulkWaterPurchase.findAll({ where: purchaseWhere });

    let totalWaterPurchasedLiters = 0.0;
    let totalPurchaseCost = 0.0;
    const sourceBreakdown = {};

    for (const p of purchases) {
      const liters = Number(p.volumeLiters) || 0.0;
      const cost = Number(p.totalCost) || 0.0;
      totalWaterPurchasedLiters += liters;
      totalPurchaseCost += cost;

      const src = p.sourceType || 'OTHER';
      if (!sourceBreakdown[src]) {
        sourceBreakdown[src] = { liters: 0.0, cost: 0.0 };
      }
      sourceBreakdown[src].liters += liters;
      sourceBreakdown[src].cost += cost;
    }

    // 2. Fetch resident bills
    const billWhere = {};
    if (blockToUse) billWhere.apartmentBlock = blockToUse;
    if (billingMonth) billWhere.billingPeriod = billingMonth;

    const residentBills = await Bill.findAll({ where: billWhere });

    let totalResidentConsumptionLiters = 0.0;
    let totalResidentBilledRevenue = 0.0;
    let totalLateFeesBilled = 0.0;

    for (const b of residentBills) {
      const liters = Number(b.consumptionLiters) || 0.0;
      const amt = Number(b.amount) || 0.0;
      const lateFee = Number(b.lateFeeAmount) || 0.0;

      totalResidentConsumptionLiters += liters;
      totalResidentBilledRevenue += (amt + lateFee);
      totalLateFeesBilled += lateFee;
    }

    // 3. Margin & efficiency
    const netProfitLoss = totalResidentBilledRevenue - totalPurchaseCost;
    const profitMarginPercent = totalResidentBilledRevenue > 0
      ? (netProfitLoss / totalResidentBilledRevenue) * 100.0
      : 0.0;
    const volumeEfficiencyPercent = totalWaterPurchasedLiters > 0
      ? (totalResidentConsumptionLiters / totalWaterPurchasedLiters) * 100.0
      : 0.0;

    // 4. Monthly trends (12 months)
    const currentYear = new Date().getFullYear();
    const monthNames = [
      "January", "February", "March", "April", "May", "June",
      "July", "August", "September", "October", "November", "December"
    ];

    const allBlockPurchases = await BulkWaterPurchase.findAll({
      where: blockToUse ? { apartmentBlock: blockToUse } : {}
    });
    const allBlockBills = await Bill.findAll({
      where: blockToUse ? { apartmentBlock: blockToUse } : {}
    });

    const monthlyTrends = [];
    for (const mName of monthNames) {
      const monthKey = `${mName} ${currentYear}`;

      const mPurchaseCost = allBlockPurchases
        .filter(p => (p.billingMonth || '').toLowerCase() === monthKey.toLowerCase())
        .reduce((sum, p) => sum + (Number(p.totalCost) || 0), 0);

      const mResidentRevenue = allBlockBills
        .filter(b => (b.billingPeriod || '').toLowerCase() === monthKey.toLowerCase())
        .reduce((sum, b) => sum + (Number(b.amount) || 0) + (Number(b.lateFeeAmount) || 0), 0);

      monthlyTrends.push({
        month: mName,
        fullMonth: monthKey,
        waterPurchaseCost: Math.round(mPurchaseCost * 100) / 100,
        residentRevenueBilled: Math.round(mResidentRevenue * 100) / 100,
        netProfitLoss: Math.round((mResidentRevenue - mPurchaseCost) * 100) / 100
      });
    }

    res.json({
      apartmentBlock: blockToUse || 'All Blocks',
      billingMonth: billingMonth || 'All Months',
      totalWaterPurchasedLiters: Math.round(totalWaterPurchasedLiters * 100) / 100,
      totalPurchaseCost: Math.round(totalPurchaseCost * 100) / 100,
      totalResidentConsumptionLiters: Math.round(totalResidentConsumptionLiters * 100) / 100,
      totalResidentBilledRevenue: Math.round(totalResidentBilledRevenue * 100) / 100,
      totalLateFeesBilled: Math.round(totalLateFeesBilled * 100) / 100,
      netProfitLoss: Math.round(netProfitLoss * 100) / 100,
      isProfit: netProfitLoss >= 0,
      profitMarginPercent: Math.round(profitMarginPercent * 10) / 10,
      volumeEfficiencyPercent: Math.round(volumeEfficiencyPercent * 10) / 10,
      purchaseLogsCount: purchases.length,
      residentBillsCount: residentBills.length,
      sourceBreakdown,
      monthlyTrends
    });
  } catch (err) {
    console.error('Error in getProfitAndLossSummary:', err);
    res.json({
      apartmentBlock: req.query.apartmentBlock || 'All Blocks',
      billingMonth: req.query.billingMonth || 'All Months',
      totalWaterPurchasedLiters: 0,
      totalPurchaseCost: 0,
      totalResidentConsumptionLiters: 0,
      totalResidentBilledRevenue: 0,
      totalLateFeesBilled: 0,
      netProfitLoss: 0,
      isProfit: true,
      profitMarginPercent: 0,
      volumeEfficiencyPercent: 0,
      purchaseLogsCount: 0,
      residentBillsCount: 0,
      sourceBreakdown: {}
    });
  }
};

// DELETE purchase
exports.deletePurchase = async (req, res) => {
  try {
    const { id } = req.params;
    await BulkWaterPurchase.destroy({ where: { id } });
    res.send("Bulk purchase record deleted successfully.");
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};
