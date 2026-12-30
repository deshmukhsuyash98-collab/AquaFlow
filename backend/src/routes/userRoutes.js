const express = require('express');
const router = express.Router();
const userController = require('../controllers/userController');
const upload = require('../middleware/uploadMiddleware');

router.get('/profile/:username', userController.getUserProfile);
router.put('/profile/:username', userController.updateUserProfile);
router.get('/contacts/:username', userController.getUserContacts);
router.post('/profile/verify/upload', upload.single('file'), userController.uploadVerificationDocument);
router.get('/profile/verify/documents/:username', userController.getUserDocuments);
router.get('/profile/verify/documents-download/:id', userController.downloadDocument);
router.put('/profile/change-password/:username', userController.changePassword);

module.exports = router;
