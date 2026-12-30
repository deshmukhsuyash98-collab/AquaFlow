const express = require('express');
const router = express.Router();
const dashboardStatsController = require('../controllers/dashboardStatsController');

router.get('/admin', dashboardStatsController.getAdminStats);
router.get('/community/:apartmentBlock', dashboardStatsController.getCommunityStats);
router.get('/household/:houseNumber', dashboardStatsController.getHouseholdStats);

module.exports = router;
