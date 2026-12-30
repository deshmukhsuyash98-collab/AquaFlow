const express = require('express');
const router = express.Router();
const bulkController = require('../controllers/bulkWaterPurchaseController');

router.post('/', bulkController.logPurchase);
router.get('/', bulkController.getAllPurchases);
router.get('/summary', bulkController.getProfitAndLossSummary);
router.delete('/:id', bulkController.deletePurchase);

module.exports = router;
