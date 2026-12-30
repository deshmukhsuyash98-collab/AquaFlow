const { WaterUsageLog, User, TariffPlan } = require('../models');
const { Op } = require('sequelize');

async function calculateHouseholdBill(houseNumber, startDate, endDate, tariffPlan) {
  // 1. Fetch total liters consumed in period
  const logs = await WaterUsageLog.findAll({
    where: {
      houseNumber,
      readingDate: {
        [Op.between]: [startDate, endDate]
      }
    },
    attributes: ['readingLiters']
  });

  const totalLiters = logs.reduce((sum, log) => sum + (Number(log.readingLiters) || 0), 0);
  const consumptionKL = totalLiters / 1000.0;

  // 2. Custom water rate check for block / resident
  let customRatePerLiter = null;
  const user = await User.findOne({ where: { houseNumber } });
  if (user) {
    if (user.waterRatePerLiter != null) {
      customRatePerLiter = user.waterRatePerLiter;
    } else {
      const block = user.apartmentBlock;
      if (block) {
        const admin = await User.findOne({
          where: {
            role: 'ROLE_COMMUNITY_ADMIN',
            apartmentBlock: block
          }
        });
        if (admin && admin.waterRatePerLiter != null) {
          customRatePerLiter = admin.waterRatePerLiter;
        }
      }
    }
  }

  // 3. Calculate charges
  let tier1Charge = 0.0;
  let tier2Charge = 0.0;
  let tier3Charge = 0.0;

  if (customRatePerLiter != null) {
    tier1Charge = totalLiters * customRatePerLiter;
  } else {
    let remainingKL = consumptionKL;

    const t1Limit = tariffPlan.tier1LimitKL || 10.0;
    const t1Rate = tariffPlan.tier1RatePerKL || 5.0;
    const t2Rate = tariffPlan.tier2RatePerKL || 12.0;
    const t3Limit = tariffPlan.tier3LimitKL;
    const t3Rate = tariffPlan.tier3RatePerKL;

    // Tier 1
    const tier1Usage = Math.min(remainingKL, t1Limit);
    tier1Charge = tier1Usage * t1Rate;
    remainingKL -= tier1Usage;

    // Tier 2
    if (remainingKL > 0) {
      const tier2Limit = t3Limit != null ? (t3Limit - t1Limit) : remainingKL;
      const tier2Usage = Math.min(remainingKL, tier2Limit);
      tier2Charge = tier2Usage * t2Rate;
      remainingKL -= tier2Usage;
    }

    // Tier 3
    if (remainingKL > 0 && t3Rate != null) {
      tier3Charge = remainingKL * t3Rate;
    }
  }

  const fixedCharge = Number(tariffPlan.fixedCharge) || 0.0;
  const baseCharge = tier1Charge + tier2Charge + tier3Charge;
  const totalCharge = baseCharge + fixedCharge;

  return {
    consumptionLiters: Math.round(totalLiters * 100) / 100,
    consumptionKL: Math.round(consumptionKL * 100) / 100,
    tier1Charge: Math.round(tier1Charge * 100) / 100,
    tier2Charge: Math.round(tier2Charge * 100) / 100,
    tier3Charge: Math.round(tier3Charge * 100) / 100,
    baseCharge: Math.round(baseCharge * 100) / 100,
    fixedCharge: Math.round(fixedCharge * 100) / 100,
    totalCharge: Math.round(totalCharge * 100) / 100
  };
}

async function getActiveTariff(apartmentId) {
  if (apartmentId) {
    const plan = await TariffPlan.findOne({
      where: {
        apartmentId,
        isActive: true
      }
    });
    if (plan) return plan;
  }

  return {
    planName: 'Default Plan',
    tier1LimitKL: 10.0,
    tier1RatePerKL: 5.0,
    tier2RatePerKL: 12.0,
    tier3LimitKL: 30.0,
    tier3RatePerKL: 20.0,
    fixedCharge: 50.0
  };
}

module.exports = {
  calculateHouseholdBill,
  getActiveTariff
};
