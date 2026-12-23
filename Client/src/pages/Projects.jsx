import { useEffect, useState, useCallback } from 'react';
import AppLayout from '../components/AppLayout';
import ProjectCard from '../components/ProjectCard';
import ProjectFormModal from '../components/ProjectFormModal';
import { projectService } from '../services/projectService';

export default function Projects() {
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [priorityFilter, setPriorityFilter] = useState('All');
  const [sortBy, setSortBy] = useState('updatedAt');
  const [modalOpen, setModalOpen] = useState(false);

  const loadProjects = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await projectService.getAll({
        search,
        status: statusFilter,
        priority: priorityFilter,
        sortBy,
      });
      setProjects(res.projects || []);
    } catch (err) {
      setError(err.message || 'Failed to load projects.');
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter, priorityFilter, sortBy]);

  useEffect(() => {
    loadProjects();
  }, [loadProjects]);

  return (
    <AppLayout searchQuery={search} onSearchChange={setSearch}>
      <div className="page-header">
        <div>
          <h1 className="page-title">My Projects</h1>
          <p className="page-subtitle">Create, organize, and track your team projects.</p>
        </div>
        <button type="button" className="btn btn-primary" onClick={() => setModalOpen(true)}>
          + Create Project
        </button>
      </div>

      {error && <div className="alert alert-error">{error}</div>}

      <div className="card filter-bar" style={{ marginBottom: 'var(--space-6)' }}>
        <div className="filter-group">
          <input
            type="search"
            className="form-input"
            placeholder="Filter projects..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <select
            className="form-select"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <option value="All">All Statuses</option>
            <option value="Planning">Planning</option>
            <option value="Active">Active</option>
            <option value="On Hold">On Hold</option>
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
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value)}
          >
            <option value="updatedAt">Sort: Recently Updated</option>
            <option value="deadline">Sort: Deadline</option>
            <option value="priority">Sort: Priority</option>
            <option value="status">Sort: Status</option>
          </select>
        </div>
      </div>

      {loading ? (
        <div className="card flex items-center gap-2 text-muted">
          <span className="spinner" /> Loading projects...
        </div>
      ) : projects.length === 0 ? (
        <div className="card empty-state">
          <h3>No projects found</h3>
          <p style={{ marginBottom: 'var(--space-4)' }}>
            Create your first project or adjust your filters.
          </p>
          <button type="button" className="btn btn-primary btn-sm" onClick={() => setModalOpen(true)}>
            + Create Project
          </button>
        </div>
      ) : (
        <div className="projects-grid">
          {projects.map((project) => (
            <ProjectCard key={project._id} project={project} />
          ))}
        </div>
      )}

      <ProjectFormModal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        onSaved={(newProj) => setProjects((prev) => [newProj, ...prev])}
      />
    </AppLayout>
  );
}
