import { api } from './api';

export const taskService = {
  getMyTasks(params = {}) {
    const qs = new URLSearchParams();
    if (params.status && params.status !== 'All') qs.set('status', params.status);
    if (params.priority && params.priority !== 'All') qs.set('priority', params.priority);
    if (params.search) qs.set('search', params.search);
    if (params.filter) qs.set('filter', params.filter);
    const query = qs.toString();
    return api.get(`/tasks/my${query ? `?${query}` : ''}`);
  },
  getByProject(projectId, params = {}) {
    const qs = new URLSearchParams();
    if (params.status && params.status !== 'All') qs.set('status', params.status);
    if (params.priority && params.priority !== 'All') qs.set('priority', params.priority);
    if (params.assignedTo && params.assignedTo !== 'All') qs.set('assignedTo', params.assignedTo);
    if (params.search) qs.set('search', params.search);
    const query = qs.toString();
    return api.get(`/tasks/project/${projectId}${query ? `?${query}` : ''}`);
  },
  getById(id) {
    return api.get(`/tasks/${id}`);
  },
  create(data) {
    return api.post('/tasks', data);
  },
  update(id, data) {
    return api.put(`/tasks/${id}`, data);
  },
  updateStatus(id, status, position = 0) {
    return api.patch(`/tasks/${id}/status`, { status, position });
  },
  remove(id) {
    return api.delete(`/tasks/${id}`);
  },
};
