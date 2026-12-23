import { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { useAuth } from './AuthContext';
import { notificationService } from '../services/notificationService';

const SocketContext = createContext(null);

export function SocketProvider({ children }) {
  const { token, isAuthenticated } = useAuth();
  const [socket, setSocket] = useState(null);
  const [unreadCount, setUnreadCount] = useState(0);
  const [notifications, setNotifications] = useState([]);

  const refreshNotifications = useCallback(async () => {
    if (!isAuthenticated) return;
    try {
      const res = await notificationService.getAll();
      setNotifications(res.notifications || []);
      setUnreadCount(res.unreadCount ?? 0);
    } catch {
      // Ignore silent background errors
    }
  }, [isAuthenticated]);

  useEffect(() => {
    if (!isAuthenticated || !token) {
      setSocket((prev) => {
        if (prev) prev.disconnect();
        return null;
      });
      setNotifications([]);
      setUnreadCount(0);
      return;
    }

    refreshNotifications();

    if (typeof window.io !== 'function') return;

    const s = window.io({
      auth: { token },
      reconnectionAttempts: 5,
      reconnectionDelay: 1500,
    });

    s.on('notification:new', (notif) => {
      setNotifications((prev) => [notif, ...prev]);
      setUnreadCount((prev) => prev + 1);
    });

    setSocket(s);

    return () => {
      s.off('notification:new');
      s.disconnect();
      setSocket(null);
    };
  }, [isAuthenticated, token, refreshNotifications]);

  return (
    <SocketContext.Provider
      value={{
        socket,
        unreadCount,
        notifications,
        setNotifications,
        setUnreadCount,
        refreshNotifications,
      }}
    >
      {children}
    </SocketContext.Provider>
  );
}

export function useSocket() {
  return useContext(SocketContext);
}
