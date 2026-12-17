const express = require('express');
const router = express.Router();
const {
  createOpportunity,
  getTargetCompanies,
  updateOpportunityStage,
  createQuotation,
  updateQuotationStatus,
  recordPayment,
  verifyPayment,
  // Projects & Deliverable Sprints CRUD
  createProject,
  updateProject,
  approveProject,
  reviewProjectMilestone,
  requestProjectChange,
  deleteProject,
  createTicket,
  replyTicket,
  updateTicket,
  deleteTicket,
  createMeeting,
  respondMeeting,
  createDocument,
  listDocuments,
  getDocument,
  respondDocument,
  deleteDocument,
  createContract,
  respondContract,
  deleteContract
} = require('../controllers/crmOpsController');
const {
  getCustomerPortalDashboard,
  respondQuotation,
  submitFeedback,
  updateMyProfile,
  updatePortalSettings,
  changePortalPassword
} = require('../controllers/portalController');
const { protect } = require('../middleware/auth');

router.get('/companies', getTargetCompanies);
router.post('/ai-chat', require('../controllers/crmOpsController').aiSupportChat);
router.use(protect);

// Opportunities
router.post('/opportunities', createOpportunity);
router.put('/opportunities/:id/stage', updateOpportunityStage);

// Quotations
router.post('/quotations', createQuotation);
router.put('/quotations/:id/status', updateQuotationStatus);

// Payments (Strict Verification)
router.post('/payments', recordPayment);
router.put('/payments/:id/verify', verifyPayment);

// Projects & Deliverable Sprints CRUD
router.post('/projects', createProject);
router.put('/projects/:id', updateProject);
router.post('/projects/:id/approve', approveProject);
router.post('/projects/:id/milestones/:milestoneId/review', reviewProjectMilestone);
router.post('/projects/:id/change-request', requestProjectChange);
router.delete('/projects/:id', deleteProject);

// Support Tickets & Enquiries CRUD
router.post('/tickets', createTicket);
router.post('/tickets/:id/reply', replyTicket);
router.put('/tickets/:id', updateTicket);
router.delete('/tickets/:id', deleteTicket);

// Meetings, Sprint Syncs & Architecture Calls
router.post('/meetings', createMeeting);
router.post('/meetings/:id/respond', respondMeeting);

// Document Repository / DMS Vault
router.get('/documents', listDocuments);
router.get('/documents/:id', getDocument);
router.post('/documents', createDocument);
router.post('/documents/:id/action', respondDocument);
router.delete('/documents/:id', deleteDocument);

// Master Legal Contracts, MSAs, NDAs & SLAs (CLM)
router.post('/contracts', createContract);
router.post('/contracts/:id/action', respondContract);
router.delete('/contracts/:id', deleteContract);

// Customer Portal Self-Service (Section 14)
router.get('/portal/dashboard', getCustomerPortalDashboard);
router.post('/portal/quotations/:id/respond', respondQuotation);
router.post('/portal/feedback', submitFeedback);
router.put('/portal/profile', updateMyProfile);
router.put('/portal/settings', updatePortalSettings);
router.post('/portal/change-password', changePortalPassword);

module.exports = router;
