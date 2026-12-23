import { api, TOKEN_KEY, USER_KEY } from './api';

export const authService = {
  getToken() {
    return localStorage.getItem(TOKEN_KEY);
  },

  getStoredUser() {
    try {
      const raw = localStorage.getItem(USER_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  },

  saveSession(token, user) {
    localStorage.setItem(TOKEN_KEY, token);
    localStorage.setItem(USER_KEY, JSON.stringify(user));
  },

  clearSession() {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
  },

  async login(credentials) {
    const res = await api.post('/auth/login', credentials);
    if (res.token && res.user) {
      this.saveSession(res.token, res.user);
    }
    return res;
  },

  async register(payload) {
    const res = await api.post('/auth/register', payload);
    if (res.token && res.user) {
      this.saveSession(res.token, res.user);
    }
    return res;
  },

  async getMe() {
    return api.get('/auth/me');
  },
};
