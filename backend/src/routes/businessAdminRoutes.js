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
  addOrgUnit,
  updateAdminConfig,
} = require('../controllers/businessAdminController');

router.use(protect, authorize('Admin', 'Business Admin', 'Owner', 'Super Admin'));

router.get('/dashboard', getAdminDashboard);
router.post('/users', createUserByAdmin);
router.patch('/users/:userId', updateUserStatusByAdmin);
router.delete('/users/:userId', deleteUserByAdmin);
router.patch('/leads/:leadId/assign-manager', assignLeadToManager);
router.patch('/notifications/read-all', markAllAdminNotificationsRead);
router.patch('/notifications/:notificationId/read', markAdminNotificationRead);
router.post('/org-structure', addOrgUnit);
router.put('/config', updateAdminConfig);

module.exports = router;
