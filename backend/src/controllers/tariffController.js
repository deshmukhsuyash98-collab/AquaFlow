const { User, Notification } = require('../models');
const { Op } = require('sequelize');

// GET: Fetch tariff settings for block
exports.getTariffSettings = async (req, res) => {
  try {
    const { callerUsername, callerBlock } = req.query;

    const caller = await User.findOne({ where: { username: callerUsername } });
    if (!caller) {
      return res.status(404).send("User not found.");
    }

    const block = callerBlock || caller.apartmentBlock;

    const admin = await User.findOne({
      where: {
        role: 'ROLE_COMMUNITY_ADMIN',
        apartmentBlock: block
      }
    });

    if (!admin) {
      return res.json({
        block,
        baseRatePerLiter: 0.0,
        monthlyLimitLiters: 0.0,
        excessRatePerLiter: 0.0,
        lateFeePerMonth: 0.0,
        gracePeriodDays: 20
      });
    }

    res.json({
      block,
      baseRatePerLiter: admin.waterRatePerLiter != null ? admin.waterRatePerLiter : 0.0,
      monthlyLimitLiters: admin.monthlyLimitLiters != null ? admin.monthlyLimitLiters : 0.0,
      excessRatePerLiter: admin.excessRatePerLiter != null ? admin.excessRatePerLiter : 0.0,
      lateFeePerMonth: admin.lateFeePerMonth != null ? admin.lateFeePerMonth : 0.0,
      gracePeriodDays: admin.gracePeriodDays != null ? admin.gracePeriodDays : 20
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// PUT: Update tariff settings
exports.updateTariffSettings = async (req, res) => {
  try {
    const { callerUsername, callerRole, callerBlock } = req.query;
    const body = req.body || {};

    if (!['ROLE_COMMUNITY_ADMIN', 'ROLE_ADMIN'].includes((callerRole || '').toUpperCase())) {
      return res.status(403).send("Access denied.");
    }

    const caller = await User.findOne({ where: { username: callerUsername } });
    if (!caller) return res.status(404).send("Caller user not found.");

    const block = callerBlock || caller.apartmentBlock;

    const admin = await User.findOne({
      where: {
        role: 'ROLE_COMMUNITY_ADMIN',
        apartmentBlock: block
      }
    });

    if (!admin) {
      return res.status(404).send(`No community admin found for block: ${block}`);
    }

    let baseRate = body.baseRatePerLiter != null ? Number(body.baseRatePerLiter) : null;
    let limit = body.monthlyLimitLiters != null ? Number(body.monthlyLimitLiters) : null;
    let excessRate = body.excessRatePerLiter != null ? Number(body.excessRatePerLiter) : null;
    let lateFee = body.lateFeePerMonth != null ? Number(body.lateFeePerMonth) : null;
    let gracePeriod = body.gracePeriodDays != null ? parseInt(body.gracePeriodDays) : null;

    if (baseRate != null) baseRate = Math.round(baseRate * 10000) / 10000;
    if (limit != null) limit = Math.round(limit * 10000) / 10000;
    if (excessRate != null) excessRate = Math.round(excessRate * 10000) / 10000;
    if (lateFee != null) lateFee = Math.round(lateFee * 100) / 100;

    // Base rate is Super Admin-only setting
    if (callerRole.toUpperCase() === 'ROLE_COMMUNITY_ADMIN') {
      baseRate = null;
    }

    if (baseRate != null) admin.waterRatePerLiter = baseRate;
    if (limit != null) admin.monthlyLimitLiters = limit;
    if (excessRate != null) admin.excessRatePerLiter = excessRate;
    if (lateFee != null) admin.lateFeePerMonth = lateFee;
    if (gracePeriod != null) admin.gracePeriodDays = gracePeriod;

    await admin.save();

    // Propagate to residents in block
    const residents = await User.findAll({
      where: {
        role: { [Op.in]: ['ROLE_RESIDENT', 'ROLE_HOUSEHOLD_USER'] },
        apartmentBlock: block
      }
    });

    for (const resident of residents) {
      if (baseRate != null) resident.waterRatePerLiter = baseRate;
      if (limit != null) resident.monthlyLimitLiters = limit;
      if (excessRate != null) resident.excessRatePerLiter = excessRate;
      if (lateFee != null) resident.lateFeePerMonth = lateFee;
      if (gracePeriod != null) resident.gracePeriodDays = gracePeriod;
      await resident.save();

      try {
        await Notification.create({
          username: resident.username,
          type: 'TARIFF_UPDATE',
          title: '📢 Tariff & Pricing Updated',
          message: `The water usage rates and limits for block ${block} have been updated by your Community Admin. Check your Tariff Settings for details.`,
          isRead: false,
          createdAt: new Date()
        });
      } catch (ignored) {}
    }

    res.json({
      message: `Tariff updated and propagated to ${residents.length} residents.`,
      block,
      baseRatePerLiter: admin.waterRatePerLiter != null ? admin.waterRatePerLiter : 0.0,
      monthlyLimitLiters: admin.monthlyLimitLiters != null ? admin.monthlyLimitLiters : 0.0,
      excessRatePerLiter: admin.excessRatePerLiter != null ? admin.excessRatePerLiter : 0.0,
      lateFeePerMonth: admin.lateFeePerMonth != null ? admin.lateFeePerMonth : 0.0,
      gracePeriodDays: admin.gracePeriodDays != null ? admin.gracePeriodDays : 20
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};
