const express = require('express');
const router = express.Router();
const tariffController = require('../controllers/tariffController');

router.get('/', tariffController.getTariffSettings);
router.put('/', tariffController.updateTariffSettings);

module.exports = router;
