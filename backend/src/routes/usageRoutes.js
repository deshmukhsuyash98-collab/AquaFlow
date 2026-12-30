const express = require('express');
const router = express.Router();
const usageController = require('../controllers/waterUsageController');
const upload = require('../middleware/uploadMiddleware');

router.post('/log', usageController.logWaterUsage);
router.get('/template', usageController.getTemplateCsv);
router.post('/upload-csv', upload.single('file'), usageController.uploadCsv);
router.get('/all', usageController.getAllLogs);
router.get('/household/:houseNumber', usageController.getLogsByHousehold);
router.get('/block/:apartmentBlock', usageController.getLogsByBlock);
router.get('/household/:houseNumber/range', usageController.getLogsByRange);
router.get('/household/:houseNumber/stats', usageController.getHouseholdUsageStats);
router.put('/:id', usageController.updateWaterUsage);
router.delete('/all', usageController.deleteAllLogs);
router.delete('/:id', usageController.deleteWaterUsage);
router.get('/audit-history', usageController.getAuditHistory);
router.get('/leaderboard/:username', usageController.getLeaderboardForUser);

module.exports = router;
