const dashboardStatsService = require('../services/dashboardStatsService');

exports.getAdminStats = async (req, res) => {
  try {
    const stats = await dashboardStatsService.getAdminStats();
    res.json(stats);
  } catch (err) {
    console.error('Error fetching admin dashboard stats:', err);
    res.status(500).json({ error: 'Failed to fetch admin stats' });
  }
};

exports.getCommunityStats = async (req, res) => {
  try {
    const { apartmentBlock } = req.params;
    const stats = await dashboardStatsService.getCommunityAdminStats(apartmentBlock);
    res.json(stats);
  } catch (err) {
    console.error('Error fetching community admin dashboard stats:', err);
    res.status(500).json({ error: 'Failed to fetch community stats' });
  }
};

exports.getHouseholdStats = async (req, res) => {
  try {
    const { houseNumber } = req.params;
    const stats = await dashboardStatsService.getHouseholdStats(houseNumber);
    res.json(stats);
  } catch (err) {
    console.error('Error fetching household dashboard stats:', err);
    res.status(500).json({ error: 'Failed to fetch household stats' });
  }
};
