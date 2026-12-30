const { 
  BillingCycle, 
  Household, 
  Apartment, 
  WaterUsageLog, 
  Bill, 
  User, 
  Notification 
} = require('../models');
const { Op } = require('sequelize');
const billingEngineService = require('../services/billingEngineService');
const distributionService = require('../services/consumptionDistributionService');

// 1. CREATE billing cycle
exports.createBillingCycle = async (req, res) => {
  try {
    const { cycleName, startDate, endDate, apartmentId, apartmentBlock, createdByRole } = req.body;

    if (!cycleName || !startDate || !endDate) {
      return res.status(400).send("Cycle Name, Start Date, and End Date are required.");
    }

    let aptId = apartmentId;
    if (!aptId) {
      const firstApt = await Apartment.findOne();
      aptId = firstApt ? firstApt.id : 1;
    }

    // Super Admin Override Logic
    if (createdByRole && createdByRole.toUpperCase() === 'ROLE_ADMIN' && apartmentBlock) {
      await BillingCycle.update(
        { status: 'ARCHIVED' },
        {
          where: {
            apartmentBlock,
            createdByRole: 'ROLE_COMMUNITY_ADMIN',
            status: 'OPEN'
          }
        }
      );
    }

    const cycle = await BillingCycle.create({
      cycleName,
      startDate,
      endDate,
      apartmentId: aptId,
      apartmentBlock: apartmentBlock || null,
      createdByRole: createdByRole || null,
      status: 'OPEN',
      totalConsumptionLiters: 0.0,
      totalBilledAmount: 0.0,
      sharedAreaCost: 0.0
    });

    res.json(cycle);
  } catch (err) {
    console.error('Error creating billing cycle:', err);
    res.status(500).json({ error: err.message });
  }
};

// 2. GET all billing cycles
exports.getAllCycles = async (req, res) => {
  try {
    const cycles = await BillingCycle.findAll({
      order: [['startDate', 'DESC']]
    });
    res.json(cycles);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// 3. GET cycles by apartmentId
exports.getCyclesByApartment = async (req, res) => {
  try {
    const { apartmentId } = req.params;
    const cycles = await BillingCycle.findAll({
      where: { apartmentId },
      order: [['startDate', 'DESC']]
    });
    res.json(cycles);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// 4. GET single cycle
exports.getCycleById = async (req, res) => {
  try {
    const { id } = req.params;
    const cycle = await BillingCycle.findByPk(id);
    if (!cycle) return res.status(404).send("Billing cycle not found");
    res.json(cycle);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// 5. FINALIZE cycle
exports.finalizeCycle = async (req, res) => {
  try {
    const { id } = req.params;
    const cycle = await BillingCycle.findByPk(id);
    if (!cycle) return res.status(404).send(`Billing cycle not found with ID: ${id}`);

    if (cycle.status !== 'OPEN') {
      return res.status(400).send(`Billing cycle is already ${cycle.status}`);
    }

    let householdWhere = {};
    if (cycle.apartmentBlock) {
      householdWhere.block = cycle.apartmentBlock;
    }

    const households = await Household.findAll({ where: householdWhere });
    if (households.length === 0) {
      return res.status(400).send("No households found for this billing cycle's scope.");
    }

    // Validate that each household has a water usage log
    const missingHouseholds = [];
    for (const h of households) {
      const logs = await WaterUsageLog.findAll({
        where: {
          houseNumber: h.houseNumber,
          readingDate: { [Op.between]: [cycle.startDate, cycle.endDate] }
        }
      });
      if (logs.length === 0) {
        missingHouseholds.push(h.houseNumber);
      }
    }

    if (missingHouseholds.length > 0) {
      const blockName = cycle.apartmentBlock || 'Unassigned';
      const admins = cycle.apartmentBlock
        ? await User.findAll({ where: { role: 'ROLE_COMMUNITY_ADMIN', apartmentBlock: cycle.apartmentBlock } })
        : await User.findAll({ where: { role: 'ROLE_COMMUNITY_ADMIN' } });

      const title = `Missing Water Logs for ${cycle.cycleName}`;
      const message = `Please record water usage logs for these households: ${missingHouseholds.join(', ')}`;

      for (const admin of admins) {
        await Notification.create({
          username: admin.username,
          type: 'WATER_LOG_REMINDER',
          title,
          message,
          referenceType: 'BILLING_CYCLE',
          referenceId: cycle.id,
          isRead: false,
          createdAt: new Date()
        });
      }

      await Notification.create({
        username: 'suyash',
        type: 'WATER_LOG_REMINDER',
        title,
        message: `${message} (Block: ${blockName})`,
        referenceType: 'BILLING_CYCLE',
        referenceId: cycle.id,
        isRead: false,
        createdAt: new Date()
      });

      return res.status(400).send(`Cannot finalize billing cycle. The following households are missing water logs: ${missingHouseholds.join(', ')}. A reminder has been sent to the Community Admin.`);
    }

    let totalConsumption = 0.0;
    let totalBilled = 0.0;

    const tariff = await billingEngineService.getActiveTariff(cycle.apartmentId);
    const blockSharedCostsCache = {};

    for (const household of households) {
      const blockName = household.block || 'Unassigned';

      if (!blockSharedCostsCache[blockName]) {
        blockSharedCostsCache[blockName] = await distributionService.distributeSharedCosts(
          cycle.apartmentId,
          blockName,
          cycle.startDate,
          cycle.endDate
        );
      }

      const breakdown = await billingEngineService.calculateHouseholdBill(
        household.houseNumber,
        cycle.startDate,
        cycle.endDate,
        tariff
      );

      const sharedCharge = blockSharedCostsCache[blockName][household.houseNumber] || 0.0;
      const user = await User.findOne({ where: { houseNumber: household.houseNumber } });

      const totalLiters = breakdown.consumptionLiters;
      let waterRate = user ? user.waterRatePerLiter : null;
      let monthlyLimit = user ? user.monthlyLimitLiters : null;
      let excessRate = user ? user.excessRatePerLiter : null;

      if (waterRate == null || waterRate <= 0 || monthlyLimit == null || excessRate == null) {
        const blockAdmin = await User.findOne({
          where: { role: 'ROLE_COMMUNITY_ADMIN', apartmentBlock: blockName }
        });
        if (blockAdmin) {
          if ((waterRate == null || waterRate <= 0) && blockAdmin.waterRatePerLiter) waterRate = blockAdmin.waterRatePerLiter;
          if (monthlyLimit == null && blockAdmin.monthlyLimitLiters) monthlyLimit = blockAdmin.monthlyLimitLiters;
          if (excessRate == null && blockAdmin.excessRatePerLiter) excessRate = blockAdmin.excessRatePerLiter;
        }
      }

      let withinLimit = totalLiters;
      let excessLiters = 0.0;
      let excessCharge = 0.0;
      let baseCharge;
      let totalAmount;

      if (waterRate != null) {
        if (monthlyLimit != null && monthlyLimit > 0 && excessRate != null && totalLiters > monthlyLimit) {
          withinLimit = monthlyLimit;
          excessLiters = totalLiters - monthlyLimit;
          excessCharge = excessLiters * excessRate;
        }
        baseCharge = withinLimit * waterRate;
        totalAmount = Math.round((baseCharge + excessCharge + sharedCharge) * 100) / 100;
      } else {
        baseCharge = breakdown.baseCharge;
        waterRate = totalLiters > 0 ? baseCharge / totalLiters : 0.0;
        monthlyLimit = 0.0;
        excessRate = 0.0;
        totalAmount = Math.round((breakdown.totalCharge + sharedCharge) * 100) / 100;
      }

      let graceDays = 20;
      if (user && user.gracePeriodDays != null) graceDays = user.gracePeriodDays;

      const dueDate = new Date();
      dueDate.setDate(dueDate.getDate() + graceDays);

      await Bill.create({
        houseNumber: household.houseNumber,
        apartmentBlock: blockName,
        baseCharge,
        excessCharge,
        sharedAreaCharge: sharedCharge,
        fixedCharge: breakdown.fixedCharge,
        amount: totalAmount,
        consumptionLiters: totalLiters,
        withinLimitLiters: withinLimit,
        excessLiters,
        baseRatePerLiter: waterRate,
        excessRatePerLiter: excessRate || 0.0,
        monthlyLimitLiters: monthlyLimit || 0.0,
        dueDate: dueDate.toISOString().split('T')[0],
        generatedDate: new Date().toISOString().split('T')[0],
        status: 'UNPAID',
        billingCycleId: cycle.id,
        billingPeriod: cycle.cycleName,
        meterId: user ? user.meterId : null
      });

      totalConsumption += totalLiters;
      totalBilled += totalAmount;

      if (user) {
        await Notification.create({
          username: user.username,
          type: 'BILL_GENERATED',
          title: `New Bill Generated — ${cycle.cycleName}`,
          message: `Your water bill for ${cycle.cycleName} of ₹${totalAmount.toFixed(2)} has been generated and is due on ${dueDate.toISOString().split('T')[0]}.`,
          isRead: false,
          createdAt: new Date()
        });
      }
    }

    cycle.status = 'FINALIZED';
    cycle.finalizedDate = new Date().toISOString().split('T')[0];
    cycle.totalConsumptionLiters = totalConsumption;
    cycle.totalBilledAmount = totalBilled;
    await cycle.save();

    res.json({
      message: `Billing cycle finalized. ${households.length} invoices generated and notifications sent.`,
      cycle
    });
  } catch (err) {
    console.error('Error in finalizeCycle:', err);
    res.status(500).json({ error: err.message });
  }
};

// 6. ARCHIVE cycle
exports.archiveCycle = async (req, res) => {
  try {
    const { id } = req.params;
    const cycle = await BillingCycle.findByPk(id);
    if (!cycle) return res.status(404).send("Billing cycle not found");

    cycle.status = 'ARCHIVED';
    await cycle.save();

    res.send("Billing cycle archived successfully.");
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};
