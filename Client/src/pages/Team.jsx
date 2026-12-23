import { useEffect, useMemo, useState } from 'react';
import AppLayout from '../components/AppLayout';
import { projectService } from '../services/projectService';
import { taskService } from '../services/taskService';
import { Link } from '../utils/router';

export default function Team() {
  const [projects, setProjects] = useState([]);
  const [tasksByProject, setTasksByProject] = useState({});
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    async function loadTeamData() {
      setLoading(true);
      try {
        const res = await projectService.getAll();
        const projs = res.projects || [];
        if (!active) return;
        setProjects(projs);

        const taskResults = await Promise.all(
          projs.map((p) => taskService.getByProject(p._id).catch(() => ({ tasks: [] })))
        );

        if (!active) return;
        const map = {};
        projs.forEach((p, idx) => {
          map[p._id] = taskResults[idx]?.tasks || [];
        });
        setTasksByProject(map);
      } catch (err) {
        if (active) setError(err.message || 'Failed to load team members.');
      } finally {
        if (active) setLoading(false);
      }
    }
    loadTeamData();
    return () => {
      active = false;
    };
  }, []);

  const membersList = useMemo(() => {
    const memberMap = new Map();

    for (const p of projects) {
      const projTasks = tasksByProject[p._id] || [];
      for (const m of p.members || []) {
        const u = m.user;
        if (!u?._id) continue;

        if (!memberMap.has(u._id)) {
          memberMap.set(u._id, {
            user: u,
            projects: [],
            assignedCount: 0,
            completedCount: 0,
          });
        }

        const entry = memberMap.get(u._id);
        entry.projects.push({ id: p._id, name: p.name, role: m.role });

        const userTasks = projTasks.filter((t) => (t.assignedTo?._id || t.assignedTo) === u._id);
        entry.assignedCount += userTasks.length;
        entry.completedCount += userTasks.filter((t) => t.status === 'Completed').length;
      }
    }

    const q = search.trim().toLowerCase();
    return Array.from(memberMap.values()).filter(
      (m) =>
        !q ||
        m.user.name?.toLowerCase().includes(q) ||
        m.user.email?.toLowerCase().includes(q)
    );
  }, [projects, tasksByProject, search]);

  return (
    <AppLayout searchQuery={search} onSearchChange={setSearch}>
      <div className="page-header">
        <div>
          <h1 className="page-title">Team Members</h1>
          <p className="page-subtitle">Collaborators and task workload across your projects.</p>
        </div>
      </div>

      {error && <div className="alert alert-error">{error}</div>}

      {loading ? (
        <div className="card flex items-center gap-2 text-muted">
          <span className="spinner" /> Loading team members...
        </div>
      ) : membersList.length === 0 ? (
        <div className="card empty-state">
          <h3>No team members found</h3>
          <p>Create a project and add team members to collaborate.</p>
        </div>
      ) : (
        <div className="grid-3">
          {membersList.map(({ user: member, projects: memberProjects, assignedCount, completedCount }) => (
            <article key={member._id} className="card">
              <div className="flex items-center gap-3">
                <span className="avatar-circle">{member.name?.[0]?.toUpperCase() || 'U'}</span>
                <div>
                  <h3 style={{ fontSize: 'var(--text-base)' }}>{member.name}</h3>
                  <div className="text-xs text-muted">{member.email}</div>
                </div>
              </div>

              <div
                className="flex items-center justify-between text-xs"
                style={{
                  marginTop: 'var(--space-4)',
                  paddingTop: 'var(--space-3)',
                  borderTop: '1px solid var(--border-color)',
                }}
              >
                <span>Assigned Tasks: <strong>{assignedCount}</strong></span>
                <span>Completed: <strong>{completedCount}</strong></span>
              </div>

              <div className="flex gap-2" style={{ flexWrap: 'wrap', marginTop: 'var(--space-3)' }}>
                {memberProjects.map((mp) => (
                  <Link key={mp.id} to={`/projects/${mp.id}`} className="badge badge-neutral">
                    {mp.name} ({mp.role})
                  </Link>
                ))}
              </div>
            </article>
          ))}
        </div>
      )}
    </AppLayout>
  );
}
