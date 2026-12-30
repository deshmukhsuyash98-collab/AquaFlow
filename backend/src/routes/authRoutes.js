const express = require('express');
const router = express.Router();
const authController = require('../controllers/authController');

router.get('/check-username', authController.checkUsername);
router.get('/verify-email', authController.verifyEmail);
router.post('/register', authController.register);
router.post('/login', authController.login);
router.post('/refresh', authController.refreshToken);
router.post('/logout', authController.logout);
router.post('/logout-all', authController.logoutAll);
router.get('/invite/:token', authController.getInviteDetails);
router.post('/register-invite', authController.registerInvite);
router.post('/forgot-password', authController.forgotPassword);
router.post('/verify-otp', authController.verifyOtp);
router.post('/reset-password-otp', authController.resetPasswordOtp);

module.exports = router;
