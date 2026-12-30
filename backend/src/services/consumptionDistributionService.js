const { BulkWaterPurchase, Household, WaterUsageLog } = require('../models');
const { Op } = require('sequelize');

async function distributeSharedCosts(apartmentId, block, startDate, endDate) {
  const allocation = {};

  // 1. Get total bulk water purchase cost for apartment in period
  const whereClause = {
    purchaseDate: {
      [Op.between]: [startDate, endDate]
    }
  };
  if (apartmentId) whereClause.apartmentId = apartmentId;
  if (block) whereClause.apartmentBlock = block;

  const purchases = await BulkWaterPurchase.findAll({ where: whereClause });
  const totalSharedCost = purchases.reduce((sum, p) => sum + (Number(p.totalCost) || 0), 0);

  if (totalSharedCost <= 0) return allocation;

  // 2. Get all households in this block
  const households = await Household.findAll({ where: { block } });
  if (households.length === 0) return allocation;

  // 3. Calculate each household's consumption
  const householdConsumption = {};
  let totalConsumption = 0.0;
  const unmeteredHouseholds = [];

  for (const h of households) {
    const logs = await WaterUsageLog.findAll({
      where: {
        houseNumber: h.houseNumber,
        readingDate: { [Op.between]: [startDate, endDate] }
      },
      attributes: ['readingLiters']
    });

    const consumption = logs.reduce((sum, l) => sum + (Number(l.readingLiters) || 0), 0);

    if (consumption > 0) {
      householdConsumption[h.houseNumber] = consumption;
      totalConsumption += consumption;
    } else {
      unmeteredHouseholds.push(h);
    }
  }

  // 4. Proportional distribution
  if (totalConsumption > 0) {
    const totalArea = households.reduce((sum, h) => sum + (Number(h.flatSizeSqft) || 1000.0), 0);
    const unmeteredArea = unmeteredHouseholds.reduce((sum, h) => sum + (Number(h.flatSizeSqft) || 1000.0), 0);

    const meteredShareOfCost = totalSharedCost * (1 - (unmeteredArea / (totalArea || 1)));
    const unmeteredShareOfCost = totalSharedCost - meteredShareOfCost;

    for (const [houseNo, cons] of Object.entries(householdConsumption)) {
      const share = (cons / totalConsumption) * meteredShareOfCost;
      allocation[houseNo] = Math.round(share * 100) / 100;
    }

    if (unmeteredArea > 0) {
      for (const h of unmeteredHouseholds) {
        const area = Number(h.flatSizeSqft) || 1000.0;
        const share = (area / unmeteredArea) * unmeteredShareOfCost;
        allocation[h.houseNumber] = Math.round(share * 100) / 100;
      }
    }
  } else {
    // Distribute entirely by flat area
    const totalArea = households.reduce((sum, h) => sum + (Number(h.flatSizeSqft) || 1000.0), 0);
    for (const h of households) {
      const area = Number(h.flatSizeSqft) || 1000.0;
      const share = (area / (totalArea || 1)) * totalSharedCost;
      allocation[h.houseNumber] = Math.round(share * 100) / 100;
    }
  }

  return allocation;
}

module.exports = {
  distributeSharedCosts
};
