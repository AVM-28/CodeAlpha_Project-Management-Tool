import Modal from './Modal';
import CommentSection from './CommentSection';
import { taskService } from '../services/taskService';

export default function TaskDetailModal({
  isOpen,
  onClose,
  task,
  members = [],
  isAdminOrOwner = false,
  onTaskUpdated,
  onEditClick,
  onDeleteClick,
}) {
  if (!task) return null;

  const isOverdue =
    task.status !== 'Completed' && task.deadline && new Date(task.deadline) < new Date();

  const handleQuickStatus = async (newStatus) => {
    try {
      const res = await taskService.updateStatus(task._id, newStatus);
      onTaskUpdated(res.task);
    } catch {
      // ignore
    }
  };

  const handleQuickAssign = async (userId) => {
    try {
      const res = await taskService.update(task._id, { assignedTo: userId || null });
      onTaskUpdated(res.task);
    } catch {
      // ignore
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={task.title}
      maxWidth="680px"
      footer={
        <>
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => onEditClick(task)}>
            Edit Task
          </button>
          <button
            type="button"
            className="btn btn-danger btn-sm"
            onClick={() => onDeleteClick(task)}
          >
            Delete Task
          </button>
        </>
      }
    >
      <div className="flex items-center gap-2" style={{ flexWrap: 'wrap', marginBottom: 'var(--space-4)' }}>
        <span className="badge badge-info">{task.status}</span>
        <span
          className={`badge ${
            task.priority === 'Urgent' || task.priority === 'High'
              ? 'badge-danger'
              : task.priority === 'Medium'
              ? 'badge-warning'
              : 'badge-neutral'
          }`}
        >
          {task.priority} Priority
        </span>
        {isOverdue && <span className="badge badge-danger">Overdue</span>}
      </div>

      <p className="text-muted" style={{ marginBottom: 'var(--space-4)', whiteSpace: 'pre-wrap' }}>
        {task.description || 'No description provided.'}
      </p>

      <div className="grid-2-form" style={{ marginBottom: 'var(--space-4)' }}>
        <div className="form-group" style={{ marginBottom: 0 }}>
          <label className="form-label">Status</label>
          <select
            className="form-select"
            value={task.status}
            onChange={(e) => handleQuickStatus(e.target.value)}
          >
            <option value="To Do">To Do</option>
            <option value="In Progress">In Progress</option>
            <option value="Review">Review</option>
            <option value="Completed">Completed</option>
          </select>
        </div>

        <div className="form-group" style={{ marginBottom: 0 }}>
          <label className="form-label">Assignee</label>
          <select
            className="form-select"
            value={task.assignedTo?._id || ''}
            onChange={(e) => handleQuickAssign(e.target.value)}
          >
            <option value="">Unassigned</option>
            {members.map((m) => {
              const u = m.user || m;
              return (
                <option key={u._id} value={u._id}>
                  {u.name}
                </option>
              );
            })}
          </select>
        </div>
      </div>

      <div className="flex items-center justify-between text-xs text-muted" style={{ marginBottom: 'var(--space-3)' }}>
        <span>Created by: {task.createdBy?.name || '—'}</span>
        <span>
          Due: {task.deadline ? new Date(task.deadline).toLocaleDateString() : 'No deadline'}
        </span>
      </div>

      {task.attachments?.length > 0 && (
        <div style={{ marginTop: 'var(--space-3)' }}>
          <div className="form-label" style={{ marginBottom: 'var(--space-2)' }}>Attachments</div>
          <div className="flex gap-2" style={{ flexWrap: 'wrap' }}>
            {task.attachments.map((att) => (
              <a
                key={att._id || att.filename}
                href={att.url}
                target="_blank"
                rel="noreferrer"
                className="badge badge-neutral"
              >
                📎 {att.originalName}
              </a>
            ))}
          </div>
        </div>
      )}

      <CommentSection taskId={task._id} isAdminOrOwner={isAdminOrOwner} />
    </Modal>
  );
}
