const express = require('express');
const {
  getStats,
  getRecentProjects,
  getTaskOverview,
  getRecentActivity,
} = require('../controllers/dashboardController');
const { protect } = require('../middleware/authMiddleware');

const router = express.Router();

// Protect all dashboard routes
router.use(protect);

router.get('/stats', getStats);
router.get('/projects', getRecentProjects);
router.get('/tasks', getTaskOverview);
router.get('/activity', getRecentActivity);

module.exports = router;
