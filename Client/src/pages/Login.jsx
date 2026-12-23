import { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { Link, useNavigate } from '../utils/router';

const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [fieldErrors, setFieldErrors] = useState({ email: '', password: '' });
  const [alert, setAlert] = useState({ message: '', type: '' });
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setAlert({ message: '', type: '' });

    const errors = { email: '', password: '' };
    const trimmedEmail = email.trim();

    if (!trimmedEmail) {
      errors.email = 'Email address is required';
    } else if (!emailRegex.test(trimmedEmail)) {
      errors.email = 'Enter a valid email address';
    }

    if (!password) {
      errors.password = 'Password is required';
    }

    setFieldErrors(errors);
    if (errors.email || errors.password) return;

    setSubmitting(true);
    try {
      await login(trimmedEmail, password);
      setAlert({ message: 'Login successful! Redirecting to dashboard...', type: 'success' });
      navigate('/dashboard', { replace: true });
    } catch (error) {
      setAlert({ message: error.message || 'Unable to sign in. Please try again.', type: 'error' });
      setSubmitting(false);
    }
  };

  return (
    <>
      <header className="navbar">
        <div className="container navbar-inner">
          <Link to="/login" className="brand">
            <span className="brand-icon">TF</span>
            <span>TaskFlow</span>
          </Link>
          <div className="flex items-center gap-3">
            <Link to="/register" className="btn btn-primary btn-sm">
              Create Account
            </Link>
          </div>
        </div>
      </header>

      <main className="auth-page">
        <section className="auth-card">
          <div className="auth-header">
            <h1>Welcome back</h1>
            <p>Sign in to your TaskFlow workspace</p>
          </div>

          {alert.message && (
            <div
              className={`alert ${alert.type === 'success' ? 'alert-success' : 'alert-error'}`}
              role="alert"
            >
              {alert.message}
            </div>
          )}

          <form onSubmit={handleSubmit} noValidate>
            <div className="form-group">
              <label htmlFor="email" className="form-label">
                Email Address
              </label>
              <input
                type="email"
                id="email"
                className="form-input"
                placeholder="you@example.com"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
              <span className="form-error">{fieldErrors.email}</span>
            </div>

            <div className="form-group">
              <label htmlFor="password" className="form-label">
                Password
              </label>
              <div className="password-wrapper">
                <input
                  type={showPassword ? 'text' : 'password'}
                  id="password"
                  className="form-input"
                  placeholder="Enter your password"
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                />
                <button
                  type="button"
                  className="password-toggle"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? 'Hide' : 'Show'}
                </button>
              </div>
              <span className="form-error">{fieldErrors.password}</span>
            </div>

            <button type="submit" className="btn btn-primary btn-block" disabled={submitting}>
              {submitting ? (
                <>
                  <span className="spinner" style={{ width: '16px', height: '16px', borderWidth: '2px' }} />
                  Signing in...
                </>
              ) : (
                'Sign In'
              )}
            </button>
          </form>

          <div className="auth-footer">
            Don&apos;t have an account? <Link to="/register">Create one</Link>
          </div>
        </section>
      </main>
    </>
  );
}
