import { useState } from 'react';
import AppLayout from '../components/AppLayout';
import { useAuth } from '../context/AuthContext';
import { userService } from '../services/userService';

export default function Settings() {
  const { user, updateUserState } = useAuth();

  const [name, setName] = useState(user?.name || '');
  const [profileMsg, setProfileMsg] = useState({ text: '', type: '' });
  const [savingProfile, setSavingProfile] = useState(false);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [passMsg, setPassMsg] = useState({ text: '', type: '' });
  const [savingPass, setSavingPass] = useState(false);

  const handleProfileSubmit = async (e) => {
    e.preventDefault();
    setProfileMsg({ text: '', type: '' });
    if (name.trim().length < 2) {
      setProfileMsg({ text: 'Name must be at least 2 characters.', type: 'error' });
      return;
    }

    setSavingProfile(true);
    try {
      const res = await userService.updateProfile({ name: name.trim() });
      updateUserState(res.user);
      setProfileMsg({ text: 'Profile updated successfully.', type: 'success' });
    } catch (err) {
      setProfileMsg({ text: err.message || 'Failed to update profile.', type: 'error' });
    } finally {
      setSavingProfile(false);
    }
  };

  const handlePasswordSubmit = async (e) => {
    e.preventDefault();
    setPassMsg({ text: '', type: '' });
    if (newPassword.length < 8) {
      setPassMsg({ text: 'New password must be at least 8 characters.', type: 'error' });
      return;
    }
    if (newPassword !== confirmNewPassword) {
      setPassMsg({ text: 'New passwords do not match.', type: 'error' });
      return;
    }

    setSavingPass(true);
    try {
      await userService.changePassword({ currentPassword, newPassword, confirmNewPassword });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmNewPassword('');
      setPassMsg({ text: 'Password changed successfully.', type: 'success' });
    } catch (err) {
      setPassMsg({ text: err.message || 'Failed to change password.', type: 'error' });
    } finally {
      setSavingPass(false);
    }
  };

  return (
    <AppLayout>
      <div className="page-header">
        <div>
          <h1 className="page-title">Settings</h1>
          <p className="page-subtitle">Manage your profile information and account security.</p>
        </div>
      </div>

      <div className="dashboard-grid">
        <section className="card">
          <h2 className="section-title" style={{ marginBottom: 'var(--space-4)' }}>Profile Information</h2>
          {profileMsg.text && (
            <div className={`alert ${profileMsg.type === 'success' ? 'alert-success' : 'alert-error'}`}>
              {profileMsg.text}
            </div>
          )}
          <form onSubmit={handleProfileSubmit}>
            <div className="form-group">
              <label className="form-label" htmlFor="set-name">Full Name</label>
              <input
                id="set-name"
                className="form-input"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
            </div>
            <div className="form-group">
              <label className="form-label" htmlFor="set-email">Email Address</label>
              <input
                id="set-email"
                className="form-input"
                value={user?.email || ''}
                disabled
              />
            </div>
            <button type="submit" className="btn btn-primary" disabled={savingProfile}>
              {savingProfile ? 'Saving...' : 'Save Profile'}
            </button>
          </form>
        </section>

        <section className="card">
          <h2 className="section-title" style={{ marginBottom: 'var(--space-4)' }}>Change Password</h2>
          {passMsg.text && (
            <div className={`alert ${passMsg.type === 'success' ? 'alert-success' : 'alert-error'}`}>
              {passMsg.text}
            </div>
          )}
          <form onSubmit={handlePasswordSubmit}>
            <div className="form-group">
              <label className="form-label" htmlFor="cur-pass">Current Password</label>
              <input
                id="cur-pass"
                type="password"
                className="form-input"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                required
              />
            </div>
            <div className="form-group">
              <label className="form-label" htmlFor="new-pass">New Password</label>
              <input
                id="new-pass"
                type="password"
                className="form-input"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                required
              />
            </div>
            <div className="form-group">
              <label className="form-label" htmlFor="conf-pass">Confirm New Password</label>
              <input
                id="conf-pass"
                type="password"
                className="form-input"
                value={confirmNewPassword}
                onChange={(e) => setConfirmNewPassword(e.target.value)}
                required
              />
            </div>
            <button type="submit" className="btn btn-primary" disabled={savingPass}>
              {savingPass ? 'Updating...' : 'Update Password'}
            </button>
          </form>
        </section>
      </div>
    </AppLayout>
  );
}
