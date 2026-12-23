const Notification = require('../models/Notification');
const Activity = require('../models/Activity');
const { getIO } = require('../socket/socketHandler');
const { toIdString } = require('../utils/projectAuth');

/**
 * Persist a notification in MongoDB and emit a real-time Socket.IO event.
 */
async function createNotification({
  recipient,
  sender = null,
  type,
  message,
  project = null,
  task = null,
}) {
  if (!recipient) return null;
  const recipientId = toIdString(recipient);
  const senderId = toIdString(sender);

  // Avoid notifying users of their own actions
  if (senderId && recipientId === senderId) return null;

  const notification = await Notification.create({
    recipient: recipientId,
    sender: senderId || null,
    type,
    message,
    project: project ? toIdString(project) : null,
    task: task ? toIdString(task) : null,
  });

  const io = getIO();
  if (io) {
    io.to(`user:${recipientId}`).emit('notification:new', notification);
  }

  return notification;
}

/**
 * Persist a project activity record in MongoDB and broadcast to the project room.
 */
async function logActivity({ project, actor, action, message, task = null }) {
  if (!project || !actor) return null;
  const projectId = toIdString(project);

  const activity = await Activity.create({
    project: projectId,
    actor: toIdString(actor),
    action,
    message,
    task: task ? toIdString(task) : null,
  });

  const populated = await activity.populate('actor', 'name email profilePicture');

  const io = getIO();
  if (io) {
    io.to(`project:${projectId}`).emit('activity:new', populated);
  }

  return populated;
}

module.exports = { createNotification, logActivity };
