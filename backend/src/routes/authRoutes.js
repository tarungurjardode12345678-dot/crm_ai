const express = require('express');
const router = express.Router();
const { registerTenant, registerSalesEmployee, login, getMe, getAccountStatus, acceptBusinessAdminInvitation } = require('../controllers/authController');
const { protect } = require('../middleware/auth');

router.post('/register-tenant', registerTenant);
router.post('/register-sales', registerSalesEmployee);
router.post('/login', login);
router.post('/admin-invitation/accept', acceptBusinessAdminInvitation);
router.get('/account-status', getAccountStatus);
router.get('/me', protect, getMe);

module.exports = router;
