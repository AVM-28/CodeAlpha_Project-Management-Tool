import { api } from './api';

export const commentService = {
  getByTask(taskId) {
    return api.get(`/comments/task/${taskId}`);
  },
  add(taskId, content) {
    return api.post(`/comments/task/${taskId}`, { content });
  },
  update(commentId, content) {
    return api.put(`/comments/${commentId}`, { content });
  },
  remove(commentId) {
    return api.delete(`/comments/${commentId}`);
  },
};
