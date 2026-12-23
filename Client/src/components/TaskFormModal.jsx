import { useEffect, useState } from 'react';
import Modal from './Modal';
import { taskService } from '../services/taskService';

export default function TaskFormModal({
  isOpen,
  onClose,
  projectId,
  members = [],
  task = null,
  defaultStatus = 'To Do',
  onSaved,
}) {
  const isEdit = Boolean(task);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [assignedTo, setAssignedTo] = useState('');
  const [priority, setPriority] = useState('Medium');
  const [status, setStatus] = useState(defaultStatus);
  const [startDate, setStartDate] = useState('');
  const [deadline, setDeadline] = useState('');
  const [files, setFiles] = useState([]);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setError('');
    setFiles([]);
    if (task) {
      setTitle(task.title || '');
      setDescription(task.description || '');
      setAssignedTo(task.assignedTo?._id || task.assignedTo || '');
      setPriority(task.priority || 'Medium');
      setStatus(task.status || 'To Do');
      setStartDate(task.startDate ? task.startDate.slice(0, 10) : '');
      setDeadline(task.deadline ? task.deadline.slice(0, 10) : '');
    } else {
      setTitle('');
      setDescription('');
      setAssignedTo('');
      setPriority('Medium');
      setStatus(defaultStatus || 'To Do');
      setStartDate('');
      setDeadline('');
    }
  }, [isOpen, task, defaultStatus]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (title.trim().length < 2) {
      setError('Task title must be at least 2 characters.');
      return;
    }
    if (startDate && deadline && new Date(deadline) < new Date(startDate)) {
      setError('Due date cannot be earlier than start date.');
      return;
    }

    setSubmitting(true);
    try {
      let res;
      if (isEdit) {
        res = await taskService.update(task._id, {
          title: title.trim(),
          description: description.trim(),
          assignedTo: assignedTo || null,
          priority,
          status,
          startDate: startDate || null,
          deadline: deadline || null,
        });
      } else if (files.length > 0) {
        const formData = new FormData();
        formData.append('title', title.trim());
        formData.append('description', description.trim());
        formData.append('project', projectId);
        if (assignedTo) formData.append('assignedTo', assignedTo);
        formData.append('priority', priority);
        formData.append('status', status);
        if (startDate) formData.append('startDate', startDate);
        if (deadline) formData.append('deadline', deadline);
        files.forEach((f) => formData.append('attachments', f));
        res = await taskService.create(formData);
      } else {
        res = await taskService.create({
          title: title.trim(),
          description: description.trim(),
          project: projectId,
          assignedTo: assignedTo || null,
          priority,
          status,
          startDate: startDate || null,
          deadline: deadline || null,
        });
      }

      onSaved(res.task);
      onClose();
    } catch (err) {
      setError(err.message || 'Failed to save task.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={isEdit ? 'Edit Task' : 'Create Task'}
      footer={
        <>
          <button type="button" className="btn btn-secondary" onClick={onClose} disabled={submitting}>
            Cancel
          </button>
          <button type="submit" form="task-form" className="btn btn-primary" disabled={submitting}>
            {submitting ? 'Saving...' : isEdit ? 'Save Changes' : 'Create Task'}
          </button>
        </>
      }
    >
      {error && <div className="alert alert-error">{error}</div>}
      <form id="task-form" onSubmit={handleSubmit}>
        <div className="form-group">
          <label className="form-label" htmlFor="task-title">Task Title *</label>
          <input
            id="task-title"
            className="form-input"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g., Implement API endpoints"
            required
          />
        </div>

        <div className="form-group">
          <label className="form-label" htmlFor="task-desc">Description</label>
          <textarea
            id="task-desc"
            className="form-textarea"
            rows={3}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Add acceptance criteria or details..."
          />
        </div>

        <div className="grid-2-form">
          <div className="form-group">
            <label className="form-label" htmlFor="task-assignee">Assignee</label>
            <select
              id="task-assignee"
              className="form-select"
              value={assignedTo}
              onChange={(e) => setAssignedTo(e.target.value)}
            >
              <option value="">Unassigned</option>
              {members.map((m) => {
                const u = m.user || m;
                return (
                  <option key={u._id} value={u._id}>
                    {u.name} ({m.role || 'Member'})
                  </option>
                );
              })}
            </select>
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="task-priority">Priority</label>
            <select
              id="task-priority"
              className="form-select"
              value={priority}
              onChange={(e) => setPriority(e.target.value)}
            >
              <option value="Low">Low</option>
              <option value="Medium">Medium</option>
              <option value="High">High</option>
              <option value="Urgent">Urgent</option>
            </select>
          </div>
        </div>

        <div className="grid-2-form">
          <div className="form-group">
            <label className="form-label" htmlFor="task-status">Status</label>
            <select
              id="task-status"
              className="form-select"
              value={status}
              onChange={(e) => setStatus(e.target.value)}
            >
              <option value="To Do">To Do</option>
              <option value="In Progress">In Progress</option>
              <option value="Review">Review</option>
              <option value="Completed">Completed</option>
            </select>
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="task-start">Start Date</label>
            <input
              id="task-start"
              type="date"
              className="form-input"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
            />
          </div>
        </div>

        <div className="form-group">
          <label className="form-label" htmlFor="task-deadline">Due Date</label>
          <input
            id="task-deadline"
            type="date"
            className="form-input"
            value={deadline}
            onChange={(e) => setDeadline(e.target.value)}
          />
        </div>

        {!isEdit && (
          <div className="form-group">
            <label className="form-label" htmlFor="task-files">Attachments (optional, max 5MB each)</label>
            <input
              id="task-files"
              type="file"
              className="form-input"
              multiple
              onChange={(e) => setFiles(Array.from(e.target.files || []))}
            />
          </div>
        )}
      </form>
    </Modal>
  );
}
