import { useNavigate } from '../utils/router';
import { notificationService } from '../services/notificationService';
import { useSocket } from '../context/SocketContext';

export default function NotificationDropdown({ isOpen, onClose }) {
  const navigate = useNavigate();
  const { notifications, unreadCount, setNotifications, setUnreadCount } = useSocket();

  if (!isOpen) return null;

  const handleMarkRead = async (notif) => {
    try {
      if (!notif.isRead) {
        await notificationService.markAsRead(notif._id);
        setNotifications((prev) =>
          prev.map((n) => (n._id === notif._id ? { ...n, isRead: true } : n))
        );
        setUnreadCount((prev) => Math.max(0, prev - 1));
      }
      onClose();
      if (notif.project) {
        navigate(`/projects/${notif.project}`);
      } else {
        navigate('/notifications');
      }
    } catch {
      // ignore
    }
  };

  const handleMarkAll = async () => {
    try {
      await notificationService.markAllAsRead();
      setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
      setUnreadCount(0);
    } catch {
      // ignore
    }
  };

  return (
    <div
      className="profile-dropdown"
      style={{ width: '320px', maxHeight: '400px', overflowY: 'auto' }}
      role="menu"
    >
      <div className="dropdown-header flex items-center justify-between">
        <span className="profile-name">Notifications ({unreadCount})</span>
        {unreadCount > 0 && (
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            style={{ padding: '0.2rem 0.5rem' }}
            onClick={handleMarkAll}
          >
            Mark all read
          </button>
        )}
      </div>

      {notifications.length === 0 ? (
        <div className="empty-state" style={{ padding: 'var(--space-5)' }}>
          <p className="text-xs text-muted">No notifications yet.</p>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
          {notifications.slice(0, 8).map((n) => (
            <button
              key={n._id}
              type="button"
              className="dropdown-item"
              style={{
                flexDirection: 'column',
                alignItems: 'flex-start',
                gap: '2px',
                backgroundColor: n.isRead ? 'transparent' : 'var(--color-primary-light)',
              }}
              onClick={() => handleMarkRead(n)}
            >
              <span style={{ fontSize: 'var(--text-xs)', color: 'var(--text-primary)' }}>
                {n.message}
              </span>
              <span className="text-xs text-muted">
                {new Date(n.createdAt).toLocaleString()}
              </span>
            </button>
          ))}
        </div>
      )}

      <div style={{ borderTop: '1px solid var(--border-color)', marginTop: '6px', paddingTop: '6px' }}>
        <button
          type="button"
          className="dropdown-item"
          style={{ justifyContent: 'center', fontWeight: 600, color: 'var(--color-primary)' }}
          onClick={() => {
            onClose();
            navigate('/notifications');
          }}
        >
          View all notifications
        </button>
      </div>
    </div>
  );
}
