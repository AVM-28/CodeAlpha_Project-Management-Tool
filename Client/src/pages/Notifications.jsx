import { useEffect, useState } from 'react';
import AppLayout from '../components/AppLayout';
import { notificationService } from '../services/notificationService';
import { useSocket } from '../context/SocketContext';
import { useNavigate } from '../utils/router';

export default function Notifications() {
  const navigate = useNavigate();
  const { notifications, unreadCount, setNotifications, setUnreadCount, refreshNotifications } =
    useSocket();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    setLoading(true);
    refreshNotifications().finally(() => setLoading(false));
  }, [refreshNotifications]);

  const handleMarkRead = async (notif) => {
    try {
      if (!notif.isRead) {
        await notificationService.markAsRead(notif._id);
        setNotifications((prev) =>
          prev.map((n) => (n._id === notif._id ? { ...n, isRead: true } : n))
        );
        setUnreadCount((prev) => Math.max(0, prev - 1));
      }
      if (notif.project) {
        navigate(`/projects/${notif.project}`);
      }
    } catch (err) {
      setError(err.message || 'Failed to update notification.');
    }
  };

  const handleMarkAll = async () => {
    try {
      await notificationService.markAllAsRead();
      setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
      setUnreadCount(0);
    } catch (err) {
      setError(err.message || 'Failed to mark all as read.');
    }
  };

  const handleDelete = async (e, id, wasUnread) => {
    e.stopPropagation();
    try {
      await notificationService.remove(id);
      setNotifications((prev) => prev.filter((n) => n._id !== id));
      if (wasUnread) {
        setUnreadCount((prev) => Math.max(0, prev - 1));
      }
    } catch (err) {
      setError(err.message || 'Failed to delete notification.');
    }
  };

  return (
    <AppLayout>
      <div className="page-header">
        <div>
          <h1 className="page-title">Notifications</h1>
          <p className="page-subtitle">Stay updated on task assignments, comments, and deadlines.</p>
        </div>
        {unreadCount > 0 && (
          <button type="button" className="btn btn-secondary btn-sm" onClick={handleMarkAll}>
            Mark all as read ({unreadCount})
          </button>
        )}
      </div>

      {error && <div className="alert alert-error">{error}</div>}

      {loading && notifications.length === 0 ? (
        <div className="card flex items-center gap-2 text-muted">
          <span className="spinner" /> Loading notifications...
        </div>
      ) : notifications.length === 0 ? (
        <div className="card empty-state">
          <h3>You&apos;re all caught up</h3>
          <p>No notifications yet.</p>
        </div>
      ) : (
        <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
          {notifications.map((n) => (
            <div
              key={n._id}
              className="notif-row"
              style={{
                backgroundColor: n.isRead ? 'var(--bg-surface)' : 'var(--color-primary-light)',
              }}
              onClick={() => handleMarkRead(n)}
            >
              <div>
                <div className="flex items-center gap-2">
                  {!n.isRead && <span className="status-dot" style={{ color: 'var(--color-primary)' }} />}
                  <strong className="text-sm">{n.message}</strong>
                </div>
                <div className="text-xs text-muted" style={{ marginTop: '4px' }}>
                  {n.type.replace(/_/g, ' ')} · {new Date(n.createdAt).toLocaleString()}
                </div>
              </div>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                style={{ color: 'var(--color-danger)' }}
                onClick={(e) => handleDelete(e, n._id, !n.isRead)}
              >
                Delete
              </button>
            </div>
          ))}
        </div>
      )}
    </AppLayout>
  );
}
