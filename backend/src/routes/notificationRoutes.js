const express = require('express');
const router = express.Router();
const notificationController = require('../controllers/notificationController');

router.get('/:username', notificationController.getNotifications);
router.get('/:username/unread', notificationController.getUnreadNotifications);
router.get('/:username/unread-count', notificationController.getUnreadCount);
router.put('/:id/read', notificationController.markAsRead);
router.put('/:username/read-all', notificationController.markAllAsRead);
router.delete('/:id', notificationController.deleteNotification);
router.delete('/delete-all/:username', notificationController.deleteAllNotifications);
router.post('/send', notificationController.sendNotification);

module.exports = router;
