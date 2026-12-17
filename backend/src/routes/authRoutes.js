const express = require('express');
const router = express.Router();
const { registerTenant, registerCustomer, registerSalesEmployee, login, getMe, getAccountStatus, getPortalCompanies } = require('../controllers/authController');
const { protect } = require('../middleware/auth');

router.post('/register-tenant', registerTenant);
router.post('/register-customer', registerCustomer);
router.get('/portal-companies', getPortalCompanies);
router.post('/register-sales', registerSalesEmployee);
router.post('/login', login);
router.get('/account-status', getAccountStatus);
router.get('/me', protect, getMe);

module.exports = router;
