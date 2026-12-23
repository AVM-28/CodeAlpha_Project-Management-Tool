import { api } from './api';

export const userService = {
  getUsers(search = '') {
    const query = search ? `?search=${encodeURIComponent(search)}` : '';
    return api.get(`/users${query}`);
  },
  updateProfile(data) {
    return api.put('/users/profile', data);
  },
  changePassword(data) {
    return api.put('/users/password', data);
  },
};
