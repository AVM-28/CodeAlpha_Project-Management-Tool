import { useEffect, useState, useCallback } from 'react';
import AppLayout from '../components/AppLayout';
import TaskDetailModal from '../components/TaskDetailModal';
import TaskFormModal from '../components/TaskFormModal';
import ConfirmDialog from '../components/ConfirmDialog';
import { taskService } from '../services/taskService';
import { Link } from '../utils/router';

export default function MyTasks() {
  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [priorityFilter, setPriorityFilter] = useState('All');
  const [timeFilter, setTimeFilter] = useState('all');

  const [selectedTask, setSelectedTask] = useState(null);
  const [editTask, setEditTask] = useState(null);
  const [deleteTask, setDeleteTask] = useState(null);

  const loadTasks = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await taskService.getMyTasks({
        search,
        status: statusFilter,
        priority: priorityFilter,
        filter: timeFilter === 'all' ? '' : timeFilter,
      });
      setTasks(res.tasks || []);
    } catch (err) {
      setError(err.message || 'Failed to load your tasks.');
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter, priorityFilter, timeFilter]);

  useEffect(() => {
    loadTasks();
  }, [loadTasks]);

  const handleTaskUpdated = (updated) => {
    setTasks((prev) => prev.map((t) => (t._id === updated._id ? updated : t)));
    setSelectedTask(updated);
  };

  const handleConfirmDelete = async () => {
    if (!deleteTask) return;
    try {
      await taskService.remove(deleteTask._id);
      setTasks((prev) => prev.filter((t) => t._id !== deleteTask._id));
      setDeleteTask(null);
      setSelectedTask(null);
    } catch (err) {
      setError(err.message || 'Failed to delete task.');
    }
  };

  return (
    <AppLayout searchQuery={search} onSearchChange={setSearch}>
      <div className="page-header">
        <div>
          <h1 className="page-title">My Tasks</h1>
          <p className="page-subtitle">All tasks assigned to you across projects.</p>
        </div>
      </div>

      {error && <div className="alert alert-error">{error}</div>}

      <div className="card filter-bar" style={{ marginBottom: 'var(--space-6)' }}>
        <div className="filter-group">
          <input
            type="search"
            className="form-input"
            placeholder="Search tasks..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <select
            className="form-select"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <option value="All">All Statuses</option>
            <option value="To Do">To Do</option>
            <option value="In Progress">In Progress</option>
            <option value="Review">Review</option>
            <option value="Completed">Completed</option>
          </select>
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
            value={timeFilter}
            onChange={(e) => setTimeFilter(e.target.value)}
          >
            <option value="all">All Deadlines</option>
            <option value="overdue">Overdue Only</option>
            <option value="upcoming">Due Next 7 Days</option>
          </select>
        </div>
      </div>

      {loading ? (
        <div className="card flex items-center gap-2 text-muted">
          <span className="spinner" /> Loading tasks...
        </div>
      ) : tasks.length === 0 ? (
        <div className="card empty-state">
          <h3>No tasks found</h3>
          <p>Tasks assigned to you will appear here.</p>
        </div>
      ) : (
        <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
          <div className="table-responsive">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Task</th>
                  <th>Project</th>
                  <th>Priority</th>
                  <th>Status</th>
                  <th>Due Date</th>
                </tr>
              </thead>
              <tbody>
                {tasks.map((t) => {
                  const isOverdue =
                    t.status !== 'Completed' && t.deadline && new Date(t.deadline) < new Date();
                  return (
                    <tr key={t._id} onClick={() => setSelectedTask(t)} style={{ cursor: 'pointer' }}>
                      <td>
                        <strong>{t.title}</strong>
                      </td>
                      <td onClick={(e) => e.stopPropagation()}>
                        {t.project ? (
                          <Link to={`/projects/${t.project._id}`}>{t.project.name}</Link>
                        ) : (
                          '—'
                        )}
                      </td>
                      <td>
                        <span
                          className={`badge ${
                            t.priority === 'Urgent' || t.priority === 'High'
                              ? 'badge-danger'
                              : t.priority === 'Medium'
                              ? 'badge-warning'
                              : 'badge-neutral'
                          }`}
                        >
                          {t.priority}
                        </span>
                      </td>
                      <td>
                        <span className="badge badge-info">{t.status}</span>
                      </td>
                      <td>
                        {t.deadline ? (
                          <span className={isOverdue ? 'text-danger' : ''}>
                            {new Date(t.deadline).toLocaleDateString()}
                            {isOverdue ? ' (Overdue)' : ''}
                          </span>
                        ) : (
                          '—'
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <TaskDetailModal
        isOpen={Boolean(selectedTask)}
        onClose={() => setSelectedTask(null)}
        task={selectedTask}
        onTaskUpdated={handleTaskUpdated}
        onEditClick={(t) => {
          setSelectedTask(null);
          setEditTask(t);
        }}
        onDeleteClick={(t) => setDeleteTask(t)}
      />

      <TaskFormModal
        isOpen={Boolean(editTask)}
        onClose={() => setEditTask(null)}
        projectId={editTask?.project?._id || editTask?.project}
        task={editTask}
        onSaved={handleTaskUpdated}
      />

      <ConfirmDialog
        isOpen={Boolean(deleteTask)}
        onClose={() => setDeleteTask(null)}
        onConfirm={handleConfirmDelete}
        title="Delete Task"
        message={`Are you sure you want to delete "${deleteTask?.title}"?`}
      />
    </AppLayout>
  );
}
