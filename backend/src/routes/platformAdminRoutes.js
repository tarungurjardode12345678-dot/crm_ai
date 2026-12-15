const express = require('express');
const controller = require('../controllers/platformAdminController');
const { protect, authorize } = require('../middleware/auth');

const router = express.Router();
router.post('/login', controller.login);
router.get('/setup-status', controller.setupStatus);
router.post('/register', controller.registerPlatformAdmin);
router.use(protect, authorize('Super Admin'));
router.get('/me', controller.me);
router.get('/dashboard', controller.dashboard);
router.get('/organizations', controller.organizations);
router.get('/organizations/:id', controller.organization);
router.patch('/organizations/:id', controller.updateOrganization);
router.get('/organizations/:id/notes', controller.notes);
router.post('/organizations/:id/notes', controller.addNote);
router.get('/users', controller.users);
router.patch('/users/:id/status', controller.updateUser);
router.get('/plans', controller.plans);
router.get('/billing/invoices', controller.billing);
router.get('/billing/payments', controller.payments);
router.get('/support/tickets', controller.tickets);
router.patch('/support/tickets/:id/status', controller.updateTicket);
router.get('/audit', controller.audit);
router.get('/settings', controller.settings);
router.put('/settings', controller.updateSettings);

module.exports = router;
