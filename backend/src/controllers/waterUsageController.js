const { WaterUsageLog, WaterUsageAuditLog, Bill, User, Notification, BillingCycle } = require('../models');
const { Op } = require('sequelize');
const alertService = require('../services/alertService');

// 1. POST: Log manual water usage
exports.logWaterUsage = async (req, res) => {
  try {
    const { houseNumber, apartmentBlock, readingDate, readingLiters, source, logType } = req.body;
    const { username, callerRole } = req.query;

    if (!houseNumber || !apartmentBlock || !readingDate || readingLiters == null) {
      return res.status(400).send("Required fields missing.");
    }

    const log = await WaterUsageLog.create({
      houseNumber,
      apartmentBlock,
      readingDate,
      readingLiters: Number(readingLiters),
      source: source || 'MANUAL',
      logType: logType || 'DAILY',
      status: 'Normal'
    });

    await alertService.analyzeUsage(log, username);
    await log.save();

    res.json(log);
  } catch (err) {
    console.error('Error in logWaterUsage:', err);
    res.status(500).json({ error: err.message });
  }
};

// 2. GET: Template CSV download
exports.getTemplateCsv = (req, res) => {
  const csv = "houseNumber,apartmentBlock,readingDate,readingLiters,logType\n101,Block A,2026-08-01,350,DAILY\n102,Block A,2026-08-01,420,DAILY\n";
  res.setHeader('Content-Type', 'text/csv');
  res.setHeader('Content-Disposition', 'attachment; filename="water_usage_template.csv"');
  res.send(csv);
};

// 3. POST: Upload CSV
exports.uploadCsv = async (req, res) => {
  try {
    const file = req.file;
    const { username, callerBlock } = req.query;

    if (!file) return res.status(400).send("File is required.");

    const content = file.buffer.toString('utf-8');
    const lines = content.split(/\r?\n/).filter(l => l.trim().length > 0);

    if (lines.length < 2) {
      return res.status(400).send("CSV file must contain a header and at least one data row.");
    }

    // Dynamic header resolution
    const headerRow = lines[0].split(',').map(h => h.trim().toLowerCase().replace(/[\s_#]/g, ''));

    let houseIdx = headerRow.findIndex(h => h.includes('house') || h.includes('flat') || h.includes('unit'));
    let blockIdx = headerRow.findIndex(h => h.includes('block') || h.includes('apartment') || h.includes('building'));
    let dateIdx = headerRow.findIndex(h => h.includes('date'));
    let litersIdx = headerRow.findIndex(h => h.includes('liter') || h.includes('usage') || h.includes('consumption') || h.includes('qty'));
    if (litersIdx === -1) {
      litersIdx = headerRow.findIndex(h => h.includes('reading') && !h.includes('date'));
    }
    let typeIdx = headerRow.findIndex(h => h.includes('type'));

    // Safe fallbacks if headers are non-standard
    if (houseIdx === -1) houseIdx = 0;
    if (blockIdx === -1 && headerRow.length >= 4) blockIdx = 1;
    if (dateIdx === -1) dateIdx = (blockIdx === -1 ? 1 : 2);
    if (litersIdx === -1) litersIdx = (dateIdx === 2 ? 3 : 2);

    let defaultBlock = callerBlock || 'General';
    if (!callerBlock && username) {
      const u = await User.findOne({ where: { username } });
      if (u && u.apartmentBlock) defaultBlock = u.apartmentBlock;
    }

    let count = 0;
    for (let i = 1; i < lines.length; i++) {
      const parts = lines[i].split(',').map(p => p.trim());
      if (parts.length >= 2) {
        const rawHouse = parts[houseIdx];
        const rawBlock = (blockIdx !== -1 && parts[blockIdx]) ? parts[blockIdx] : defaultBlock;
        const rawDate = (dateIdx !== -1 && parts[dateIdx]) ? parts[dateIdx] : new Date().toISOString().split('T')[0];
        const rawLiters = (litersIdx !== -1) ? parts[litersIdx] : parts[parts.length - 1];
        const rawType = (typeIdx !== -1 && parts[typeIdx]) ? parts[typeIdx] : 'MONTHLY';

        const liters = parseFloat(rawLiters);
        if (rawHouse && !isNaN(liters)) {
          let validDate = rawDate;
          if (!validDate || isNaN(new Date(validDate).getTime())) {
            validDate = new Date().toISOString().split('T')[0];
          }

          const log = await WaterUsageLog.create({
            houseNumber: rawHouse,
            apartmentBlock: rawBlock || defaultBlock,
            readingDate: validDate,
            readingLiters: liters,
            source: 'CSV',
            logType: (rawType || 'MONTHLY').toUpperCase(),
            status: 'Normal'
          });
          await alertService.analyzeUsage(log, username);
          await log.save();
          count++;
        }
      }
    }

    res.json({ message: `Successfully imported ${count} water usage records.` });
  } catch (err) {
    console.error('Error in uploadCsv:', err);
    res.status(500).json({ error: err.message });
  }
};

// 4. GET all usage logs
exports.getAllLogs = async (req, res) => {
  try {
    const logs = await WaterUsageLog.findAll({
      order: [['readingDate', 'DESC']]
    });
    res.json(logs);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// 5. GET logs for household
exports.getLogsByHousehold = async (req, res) => {
  try {
    const { houseNumber } = req.params;
    const logs = await WaterUsageLog.findAll({
      where: { houseNumber },
      order: [['readingDate', 'DESC']]
    });
    res.json(logs);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// 6. GET logs by block
exports.getLogsByBlock = async (req, res) => {
  try {
    const { apartmentBlock } = req.params;
    const logs = await WaterUsageLog.findAll({
      where: { apartmentBlock },
      order: [['readingDate', 'DESC']]
    });
    res.json(logs);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// 7. GET logs by range
exports.getLogsByRange = async (req, res) => {
  try {
    const { houseNumber } = req.params;
    const { start, end } = req.query;
    const logs = await WaterUsageLog.findAll({
      where: {
        houseNumber,
        readingDate: { [Op.between]: [start, end] }
      },
      order: [['readingDate', 'ASC']]
    });
    res.json(logs);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// 8. GET household usage stats
exports.getHouseholdUsageStats = async (req, res) => {
  try {
    const { houseNumber } = req.params;
    const logs = await WaterUsageLog.findAll({
      where: { houseNumber },
      attributes: ['readingLiters', 'readingDate'],
      order: [['readingDate', 'DESC']]
    });

    if (logs.length === 0) {
      return res.json({
        average: 0.0,
        standardDeviation: 0.0,
        upperThreshold: 0.0,
        latestReading: 0.0
      });
    }

    const readings = logs.map(l => Number(l.readingLiters) || 0);
    const avg = readings.reduce((a, b) => a + b, 0) / readings.length;
    const variance = readings.reduce((sum, v) => sum + Math.pow(v - avg, 2), 0) / readings.length;
    const stddev = Math.sqrt(variance);

    res.json({
      average: Math.round(avg * 100) / 100,
      standardDeviation: Math.round(stddev * 100) / 100,
      upperThreshold: Math.round((avg + (2 * stddev)) * 100) / 100,
      latestReading: logs[0].readingLiters
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// 9. PUT: Update water usage log
exports.updateWaterUsage = async (req, res) => {
  try {
    const { id } = req.params;
    const { username } = req.query;
    const { houseNumber, apartmentBlock, readingDate, readingLiters, status } = req.body;

    const log = await WaterUsageLog.findByPk(id);
    if (!log) return res.status(404).send(`Water usage log not found with ID: ${id}`);

    const oldLiters = log.readingLiters;

    if (houseNumber) log.houseNumber = houseNumber;
    if (apartmentBlock) log.apartmentBlock = apartmentBlock;
    if (readingDate) log.readingDate = readingDate;
    if (readingLiters != null) log.readingLiters = Number(readingLiters);
    if (status) log.status = status;

    await log.save();

    await WaterUsageAuditLog.create({
      originalLogId: log.id,
      houseNumber: log.houseNumber,
      apartmentBlock: log.apartmentBlock,
      action: 'EDITED',
      oldReadingLiters: oldLiters,
      newReadingLiters: log.readingLiters,
      performedBy: username || 'admin',
      actionTime: new Date()
    });

    res.json(log);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// 10. DELETE water usage log
exports.deleteWaterUsage = async (req, res) => {
  try {
    const { id } = req.params;
    const { username } = req.query;

    const log = await WaterUsageLog.findByPk(id);
    if (!log) return res.status(404).send(`Water usage log not found with ID: ${id}`);

    await WaterUsageAuditLog.create({
      originalLogId: log.id,
      houseNumber: log.houseNumber,
      apartmentBlock: log.apartmentBlock,
      action: 'DELETED',
      oldReadingLiters: log.readingLiters,
      newReadingLiters: null,
      performedBy: username || 'admin',
      actionTime: new Date()
    });

    await log.destroy();
    res.send("Water usage log deleted successfully.");
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// 10.1 DELETE ALL water usage logs (scoped by Community Admin block or all if Super Admin)
exports.deleteAllLogs = async (req, res) => {
  try {
    const { callerRole, callerBlock, username } = req.query;
    const effectiveRole = (callerRole || (req.user && req.user.role) || '').toUpperCase();
    const isSuperAdmin = effectiveRole === 'ROLE_ADMIN' || effectiveRole === 'ADMIN';

    let targetBlock = (callerBlock || '').trim();
    if (!targetBlock && username && !isSuperAdmin) {
      const u = await User.findOne({ where: { username } });
      if (u && u.apartmentBlock) targetBlock = u.apartmentBlock.trim();
    }

    const whereClause = {};
    if (!isSuperAdmin) {
      if (!targetBlock) {
        return res.status(400).send("Apartment block is required to delete community water logs.");
      }
      whereClause.apartmentBlock = targetBlock;
    } else if (targetBlock && targetBlock !== 'ALL') {
      whereClause.apartmentBlock = targetBlock;
    }

    const count = await WaterUsageLog.count({ where: whereClause });
    await WaterUsageLog.destroy({ where: whereClause });

    // Also delete associated resident bills, billing cycles, and bill/usage notifications for the same scope
    let billWhereClause = {};
    let cycleWhereClause = {};
    let notifWhereClause = {
      [Op.or]: [
        { type: { [Op.in]: ['BILL_GENERATED', 'BILL_REMINDER', 'OVERUSE_ALERT', 'LEAK_DETECTED', 'WATER_LOG_REMINDER'] } },
        { referenceType: { [Op.in]: ['USAGE_LOG', 'BILL', 'BILLING_CYCLE'] } }
      ]
    };

    if (whereClause.apartmentBlock) {
      const blockUsers = await User.findAll({
        where: { apartmentBlock: whereClause.apartmentBlock },
        attributes: ['houseNumber', 'username']
      });
      const houseNumbers = [...new Set(blockUsers.map(u => u.houseNumber).filter(Boolean))];
      const usernames = [...new Set(blockUsers.map(u => u.username).filter(Boolean))];
      if (username) usernames.push(username);

      billWhereClause = houseNumbers.length > 0
        ? { [Op.or]: [{ apartmentBlock: whereClause.apartmentBlock }, { houseNumber: { [Op.in]: houseNumbers } }] }
        : { apartmentBlock: whereClause.apartmentBlock };
      cycleWhereClause = { apartmentBlock: whereClause.apartmentBlock };
      notifWhereClause = {
        username: { [Op.in]: [...new Set(usernames)] },
        ...notifWhereClause
      };
    }

    const billCount = await Bill.count({ where: billWhereClause });
    await Bill.destroy({ where: billWhereClause });

    const cycleCount = await BillingCycle.count({ where: cycleWhereClause });
    await BillingCycle.destroy({ where: cycleWhereClause });

    const notifCount = await Notification.count({ where: notifWhereClause });
    await Notification.destroy({ where: notifWhereClause });

    // Create audit log
    await WaterUsageAuditLog.create({
      originalLogId: 0,
      houseNumber: 'ALL',
      apartmentBlock: targetBlock || 'ALL_BLOCKS',
      action: 'DELETED_ALL',
      oldReadingLiters: count,
      newReadingLiters: 0,
      performedBy: username || (isSuperAdmin ? 'superadmin' : 'community_admin'),
      actionTime: new Date()
    });

    res.json({
      message: `Successfully deleted ${count} water usage log(s), ${billCount} resident bill(s), and ${notifCount} alert notification(s).`,
      deletedLogs: count,
      deletedBills: billCount,
      deletedCycles: cycleCount,
      deletedNotifications: notifCount
    });
  } catch (err) {
    console.error('Error in deleteAllLogs:', err);
    res.status(500).json({ error: err.message });
  }
};

// 11. GET audit history (last 24 hours)
exports.getAuditHistory = async (req, res) => {
  try {
    const twentyFourHoursAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);
    const logs = await WaterUsageAuditLog.findAll({
      where: {
        actionTime: { [Op.gte]: twentyFourHoursAgo }
      },
      order: [['actionTime', 'DESC']]
    });
    res.json(logs);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// 12. GET peer competition leaderboard
exports.getLeaderboardForUser = async (req, res) => {
  try {
    const { username } = req.params;
    const currentUser = await User.findOne({ where: { username } });
    if (!currentUser) return res.status(400).send("User not found");

    const block = currentUser.apartmentBlock || 'Block A';
    const myHouse = currentUser.houseNumber;

    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const startOfMonth = `${year}-${month}-01`;
    const today = now.toISOString().split('T')[0];

    let blockResidents = await User.findAll({
      where: {
        role: { [Op.in]: ['ROLE_HOUSEHOLD_USER', 'ROLE_RESIDENT'] },
        apartmentBlock: block
      }
    });

    const leaderList = [];
    let myConsumption = 0.0;

    for (const resident of blockResidents) {
      const house = resident.houseNumber;
      if (!house) continue;

      const logs = await WaterUsageLog.findAll({
        where: {
          houseNumber: house,
          readingDate: { [Op.between]: [startOfMonth, today] }
        },
        attributes: ['readingLiters']
      });

      const total = logs.reduce((sum, l) => sum + (Number(l.readingLiters) || 0), 0);
      const isMe = myHouse && house.toLowerCase() === myHouse.toLowerCase();
      if (isMe) myConsumption = total;

      leaderList.push({
        houseNumber: house,
        name: resident.fullName || resident.username,
        totalLiters: total,
        isMe
      });
    }

    if (myHouse && !leaderList.some(i => i.isMe)) {
      const logs = await WaterUsageLog.findAll({
        where: {
          houseNumber: myHouse,
          readingDate: { [Op.between]: [startOfMonth, today] }
        },
        attributes: ['readingLiters']
      });
      myConsumption = logs.reduce((sum, l) => sum + (Number(l.readingLiters) || 0), 0);
      leaderList.push({
        houseNumber: myHouse,
        name: currentUser.fullName || currentUser.username,
        totalLiters: myConsumption,
        isMe: true
      });
    }

    leaderList.sort((a, b) => a.totalLiters - b.totalLiters);

    let rank = 1;
    let myRank = 1;
    for (const item of leaderList) {
      item.rank = rank;
      if (item.isMe) myRank = rank;
      rank++;
    }

    const top5 = leaderList.slice(0, 5);
    const neighborsLowerThanMe = leaderList.filter(i => !i.isMe && i.totalLiters < myConsumption);

    res.json({
      myRank,
      myHouseNumber: myHouse,
      myConsumption,
      totalHouseholds: leaderList.length,
      top5,
      leaderboard: leaderList,
      neighborsLowerThanMe
    });
  } catch (err) {
    console.error('Error in getLeaderboardForUser:', err);
    res.status(500).json({ error: err.message });
  }
};
