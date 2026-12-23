const Project = require('../models/Project');
const Task = require('../models/Task');
const Comment = require('../models/Comment');
const Activity = require('../models/Activity');
const Notification = require('../models/Notification');
const User = require('../models/User');
const {
  toIdString,
  getMemberRole,
  isProjectMember,
  isProjectAdminOrOwner,
} = require('../utils/projectAuth');
const { createNotification, logActivity } = require('../utils/notificationHelper');

const PRIORITY_RANK = { Urgent: 4, High: 3, Medium: 2, Low: 1 };

async function attachTaskProgress(projects) {
  const projectIds = projects.map((p) => p._id);
  const taskStats = await Task.aggregate([
    { $match: { project: { $in: projectIds } } },
    {
      $group: {
        _id: '$project',
        totalTasks: { $sum: 1 },
        completedTasks: {
          $sum: { $cond: [{ $eq: ['$status', 'Completed'] }, 1, 0] },
        },
      },
    },
  ]);

  const statsMap = new Map();
  for (const s of taskStats) {
    statsMap.set(s._id.toString(), s);
  }

  return projects.map((p) => {
    const obj = p.toObject ? p.toObject() : p;
    const s = statsMap.get(obj._id.toString()) || { totalTasks: 0, completedTasks: 0 };
    const progress =
      s.totalTasks > 0 ? Math.round((s.completedTasks / s.totalTasks) * 100) : 0;

    return {
      ...obj,
      totalTasks: s.totalTasks,
      completedTasks: s.completedTasks,
      progress,
      memberCount: (obj.members || []).length,
    };
  });
}

/**
 * @desc    Get all projects for the authenticated user (with search, filter, sort)
 * @route   GET /api/projects
 * @access  Private
 */
const getProjects = async (req, res, next) => {
  try {
    const userId = req.user._id;
    const { search, status, priority, sortBy } = req.query;

    const query = {
      $or: [{ owner: userId }, { 'members.user': userId }],
    };

    if (status && status !== 'All') {
      query.status = status;
    }
    if (priority && priority !== 'All') {
      query.priority = priority;
    }
    if (search && String(search).trim()) {
      const term = String(search).trim();
      query.$and = [
        {
          $or: [
            { name: { $regex: term, $options: 'i' } },
            { description: { $regex: term, $options: 'i' } },
          ],
        },
      ];
    }

    let sortObj = { updatedAt: -1 };
    if (sortBy === 'deadline') sortObj = { deadline: 1, updatedAt: -1 };
    else if (sortBy === 'status') sortObj = { status: 1, updatedAt: -1 };
    else if (sortBy === 'createdAt') sortObj = { createdAt: -1 };

    let projects = await Project.find(query)
      .populate('owner', 'name email profilePicture')
      .populate('members.user', 'name email profilePicture')
      .sort(sortObj);

    if (sortBy === 'priority') {
      projects.sort((a, b) => (PRIORITY_RANK[b.priority] || 0) - (PRIORITY_RANK[a.priority] || 0));
    }

    const enriched = await attachTaskProgress(projects);

    return res.status(200).json({
      success: true,
      projects: enriched,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Create a new project
 * @route   POST /api/projects
 * @access  Private
 */
const createProject = async (req, res, next) => {
  try {
    const { name, description, startDate, deadline, priority, status, members } = req.body || {};

    if (!name || String(name).trim().length < 2) {
      return res.status(400).json({
        success: false,
        message: 'Project name must be at least 2 characters long',
      });
    }

    if (startDate && deadline && new Date(deadline) < new Date(startDate)) {
      return res.status(400).json({
        success: false,
        message: 'Deadline cannot be earlier than start date',
      });
    }

    const ownerId = req.user._id.toString();
    const memberEntries = [{ user: req.user._id, role: 'Project Owner' }];
    const addedUserIds = new Set([ownerId]);

    if (Array.isArray(members)) {
      for (const m of members) {
        const uid = toIdString(m.user || m);
        if (!uid || addedUserIds.has(uid)) continue;
        const userExists = await User.findById(uid).select('_id');
        if (userExists) {
          addedUserIds.add(uid);
          const role = m.role === 'Admin' ? 'Admin' : 'Member';
          memberEntries.push({ user: uid, role });
        }
      }
    }

    const project = await Project.create({
      name: String(name).trim(),
      description: description ? String(description).trim() : '',
      owner: req.user._id,
      members: memberEntries,
      startDate: startDate || null,
      deadline: deadline || null,
      priority: priority || 'Medium',
      status: status || 'Active',
    });

    await logActivity({
      project: project._id,
      actor: req.user._id,
      action: 'PROJECT_CREATED',
      message: `${req.user.name} created project "${project.name}"`,
    });

    for (const m of memberEntries) {
      const uid = toIdString(m.user);
      if (uid !== ownerId) {
        await createNotification({
          recipient: uid,
          sender: req.user._id,
          type: 'PROJECT_ADDED',
          message: `${req.user.name} added you to project "${project.name}"`,
          project: project._id,
        });
      }
    }

    const populated = await Project.findById(project._id)
      .populate('owner', 'name email profilePicture')
      .populate('members.user', 'name email profilePicture');

    const [enriched] = await attachTaskProgress([populated]);

    return res.status(201).json({
      success: true,
      message: 'Project created successfully',
      project: enriched,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Get single project details
 * @route   GET /api/projects/:id
 * @access  Private (Project members only)
 */
const getProjectById = async (req, res, next) => {
  try {
    const project = await Project.findById(req.params.id)
      .populate('owner', 'name email profilePicture')
      .populate('members.user', 'name email profilePicture');

    if (!project) {
      return res.status(404).json({ success: false, message: 'Project not found' });
    }

    if (!isProjectMember(project, req.user._id)) {
      return res.status(403).json({
        success: false,
        message: 'You do not have permission to view this project',
      });
    }

    const [enriched] = await attachTaskProgress([project]);
    enriched.userRole = getMemberRole(project, req.user._id);

    const activities = await Activity.find({ project: project._id })
      .populate('actor', 'name email profilePicture')
      .sort({ createdAt: -1 })
      .limit(20);

    return res.status(200).json({
      success: true,
      project: enriched,
      activities,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Update project details
 * @route   PUT /api/projects/:id
 * @access  Private (Project Owner or Admin only)
 */
const updateProject = async (req, res, next) => {
  try {
    const project = await Project.findById(req.params.id);
    if (!project) {
      return res.status(404).json({ success: false, message: 'Project not found' });
    }

    if (!isProjectAdminOrOwner(project, req.user._id)) {
      return res.status(403).json({
        success: false,
        message: 'Only project owners or admins can update project settings',
      });
    }

    const { name, description, startDate, deadline, priority, status } = req.body || {};

    if (name !== undefined) {
      if (String(name).trim().length < 2) {
        return res.status(400).json({
          success: false,
          message: 'Project name must be at least 2 characters long',
        });
      }
      project.name = String(name).trim();
    }

    if (description !== undefined) project.description = String(description).trim();
    if (startDate !== undefined) project.startDate = startDate || null;
    if (deadline !== undefined) project.deadline = deadline || null;
    if (priority !== undefined) project.priority = priority;
    if (status !== undefined) project.status = status;

    if (project.startDate && project.deadline && project.deadline < project.startDate) {
      return res.status(400).json({
        success: false,
        message: 'Deadline cannot be earlier than start date',
      });
    }

    await project.save();

    await logActivity({
      project: project._id,
      actor: req.user._id,
      action: 'PROJECT_UPDATED',
      message: `${req.user.name} updated project "${project.name}"`,
    });

    const populated = await Project.findById(project._id)
      .populate('owner', 'name email profilePicture')
      .populate('members.user', 'name email profilePicture');

    const [enriched] = await attachTaskProgress([populated]);
    enriched.userRole = getMemberRole(project, req.user._id);

    return res.status(200).json({
      success: true,
      message: 'Project updated successfully',
      project: enriched,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Delete a project and its related data
 * @route   DELETE /api/projects/:id
 * @access  Private (Project Owner only)
 */
const deleteProject = async (req, res, next) => {
  try {
    const project = await Project.findById(req.params.id);
    if (!project) {
      return res.status(404).json({ success: false, message: 'Project not found' });
    }

    if (toIdString(project.owner) !== toIdString(req.user._id)) {
      return res.status(403).json({
        success: false,
        message: 'Only the project owner can delete this project',
      });
    }

    await Promise.all([
      Task.deleteMany({ project: project._id }),
      Comment.deleteMany({ project: project._id }),
      Activity.deleteMany({ project: project._id }),
      Notification.deleteMany({ project: project._id }),
      Project.findByIdAndDelete(project._id),
    ]);

    return res.status(200).json({
      success: true,
      message: 'Project deleted successfully',
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Add a member to a project
 * @route   POST /api/projects/:id/members
 * @access  Private (Project Owner or Admin)
 */
const addMember = async (req, res, next) => {
  try {
    const { userId, role } = req.body || {};
    const project = await Project.findById(req.params.id);

    if (!project) {
      return res.status(404).json({ success: false, message: 'Project not found' });
    }

    if (!isProjectAdminOrOwner(project, req.user._id)) {
      return res.status(403).json({
        success: false,
        message: 'Only project owners or admins can add members',
      });
    }

    if (!userId) {
      return res.status(400).json({ success: false, message: 'User ID is required' });
    }

    const userToAdd = await User.findById(userId).select('name email');
    if (!userToAdd) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    if (isProjectMember(project, userId)) {
      return res.status(409).json({
        success: false,
        message: 'User is already a member of this project',
      });
    }

    const assignedRole = role === 'Admin' ? 'Admin' : 'Member';
    project.members.push({ user: userId, role: assignedRole });
    await project.save();

    await logActivity({
      project: project._id,
      actor: req.user._id,
      action: 'MEMBER_ADDED',
      message: `${req.user.name} added ${userToAdd.name} as ${assignedRole}`,
    });

    await createNotification({
      recipient: userId,
      sender: req.user._id,
      type: 'PROJECT_ADDED',
      message: `${req.user.name} added you to project "${project.name}"`,
      project: project._id,
    });

    const populated = await Project.findById(project._id)
      .populate('owner', 'name email profilePicture')
      .populate('members.user', 'name email profilePicture');

    const [enriched] = await attachTaskProgress([populated]);
    enriched.userRole = getMemberRole(project, req.user._id);

    return res.status(200).json({
      success: true,
      message: 'Member added successfully',
      project: enriched,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Update a project member's role
 * @route   PATCH /api/projects/:id/members/:userId
 * @access  Private (Project Owner or Admin)
 */
const updateMemberRole = async (req, res, next) => {
  try {
    const { role } = req.body || {};
    const { id, userId } = req.params;

    const project = await Project.findById(id);
    if (!project) {
      return res.status(404).json({ success: false, message: 'Project not found' });
    }

    if (!isProjectAdminOrOwner(project, req.user._id)) {
      return res.status(403).json({
        success: false,
        message: 'Only project owners or admins can update member roles',
      });
    }

    if (toIdString(project.owner) === toIdString(userId)) {
      return res.status(400).json({
        success: false,
        message: 'Cannot change the role of the Project Owner',
      });
    }

    if (!['Admin', 'Member'].includes(role)) {
      return res.status(400).json({
        success: false,
        message: 'Role must be Admin or Member',
      });
    }

    const member = project.members.find((m) => toIdString(m.user) === toIdString(userId));
    if (!member) {
      return res.status(404).json({ success: false, message: 'Member not found in project' });
    }

    member.role = role;
    await project.save();

    const populated = await Project.findById(project._id)
      .populate('owner', 'name email profilePicture')
      .populate('members.user', 'name email profilePicture');

    const [enriched] = await attachTaskProgress([populated]);
    enriched.userRole = getMemberRole(project, req.user._id);

    return res.status(200).json({
      success: true,
      message: 'Member role updated',
      project: enriched,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Remove a member from a project
 * @route   DELETE /api/projects/:id/members/:userId
 * @access  Private (Project Owner or Admin)
 */
const removeMember = async (req, res, next) => {
  try {
    const { id, userId } = req.params;
    const project = await Project.findById(id);

    if (!project) {
      return res.status(404).json({ success: false, message: 'Project not found' });
    }

    if (!isProjectAdminOrOwner(project, req.user._id)) {
      return res.status(403).json({
        success: false,
        message: 'Only project owners or admins can remove members',
      });
    }

    if (toIdString(project.owner) === toIdString(userId)) {
      return res.status(400).json({
        success: false,
        message: 'Project Owner cannot be removed from the project',
      });
    }

    const existing = project.members.find((m) => toIdString(m.user) === toIdString(userId));
    if (!existing) {
      return res.status(404).json({ success: false, message: 'Member not found in project' });
    }

    project.members = project.members.filter((m) => toIdString(m.user) !== toIdString(userId));
    await project.save();

    // Unassign tasks in this project that were assigned to the removed user
    await Task.updateMany(
      { project: project._id, assignedTo: userId },
      { $set: { assignedTo: null } }
    );

    const removedUser = await User.findById(userId).select('name');

    await logActivity({
      project: project._id,
      actor: req.user._id,
      action: 'MEMBER_REMOVED',
      message: `${req.user.name} removed ${removedUser?.name || 'a member'} from "${project.name}"`,
    });

    await createNotification({
      recipient: userId,
      sender: req.user._id,
      type: 'PROJECT_REMOVED',
      message: `You were removed from project "${project.name}"`,
      project: project._id,
    });

    const populated = await Project.findById(project._id)
      .populate('owner', 'name email profilePicture')
      .populate('members.user', 'name email profilePicture');

    const [enriched] = await attachTaskProgress([populated]);
    enriched.userRole = getMemberRole(project, req.user._id);

    return res.status(200).json({
      success: true,
      message: 'Member removed successfully',
      project: enriched,
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getProjects,
  createProject,
  getProjectById,
  updateProject,
  deleteProject,
  addMember,
  updateMemberRole,
  removeMember,
};
