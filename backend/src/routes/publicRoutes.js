const express = require('express');
const rateLimit = require('express-rate-limit');
const { submitProjectEnquiry } = require('../controllers/publicLeadController');

const router = express.Router();
const enquiryLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: 'Too many enquiries from this connection. Please try again later.' },
});

router.post('/enquiries', enquiryLimiter, submitProjectEnquiry);

module.exports = router;
