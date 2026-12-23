const Comment = require('../models/Comment');
const Task = require('../models/Task');
const Project = require('../models/Project');
const {
  toIdString,
  isProjectMember,
  isProjectAdminOrOwner,
  getProjectMemberIds,
} = require('../utils/projectAuth');
const { createNotification, logActivity } = require('../utils/notificationHelper');
const { getIO } = require('../socket/socketHandler');

/**
 * @desc    Get all comments for a task in chronological order
 * @route   GET /api/comments/task/:taskId
 * @access  Private (Project members only)
 */
const getTaskComments = async (req, res, next) => {
  try {
    const task = await Task.findById(req.params.taskId);
    if (!task) {
      return res.status(404).json({ success: false, message: 'Task not found' });
    }

    const project = await Project.findById(task.project);
    if (!project || !isProjectMember(project, req.user._id)) {
      return res.status(403).json({
        success: false,
        message: 'You do not have permission to view this discussion',
      });
    }

    const comments = await Comment.find({ task: task._id })
      .populate('author', 'name email profilePicture')
      .sort({ createdAt: 1 });

    return res.status(200).json({
      success: true,
      comments,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Add a comment to a task
 * @route   POST /api/comments/task/:taskId
 * @access  Private (Project members only)
 */
const addComment = async (req, res, next) => {
  try {
    const { content } = req.body || {};
    if (!content || !String(content).trim()) {
      return res.status(400).json({
        success: false,
        message: 'Comment content is required',
      });
    }

    const task = await Task.findById(req.params.taskId);
    if (!task) {
      return res.status(404).json({ success: false, message: 'Task not found' });
    }

    const project = await Project.findById(task.project);
    if (!project || !isProjectMember(project, req.user._id)) {
      return res.status(403).json({
        success: false,
        message: 'You do not have permission to comment on this task',
      });
    }

    const comment = await Comment.create({
      task: task._id,
      project: project._id,
      author: req.user._id,
      content: String(content).trim(),
    });

    const populated = await comment.populate('author', 'name email profilePicture');

    await logActivity({
      project: project._id,
      actor: req.user._id,
      action: 'COMMENT_ADDED',
      message: `${req.user.name} commented on "${task.title}"`,
      task: task._id,
    });

    // Notify task assignee, creator, and project members (excluding author)
    const recipients = new Set([
      ...(task.assignedTo ? [toIdString(task.assignedTo)] : []),
      ...(task.createdBy ? [toIdString(task.createdBy)] : []),
      ...getProjectMemberIds(project),
    ]);

    for (const uid of recipients) {
      await createNotification({
        recipient: uid,
        sender: req.user._id,
        type: 'COMMENT_ADDED',
        message: `${req.user.name} commented on "${task.title}"`,
        project: project._id,
        task: task._id,
      });
    }

    const io = getIO();
    if (io) {
      io.to(`project:${project._id.toString()}`).emit('comment:added', populated);
    }

    return res.status(201).json({
      success: true,
      message: 'Comment added successfully',
      comment: populated,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Edit own comment
 * @route   PUT /api/comments/:id
 * @access  Private (Comment author only)
 */
const updateComment = async (req, res, next) => {
  try {
    const { content } = req.body || {};
    if (!content || !String(content).trim()) {
      return res.status(400).json({
        success: false,
        message: 'Comment content cannot be empty',
      });
    }

    const comment = await Comment.findById(req.params.id);
    if (!comment) {
      return res.status(404).json({ success: false, message: 'Comment not found' });
    }

    if (toIdString(comment.author) !== toIdString(req.user._id)) {
      return res.status(403).json({
        success: false,
        message: 'You can only edit your own comments',
      });
    }

    comment.content = String(content).trim();
    comment.edited = true;
    await comment.save();

    const populated = await comment.populate('author', 'name email profilePicture');

    const io = getIO();
    if (io) {
      io.to(`project:${comment.project.toString()}`).emit('comment:updated', populated);
    }

    return res.status(200).json({
      success: true,
      message: 'Comment updated successfully',
      comment: populated,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Delete own comment (or project Owner/Admin)
 * @route   DELETE /api/comments/:id
 * @access  Private
 */
const deleteComment = async (req, res, next) => {
  try {
    const comment = await Comment.findById(req.params.id);
    if (!comment) {
      return res.status(404).json({ success: false, message: 'Comment not found' });
    }

    const project = await Project.findById(comment.project);
    const isAuthor = toIdString(comment.author) === toIdString(req.user._id);
    const isAdmin = project ? isProjectAdminOrOwner(project, req.user._id) : false;

    if (!isAuthor && !isAdmin) {
      return res.status(403).json({
        success: false,
        message: 'You do not have permission to delete this comment',
      });
    }

    await Comment.findByIdAndDelete(comment._id);

    const io = getIO();
    if (io) {
      io.to(`project:${comment.project.toString()}`).emit('comment:deleted', {
        commentId: comment._id.toString(),
        taskId: comment.task.toString(),
      });
    }

    return res.status(200).json({
      success: true,
      message: 'Comment deleted successfully',
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getTaskComments,
  addComment,
  updateComment,
  deleteComment,
};
