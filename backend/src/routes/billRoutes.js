const express = require('express');
const router = express.Router();
const billController = require('../controllers/billController');

router.post('/create', billController.createBill);
router.post('/create-batch', billController.createBatchBills);
router.post('/:id/recalculate', billController.recalculateBill);
router.get('/all', billController.getAllBills);
router.get('/household/:houseNumber', billController.getBillsByHousehold);
router.get('/status/:status', billController.getBillsByStatus);
router.get('/cycle/:billingCycleId', billController.getBillsByCycle);
router.get('/block/:apartmentBlock', billController.getBillsByBlock);
router.get('/household/:houseNumber/unpaid-total', billController.getHouseholdUnpaidTotal);
router.post('/household/:houseNumber/generate', billController.generateAdHocBill);
router.put('/:id/status', billController.updateBillStatus);
router.post('/:id/mark-paid', billController.markPaid);
router.get('/:id', billController.getBillById);
router.put('/:id', billController.updateBill);
router.delete('/:id', billController.deleteBill);
router.post('/reminders/check', billController.remindersCheck);
router.post('/reminders/send', billController.sendReminder);
router.post('/reminders/send-all', billController.sendRemindersAll);
router.post('/:id/create-order', billController.createRazorpayOrder);
router.post('/:id/verify-payment', billController.verifyRazorpayPayment);

module.exports = router;
