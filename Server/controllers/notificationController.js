const Notification = require('../models/Notification');
const Task = require('../models/Task');
const { toIdString } = require('../utils/projectAuth');

/**
 * Generate deadline approaching / overdue notifications for user's pending tasks
 * if not already generated in the last 24 hours.
 */
async function syncDeadlineNotifications(userId) {
  const now = new Date();
  const in24Hours = new Date(now.getTime() + 24 * 60 * 60 * 1000);
  const oneDayAgo = new Date(now.getTime() - 24 * 60 * 60 * 1000);

  const dueTasks = await Task.find({
    assignedTo: userId,
    status: { $ne: 'Completed' },
    deadline: { $ne: null, $lte: in24Hours },
  }).select('_id title project deadline');

  for (const task of dueTasks) {
    const isOverdue = task.deadline < now;
    const type = isOverdue ? 'TASK_OVERDUE' : 'DEADLINE_APPROACHING';

    const existing = await Notification.findOne({
      recipient: userId,
      task: task._id,
      type,
      createdAt: { $gte: oneDayAgo },
    }).select('_id');

    if (!existing) {
      await Notification.create({
        recipient: userId,
        type,
        message: isOverdue
          ? `Task "${task.title}" is overdue`
          : `Task "${task.title}" deadline is approaching`,
        project: task.project,
        task: task._id,
      });
    }
  }
}

/**
 * @desc    Get notifications for the authenticated user
 * @route   GET /api/notifications
 * @access  Private
 */
const getNotifications = async (req, res, next) => {
  try {
    await syncDeadlineNotifications(req.user._id);

    const notifications = await Notification.find({ recipient: req.user._id })
      .populate('sender', 'name email')
      .sort({ createdAt: -1 })
      .limit(50);

    const unreadCount = await Notification.countDocuments({
      recipient: req.user._id,
      isRead: false,
    });

    return res.status(200).json({
      success: true,
      notifications,
      unreadCount,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Mark a single notification as read
 * @route   PATCH /api/notifications/:id/read
 * @access  Private
 */
const markAsRead = async (req, res, next) => {
  try {
    const notification = await Notification.findById(req.params.id);
    if (!notification) {
      return res.status(404).json({ success: false, message: 'Notification not found' });
    }

    if (toIdString(notification.recipient) !== toIdString(req.user._id)) {
      return res.status(403).json({ success: false, message: 'Not authorized' });
    }

    notification.isRead = true;
    await notification.save();

    return res.status(200).json({
      success: true,
      notification,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Mark all notifications as read for authenticated user
 * @route   PATCH /api/notifications/read-all
 * @access  Private
 */
const markAllAsRead = async (req, res, next) => {
  try {
    await Notification.updateMany(
      { recipient: req.user._id, isRead: false },
      { $set: { isRead: true } }
    );

    return res.status(200).json({
      success: true,
      message: 'All notifications marked as read',
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Delete a notification
 * @route   DELETE /api/notifications/:id
 * @access  Private
 */
const deleteNotification = async (req, res, next) => {
  try {
    const notification = await Notification.findById(req.params.id);
    if (!notification) {
      return res.status(404).json({ success: false, message: 'Notification not found' });
    }

    if (toIdString(notification.recipient) !== toIdString(req.user._id)) {
      return res.status(403).json({ success: false, message: 'Not authorized' });
    }

    await Notification.findByIdAndDelete(notification._id);

    return res.status(200).json({
      success: true,
      message: 'Notification deleted',
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getNotifications,
  markAsRead,
  markAllAsRead,
  deleteNotification,
};
