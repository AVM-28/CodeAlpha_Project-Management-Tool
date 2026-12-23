import { useEffect, useState } from 'react';
import Modal from './Modal';
import { projectService } from '../services/projectService';

export default function ProjectFormModal({ isOpen, onClose, project = null, onSaved }) {
  const isEdit = Boolean(project);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [startDate, setStartDate] = useState('');
  const [deadline, setDeadline] = useState('');
  const [priority, setPriority] = useState('Medium');
  const [status, setStatus] = useState('Active');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setError('');
    if (project) {
      setName(project.name || '');
      setDescription(project.description || '');
      setStartDate(project.startDate ? project.startDate.slice(0, 10) : '');
      setDeadline(project.deadline ? project.deadline.slice(0, 10) : '');
      setPriority(project.priority || 'Medium');
      setStatus(project.status || 'Active');
    } else {
      setName('');
      setDescription('');
      setStartDate('');
      setDeadline('');
      setPriority('Medium');
      setStatus('Active');
    }
  }, [isOpen, project]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (name.trim().length < 2) {
      setError('Project name must be at least 2 characters.');
      return;
    }
    if (startDate && deadline && new Date(deadline) < new Date(startDate)) {
      setError('Deadline cannot be earlier than start date.');
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        name: name.trim(),
        description: description.trim(),
        startDate: startDate || null,
        deadline: deadline || null,
        priority,
        status,
      };
      const res = isEdit
        ? await projectService.update(project._id, payload)
        : await projectService.create(payload);

      onSaved(res.project);
      onClose();
    } catch (err) {
      setError(err.message || 'Failed to save project.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={isEdit ? 'Edit Project' : 'Create New Project'}
      footer={
        <>
          <button type="button" className="btn btn-secondary" onClick={onClose} disabled={submitting}>
            Cancel
          </button>
          <button type="submit" form="project-form" className="btn btn-primary" disabled={submitting}>
            {submitting ? 'Saving...' : isEdit ? 'Save Changes' : 'Create Project'}
          </button>
        </>
      }
    >
      {error && <div className="alert alert-error">{error}</div>}
      <form id="project-form" onSubmit={handleSubmit}>
        <div className="form-group">
          <label className="form-label" htmlFor="proj-name">Project Name *</label>
          <input
            id="proj-name"
            className="form-input"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g., Website Redesign"
            required
          />
        </div>

        <div className="form-group">
          <label className="form-label" htmlFor="proj-desc">Description</label>
          <textarea
            id="proj-desc"
            className="form-textarea"
            rows={3}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Describe project goals and scope..."
          />
        </div>

        <div className="grid-2-form">
          <div className="form-group">
            <label className="form-label" htmlFor="proj-start">Start Date</label>
            <input
              id="proj-start"
              type="date"
              className="form-input"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
            />
          </div>
          <div className="form-group">
            <label className="form-label" htmlFor="proj-deadline">Deadline</label>
            <input
              id="proj-deadline"
              type="date"
              className="form-input"
              value={deadline}
              onChange={(e) => setDeadline(e.target.value)}
            />
          </div>
        </div>

        <div className="grid-2-form">
          <div className="form-group">
            <label className="form-label" htmlFor="proj-priority">Priority</label>
            <select
              id="proj-priority"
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
          <div className="form-group">
            <label className="form-label" htmlFor="proj-status">Status</label>
            <select
              id="proj-status"
              className="form-select"
              value={status}
              onChange={(e) => setStatus(e.target.value)}
            >
              <option value="Planning">Planning</option>
              <option value="Active">Active</option>
              <option value="On Hold">On Hold</option>
              <option value="Completed">Completed</option>
            </select>
          </div>
        </div>
      </form>
    </Modal>
  );
}
