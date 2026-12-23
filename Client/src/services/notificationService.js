import { api } from './api';

export const notificationService = {
  getAll() {
    return api.get('/notifications');
  },
  markAsRead(id) {
    return api.patch(`/notifications/${id}/read`, {});
  },
  markAllAsRead() {
    return api.patch('/notifications/read-all', {});
  },
  remove(id) {
    return api.delete(`/notifications/${id}`);
  },
};
