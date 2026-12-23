import { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { authService } from '../services/authService';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => authService.getStoredUser());
  const [token, setToken] = useState(() => authService.getToken());
  const [loading, setLoading] = useState(Boolean(authService.getToken()));

  useEffect(() => {
    let active = true;

    async function verifySession() {
      const existingToken = authService.getToken();
      if (!existingToken) {
        if (active) setLoading(false);
        return;
      }

      try {
        const res = await authService.getMe();
        if (active && res.success && res.user) {
          authService.saveSession(existingToken, res.user);
          setUser(res.user);
          setToken(existingToken);
        } else if (active) {
          authService.clearSession();
          setUser(null);
          setToken(null);
        }
      } catch {
        if (active) {
          authService.clearSession();
          setUser(null);
          setToken(null);
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    verifySession();
    return () => {
      active = false;
    };
  }, []);

  const login = useCallback(async (email, password) => {
    const res = await authService.login({ email, password });
    setToken(res.token);
    setUser(res.user);
    return res;
  }, []);

  const register = useCallback(async (name, email, password, confirmPassword) => {
    const res = await authService.register({ name, email, password, confirmPassword });
    setToken(res.token);
    setUser(res.user);
    return res;
  }, []);

  const logout = useCallback(() => {
    authService.clearSession();
    setToken(null);
    setUser(null);
  }, []);

  const updateUserState = useCallback(
    (updatedUser) => {
      if (token && updatedUser) {
        authService.saveSession(token, updatedUser);
        setUser(updatedUser);
      }
    },
    [token]
  );

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        loading,
        isAuthenticated: Boolean(token && user),
        login,
        register,
        logout,
        updateUserState,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return ctx;
}
