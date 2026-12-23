export default function TaskCard({ task, onOpen, onDragStart }) {
  const isOverdue =
    task.status !== 'Completed' && task.deadline && new Date(task.deadline) < new Date();

  const priorityClass =
    task.priority === 'Urgent' || task.priority === 'High'
      ? 'badge-danger'
      : task.priority === 'Medium'
      ? 'badge-warning'
      : 'badge-neutral';

  return (
    <article
      className="kanban-card"
      draggable
      onDragStart={(e) => onDragStart(e, task)}
      onClick={() => onOpen(task)}
    >
      <div className="flex items-center justify-between gap-2">
        <span className={`badge ${priorityClass}`}>{task.priority}</span>
        {isOverdue && <span className="badge badge-danger">Overdue</span>}
      </div>

      <h4 className="kanban-card-title">{task.title}</h4>

      {task.description && (
        <p className="kanban-card-desc">{task.description}</p>
      )}

      <div className="kanban-card-footer">
        <div className="flex items-center gap-2">
          {task.assignedTo ? (
            <>
              <span
                className="avatar-circle"
                style={{ width: '24px', height: '24px', fontSize: '0.65rem' }}
              >
                {task.assignedTo.name?.[0]?.toUpperCase() || 'U'}
              </span>
              <span className="text-xs text-muted">{task.assignedTo.name}</span>
            </>
          ) : (
            <span className="text-xs text-muted">Unassigned</span>
          )}
        </div>

        {task.deadline && (
          <span className={`text-xs ${isOverdue ? 'text-danger' : 'text-muted'}`}>
            {new Date(task.deadline).toLocaleDateString()}
          </span>
        )}
      </div>
    </article>
  );
}
