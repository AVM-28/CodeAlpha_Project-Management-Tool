const express = require('express');
const { getUsers, updateProfile, changePassword } = require('../controllers/userController');
const { protect } = require('../middleware/authMiddleware');

const router = express.Router();

router.use(protect);

router.get('/', getUsers);
router.put('/profile', updateProfile);
router.put('/password', changePassword);

module.exports = router;
