const express = require('express');
const router = express.Router();
const billingCycleController = require('../controllers/billingCycleController');

router.post('/', billingCycleController.createBillingCycle);
router.get('/', billingCycleController.getAllCycles);
router.get('/apartment/:apartmentId', billingCycleController.getCyclesByApartment);
router.get('/:id', billingCycleController.getCycleById);
router.post('/:id/finalize', billingCycleController.finalizeCycle);
router.post('/:id/archive', billingCycleController.archiveCycle);

module.exports = router;
