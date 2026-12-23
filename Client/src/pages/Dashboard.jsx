import { useEffect, useMemo, useState, useCallback } from 'react';
import { useAuth } from '../context/AuthContext';
import { useNavigate, Link } from '../utils/router';
import { api } from '../services/api';
import AppLayout from '../components/AppLayout';
import StatCard from '../components/StatCard';
import ProjectCard from '../components/ProjectCard';
import ProjectFormModal from '../components/ProjectFormModal';

export default function Dashboard() {
  const { user } = useAuth();
  const navigate = useNavigate();

  const [searchQuery, setSearchQuery] = useState('');
  const [createModalOpen, setCreateModalOpen] = useState(false);

  const [stats, setStats] = useState({
    totalProjects: 0,
    activeProjects: 0,
    completedProjects: 0,
    totalTasks: 0,
    completedTasks: 0,
    inProgressTasks: 0,
    pendingTasks: 0,
    overdueTasks: 0,
  });
  const [projects, setProjects] = useState([]);
  const [taskCounts, setTaskCounts] = useState({
    todo: 0,
    inProgress: 0,
    review: 0,
    completed: 0,
  });
  const [tasks, setTasks] = useState([]);
  const [activities, setActivities] = useState([]);
  const [loadingData, setLoadingData] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');

  const fetchDashboard = useCallback(async () => {
    setLoadingData(true);
    setErrorMsg('');
    try {
      const [statsRes, projectsRes, tasksRes, activityRes] = await Promise.all([
        api.get('/dashboard/stats'),
        api.get('/dashboard/projects'),
        api.get('/dashboard/tasks'),
        api.get('/dashboard/activity'),
      ]);

      setStats(statsRes.stats || {});
      setProjects(projectsRes.projects || []);
      setTaskCounts(tasksRes.taskCounts || {});
      setTasks(tasksRes.tasks || []);
      setActivities(activityRes.activities || []);
    } catch (error) {
      setErrorMsg(error.message || 'Failed to load dashboard data.');
    } finally {
      setLoadingData(false);
    }
  }, []);

  useEffect(() => {
    fetchDashboard();
  }, [fetchDashboard]);

  const filteredProjects = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return projects;
    return projects.filter(
      (p) =>
        p.name?.toLowerCase().includes(q) ||
        p.description?.toLowerCase().includes(q)
    );
  }, [projects, searchQuery]);

  const firstName = user?.name?.split(' ')[0] || user?.name || 'User';

  return (
    <AppLayout searchQuery={searchQuery} onSearchChange={setSearchQuery}>
      {errorMsg && (
        <div className="alert alert-error" role="alert">
          {errorMsg}
        </div>
      )}

      <div className="page-header">
        <div>
          <h1 className="page-title">Welcome back, {firstName}</h1>
          <p className="page-subtitle">
            Here is an overview of your projects, tasks, and team activity.
          </p>
        </div>
        <button
          type="button"
          className="btn btn-primary"
          onClick={() => setCreateModalOpen(true)}
        >
          + Create Project
        </button>
      </div>

      <section className="stats-grid" aria-label="Dashboard Summary">
        <StatCard
          label="Total Projects"
          value={stats.totalProjects ?? 0}
          colorClass="stat-icon-indigo"
          icon={
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z" />
            </svg>
          }
        />
        <StatCard
          label="Assigned Tasks"
          value={stats.totalTasks ?? 0}
          colorClass="stat-icon-blue"
          icon={
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M9 11l3 3L22 4" />
              <path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11" />
            </svg>
          }
        />
        <StatCard
          label="Completed Tasks"
          value={stats.completedTasks ?? 0}
          colorClass="stat-icon-green"
          icon={
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
              <polyline points="22 4 12 14.01 9 11.01" />
            </svg>
          }
        />
        <StatCard
          label={`Pending (${stats.overdueTasks ?? 0} Overdue)`}
          value={stats.pendingTasks ?? 0}
          colorClass="stat-icon-amber"
          icon={
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <circle cx="12" cy="12" r="10" />
              <polyline points="12 6 12 12 16 14" />
            </svg>
          }
        />
      </section>

      <div className="dashboard-grid">
        <section className="card section-card">
          <div className="section-header">
            <h2 className="section-title">Recent Projects</h2>
            <div className="flex items-center gap-2">
              <Link to="/projects" className="btn btn-ghost btn-sm">
                View All
              </Link>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => setCreateModalOpen(true)}
              >
                + New Project
              </button>
            </div>
          </div>
          <div className="section-body">
            {loadingData ? (
              <div className="flex items-center gap-2 text-muted">
                <span className="spinner" /> Loading projects...
              </div>
            ) : filteredProjects.length === 0 ? (
              <div className="empty-state">
                <h3>No projects yet</h3>
                <p>No projects yet. Create your first project to get started.</p>
              </div>
            ) : (
              <div className="projects-grid">
                {filteredProjects.map((project) => (
                  <ProjectCard key={project._id} project={project} />
                ))}
              </div>
            )}
          </div>
        </section>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-6)' }}>
          <section className="card section-card">
            <div className="section-header">
              <h2 className="section-title">My Tasks</h2>
              <Link to="/tasks" className="btn btn-ghost btn-sm">View All</Link>
            </div>
            <div className="section-body">
              <div className="task-status-grid">
                <div className="task-status-item">
                  <span className="task-status-label">
                    <span className="status-dot" style={{ color: 'var(--text-muted)' }} />
                    To Do
                  </span>
                  <span className="task-status-count">{taskCounts.todo ?? 0}</span>
                </div>
                <div className="task-status-item">
                  <span className="task-status-label">
                    <span className="status-dot" style={{ color: 'var(--color-info)' }} />
                    In Progress
                  </span>
                  <span className="task-status-count">{taskCounts.inProgress ?? 0}</span>
                </div>
                <div className="task-status-item">
                  <span className="task-status-label">
                    <span className="status-dot" style={{ color: 'var(--color-warning)' }} />
                    Review
                  </span>
                  <span className="task-status-count">{taskCounts.review ?? 0}</span>
                </div>
                <div className="task-status-item">
                  <span className="task-status-label">
                    <span className="status-dot" style={{ color: 'var(--color-success)' }} />
                    Completed
                  </span>
                  <span className="task-status-count">{taskCounts.completed ?? 0}</span>
                </div>
              </div>

              {tasks.length === 0 ? (
                <div className="empty-state" style={{ padding: 'var(--space-4) var(--space-2)' }}>
                  <p className="text-muted">No tasks assigned to you yet.</p>
                </div>
              ) : (
                tasks.slice(0, 5).map((t) => (
                  <Link
                    key={t._id}
                    to={t.project?._id ? `/projects/${t.project._id}` : '/tasks'}
                    className="task-status-item"
                    style={{ marginBottom: 'var(--space-2)', color: 'inherit' }}
                  >
                    <span>{t.title}</span>
                    <span className="badge badge-neutral">{t.status}</span>
                  </Link>
                ))
              )}
            </div>
          </section>

          <section className="card section-card">
            <div className="section-header">
              <h2 className="section-title">Recent Activity</h2>
            </div>
            <div className="section-body">
              {loadingData ? (
                <div className="flex items-center gap-2 text-muted">
                  <span className="spinner" /> Loading activity...
                </div>
              ) : activities.length === 0 ? (
                <div className="empty-state" style={{ padding: 'var(--space-6) var(--space-2)' }}>
                  <h3>No recent activity</h3>
                  <p>Project updates, task assignments, and comments will appear here.</p>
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
            </div>
          </section>
        </div>
      </div>

      <ProjectFormModal
        isOpen={createModalOpen}
        onClose={() => setCreateModalOpen(false)}
        onSaved={(newProject) => {
          fetchDashboard();
          navigate(`/projects/${newProject._id}`);
        }}
      />
    </AppLayout>
  );
}
