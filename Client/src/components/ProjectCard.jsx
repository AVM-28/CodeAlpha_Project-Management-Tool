import { Link } from '../utils/router';

export default function ProjectCard({ project }) {
  const progress = Math.min(100, Math.max(0, project.progress ?? 0));

  const statusBadge =
    project.status === 'Completed'
      ? 'badge-success'
      : project.status === 'On Hold'
      ? 'badge-warning'
      : project.status === 'Planning'
      ? 'badge-neutral'
      : 'badge-info';

  return (
    <Link to={`/projects/${project._id}`} className="project-card" style={{ display: 'block', color: 'inherit' }}>
      <div className="flex items-center justify-between gap-2">
        <h3 style={{ fontSize: 'var(--text-base)' }}>{project.name}</h3>
        <span className={`badge ${statusBadge}`}>{project.status || 'Active'}</span>
      </div>
      <p className="text-muted" style={{ marginTop: 'var(--space-2)' }}>
        {project.description || 'No description provided.'}
      </p>
      <div
        className="flex items-center justify-between text-xs text-muted"
        style={{ marginTop: 'var(--space-3)' }}
      >
        <span>{project.memberCount ?? (project.members?.length || 1)} members</span>
        <span>
          {progress}% · Due: {project.deadline ? new Date(project.deadline).toLocaleDateString() : '—'}
        </span>
      </div>
      <div className="progress-bar">
        <div className="progress-fill" style={{ width: `${progress}%` }} />
      </div>
    </Link>
  );
}
