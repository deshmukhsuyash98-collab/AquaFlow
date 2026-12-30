const express = require('express');
const router = express.Router();
const apartmentController = require('../controllers/apartmentOnboardingController');
const userManagementController = require('../controllers/userManagementController');
const upload = require('../middleware/uploadMiddleware');

// Apartment endpoints
router.post('/apartments', apartmentController.createApartment);
router.get('/apartments', apartmentController.getAllApartments);
router.get('/apartments/:id', apartmentController.getApartmentById);
router.put('/apartments/:id', apartmentController.updateApartment);
router.delete('/apartments/:id', apartmentController.deleteApartment);

// Household endpoints
router.post('/apartments/:apartmentId/households', apartmentController.registerHousehold);
router.get('/households', apartmentController.getAllHouseholds);
router.get('/households/block/:block', apartmentController.getHouseholdsByBlock);
router.get('/households/:houseNumber', apartmentController.getHouseholdById);
router.put('/households/:houseNumber', apartmentController.updateHousehold);
router.delete('/households/:id', apartmentController.deleteHousehold);

// User management endpoints under /admin/users
router.get('/users', userManagementController.getUsers);
router.post('/users', userManagementController.createUser);
router.put('/users/:id', userManagementController.updateUser);
router.delete('/users/:id', userManagementController.deleteUser);

router.get('/users/approvals/pending', userManagementController.getPendingApprovals);
router.put('/users/approvals/:id/action', userManagementController.actionPendingApproval);
router.put('/users/:id/status', userManagementController.updateUserStatus);

router.post('/users/invite', userManagementController.inviteHouseholdUser);
router.post('/users/invite/bulk', upload.single('file'), userManagementController.bulkInviteHouseholdUsers);
router.get('/users/seeded-residents', userManagementController.getSeededResidents);

router.get('/users/pending-verifications', userManagementController.getPendingVerifications);
router.put('/users/verify/:residentId/action', userManagementController.actionResidentVerification);

module.exports = router;
