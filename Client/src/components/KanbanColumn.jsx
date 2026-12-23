import { useState } from 'react';
import TaskCard from './TaskCard';

export default function KanbanColumn({
  status,
  tasks,
  onDropTask,
  onOpenTask,
  onAddTask,
  onDragStartTask,
}) {
  const [dragOver, setDragOver] = useState(false);

  const handleDragOver = (e) => {
    e.preventDefault();
    setDragOver(true);
  };

  const handleDragLeave = () => {
    setDragOver(false);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setDragOver(false);
    const taskId = e.dataTransfer.getData('text/plain');
    if (taskId) {
      onDropTask(taskId, status);
    }
  };

  const dotColor =
    status === 'Completed'
      ? 'var(--color-success)'
      : status === 'Review'
      ? 'var(--color-warning)'
      : status === 'In Progress'
      ? 'var(--color-info)'
      : 'var(--text-muted)';

  return (
    <div
      className={`kanban-column${dragOver ? ' drag-over' : ''}`}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
    >
      <div className="kanban-column-header">
        <div className="flex items-center gap-2">
          <span className="status-dot" style={{ color: dotColor }} />
          <h3>{status}</h3>
          <span className="badge badge-neutral">{tasks.length}</span>
        </div>
        <button
          type="button"
          className="btn btn-ghost btn-sm"
          onClick={() => onAddTask(status)}
          title={`Add task to ${status}`}
        >
          +
        </button>
      </div>

      <div className="kanban-column-body">
        {tasks.length === 0 ? (
          <div className="kanban-empty">Drop tasks here</div>
        ) : (
          tasks.map((task) => (
            <TaskCard
              key={task._id}
              task={task}
              onOpen={onOpenTask}
              onDragStart={onDragStartTask}
            />
          ))
        )}
      </div>
    </div>
  );
}
