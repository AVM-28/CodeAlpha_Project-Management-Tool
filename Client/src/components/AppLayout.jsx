import { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { useLocation, useNavigate } from '../utils/router';
import Sidebar from './Sidebar';
import Topbar from './Topbar';

export default function AppLayout({ children, searchQuery = '', onSearchChange }) {
  const { user, logout } = useAuth();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const activeNav = pathname.startsWith('/projects')
    ? 'projects'
    : pathname.startsWith('/tasks')
    ? 'tasks'
    : pathname.startsWith('/team')
    ? 'team'
    : pathname.startsWith('/notifications')
    ? 'notifications'
    : pathname.startsWith('/settings')
    ? 'settings'
    : 'dashboard';

  const handleSelectNav = (key) => {
    const routeMap = {
      dashboard: '/dashboard',
      projects: '/projects',
      tasks: '/tasks',
      team: '/team',
      notifications: '/notifications',
      settings: '/settings',
    };
    navigate(routeMap[key] || '/dashboard');
  };

  const handleLogout = () => {
    logout();
    navigate('/login', { replace: true });
  };

  return (
    <div className="app-shell">
      <Sidebar
        activeNav={activeNav}
        onSelectNav={handleSelectNav}
        onLogout={handleLogout}
        isOpen={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
      />

      <div className="main-wrapper">
        <Topbar
          user={user}
          searchQuery={searchQuery}
          onSearchChange={onSearchChange}
          onToggleSidebar={() => setSidebarOpen((prev) => !prev)}
          onSelectNav={handleSelectNav}
          onLogout={handleLogout}
        />

        <main className="dashboard-content">{children}</main>
      </div>
    </div>
  );
}
