import { useEffect, useMemo, useState, useCallback } from 'react';
import AppLayout from '../components/AppLayout';
import KanbanColumn from '../components/KanbanColumn';
import ProjectFormModal from '../components/ProjectFormModal';
import TaskFormModal from '../components/TaskFormModal';
import TaskDetailModal from '../components/TaskDetailModal';
import ConfirmDialog from '../components/ConfirmDialog';
import { projectService } from '../services/projectService';
import { taskService } from '../services/taskService';
import { userService } from '../services/userService';
import { useParams, useNavigate, Link } from '../utils/router';
import { useSocket } from '../context/SocketContext';

const BOARD_COLUMNS = ['To Do', 'In Progress', 'Review', 'Completed'];

export default function ProjectDetails() {
  const { id: projectId } = useParams();
  const navigate = useNavigate();
  const { socket } = useSocket();

  const [project, setProject] = useState(null);
  const [tasks, setTasks] = useState([]);
  const [activities, setActivities] = useState([]);
  const [availableUsers, setAvailableUsers] = useState([]);
  const [activeTab, setActiveTab] = useState('board');

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Kanban filters
  const [search, setSearch] = useState('');
  const [priorityFilter, setPriorityFilter] = useState('All');
  const [assigneeFilter, setAssigneeFilter] = useState('All');

  // Modals
  const [editProjectOpen, setEditProjectOpen] = useState(false);
  const [deleteProjectOpen, setDeleteProjectOpen] = useState(false);
  const [taskModalOpen, setTaskModalOpen] = useState(false);
  const [taskModalDefaultStatus, setTaskModalDefaultStatus] = useState('To Do');
  const [editingTask, setEditingTask] = useState(null);
  const [selectedTask, setSelectedTask] = useState(null);
  const [deletingTask, setDeletingTask] = useState(null);

  // Team management state
  const [selectedUserId, setSelectedUserId] = useState('');
  const [selectedRole, setSelectedRole] = useState('Member');
  const [teamMsg, setTeamMsg] = useState('');
  const [removingMember, setRemovingMember] = useState(null);

  const loadProjectData = useCallback(async () => {
    if (!projectId) return;
    setLoading(true);
    setError('');
    try {
      const [projRes, tasksRes] = await Promise.all([
        projectService.getById(projectId),
        taskService.getByProject(projectId),
      ]);
      setProject(projRes.project);
      setActivities(projRes.activities || []);
      setTasks(tasksRes.tasks || []);
    } catch (err) {
      setError(err.message || 'Failed to load project.');
    } finally {
      setLoading(false);
    }
  }, [projectId]);

  useEffect(() => {
    loadProjectData();
  }, [loadProjectData]);

  useEffect(() => {
    if (activeTab === 'team' && availableUsers.length === 0) {
      userService
        .getUsers()
        .then((res) => setAvailableUsers(res.users || []))
        .catch(() => {});
    }
  }, [activeTab, availableUsers.length]);

  // Real-time Socket.IO project room
  useEffect(() => {
    if (!socket || !projectId) return;

    socket.emit('project:join', projectId);

    const onTaskCreated = (task) => {
      if ((task.project?._id || task.project) === projectId) {
        setTasks((prev) => (prev.some((t) => t._id === task._id) ? prev : [task, ...prev]));
      }
    };

    const onTaskUpdated = (task) => {
      if ((task.project?._id || task.project) === projectId) {
        setTasks((prev) => prev.map((t) => (t._id === task._id ? task : t)));
        setSelectedTask((prev) => (prev?._id === task._id ? task : prev));
      }
    };

    const onTaskDeleted = ({ taskId, projectId: pid }) => {
      if (pid === projectId) {
        setTasks((prev) => prev.filter((t) => t._id !== taskId));
        setSelectedTask((prev) => (prev?._id === taskId ? null : prev));
      }
    };

    const onActivityNew = (activity) => {
      if ((activity.project?._id || activity.project) === projectId) {
        setActivities((prev) =>
          prev.some((a) => a._id === activity._id) ? prev : [activity, ...prev]
        );
      }
    };

    socket.on('task:created', onTaskCreated);
    socket.on('task:updated', onTaskUpdated);
    socket.on('task:deleted', onTaskDeleted);
    socket.on('activity:new', onActivityNew);

    return () => {
      socket.emit('project:leave', projectId);
      socket.off('task:created', onTaskCreated);
      socket.off('task:updated', onTaskUpdated);
      socket.off('task:deleted', onTaskDeleted);
      socket.off('activity:new', onActivityNew);
    };
  }, [socket, projectId]);

  const filteredTasks = useMemo(() => {
    const q = search.trim().toLowerCase();
    return tasks.filter((t) => {
      if (priorityFilter !== 'All' && t.priority !== priorityFilter) return false;
      if (assigneeFilter === 'unassigned' && t.assignedTo) return false;
      if (
        assigneeFilter !== 'All' &&
        assigneeFilter !== 'unassigned' &&
        (t.assignedTo?._id || t.assignedTo) !== assigneeFilter
      ) {
        return false;
      }
      if (
        q &&
        !t.title?.toLowerCase().includes(q) &&
        !t.description?.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [tasks, search, priorityFilter, assigneeFilter]);

  const progressPct = useMemo(() => {
    if (tasks.length === 0) return project?.progress ?? 0;
    const done = tasks.filter((t) => t.status === 'Completed').length;
    return Math.round((done / tasks.length) * 100);
  }, [tasks, project]);

  const isAdminOrOwner =
    project?.userRole === 'Project Owner' || project?.userRole === 'Admin';
  const isOwner = project?.userRole === 'Project Owner';

  const handleDragStartTask = (e, task) => {
    e.dataTransfer.setData('text/plain', task._id);
  };

  const handleDropTask = async (taskId, newStatus) => {
    const target = tasks.find((t) => t._id === taskId);
    if (!target || target.status === newStatus) return;

    // Optimistic UI update
    setTasks((prev) =>
      prev.map((t) => (t._id === taskId ? { ...t, status: newStatus } : t))
    );

    try {
      const res = await taskService.updateStatus(taskId, newStatus);
      setTasks((prev) => prev.map((t) => (t._id === taskId ? res.task : t)));
    } catch (err) {
      setTasks((prev) => prev.map((t) => (t._id === taskId ? target : t)));
      setError(err.message || 'Failed to move task.');
    }
  };

  const handleTaskSaved = (savedTask) => {
    setTasks((prev) => {
      const exists = prev.some((t) => t._id === savedTask._id);
      return exists ? prev.map((t) => (t._id === savedTask._id ? savedTask : t)) : [savedTask, ...prev];
    });
    setSelectedTask((prev) => (prev?._id === savedTask._id ? savedTask : prev));
  };

  const handleDeleteTask = async () => {
    if (!deletingTask) return;
    try {
      await taskService.remove(deletingTask._id);
      setTasks((prev) => prev.filter((t) => t._id !== deletingTask._id));
      setDeletingTask(null);
      setSelectedTask(null);
    } catch (err) {
      setError(err.message || 'Failed to delete task.');
    }
  };

  const handleDeleteProject = async () => {
    try {
      await projectService.remove(project._id);
      navigate('/projects', { replace: true });
    } catch (err) {
      setError(err.message || 'Failed to delete project.');
      setDeleteProjectOpen(false);
    }
  };

  const handleAddMember = async (e) => {
    e.preventDefault();
    setTeamMsg('');
    if (!selectedUserId) return;
    try {
      const res = await projectService.addMember(project._id, selectedUserId, selectedRole);
      setProject(res.project);
      setSelectedUserId('');
      setTeamMsg('Member added successfully.');
    } catch (err) {
      setTeamMsg(err.message || 'Failed to add member.');
    }
  };

  const handleRoleChange = async (userId, role) => {
    try {
      const res = await projectService.updateMemberRole(project._id, userId, role);
      setProject(res.project);
    } catch (err) {
      setError(err.message || 'Failed to update role.');
    }
  };

  const handleConfirmRemoveMember = async () => {
    if (!removingMember) return;
    try {
      const res = await projectService.removeMember(project._id, removingMember.user._id);
      setProject(res.project);
      setRemovingMember(null);
    } catch (err) {
      setError(err.message || 'Failed to remove member.');
    }
  };

  const memberIds = new Set((project?.members || []).map((m) => m.user?._id));
  const addableUsers = availableUsers.filter((u) => !memberIds.has(u._id));

  return (
    <AppLayout searchQuery={search} onSearchChange={setSearch}>
      {loading ? (
        <div className="card flex items-center gap-2 text-muted">
          <span className="spinner" /> Loading project...
        </div>
      ) : error && !project ? (
        <div className="card">
          <div className="alert alert-error">{error}</div>
          <Link to="/projects" className="btn btn-secondary btn-sm">
            Back to Projects
          </Link>
        </div>
      ) : (
        <>
          {error && <div className="alert alert-error">{error}</div>}

          <div className="card" style={{ marginBottom: 'var(--space-5)' }}>
            <div className="flex items-center justify-between" style={{ flexWrap: 'wrap', gap: 'var(--space-4)' }}>
              <div>
                <div className="flex items-center gap-2" style={{ flexWrap: 'wrap' }}>
                  <Link to="/projects" className="text-xs text-muted">Projects /</Link>
                  <span className="badge badge-info">{project.status}</span>
                  <span className="badge badge-neutral">{project.priority} Priority</span>
                  <span className="badge badge-neutral">Role: {project.userRole}</span>
                </div>
                <h1 className="page-title" style={{ marginTop: 'var(--space-2)' }}>{project.name}</h1>
                <p className="text-muted" style={{ marginTop: 'var(--space-1)' }}>
                  {project.description || 'No description provided.'}
                </p>
              </div>

              <div className="flex items-center gap-2" style={{ flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={() => {
                    setEditingTask(null);
                    setTaskModalDefaultStatus('To Do');
                    setTaskModalOpen(true);
                  }}
                >
                  + Add Task
                </button>
                {isAdminOrOwner && (
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => setEditProjectOpen(true)}
                  >
                    Edit Project
                  </button>
                )}
                {isOwner && (
                  <button
                    type="button"
                    className="btn btn-danger btn-sm"
                    onClick={() => setDeleteProjectOpen(true)}
                  >
                    Delete
                  </button>
                )}
              </div>
            </div>

            <div className="flex items-center justify-between text-xs text-muted" style={{ marginTop: 'var(--space-4)' }}>
              <span>
                Progress: <strong>{progressPct}%</strong> ({tasks.filter((t) => t.status === 'Completed').length}/{tasks.length} tasks)
              </span>
              <span>
                Deadline: {project.deadline ? new Date(project.deadline).toLocaleDateString() : '—'}
              </span>
            </div>
            <div className="progress-bar">
              <div className="progress-fill" style={{ width: `${progressPct}%` }} />
            </div>
          </div>

          <div className="tabs-bar">
            <button
              type="button"
              className={`tab-btn${activeTab === 'board' ? ' active' : ''}`}
              onClick={() => setActiveTab('board')}
            >
              Kanban Board ({tasks.length})
            </button>
            <button
              type="button"
              className={`tab-btn${activeTab === 'team' ? ' active' : ''}`}
              onClick={() => setActiveTab('team')}
            >
              Team Members ({project.members?.length || 0})
            </button>
            <button
              type="button"
              className={`tab-btn${activeTab === 'activity' ? ' active' : ''}`}
              onClick={() => setActiveTab('activity')}
            >
              Activity ({activities.length})
            </button>
          </div>

          {activeTab === 'board' && (
            <>
              <div className="card filter-bar" style={{ marginBottom: 'var(--space-4)' }}>
                <div className="filter-group">
                  <input
                    type="search"
                    className="form-input"
                    placeholder="Search board tasks..."
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                  />
                  <select
                    className="form-select"
                    value={priorityFilter}
                    onChange={(e) => setPriorityFilter(e.target.value)}
                  >
                    <option value="All">All Priorities</option>
                    <option value="Low">Low</option>
                    <option value="Medium">Medium</option>
                    <option value="High">High</option>
                    <option value="Urgent">Urgent</option>
                  </select>
                  <select
                    className="form-select"
                    value={assigneeFilter}
                    onChange={(e) => setAssigneeFilter(e.target.value)}
                  >
                    <option value="All">All Assignees</option>
                    <option value="unassigned">Unassigned</option>
                    {(project.members || []).map((m) => (
                      <option key={m.user._id} value={m.user._id}>
                        {m.user.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="kanban-board">
                {BOARD_COLUMNS.map((colStatus) => (
                  <KanbanColumn
                    key={colStatus}
                    status={colStatus}
                    tasks={filteredTasks.filter((t) => t.status === colStatus)}
                    onDropTask={handleDropTask}
                    onOpenTask={(t) => setSelectedTask(t)}
                    onAddTask={(status) => {
                      setEditingTask(null);
                      setTaskModalDefaultStatus(status);
                      setTaskModalOpen(true);
                    }}
                    onDragStartTask={handleDragStartTask}
                  />
                ))}
              </div>
            </>
          )}

          {activeTab === 'team' && (
            <div className="dashboard-grid">
              <section className="card">
                <h2 className="section-title" style={{ marginBottom: 'var(--space-4)' }}>
                  Project Members
                </h2>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-3)' }}>
                  {(project.members || []).map((m) => {
                    const memberTasks = tasks.filter(
                      (t) => (t.assignedTo?._id || t.assignedTo) === m.user._id
                    );
                    const doneTasks = memberTasks.filter((t) => t.status === 'Completed').length;
                    return (
                      <div
                        key={m.user._id}
                        className="task-status-item"
                        style={{ flexWrap: 'wrap', gap: 'var(--space-3)' }}
                      >
                        <div className="flex items-center gap-3">
                          <span className="avatar-circle" style={{ width: '36px', height: '36px' }}>
                            {m.user.name?.[0]?.toUpperCase() || 'U'}
                          </span>
                          <div>
                            <div style={{ fontWeight: 600 }}>{m.user.name}</div>
                            <div className="text-xs text-muted">
                              {m.user.email} · {doneTasks}/{memberTasks.length} tasks completed
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-2">
                          {isAdminOrOwner && m.role !== 'Project Owner' ? (
                            <>
                              <select
                                className="form-select"
                                style={{ width: 'auto', padding: '0.25rem 0.5rem' }}
                                value={m.role}
                                onChange={(e) => handleRoleChange(m.user._id, e.target.value)}
                              >
                                <option value="Member">Member</option>
                                <option value="Admin">Admin</option>
                              </select>
                              <button
                                type="button"
                                className="btn btn-ghost btn-sm"
                                style={{ color: 'var(--color-danger)' }}
                                onClick={() => setRemovingMember(m)}
                              >
                                Remove
                              </button>
                            </>
                          ) : (
                            <span className="badge badge-info">{m.role}</span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>

              {isAdminOrOwner && (
                <section className="card">
                  <h2 className="section-title" style={{ marginBottom: 'var(--space-4)' }}>
                    Add Team Member
                  </h2>
                  {teamMsg && <div className="alert alert-success">{teamMsg}</div>}
                  <form onSubmit={handleAddMember}>
                    <div className="form-group">
                      <label className="form-label" htmlFor="add-member-user">Select User</label>
                      <select
                        id="add-member-user"
                        className="form-select"
                        value={selectedUserId}
                        onChange={(e) => setSelectedUserId(e.target.value)}
                        required
                      >
                        <option value="">Choose a user...</option>
                        {addableUsers.map((u) => (
                          <option key={u._id} value={u._id}>
                            {u.name} ({u.email})
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="form-group">
                      <label className="form-label" htmlFor="add-member-role">Project Role</label>
                      <select
                        id="add-member-role"
                        className="form-select"
                        value={selectedRole}
                        onChange={(e) => setSelectedRole(e.target.value)}
                      >
                        <option value="Member">Member</option>
                        <option value="Admin">Admin</option>
                      </select>
                    </div>
                    <button
                      type="submit"
                      className="btn btn-primary btn-sm"
                      disabled={addableUsers.length === 0}
                    >
                      Add to Project
                    </button>
                  </form>
                </section>
              )}
            </div>
          )}

          {activeTab === 'activity' && (
            <section className="card">
              <h2 className="section-title" style={{ marginBottom: 'var(--space-4)' }}>
                Project Activity
              </h2>
              {activities.length === 0 ? (
                <div className="empty-state">
                  <p>No activity recorded yet.</p>
                </div>
              ) : (
                <div className="activity-list">
                  {activities.map((a) => (
                    <div key={a._id} className="activity-item">
                      <div>
                        <div className="text-sm">{a.message}</div>
                        <div className="text-xs text-muted">
                          {new Date(a.createdAt).toLocaleString()}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          )}
        </>
      )}

      <ProjectFormModal
        isOpen={editProjectOpen}
        onClose={() => setEditProjectOpen(false)}
        project={project}
        onSaved={(updated) => setProject(updated)}
      />

      <ConfirmDialog
        isOpen={deleteProjectOpen}
        onClose={() => setDeleteProjectOpen(false)}
        onConfirm={handleDeleteProject}
        title="Delete Project"
        message={`Are you sure you want to permanently delete "${project?.name}" and all its tasks and comments?`}
      />

      <TaskFormModal
        isOpen={taskModalOpen}
        onClose={() => setTaskModalOpen(false)}
        projectId={project?._id}
        members={project?.members || []}
        task={editingTask}
        defaultStatus={taskModalDefaultStatus}
        onSaved={handleTaskSaved}
      />

      <TaskDetailModal
        isOpen={Boolean(selectedTask)}
        onClose={() => setSelectedTask(null)}
        task={selectedTask}
        members={project?.members || []}
        isAdminOrOwner={isAdminOrOwner}
        onTaskUpdated={handleTaskSaved}
        onEditClick={(t) => {
          setSelectedTask(null);
          setEditingTask(t);
          setTaskModalOpen(true);
        }}
        onDeleteClick={(t) => setDeletingTask(t)}
      />

      <ConfirmDialog
        isOpen={Boolean(deletingTask)}
        onClose={() => setDeletingTask(null)}
        onConfirm={handleDeleteTask}
        title="Delete Task"
        message={`Are you sure you want to delete "${deletingTask?.title}"?`}
      />

      <ConfirmDialog
        isOpen={Boolean(removingMember)}
        onClose={() => setRemovingMember(null)}
        onConfirm={handleConfirmRemoveMember}
        title="Remove Team Member"
        confirmText="Remove"
        message={`Remove ${removingMember?.user?.name} from this project? Their assigned tasks will become unassigned.`}
      />
    </AppLayout>
  );
}
