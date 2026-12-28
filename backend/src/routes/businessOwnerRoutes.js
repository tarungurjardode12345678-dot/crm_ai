const express = require('express');
const router = express.Router();
const { protect, authorize } = require('../middleware/auth');
const {
  getOwnerDashboard,
  getOwnerLeads,
  getOwnerAssignmentHistory,
  getOwnerLeadDetails,
  getOwnerNewLeadNotifications,
  reassignOwnerLead,
  archiveOwnerLeads,
  auditOwnerLeadExport,
  updateOwnerLeadPriority,
  appointBusinessAdmin,
  resendBusinessAdminInvitation,
  createBusinessAdminPasswordReset,
  updateAdminByOwner,
  updateStaffByOwner,
  deleteStaffByOwner,
  resetStaffPasswordByOwner,
  updateCompanyByOwner,
  sendCredentialsEmail,
  updateOwnerLeadDetails,
  updateOwnerSettings,
  createOwnerSalesRecord,
  updateOwnerSalesRecord,
  deleteOwnerSalesRecord,
  getOwnerRoleAccess,
  updateOwnerUserRoleAccess,
  updateOwnerRolePermissions,
  deleteOwnerRolePermissions,
} = require('../controllers/businessOwnerController');

router.use(protect, authorize('Owner', 'Business Owner', 'Super Admin'));

router.get('/dashboard', getOwnerDashboard);
router.get('/role-access', getOwnerRoleAccess);
router.patch('/role-access/users/:userId', updateOwnerUserRoleAccess);
router.patch('/role-access/roles/:role', updateOwnerRolePermissions);
router.delete('/role-access/roles/:role', deleteOwnerRolePermissions);
router.get('/leads', getOwnerLeads);
router.get('/assignment-history', getOwnerAssignmentHistory);
router.get('/leads/notifications/new', getOwnerNewLeadNotifications);
router.get('/leads/:leadId', getOwnerLeadDetails);
router.post('/leads/export-log', auditOwnerLeadExport);
router.patch('/leads/archive', archiveOwnerLeads);
router.patch('/leads/priority', updateOwnerLeadPriority);
router.patch('/leads/:leadId/assignment', reassignOwnerLead);
// this is for sending credentials email to the user 
router.post('/send-credentials-email', sendCredentialsEmail);
router.patch('/leads/:leadId', updateOwnerLeadDetails);
router.post('/admins', appointBusinessAdmin);
router.post('/admins/:userId/invitation/resend', resendBusinessAdminInvitation);
router.post('/admins/:userId/password-reset', createBusinessAdminPasswordReset);
router.patch('/admins/:userId/password', resetStaffPasswordByOwner);
router.patch('/admins/:userId', updateAdminByOwner);
router.patch('/staff/:userId', updateStaffByOwner);
router.delete('/staff/:userId', deleteStaffByOwner);
router.put('/company', updateCompanyByOwner);
router.put('/company-logo', async (req, res) => {
  try {
    const Tenant = require('../models/Tenant');
    const logo = String(req.body?.logo || '').trim();
    const tenant = await Tenant.findByIdAndUpdate(req.user.tenantId, { logo }, { new: true });
    return res.status(200).json({ success: true, message: 'Company logo updated.', data: { logo: tenant?.logo || '' } });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
});
router.patch('/settings', updateOwnerSettings);
router.post('/sales-records', createOwnerSalesRecord);
router.patch('/sales-records/:recordId', updateOwnerSalesRecord);
router.delete('/sales-records/:recordId', deleteOwnerSalesRecord);

module.exports = router;
