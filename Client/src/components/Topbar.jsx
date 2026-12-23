import { useEffect, useRef, useState } from 'react';
import { useSocket } from '../context/SocketContext';
import { useNavigate } from '../utils/router';
import NotificationDropdown from './NotificationDropdown';

export default function Topbar({
  user,
  searchQuery = '',
  onSearchChange,
  onToggleSidebar,
  onSelectNav,
  onLogout,
}) {
  const navigate = useNavigate();
  const { unreadCount } = useSocket();
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [localSearch, setLocalSearch] = useState(searchQuery);
  const menuRef = useRef(null);
  const notifRef = useRef(null);

  useEffect(() => {
    setLocalSearch(searchQuery);
  }, [searchQuery]);

  useEffect(() => {
    const handleOutsideClick = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) {
        setDropdownOpen(false);
      }
      if (notifRef.current && !notifRef.current.contains(e.target)) {
        setNotifOpen(false);
      }
    };
    document.addEventListener('click', handleOutsideClick);
    return () => document.removeEventListener('click', handleOutsideClick);
  }, []);

  const initials = (user?.name || 'U')
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join('');

  const handleSearchInput = (e) => {
    const val = e.target.value;
    setLocalSearch(val);
    if (onSearchChange) {
      onSearchChange(val);
    }
  };

  const handleSearchKeyDown = (e) => {
    if (e.key === 'Enter' && !onSearchChange && localSearch.trim()) {
      navigate(`/projects?search=${encodeURIComponent(localSearch.trim())}`);
    }
  };

  return (
    <header className="topbar">
      <div className="topbar-left">
        <button
          type="button"
          className="mobile-menu-btn"
          aria-label="Toggle navigation"
          onClick={onToggleSidebar}
        >
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <line x1="3" y1="12" x2="21" y2="12" />
            <line x1="3" y1="6" x2="21" y2="6" />
            <line x1="3" y1="18" x2="21" y2="18" />
          </svg>
        </button>

        <div className="search-box">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <circle cx="11" cy="11" r="8" />
            <line x1="21" y1="21" x2="16.65" y2="16.65" />
          </svg>
          <input
            type="search"
            className="search-input"
            placeholder="Search projects or tasks..."
            aria-label="Search projects or tasks"
            value={localSearch}
            onChange={handleSearchInput}
            onKeyDown={handleSearchKeyDown}
          />
        </div>
      </div>

      <div className="topbar-right">
        <div className="profile-menu" ref={notifRef}>
          <button
            type="button"
            className="icon-btn"
            aria-label="Notifications"
            onClick={() => {
              setNotifOpen((prev) => !prev);
              setDropdownOpen(false);
            }}
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
              <path d="M13.73 21a2 2 0 0 1-3.46 0" />
            </svg>
            <span className="notif-badge">{unreadCount}</span>
          </button>
          <NotificationDropdown isOpen={notifOpen} onClose={() => setNotifOpen(false)} />
        </div>

        <div className="profile-menu" ref={menuRef}>
          <button
            type="button"
            className="profile-trigger"
            aria-expanded={dropdownOpen}
            onClick={() => {
              setDropdownOpen((prev) => !prev);
              setNotifOpen(false);
            }}
          >
            <span
              className="avatar-circle"
              style={{ width: '34px', height: '34px', fontSize: '0.75rem' }}
            >
              {initials || 'U'}
            </span>
            <div className="profile-meta">
              <div className="profile-name">{user?.name || 'User'}</div>
              <div className="profile-email">{user?.email || ''}</div>
            </div>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <polyline points="6 9 12 15 18 9" />
            </svg>
          </button>

          {dropdownOpen && (
            <div className="profile-dropdown" role="menu">
              <div className="dropdown-header">
                <div className="profile-name">{user?.name || 'User'}</div>
                <div className="profile-email">{user?.email || ''}</div>
              </div>
              <button
                type="button"
                className="dropdown-item"
                onClick={() => {
                  setDropdownOpen(false);
                  onSelectNav('settings');
                }}
              >
                Settings
              </button>
              <button
                type="button"
                className="dropdown-item nav-item-danger"
                onClick={() => {
                  setDropdownOpen(false);
                  onLogout();
                }}
              >
                Logout
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
