import { api } from './api';

export const projectService = {
  getAll(params = {}) {
    const qs = new URLSearchParams();
    if (params.search) qs.set('search', params.search);
    if (params.status && params.status !== 'All') qs.set('status', params.status);
    if (params.priority && params.priority !== 'All') qs.set('priority', params.priority);
    if (params.sortBy) qs.set('sortBy', params.sortBy);
    const query = qs.toString();
    return api.get(`/projects${query ? `?${query}` : ''}`);
  },
  getById(id) {
    return api.get(`/projects/${id}`);
  },
  create(data) {
    return api.post('/projects', data);
  },
  update(id, data) {
    return api.put(`/projects/${id}`, data);
  },
  remove(id) {
    return api.delete(`/projects/${id}`);
  },
  addMember(projectId, userId, role = 'Member') {
    return api.post(`/projects/${projectId}/members`, { userId, role });
  },
  updateMemberRole(projectId, userId, role) {
    return api.patch(`/projects/${projectId}/members/${userId}`, { role });
  },
  removeMember(projectId, userId) {
    return api.delete(`/projects/${projectId}/members/${userId}`);
  },
};
