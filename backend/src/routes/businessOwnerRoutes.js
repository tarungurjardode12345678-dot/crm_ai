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
router.post('/send-credentials-email', async (req, res) => {
  try {
    const nodemailer = require('nodemailer');
    const { name, email, password, role, companyName, masterKey } = req.body || {};
    if (!email || !password) return res.status(400).json({ success: false, message: 'Email and password are required.' });
    const user = process.env.SMTP_USER || process.env.EMAIL_USER;
    const pass = process.env.SMTP_PASS || process.env.EMAIL_PASS;
    if (!user || !pass) {
      return res.status(400).json({ success: false, message: 'SMTP credentials (SMTP_USER / SMTP_PASS) are not configured in backend .env.' });
    }
    const transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST || 'smtp.gmail.com',
      port: Number(process.env.SMTP_PORT || 587),
      secure: Number(process.env.SMTP_PORT || 587) === 465,
      auth: { user, pass },
    });
    await transporter.sendMail({
      from: `"${companyName || 'CRM Portal'}" <${user}>`,
      to: email,
      subject: `Your ${role || 'CRM'} Account Credentials — ${companyName || 'Company'}`,
      text: `Hello ${name || 'Team Member'},\n\nYour ${role || 'CRM'} account has been created.\n\nLogin Email: ${email}\nPassword: ${password}\n${masterKey ? `Company Master Key: ${masterKey}\n` : ''}\nPlease sign in and change your password if needed.`,
    });
    res.json({ success: true, message: `Credentials email sent to ${email}.` });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message || 'Failed to send email.' });
  }
});
router.patch('/leads/:leadId', async (req, res) => {
  try {
    const SalesLead = require('../models/SalesLead');
    const { customerName, phone, email, city, state, lifecycleStage, productInterestedIn } = req.body || {};
    const update = {};
    if (customerName !== undefined) update.customerName = customerName;
    if (phone !== undefined) update.phone = phone;
    if (email !== undefined) update.email = email;
    if (city !== undefined) update.city = city;
    if (state !== undefined) update.state = state;
    if (lifecycleStage !== undefined) update.lifecycleStage = lifecycleStage;
    if (productInterestedIn !== undefined) update.productInterestedIn = productInterestedIn;
    const lead = await SalesLead.findOneAndUpdate(
      { tenantId: req.tenantId, $or: [{ _id: req.params.leadId.match(/^[0-9a-fA-F]{24}$/) ? req.params.leadId : null }, { leadId: req.params.leadId }] },
      { $set: update },
      { new: true }
    );
    if (!lead) return res.status(404).json({ success: false, message: 'Lead not found.' });
    res.json({ success: true, data: lead });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message || 'Failed to update lead.' });
  }
});
router.post('/admins', appointBusinessAdmin);
router.post('/admins/:userId/invitation/resend', resendBusinessAdminInvitation);
router.post('/admins/:userId/password-reset', createBusinessAdminPasswordReset);
router.patch('/admins/:userId/password', resetStaffPasswordByOwner);
router.patch('/admins/:userId', updateAdminByOwner);
router.patch('/staff/:userId', updateStaffByOwner);
router.delete('/staff/:userId', deleteStaffByOwner);
router.put('/company', updateCompanyByOwner);
router.patch('/settings', updateOwnerSettings);
router.post('/sales-records', createOwnerSalesRecord);
router.patch('/sales-records/:recordId', updateOwnerSalesRecord);
router.delete('/sales-records/:recordId', deleteOwnerSalesRecord);

module.exports = router;
