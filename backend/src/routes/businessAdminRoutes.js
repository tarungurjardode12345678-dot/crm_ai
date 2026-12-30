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

router.put('/quotations/:id', async (req, res) => {
  try {
    const Quotation = require('../models/Quotation');
    const { title, totalAmount, status } = req.body || {};
    const update = {};
    if (title && String(title).trim()) update.title = String(title).trim();
    if (Number.isFinite(Number(totalAmount)) && Number(totalAmount) >= 0) update.totalAmount = Number(totalAmount);
    if (status && ['Draft', 'Pending Approval', 'Approved', 'Sent', 'Accepted', 'Rejected'].includes(status)) update.status = status;
    const updated = await Quotation.findOneAndUpdate(
      { _id: req.params.id, tenantId: req.user.tenantId },
      { $set: update },
      { new: true }
    ).lean();
    if (!updated) return res.status(404).json({ success: false, message: 'Quotation not found.' });
    return res.json({ success: true, data: updated });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
});

router.delete('/quotations/:id', async (req, res) => {
  try {
    const Quotation = require('../models/Quotation');
    const deleted = await Quotation.findOneAndDelete({ _id: req.params.id, tenantId: req.user.tenantId }).lean();
    if (!deleted) return res.status(404).json({ success: false, message: 'Quotation not found.' });
    return res.json({ success: true, message: 'Quotation deleted.' });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
});

router.put('/leads/:id', async (req, res) => {
  try {
    const SalesLead = require('../models/SalesLead');
    const { customerName, phone, email } = req.body || {};
    const update = {};
    if (customerName && String(customerName).trim()) update.customerName = String(customerName).trim();
    if (phone !== undefined) update.phone = String(phone).trim();
    if (email !== undefined) update.email = String(email).trim();
    const updated = await SalesLead.findOneAndUpdate(
      { _id: req.params.id, tenantId: req.user.tenantId },
      { $set: update },
      { new: true }
    ).lean();
    if (!updated) return res.status(404).json({ success: false, message: 'Lead not found.' });
    return res.json({ success: true, data: updated });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
});

module.exports = router;
