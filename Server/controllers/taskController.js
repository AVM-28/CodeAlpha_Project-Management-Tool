const Task = require('../models/Task');
const Project = require('../models/Project');
const Comment = require('../models/Comment');
const {
  toIdString,
  isProjectMember,
  isProjectAdminOrOwner,
  getProjectMemberIds,
} = require('../utils/projectAuth');
const { createNotification, logActivity } = require('../utils/notificationHelper');
const { getIO } = require('../socket/socketHandler');

const populateTask = (query) =>
  query
    .populate('assignedTo', 'name email profilePicture')
    .populate('createdBy', 'name email profilePicture')
    .populate('project', 'name status');

/**
 * @desc    Get tasks assigned to the logged-in user
 * @route   GET /api/tasks/my
 * @access  Private
 */
const getMyTasks = async (req, res, next) => {
  try {
    const { status, priority, search, filter } = req.query;
    const query = { assignedTo: req.user._id };

    if (status && status !== 'All') query.status = status;
    if (priority && priority !== 'All') query.priority = priority;
    if (search && String(search).trim()) {
      const term = String(search).trim();
      query.$or = [
        { title: { $regex: term, $options: 'i' } },
        { description: { $regex: term, $options: 'i' } },
      ];
    }

    const now = new Date();
    if (filter === 'overdue') {
      query.deadline = { $lt: now };
      query.status = { $ne: 'Completed' };
    } else if (filter === 'upcoming') {
      const nextWeek = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);
      query.deadline = { $gte: now, $lte: nextWeek };
      query.status = { $ne: 'Completed' };
    }

    const tasks = await populateTask(Task.find(query)).sort({ deadline: 1, createdAt: -1 });

    return res.status(200).json({
      success: true,
      tasks,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Get all tasks for a specific project
 * @route   GET /api/tasks/project/:projectId
 * @access  Private (Project members only)
 */
const getProjectTasks = async (req, res, next) => {
  try {
    const { projectId } = req.params;
    const project = await Project.findById(projectId);

    if (!project) {
      return res.status(404).json({ success: false, message: 'Project not found' });
    }

    if (!isProjectMember(project, req.user._id)) {
      return res.status(403).json({
        success: false,
        message: 'You do not have permission to view tasks for this project',
      });
    }

    const { status, priority, assignedTo, search } = req.query;
    const query = { project: projectId };

    if (status && status !== 'All') query.status = status;
    if (priority && priority !== 'All') query.priority = priority;
    if (assignedTo && assignedTo !== 'All') {
      query.assignedTo = assignedTo === 'unassigned' ? null : assignedTo;
    }
    if (search && String(search).trim()) {
      const term = String(search).trim();
      query.$or = [
        { title: { $regex: term, $options: 'i' } },
        { description: { $regex: term, $options: 'i' } },
      ];
    }

    const tasks = await populateTask(Task.find(query)).sort({ position: 1, createdAt: -1 });

    return res.status(200).json({
      success: true,
      tasks,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Create a new task
 * @route   POST /api/tasks
 * @access  Private (Project members only)
 */
const createTask = async (req, res, next) => {
  try {
    const { title, description, project: projectId, assignedTo, priority, status, startDate, deadline } =
      req.body || {};

    if (!title || String(title).trim().length < 2) {
      return res.status(400).json({
        success: false,
        message: 'Task title must be at least 2 characters long',
      });
    }

    if (!projectId) {
      return res.status(400).json({ success: false, message: 'Project ID is required' });
    }

    const project = await Project.findById(projectId);
    if (!project) {
      return res.status(404).json({ success: false, message: 'Project not found' });
    }

    if (!isProjectMember(project, req.user._id)) {
      return res.status(403).json({
        success: false,
        message: 'You are not a member of this project',
      });
    }

    if (assignedTo && !isProjectMember(project, assignedTo)) {
      return res.status(400).json({
        success: false,
        message: 'Assigned user must be a member of the project',
      });
    }

    if (startDate && deadline && new Date(deadline) < new Date(startDate)) {
      return res.status(400).json({
        success: false,
        message: 'Due date cannot be earlier than start date',
      });
    }

    const attachments = Array.isArray(req.files)
      ? req.files.map((file) => ({
          filename: file.filename,
          originalName: file.originalname,
          url: `/uploads/${file.filename}`,
          size: file.size,
          mimetype: file.mimetype,
        }))
      : [];

    const task = await Task.create({
      title: String(title).trim(),
      description: description ? String(description).trim() : '',
      project: projectId,
      assignedTo: assignedTo || null,
      createdBy: req.user._id,
      priority: priority || 'Medium',
      status: status || 'To Do',
      startDate: startDate || null,
      deadline: deadline || null,
      attachments,
    });

    const populated = await populateTask(Task.findById(task._id));

    await logActivity({
      project: project._id,
      actor: req.user._id,
      action: 'TASK_CREATED',
      message: `${req.user.name} created task "${task.title}"`,
      task: task._id,
    });

    if (assignedTo) {
      await createNotification({
        recipient: assignedTo,
        sender: req.user._id,
        type: 'TASK_ASSIGNED',
        message: `${req.user.name} assigned you to "${task.title}" in ${project.name}`,
        project: project._id,
        task: task._id,
      });
    }

    const io = getIO();
    if (io) {
      io.to(`project:${project._id.toString()}`).emit('task:created', populated);
    }

    return res.status(201).json({
      success: true,
      message: 'Task created successfully',
      task: populated,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Get single task details
 * @route   GET /api/tasks/:id
 * @access  Private (Project members only)
 */
const getTaskById = async (req, res, next) => {
  try {
    const task = await populateTask(Task.findById(req.params.id));
    if (!task) {
      return res.status(404).json({ success: false, message: 'Task not found' });
    }

    const project = await Project.findById(task.project._id || task.project);
    if (!project || !isProjectMember(project, req.user._id)) {
      return res.status(403).json({
        success: false,
        message: 'You do not have permission to view this task',
      });
    }

    return res.status(200).json({
      success: true,
      task,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Update task details (including reassignment & status)
 * @route   PUT /api/tasks/:id
 * @access  Private (Project members only)
 */
const updateTask = async (req, res, next) => {
  try {
    const task = await Task.findById(req.params.id);
    if (!task) {
      return res.status(404).json({ success: false, message: 'Task not found' });
    }

    const project = await Project.findById(task.project);
    if (!project || !isProjectMember(project, req.user._id)) {
      return res.status(403).json({
        success: false,
        message: 'You do not have permission to update this task',
      });
    }

    const { title, description, assignedTo, priority, status, startDate, deadline, position } =
      req.body || {};

    const previousAssignee = toIdString(task.assignedTo);
    const previousStatus = task.status;

    if (title !== undefined) {
      if (String(title).trim().length < 2) {
        return res.status(400).json({
          success: false,
          message: 'Task title must be at least 2 characters long',
        });
      }
      task.title = String(title).trim();
    }

    if (description !== undefined) task.description = String(description).trim();
    if (priority !== undefined) task.priority = priority;
    if (status !== undefined) task.status = status;
    if (startDate !== undefined) task.startDate = startDate || null;
    if (deadline !== undefined) task.deadline = deadline || null;
    if (position !== undefined) task.position = Number(position) || 0;

    if (assignedTo !== undefined) {
      if (assignedTo && !isProjectMember(project, assignedTo)) {
        return res.status(400).json({
          success: false,
          message: 'Assigned user must be a member of the project',
        });
      }
      task.assignedTo = assignedTo || null;
    }

    if (task.startDate && task.deadline && task.deadline < task.startDate) {
      return res.status(400).json({
        success: false,
        message: 'Due date cannot be earlier than start date',
      });
    }

    await task.save();

    const populated = await populateTask(Task.findById(task._id));

    // Handle reassignment notifications & activity
    const newAssignee = toIdString(task.assignedTo);
    if (assignedTo !== undefined && newAssignee && newAssignee !== previousAssignee) {
      await logActivity({
        project: project._id,
        actor: req.user._id,
        action: 'TASK_ASSIGNED',
        message: `${req.user.name} assigned "${task.title}" to ${populated.assignedTo?.name || 'a member'}`,
        task: task._id,
      });

      await createNotification({
        recipient: newAssignee,
        sender: req.user._id,
        type: previousAssignee ? 'TASK_REASSIGNED' : 'TASK_ASSIGNED',
        message: `${req.user.name} ${previousAssignee ? 'reassigned' : 'assigned'} "${task.title}" to you`,
        project: project._id,
        task: task._id,
      });
    }

    // Handle status change notifications & activity
    if (status !== undefined && task.status !== previousStatus) {
      const action = task.status === 'Completed' ? 'TASK_COMPLETED' : 'TASK_STATUS_CHANGED';
      await logActivity({
        project: project._id,
        actor: req.user._id,
        action,
        message: `${req.user.name} moved "${task.title}" to ${task.status}`,
        task: task._id,
      });

      const recipients = new Set();
      if (task.assignedTo) recipients.add(toIdString(task.assignedTo));
      if (task.createdBy) recipients.add(toIdString(task.createdBy));
      for (const uid of recipients) {
        await createNotification({
          recipient: uid,
          sender: req.user._id,
          type: 'TASK_STATUS_CHANGED',
          message: `"${task.title}" status changed to ${task.status}`,
          project: project._id,
          task: task._id,
        });
      }
    }

    const io = getIO();
    if (io) {
      io.to(`project:${project._id.toString()}`).emit('task:updated', populated);
    }

    return res.status(200).json({
      success: true,
      message: 'Task updated successfully',
      task: populated,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Quick update task status & position (Kanban drag-and-drop)
 * @route   PATCH /api/tasks/:id/status
 * @access  Private (Project members only)
 */
const updateTaskStatus = async (req, res, next) => {
  req.body = {
    status: req.body?.status,
    position: req.body?.position,
  };
  return updateTask(req, res, next);
};

/**
 * @desc    Delete a task and its comments
 * @route   DELETE /api/tasks/:id
 * @access  Private (Project Owner, Admin, or Task Creator)
 */
const deleteTask = async (req, res, next) => {
  try {
    const task = await Task.findById(req.params.id);
    if (!task) {
      return res.status(404).json({ success: false, message: 'Task not found' });
    }

    const project = await Project.findById(task.project);
    if (!project || !isProjectMember(project, req.user._id)) {
      return res.status(403).json({
        success: false,
        message: 'You do not have permission to delete this task',
      });
    }

    const isCreator = toIdString(task.createdBy) === toIdString(req.user._id);
    if (!isCreator && !isProjectAdminOrOwner(project, req.user._id)) {
      return res.status(403).json({
        success: false,
        message: 'Only project admins, owners, or the task creator can delete this task',
      });
    }

    await Promise.all([
      Comment.deleteMany({ task: task._id }),
      Task.findByIdAndDelete(task._id),
    ]);

    const io = getIO();
    if (io) {
      io.to(`project:${project._id.toString()}`).emit('task:deleted', {
        taskId: task._id.toString(),
        projectId: project._id.toString(),
      });
    }

    return res.status(200).json({
      success: true,
      message: 'Task deleted successfully',
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getMyTasks,
  getProjectTasks,
  createTask,
  getTaskById,
  updateTask,
  updateTaskStatus,
  deleteTask,
};
