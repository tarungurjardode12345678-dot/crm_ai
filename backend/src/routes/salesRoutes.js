const express = require('express');
const router = express.Router();
const {
  getSalesDashboard,
  createLead,
  updateLead,
  manageLeadNote,
  convertLeadToDeal,
  reportDuplicateOrReassign,
  bulkLeadAction,
  customerInteraction,
  createConversation,
  sendInboxMessage,
  createDeal,
  updateDealStage,
  recordDealPayment,
  createSalesQuotation,
  salesQuotationAction,
  createSalesTask,
  updateSalesTask,
  createFollowUp,
  completeOrRescheduleFollowUp,
  createSalesMeeting,
  salesMeetingAction,
  logSalesCall,
  sendCallRecordingToSenior,
  notificationsAction,
  updateEmployeeProfile,
  changeEmployeePassword,
  aiSalesAssist,
  seedSalesDemoWorkspace
} = require('../controllers/salesEmployeeController');
const { protect, authorize } = require('../middleware/auth');

// Protect all Sales Employee workspace routes.
router.use(protect);
router.use(authorize('Sales Executive', 'Sales Manager', 'Admin'));

router.get('/dashboard', getSalesDashboard);
router.post('/seed-demo', seedSalesDemoWorkspace);

// Leads
router.post('/leads', createLead);
router.post('/leads/bulk-action', bulkLeadAction);
router.put('/leads/:id', updateLead);
router.post('/leads/:id/notes', manageLeadNote);
router.post('/leads/:id/convert-deal', convertLeadToDeal);
router.post('/leads/:id/flag', reportDuplicateOrReassign);

// Customers
router.post('/customers/:id/interaction', customerInteraction);

// Unified Inbox
router.post('/conversations', createConversation);
router.post('/conversations/:id/messages', sendInboxMessage);

// Deals Pipeline
router.post('/deals', createDeal);
router.put('/deals/:id/stage', updateDealStage);
router.post('/deals/:id/payments', recordDealPayment);

// Quotations
router.post('/quotations', createSalesQuotation);
router.post('/quotations/:id/action', salesQuotationAction);

// Tasks
router.post('/tasks', createSalesTask);
router.put('/tasks/:id', updateSalesTask);

// Follow-ups
router.post('/followups', createFollowUp);
router.post('/followups/:id/action', completeOrRescheduleFollowUp);

// Meetings
router.post('/meetings', createSalesMeeting);
router.post('/meetings/:id/action', salesMeetingAction);

// Calls
router.post('/calls', logSalesCall);
router.post('/calls/:id/send-senior', sendCallRecordingToSenior);

// Notifications
router.post('/notifications/action', notificationsAction);

// Employee Profile & Security
router.put('/profile', updateEmployeeProfile);
router.post('/change-password', changeEmployeePassword);

// AI Sales Copilot
router.post('/ai-assist', aiSalesAssist);

module.exports = router;
