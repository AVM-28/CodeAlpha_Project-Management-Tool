const Project = require('../models/Project');
const Task = require('../models/Task');
const Activity = require('../models/Activity');

/**
 * @desc    Get real dashboard summary statistics for the authenticated user
 * @route   GET /api/dashboard/stats
 * @access  Private
 */
const getStats = async (req, res, next) => {
  try {
    const userId = req.user._id;
    const projectFilter = { $or: [{ owner: userId }, { 'members.user': userId }] };

    const [projects, assignedTasks] = await Promise.all([
      Project.find(projectFilter).select('status'),
      Task.find({ assignedTo: userId }).select('status deadline'),
    ]);

    const now = new Date();
    const totalProjects = projects.length;
    const activeProjects = projects.filter((p) => p.status === 'Active').length;
    const completedProjects = projects.filter((p) => p.status === 'Completed').length;

    const totalTasks = assignedTasks.length;
    const completedTasks = assignedTasks.filter((t) => t.status === 'Completed').length;
    const inProgressTasks = assignedTasks.filter((t) => t.status === 'In Progress').length;
    const pendingTasks = totalTasks - completedTasks;
    const overdueTasks = assignedTasks.filter(
      (t) => t.status !== 'Completed' && t.deadline && new Date(t.deadline) < now
    ).length;

    return res.status(200).json({
      success: true,
      stats: {
        totalProjects,
        activeProjects,
        completedProjects,
        totalTasks,
        completedTasks,
        inProgressTasks,
        pendingTasks,
        overdueTasks,
      },
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Get recent projects for the authenticated user with real progress
 * @route   GET /api/dashboard/projects
 * @access  Private
 */
const getRecentProjects = async (req, res, next) => {
  try {
    const userId = req.user._id;
    const projects = await Project.find({
      $or: [{ owner: userId }, { 'members.user': userId }],
    })
      .sort({ updatedAt: -1 })
      .limit(6)
      .lean();

    const projectIds = projects.map((p) => p._id);
    const taskStats = await Task.aggregate([
      { $match: { project: { $in: projectIds } } },
      {
        $group: {
          _id: '$project',
          total: { $sum: 1 },
          completed: { $sum: { $cond: [{ $eq: ['$status', 'Completed'] }, 1, 0] } },
        },
      },
    ]);

    const statsMap = new Map(taskStats.map((s) => [s._id.toString(), s]));

    const enriched = projects.map((p) => {
      const s = statsMap.get(p._id.toString()) || { total: 0, completed: 0 };
      return {
        ...p,
        memberCount: (p.members || []).length,
        progress: s.total > 0 ? Math.round((s.completed / s.total) * 100) : 0,
      };
    });

    return res.status(200).json({
      success: true,
      projects: enriched,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Get task status overview and assigned tasks for the authenticated user
 * @route   GET /api/dashboard/tasks
 * @access  Private
 */
const getTaskOverview = async (req, res, next) => {
  try {
    const userId = req.user._id;
    const tasks = await Task.find({ assignedTo: userId })
      .populate('project', 'name')
      .sort({ deadline: 1, updatedAt: -1 });

    const taskCounts = {
      todo: tasks.filter((t) => t.status === 'To Do').length,
      inProgress: tasks.filter((t) => t.status === 'In Progress').length,
      review: tasks.filter((t) => t.status === 'Review').length,
      completed: tasks.filter((t) => t.status === 'Completed').length,
    };

    return res.status(200).json({
      success: true,
      taskCounts,
      tasks: tasks.slice(0, 8),
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Get recent activity feed across the user's projects
 * @route   GET /api/dashboard/activity
 * @access  Private
 */
const getRecentActivity = async (req, res, next) => {
  try {
    const userId = req.user._id;
    const userProjects = await Project.find({
      $or: [{ owner: userId }, { 'members.user': userId }],
    }).select('_id');

    const projectIds = userProjects.map((p) => p._id);

    const activities = await Activity.find({ project: { $in: projectIds } })
      .populate('actor', 'name email')
      .populate('project', 'name')
      .sort({ createdAt: -1 })
      .limit(15);

    return res.status(200).json({
      success: true,
      activities,
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getStats,
  getRecentProjects,
  getTaskOverview,
  getRecentActivity,
};
