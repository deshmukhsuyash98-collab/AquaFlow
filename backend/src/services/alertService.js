const { Notification, WaterUsageLog } = require('../models');
const { Op } = require('sequelize');

const DEFAULT_DAILY_THRESHOLD = 500.0;

async function analyzeUsage(log, username) {
  try {
    const readingLiters = Number(log.readingLiters) || 0;

    // 1. Check fixed threshold
    if (readingLiters > DEFAULT_DAILY_THRESHOLD) {
      log.status = 'Overuse';

      await Notification.create({
        username: username || 'admin',
        type: 'OVERUSE_ALERT',
        title: 'High Water Usage Detected',
        message: `Household ${log.houseNumber} recorded ${readingLiters.toFixed(0)} L on ${log.readingDate}, exceeding the daily threshold of ${DEFAULT_DAILY_THRESHOLD.toFixed(0)} L.`,
        referenceId: log.id,
        referenceType: 'USAGE_LOG',
        isRead: false,
        createdAt: new Date()
      });
    }

    // 2. Statistical anomaly (2σ rule for leak detection)
    const logs = await WaterUsageLog.findAll({
      where: { houseNumber: log.houseNumber },
      attributes: ['readingLiters']
    });

    if (logs.length >= 3) {
      const readings = logs.map(l => Number(l.readingLiters) || 0);
      const avg = readings.reduce((a, b) => a + b, 0) / readings.length;
      const variance = readings.reduce((sum, val) => sum + Math.pow(val - avg, 2), 0) / readings.length;
      const stdDev = Math.sqrt(variance);

      if (avg > 0 && stdDev > 0) {
        const upperBound = avg + (2 * stdDev);
        if (readingLiters > upperBound) {
          log.status = 'Potential Leak';

          await Notification.create({
            username: username || 'admin',
            type: 'LEAK_DETECTED',
            title: 'Potential Leak Detected',
            message: `Household ${log.houseNumber} recorded ${readingLiters.toFixed(0)} L, which is significantly above the average of ${avg.toFixed(0)} L (2σ threshold: ${upperBound.toFixed(0)} L). Please inspect for leaks.`,
            referenceId: log.id,
            referenceType: 'USAGE_LOG',
            isRead: false,
            createdAt: new Date()
          });
        }
      }
    }

    if (!log.status || log.status === 'Normal') {
      log.status = 'Normal';
    }
  } catch (err) {
    console.error('[AlertService Error]:', err);
  }
}

module.exports = {
  analyzeUsage,
  DEFAULT_DAILY_THRESHOLD
};
