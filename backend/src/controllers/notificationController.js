const { Notification } = require('../models');

// GET all notifications for a user
exports.getNotifications = async (req, res) => {
  try {
    const { username } = req.params;
    const notifications = await Notification.findAll({
      where: { username },
      order: [['createdAt', 'DESC']]
    });
    res.json(notifications);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// GET only unread notifications
exports.getUnreadNotifications = async (req, res) => {
  try {
    const { username } = req.params;
    const notifications = await Notification.findAll({
      where: { username, isRead: false },
      order: [['createdAt', 'DESC']]
    });
    res.json(notifications);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// GET unread count
exports.getUnreadCount = async (req, res) => {
  try {
    const { username } = req.params;
    const count = await Notification.count({
      where: { username, isRead: false }
    });
    res.json({ unreadCount: count });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// MARK a single notification as read
exports.markAsRead = async (req, res) => {
  try {
    const { id } = req.params;
    const notification = await Notification.findByPk(id);
    if (!notification) return res.status(404).send("Notification not found");

    notification.isRead = true;
    await notification.save();
    res.send("Notification marked as read.");
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// MARK all as read
exports.markAllAsRead = async (req, res) => {
  try {
    const { username } = req.params;
    await Notification.update(
      { isRead: true },
      { where: { username, isRead: false } }
    );
    res.send("All notifications marked as read.");
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// DELETE single notification
exports.deleteNotification = async (req, res) => {
  try {
    const { id } = req.params;
    await Notification.destroy({ where: { id } });
    res.send("Notification deleted.");
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// DELETE all notifications for user
exports.deleteAllNotifications = async (req, res) => {
  try {
    const { username } = req.params;
    await Notification.destroy({ where: { username } });
    res.send("All notifications deleted.");
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// POST create notification
exports.sendNotification = async (req, res) => {
  try {
    const { username, type, title, message, referenceId, referenceType } = req.body;
    const notification = await Notification.create({
      username,
      type,
      title,
      message,
      referenceId: referenceId || null,
      referenceType: referenceType || null,
      isRead: false,
      createdAt: new Date()
    });
    res.json(notification);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};
