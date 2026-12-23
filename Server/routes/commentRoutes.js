const express = require('express');
const {
  getTaskComments,
  addComment,
  updateComment,
  deleteComment,
} = require('../controllers/commentController');
const { protect } = require('../middleware/authMiddleware');

const router = express.Router();

router.use(protect);

router.route('/task/:taskId').get(getTaskComments).post(addComment);
router.route('/:id').put(updateComment).delete(deleteComment);

module.exports = router;
