const express = require('express');
const router = express.Router();
const { protect, authorize } = require('../middleware/auth');
const {
  getAdminDashboard,
  createUserByAdmin,
  updateUserStatusByAdmin,
  deleteUserByAdmin,
  assignLeadToManager,
  markAdminNotificationRead,
  markAllAdminNotificationsRead,

  updateAdminConfig,
  updateMyProfile,
  changeMyPassword,
  forgotMyPassword,
} = require('../controllers/businessAdminController');
const { sendCredentialsEmail } = require('../controllers/businessOwnerController');

router.use(protect, authorize('Admin', 'Business Admin', 'Owner', 'Super Admin'));

router.get('/dashboard', getAdminDashboard);
router.post('/users', createUserByAdmin);
router.patch('/users/:userId', updateUserStatusByAdmin);
router.delete('/users/:userId', deleteUserByAdmin);
router.patch('/leads/:leadId/assign-manager', assignLeadToManager);
router.patch('/notifications/read-all', markAllAdminNotificationsRead);
router.patch('/notifications/:notificationId/read', markAdminNotificationRead);

router.put('/config', updateAdminConfig);
router.put('/my-profile', updateMyProfile);
router.post('/change-password', changeMyPassword);
router.post('/forgot-password', forgotMyPassword);
router.post('/send-credentials-email', sendCredentialsEmail);

module.exports = router;
