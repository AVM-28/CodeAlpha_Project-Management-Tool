import { useEffect, useState } from 'react';
import { commentService } from '../services/commentService';
import { useAuth } from '../context/AuthContext';
import { useSocket } from '../context/SocketContext';

export default function CommentSection({ taskId, isAdminOrOwner = false }) {
  const { user } = useAuth();
  const { socket } = useSocket();

  const [comments, setComments] = useState([]);
  const [content, setContent] = useState('');
  const [editingId, setEditingId] = useState(null);
  const [editingText, setEditingText] = useState('');
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    async function loadComments() {
      setLoading(true);
      setError('');
      try {
        const res = await commentService.getByTask(taskId);
        if (active) setComments(res.comments || []);
      } catch (err) {
        if (active) setError(err.message || 'Failed to load comments');
      } finally {
        if (active) setLoading(false);
      }
    }
    if (taskId) loadComments();
    return () => {
      active = false;
    };
  }, [taskId]);

  // Real-time Socket.IO comment listeners
  useEffect(() => {
    if (!socket || !taskId) return;

    const onAdded = (comment) => {
      if (comment.task === taskId) {
        setComments((prev) =>
          prev.some((c) => c._id === comment._id) ? prev : [...prev, comment]
        );
      }
    };

    const onUpdated = (comment) => {
      if (comment.task === taskId) {
        setComments((prev) => prev.map((c) => (c._id === comment._id ? comment : c)));
      }
    };

    const onDeleted = ({ commentId, taskId: tid }) => {
      if (tid === taskId) {
        setComments((prev) => prev.filter((c) => c._id !== commentId));
      }
    };

    socket.on('comment:added', onAdded);
    socket.on('comment:updated', onUpdated);
    socket.on('comment:deleted', onDeleted);

    return () => {
      socket.off('comment:added', onAdded);
      socket.off('comment:updated', onUpdated);
      socket.off('comment:deleted', onDeleted);
    };
  }, [socket, taskId]);

  const handleAdd = async (e) => {
    e.preventDefault();
    if (!content.trim()) return;
    setSubmitting(true);
    setError('');
    try {
      const res = await commentService.add(taskId, content.trim());
      setComments((prev) =>
        prev.some((c) => c._id === res.comment._id) ? prev : [...prev, res.comment]
      );
      setContent('');
    } catch (err) {
      setError(err.message || 'Failed to add comment');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSaveEdit = async (commentId) => {
    if (!editingText.trim()) return;
    try {
      const res = await commentService.update(commentId, editingText.trim());
      setComments((prev) => prev.map((c) => (c._id === commentId ? res.comment : c)));
      setEditingId(null);
      setEditingText('');
    } catch (err) {
      setError(err.message || 'Failed to update comment');
    }
  };

  const handleDelete = async (commentId) => {
    try {
      await commentService.remove(commentId);
      setComments((prev) => prev.filter((c) => c._id !== commentId));
    } catch (err) {
      setError(err.message || 'Failed to delete comment');
    }
  };

  const currentUserId = user?.id || user?._id;

  return (
    <div style={{ marginTop: 'var(--space-5)', paddingTop: 'var(--space-4)', borderTop: '1px solid var(--border-color)' }}>
      <h3 style={{ fontSize: 'var(--text-base)', marginBottom: 'var(--space-3)' }}>
        Discussion ({comments.length})
      </h3>

      {error && <div className="alert alert-error">{error}</div>}

      {loading ? (
        <div className="flex items-center gap-2 text-muted">
          <span className="spinner" /> Loading comments...
        </div>
      ) : comments.length === 0 ? (
        <p className="text-muted text-sm" style={{ marginBottom: 'var(--space-4)' }}>
          No comments yet. Start the discussion below.
        </p>
      ) : (
        <div className="comment-list">
          {comments.map((c) => {
            const isAuthor = (c.author?._id || c.author) === currentUserId;
            return (
              <div key={c._id} className="comment-item">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="avatar-circle" style={{ width: '26px', height: '26px', fontSize: '0.7rem' }}>
                      {(c.author?.name || 'U')[0].toUpperCase()}
                    </span>
                    <strong className="text-sm">{c.author?.name || 'User'}</strong>
                    <span className="text-xs text-muted">
                      {new Date(c.createdAt).toLocaleString()}
                      {c.edited ? ' (edited)' : ''}
                    </span>
                  </div>
                  {(isAuthor || isAdminOrOwner) && (
                    <div className="flex items-center gap-2">
                      {isAuthor && (
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm"
                          onClick={() => {
                            setEditingId(c._id);
                            setEditingText(c.content);
                          }}
                        >
                          Edit
                        </button>
                      )}
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        style={{ color: 'var(--color-danger)' }}
                        onClick={() => handleDelete(c._id)}
                      >
                        Delete
                      </button>
                    </div>
                  )}
                </div>

                {editingId === c._id ? (
                  <div style={{ marginTop: 'var(--space-2)' }}>
                    <textarea
                      className="form-textarea"
                      rows={2}
                      value={editingText}
                      onChange={(e) => setEditingText(e.target.value)}
                    />
                    <div className="flex gap-2" style={{ marginTop: 'var(--space-2)' }}>
                      <button
                        type="button"
                        className="btn btn-primary btn-sm"
                        onClick={() => handleSaveEdit(c._id)}
                      >
                        Save
                      </button>
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={() => setEditingId(null)}
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                ) : (
                  <p className="text-sm" style={{ marginTop: 'var(--space-2)', whiteSpace: 'pre-wrap' }}>
                    {c.content}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      )}

      <form onSubmit={handleAdd} style={{ marginTop: 'var(--space-4)' }}>
        <div className="form-group" style={{ marginBottom: 'var(--space-2)' }}>
          <textarea
            className="form-textarea"
            rows={2}
            placeholder="Write a comment..."
            value={content}
            onChange={(e) => setContent(e.target.value)}
            required
          />
        </div>
        <button type="submit" className="btn btn-primary btn-sm" disabled={submitting}>
          {submitting ? 'Posting...' : 'Post Comment'}
        </button>
      </form>
    </div>
  );
}
