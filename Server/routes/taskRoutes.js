const express = require('express');
const {
  getMyTasks,
  getProjectTasks,
  createTask,
  getTaskById,
  updateTask,
  updateTaskStatus,
  deleteTask,
} = require('../controllers/taskController');
const { protect } = require('../middleware/authMiddleware');
const { uploadAttachments } = require('../middleware/uploadMiddleware');

const router = express.Router();

router.use(protect);

router.get('/my', getMyTasks);
router.get('/project/:projectId', getProjectTasks);
router.post('/', uploadAttachments.array('attachments', 5), createTask);
router.route('/:id').get(getTaskById).put(updateTask).delete(deleteTask);
router.patch('/:id/status', updateTaskStatus);

module.exports = router;
