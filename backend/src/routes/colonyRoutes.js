const express = require('express');
const router = express.Router();
const colonyController = require('../controllers/colonyController');

// Public endpoints
router.get('/public/colonies', colonyController.getAllColoniesPublic);
router.get('/public/colonies/:colonyId/buildings', colonyController.getBuildingsByColonyPublic);

// Admin endpoints
router.get('/admin/colonies', colonyController.getAllColonies);
router.post('/admin/colonies', colonyController.createColony);
router.put('/admin/colonies/:id', colonyController.updateColony);
router.delete('/admin/colonies/:id', colonyController.deleteColony);

router.post('/admin/colonies/:colonyId/buildings', colonyController.addBuilding);
router.put('/admin/buildings/:id', colonyController.updateBuilding);
router.delete('/admin/buildings/:id', colonyController.deleteBuilding);

module.exports = router;
