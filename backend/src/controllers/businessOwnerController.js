const mongoose = require('mongoose');
const User = require('../models/User');
const Tenant = require('../models/Tenant');
const Customer = require('../models/Customer');
const SalesLead = require('../models/SalesLead');
const SalesDeal = require('../models/SalesDeal');
const Quotation = require('../models/Quotation');
const Invoice = require('../models/Invoice');
const Payment = require('../models/Payment');
const SupportTicket = require('../models/SupportTicket');
const BusinessAdminConfig = require('../models/BusinessAdminConfig');
const PlatformAuditLog = require('../models/PlatformAuditLog');
const OwnerRolePermission = require('../models/OwnerRolePermission');
const { Task } = require('../models/CRMOperations');
const { FollowUp, CallLog, SalesConversation, EmployeeNotification } = require('../models/SalesWorkspaceAssets');

const escapeRegex = (value) => String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const crypto = require('crypto');

exports.getOwnerLeads = async (req, res) => {
  try {
    const tenantId = req.tenantId;
    const leadSla = await BusinessAdminConfig.findOne({ tenantId }).select('slaRules.followUpEscalationHours slaRules.longPendingThresholdHours').lean();
    const pendingOverdueHours = Math.max(1, Number(leadSla?.slaRules?.followUpEscalationHours) || 24);
    const longPendingHours = Math.max(pendingOverdueHours, Number(leadSla?.slaRules?.longPendingThresholdHours) || 120);
    const longPendingBefore = new Date(Date.now() - longPendingHours * 3_600_000);
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const requestedLimit = parseInt(req.query.limit, 10) || 25;
    const limit = [10, 25, 50, 100].includes(requestedLimit) ? requestedLimit : 25;
    const filters = {};
    filters.isArchived = { $ne: true };
    const search = String(req.query.search || '').trim();
    if (search) {
      const safeSearch = new RegExp(escapeRegex(search), 'i');
      filters.$or = [{ leadId: safeSearch }, { customerName: safeSearch }, { companyName: safeSearch }, { projectName: safeSearch }, { projectType: safeSearch }, { productInterestedIn: safeSearch }, { phone: safeSearch }, { email: safeSearch }];
    }
    if (req.query.status && ['New', 'Under Review', 'Assigned', 'Contacted', 'Requirement Gathering', 'Interested', 'Qualified', 'Proposal Sent', 'Negotiation', 'Won', 'Lost', 'On Hold'].includes(String(req.query.status))) filters.$and = [...(filters.$and || []), { lifecycleStage: String(req.query.status) }];
    if (req.query.managerId && mongoose.Types.ObjectId.isValid(req.query.managerId)) filters.assignedManagerId = req.query.managerId;
    if (req.query.employeeId && mongoose.Types.ObjectId.isValid(req.query.employeeId)) filters.assignedTo = req.query.employeeId;
    if (req.query.adminId && mongoose.Types.ObjectId.isValid(req.query.adminId)) filters.assignedAdminId = req.query.adminId;
    if (req.query.projectType) filters.$and = [...(filters.$and || []), { $or: [{ projectType: new RegExp(escapeRegex(req.query.projectType), 'i') }, { productInterestedIn: new RegExp(escapeRegex(req.query.projectType), 'i') }] }];
    if (req.query.platform) filters.$and = [...(filters.$and || []), { $or: [{ projectPlatforms: new RegExp(escapeRegex(req.query.platform), 'i') }, { sourcePlatform: new RegExp(escapeRegex(req.query.platform), 'i') }] }];
    if (req.query.priority && ['Low', 'Medium', 'High', 'Urgent'].includes(String(req.query.priority))) filters.priority = String(req.query.priority);
    if (req.query.source) filters.source = new RegExp(escapeRegex(req.query.source), 'i');
    for (const field of ['country', 'state', 'city']) if (req.query[field]) filters[field] = new RegExp(escapeRegex(req.query[field]), 'i');
    if (req.query.minBudget || req.query.maxBudget) {
      const budget = {};
      if (Number.isFinite(Number(req.query.minBudget))) budget.$gte = Number(req.query.minBudget);
      if (Number.isFinite(Number(req.query.maxBudget))) budget.$lte = Number(req.query.maxBudget);
      if (Object.keys(budget).length) filters.estimatedBudget = budget;
    }
    // A lead is pending when it has not reached a sales manager / employee yet.
    // Admin ownership is tracked separately, so an Admin-only assignment remains in the queue.
    const pendingFilter = { $and: [{ lifecycleStage: { $nin: ['Won', 'Lost'] } }, { $or: [{ assignedManagerId: null }, { assignedManagerId: { $exists: false } }, { assignedTo: null }, { assignedTo: { $exists: false } }] }] };
    if (req.query.assignment === 'pending') filters.$and = [...(filters.$and || []), pendingFilter];
    if (req.query.assignment === 'overdue') filters.$and = [...(filters.$and || []), pendingFilter, { slaDeadlineAt: { $lt: new Date() } }];
    if (req.query.assignment === 'manager') filters.$and = [...(filters.$and || []), { assignedManagerId: { $ne: null } }, { $or: [{ assignedTo: null }, { assignedTo: { $exists: false } }] }];
    if (req.query.assignment === 'assigned') filters.$and = [...(filters.$and || []), { assignedTo: { $ne: null } }];
    if (req.query.assignment === 'admin') filters.$and = [...(filters.$and || []), { assignedAdminId: { $ne: null } }, { $or: [{ assignedManagerId: null }, { assignedManagerId: { $exists: false } }] }];
    if (req.query.assignment === 'unassigned') filters.$and = [...(filters.$and || []), { assignedAdminId: { $in: [null] } }, { assignedManagerId: { $in: [null] } }, { assignedTo: { $in: [null] } }];
    if (req.query.assignment === 'fully') filters.$and = [...(filters.$and || []), { assignedAdminId: { $ne: null } }, { assignedManagerId: { $ne: null } }, { assignedTo: { $ne: null } }];
    if (req.query.assignment === 'partial') filters.$and = [...(filters.$and || []), { $or: [{ assignedAdminId: { $ne: null } }, { assignedManagerId: { $ne: null } }, { assignedTo: { $ne: null } }] }, { $or: [{ assignedAdminId: { $in: [null] } }, { assignedManagerId: { $in: [null] } }, { assignedTo: { $in: [null] } }] }];
    if (req.query.assignment === 'reassigned') filters['assignmentHistory.1'] = { $exists: true };
    if (req.query.view === 'new') {
      filters.$and = [...(filters.$and || []), { lifecycleStage: { $in: ['New', 'Under Review'] } }];
    }
    if (req.query.view === 'pending') filters.$and = [...(filters.$and || []), { lifecycleStage: { $nin: ['Won', 'Lost'] } }, ...(req.query.pendingLevel === 'followup' ? [] : [pendingFilter])];
    if (req.query.view === 'assigned') filters.$and = [...(filters.$and || []), {
      $or: [
        { assignedAdminId: { $ne: null } }, { assignedManagerId: { $ne: null } }, { assignedTo: { $ne: null } },
      ]
    }];
    if (req.query.view === 'active') filters.lifecycleStage = { $nin: ['Won', 'Lost'] };
    if (req.query.view === 'won') filters.lifecycleStage = 'Won';
    if (req.query.view === 'lost') filters.lifecycleStage = 'Lost';
    if (req.query.updatedFrom || req.query.updatedTo) {
      filters.updatedAt = {};
      if (req.query.updatedFrom && !Number.isNaN(Date.parse(req.query.updatedFrom))) filters.updatedAt.$gte = new Date(req.query.updatedFrom);
      if (req.query.updatedTo && !Number.isNaN(Date.parse(req.query.updatedTo))) { const end = new Date(req.query.updatedTo); end.setHours(23, 59, 59, 999); filters.updatedAt.$lte = end; }
    }
    if (req.query.followUp === 'overdue') filters.nextFollowUpAt = { $lt: new Date(), $ne: null };
    if (req.query.followUp === 'upcoming') filters.nextFollowUpAt = { $gte: new Date() };
    if (req.query.team === 'admin') filters.$and = [...(filters.$and || []), { assignedAdminId: { $ne: null } }];
    if (req.query.team === 'manager') filters.$and = [...(filters.$and || []), { assignedManagerId: { $ne: null } }];
    if (req.query.team === 'employee') filters.$and = [...(filters.$and || []), { assignedTo: { $ne: null } }];
    if (req.query.pendingLevel === 'review') filters.$and = [...(filters.$and || []), { lifecycleStage: { $in: ['New', 'Under Review'] } }];
    if (req.query.pendingLevel === 'admin') filters.$and = [...(filters.$and || []), { assignedAdminId: { $in: [null] } }];
    if (req.query.pendingLevel === 'manager') filters.$and = [...(filters.$and || []), { assignedAdminId: { $ne: null } }, { $or: [{ assignedManagerId: null }, { assignedManagerId: { $exists: false } }] }];
    if (req.query.pendingLevel === 'employee') filters.$and = [...(filters.$and || []), { assignedManagerId: { $ne: null } }, { $or: [{ assignedTo: null }, { assignedTo: { $exists: false } }] }];
    if (req.query.pendingLevel === 'overdue') filters.$and = [...(filters.$and || []), pendingFilter, { slaDeadlineAt: { $lt: new Date() } }];
    if (req.query.pendingLevel === 'long') filters.$and = [...(filters.$and || []), pendingFilter, { createdAt: { $lte: longPendingBefore } }];
    if (req.query.pendingLevel === 'followup') filters.nextFollowUpAt = { $lt: new Date(), $ne: null };
    if (req.query.from || req.query.to) {
      filters.createdAt = filters.createdAt || {};
      if (req.query.from && !Number.isNaN(Date.parse(req.query.from))) filters.createdAt.$gte = new Date(req.query.from);
      if (req.query.to && !Number.isNaN(Date.parse(req.query.to))) {
        const end = new Date(req.query.to);
        end.setHours(23, 59, 59, 999);
        filters.createdAt.$lte = end;
      }
    }

    const ownerLeadPopulate = [
      { path: 'assignedAdminId', select: 'name email employeeId role' },
      { path: 'assignedManagerId', select: 'name email employeeId role' },
      { path: 'assignedTo', select: 'name email employeeId role reportingManagerName' },
    ];
    const prioritySort = ['priorityHigh', 'priorityLow'].includes(req.query.sort);
    const leadRecords = prioritySort
      ? SalesLead.aggregate([{ $match: { tenantId, ...filters } }, { $addFields: { _ownerPriorityRank: { $switch: { branches: [{ case: { $eq: ['$priority', 'Urgent'] }, then: 4 }, { case: { $eq: ['$priority', 'High'] }, then: 3 }, { case: { $eq: ['$priority', 'Medium'] }, then: 2 }, { case: { $eq: ['$priority', 'Low'] }, then: 1 }], default: 0 } } } }, { $sort: { _ownerPriorityRank: req.query.sort === 'priorityHigh' ? -1 : 1, createdAt: -1 } }, { $skip: (page - 1) * limit }, { $limit: limit }, { $unset: '_ownerPriorityRank' }]).then((rows) => SalesLead.populate(rows, ownerLeadPopulate))
      : SalesLead.find({ tenantId, ...filters })
        .populate('assignedAdminId', 'name email employeeId role')
        .populate('assignedManagerId', 'name email employeeId role')
        .populate('assignedTo', 'name email employeeId role reportingManagerName')
        .sort(({ newest: { createdAt: -1 }, oldest: { createdAt: 1 }, updated: { updatedAt: -1 }, budgetHigh: { estimatedBudget: -1 }, budgetLow: { estimatedBudget: 1 }, latestFollowup: { nextFollowUpAt: -1 }, longestPending: { createdAt: 1 } })[req.query.sort] || { createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean();
    const [total, leads, admins, managers, employees, pendingAssignment, pendingReview, pendingAdmin, pendingManager, pendingEmployee, assignedLeads, converted, managerGroups, stageGroups, activityLeads, summaryFacets] = await Promise.all([
      SalesLead.countDocuments({ tenantId, ...filters }),
      leadRecords,
      User.find({ tenantId, role: { $in: ['Admin', 'Business Admin'] }, accountStatus: 'Approved', isActive: { $ne: false } }).select('name email employeeId department designation').sort({ name: 1 }).lean(),
      User.find({ tenantId, role: { $in: ['Sales Manager', 'Manager'] }, accountStatus: 'Approved', isActive: { $ne: false } }).select('name email employeeId department designation reportingAdminId reportingManagerName').sort({ name: 1 }).lean(),
      User.find({ tenantId, role: { $in: ['Sales Executive', 'Sales Employee'] }, accountStatus: 'Approved', isActive: { $ne: false } }).select('name email employeeId reportingManagerId reportingAdminId reportingManagerName department designation').sort({ name: 1 }).lean(),
      SalesLead.countDocuments({ tenantId, isArchived: { $ne: true }, ...pendingFilter }),
      SalesLead.countDocuments({ tenantId, isArchived: { $ne: true }, lifecycleStage: { $in: ['New', 'Under Review'] } }),
      SalesLead.countDocuments({ tenantId, isArchived: { $ne: true }, assignedAdminId: { $in: [null] }, lifecycleStage: { $nin: ['Won', 'Lost'] } }),
      SalesLead.countDocuments({ tenantId, isArchived: { $ne: true }, assignedAdminId: { $ne: null }, $or: [{ assignedManagerId: null }, { assignedManagerId: { $exists: false } }], lifecycleStage: { $nin: ['Won', 'Lost'] } }),
      SalesLead.countDocuments({ tenantId, isArchived: { $ne: true }, assignedManagerId: { $ne: null }, $or: [{ assignedTo: null }, { assignedTo: { $exists: false } }], lifecycleStage: { $nin: ['Won', 'Lost'] } }),
      SalesLead.countDocuments({ tenantId, isArchived: { $ne: true }, $or: [{ assignedAdminId: { $ne: null } }, { assignedManagerId: { $ne: null } }, { assignedTo: { $ne: null } }] }),
      SalesLead.countDocuments({ tenantId, isArchived: { $ne: true }, lifecycleStage: 'Won' }),
      SalesLead.aggregate([
        { $match: { tenantId, isArchived: { $ne: true } } },
        {
          $group: {
            _id: { managerId: '$assignedManagerId', managerName: '$assignedManagerName' },
            assigned: { $sum: { $cond: [{ $or: [{ $ne: ['$assignedManagerId', null] }, { $ne: [{ $ifNull: ['$assignedManagerName', ''] }, ''] }] }, 1, 0] } },
            converted: { $sum: { $cond: [{ $eq: ['$lifecycleStage', 'Won'] }, 1, 0] } },
            pending: { $sum: { $cond: [{ $not: [{ $in: ['$lifecycleStage', ['Won', 'Lost']] }] }, 1, 0] } },
          }
        },
      ]),
      SalesLead.aggregate([{ $match: { tenantId, isArchived: { $ne: true } } }, { $group: { _id: { $ifNull: ['$lifecycleStage', 'New'] }, count: { $sum: 1 } } }]),
      SalesLead.find({ tenantId, isArchived: { $ne: true }, timeline: { $exists: true, $ne: [] } }).select('leadId customerName companyName timeline assignmentHistory').sort({ updatedAt: -1 }).limit(100).lean(),
      SalesLead.aggregate([{ $match: { tenantId, isArchived: { $ne: true } } }, {
        $facet: {
          newEnquiries: [{ $match: { lifecycleStage: { $in: ['New', 'Under Review'] } } }, { $count: 'count' }],
          active: [{ $match: { lifecycleStage: { $nin: ['Won', 'Lost'] } } }, { $count: 'count' }],
          lost: [{ $match: { lifecycleStage: 'Lost' } }, { $count: 'count' }],
          today: [{ $match: { createdAt: { $gte: new Date(new Date().setHours(0, 0, 0, 0)) } } }, { $count: 'count' }],
          thisWeek: [{ $match: { createdAt: { $gte: new Date(Date.now() - 7 * 86_400_000) } } }, { $count: 'count' }],
          pendingOverdue: [{ $match: { ...pendingFilter, slaDeadlineAt: { $lt: new Date() } } }, { $count: 'count' }],
          pendingLong: [{ $match: { ...pendingFilter, createdAt: { $lte: longPendingBefore } } }, { $count: 'count' }],
          overdueFollowups: [{ $match: { lifecycleStage: { $nin: ['Won', 'Lost'] }, nextFollowUpAt: { $lt: new Date(), $ne: null } } }, { $count: 'count' }],
          assignedAdmin: [{ $match: { assignedAdminId: { $ne: null } } }, { $count: 'count' }],
          assignedManager: [{ $match: { assignedManagerId: { $ne: null } } }, { $count: 'count' }],
          assignedEmployee: [{ $match: { assignedTo: { $ne: null } } }, { $count: 'count' }],
          fullyAssigned: [{ $match: { assignedAdminId: { $ne: null }, assignedManagerId: { $ne: null }, assignedTo: { $ne: null } } }, { $count: 'count' }],
          partiallyAssigned: [{ $match: { $and: [{ $or: [{ assignedAdminId: { $ne: null } }, { assignedManagerId: { $ne: null } }, { assignedTo: { $ne: null } }] }, { $or: [{ assignedAdminId: { $in: [null] } }, { assignedManagerId: { $in: [null] } }, { assignedTo: { $in: [null] } }] }] } }, { $count: 'count' }],
          reassigned: [{ $match: { 'assignmentHistory.1': { $exists: true } } }, { $count: 'count' }],
        }
      }]),
    ]);

    const lifecycleCounts = Object.fromEntries(stageGroups.map((stage) => [stage._id, stage.count]));
    const counts = summaryFacets[0] || {};
    const countFromFacet = (key) => counts[key]?.[0]?.count || 0;
    const managerPerformance = managers.map((manager) => {
      const managerLeads = managerGroups.find((row) => String(row._id?.managerId || '') === String(manager._id) || (!row._id?.managerId && row._id?.managerName === manager.name));
      return {
        manager: { _id: manager._id, name: manager.name, email: manager.email, employeeId: manager.employeeId },
        assigned: managerLeads?.assigned || 0,
        converted: managerLeads?.converted || 0,
        pending: managerLeads?.pending || 0,
      };
    });
    const allCount = stageGroups.reduce((count, stage) => count + stage.count, 0);
    const activities = activityLeads.flatMap((lead) => [
      ...(lead.timeline || []).map((item) => ({ ...item, leadId: lead.leadId, customerName: lead.customerName, companyName: lead.companyName })),
      ...(lead.assignmentHistory || []).map((item) => ({ type: 'Assigned', title: `Assignment updated: ${item.fromManager || item.fromEmployee || 'Unassigned'} → ${item.toManager || item.toEmployee || 'Unassigned'}`, description: item.note, actorName: item.assignedBy, createdAt: item.timestamp, leadId: lead.leadId, customerName: lead.customerName, companyName: lead.companyName })),
    ]).sort((a, b) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime()).slice(0, 100);

    return res.json({
      success: true,
      data: {
        leads,
        admins,
        managers,
        employees,
        summary: { total: allCount, newEnquiries: countFromFacet('newEnquiries'), pendingAssignment, pendingReview, pendingAdmin, pendingManager, pendingEmployee, pendingOverdue: countFromFacet('pendingOverdue'), pendingLong: countFromFacet('pendingLong'), overdueFollowups: countFromFacet('overdueFollowups'), assigned: assignedLeads, assignedAdmin: countFromFacet('assignedAdmin'), assignedManager: countFromFacet('assignedManager'), assignedEmployee: countFromFacet('assignedEmployee'), fullyAssigned: countFromFacet('fullyAssigned'), partiallyAssigned: countFromFacet('partiallyAssigned'), reassigned: countFromFacet('reassigned'), active: countFromFacet('active'), converted, lost: countFromFacet('lost'), today: countFromFacet('today'), thisWeek: countFromFacet('thisWeek') },
        lifecycleCounts,
        managerPerformance,
        activities,
        pagination: { page, limit, total, pages: Math.max(1, Math.ceil(total / limit)) },
      },
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

exports.getOwnerAssignmentHistory = async (req, res) => {
  try {
    if (!['Owner', 'Business Owner'].includes(req.user.role)) return res.status(403).json({ success: false, message: 'Only the Business Owner can view company-wide assignment history.' });
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const requestedLimit = parseInt(req.query.limit, 10) || 10;
    const limit = [10, 25, 50].includes(requestedLimit) ? requestedLimit : 10;
    const search = String(req.query.search || '').trim();
    const match = { tenantId: req.tenantId, isArchived: { $ne: true }, 'assignmentHistory.0': { $exists: true } };
    if (search) {
      const pattern = new RegExp(escapeRegex(search), 'i');
      match.$or = [
        { leadId: pattern }, { customerName: pattern }, { companyName: pattern }, { projectName: pattern },
        { 'assignmentHistory.fromAdmin': pattern }, { 'assignmentHistory.toAdmin': pattern },
        { 'assignmentHistory.fromManager': pattern }, { 'assignmentHistory.toManager': pattern },
        { 'assignmentHistory.fromEmployee': pattern }, { 'assignmentHistory.toEmployee': pattern },
        { 'assignmentHistory.assignedBy': pattern }, { 'assignmentHistory.note': pattern },
      ];
    }
    const [result] = await SalesLead.aggregate([
      { $match: match },
      { $unwind: { path: '$assignmentHistory', includeArrayIndex: 'historyIndex' } },
      ...(search ? [{
        $match: {
          $or: [
            { leadId: new RegExp(escapeRegex(search), 'i') }, { customerName: new RegExp(escapeRegex(search), 'i') },
            { companyName: new RegExp(escapeRegex(search), 'i') }, { projectName: new RegExp(escapeRegex(search), 'i') },
            { 'assignmentHistory.fromAdmin': new RegExp(escapeRegex(search), 'i') }, { 'assignmentHistory.toAdmin': new RegExp(escapeRegex(search), 'i') },
            { 'assignmentHistory.fromManager': new RegExp(escapeRegex(search), 'i') }, { 'assignmentHistory.toManager': new RegExp(escapeRegex(search), 'i') },
            { 'assignmentHistory.fromEmployee': new RegExp(escapeRegex(search), 'i') }, { 'assignmentHistory.toEmployee': new RegExp(escapeRegex(search), 'i') },
            { 'assignmentHistory.assignedBy': new RegExp(escapeRegex(search), 'i') }, { 'assignmentHistory.note': new RegExp(escapeRegex(search), 'i') },
          ]
        }
      }] : []),
      { $sort: { 'assignmentHistory.timestamp': -1, _id: 1 } },
      {
        $facet: {
          records: [{ $skip: (page - 1) * limit }, { $limit: limit }, { $project: { leadMongoId: '$_id', leadId: 1, customerName: 1, companyName: 1, projectName: 1, lifecycleStage: 1, historyIndex: 1, history: '$assignmentHistory' } }],
          total: [{ $count: 'count' }],
        }
      },
    ]);
    const total = result?.total?.[0]?.count || 0;
    return res.json({ success: true, data: { records: result?.records || [], pagination: { page, limit, total, pages: Math.max(1, Math.ceil(total / limit)) } } });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

exports.getOwnerLeadDetails = async (req, res) => {
  try {
    res.set('Cache-Control', 'private, no-store, max-age=0');
    const lookup = mongoose.Types.ObjectId.isValid(req.params.leadId)
      ? { tenantId: req.tenantId, $or: [{ _id: req.params.leadId }, { leadId: req.params.leadId }] }
      : { tenantId: req.tenantId, leadId: req.params.leadId };
    const lead = await SalesLead.findOne(lookup)
      .populate('assignedAdminId', 'name email employeeId role department designation')
      .populate('assignedManagerId', 'name email employeeId role department designation')
      .populate('assignedTo', 'name email employeeId role reportingManagerName department designation')
      .populate('customer', 'customerId name companyName email mobile alternateMobile address city state country website industry')
      .lean();
    if (!lead) return res.status(404).json({ success: false, message: 'Lead not found in your company.' });
    const [communications, calls, followUps, quotations, deals] = await Promise.all([
      SalesConversation.find({ tenantId: req.tenantId, lead: lead._id }).select('conversationId platform lastMessageAt lastMessagePreview messages employee customerName').populate('employee', 'name employeeId').sort({ lastMessageAt: -1 }).limit(100).lean(),
      CallLog.find({ tenantId: req.tenantId, lead: lead._id }).select('callId employeeName direction durationSeconds callStatus outcome notes recordingUrl calledAt createdAt').sort({ calledAt: -1 }).limit(100).lean(),
      FollowUp.find({ tenantId: req.tenantId, $or: [{ lead: lead._id }, { leadCode: lead.leadId }] }).select('followUpId customerName followUpDate followUpTime followUpType status employeeName completionDetails rescheduleHistory createdAt updatedAt').sort({ followUpDate: -1 }).limit(100).lean(),
      Quotation.find({ tenantId: req.tenantId, salesLead: lead._id }).select('quotationNumber version title quotationDate validUntil totalAmount status sentToClientAt pdfUrl createdAt').sort({ quotationDate: -1 }).limit(25).lean(),
      SalesDeal.find({ tenantId: req.tenantId, $or: [{ linkedLead: lead._id }, { linkedLeadCode: lead.leadId }] }).select('dealId dealName stage dealValue expectedClosingDate linkedQuotationNumber ownerName wonAt lostAt lostReason stageHistory').sort({ updatedAt: -1 }).limit(25).lean(),
    ]);
    return res.json({ success: true, data: { ...lead, communications, calls, followUps, quotations, deals } });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

exports.getOwnerNewLeadNotifications = async (req, res) => {
  try {
    const since = new Date(req.query.since);
    if (Number.isNaN(since.getTime())) return res.status(400).json({ success: false, message: 'A valid last-checked timestamp is required.' });
    const checkedAt = new Date();
    const filter = { tenantId: req.tenantId, isArchived: { $ne: true }, createdAt: { $gt: since, $lte: checkedAt } };
    const [count, leads] = await Promise.all([
      SalesLead.countDocuments(filter),
      SalesLead.find(filter).select('leadId customerName projectName productInterestedIn createdAt').sort({ createdAt: -1 }).limit(10).lean(),
    ]);
    return res.json({ success: true, data: { count, leads, checkedAt } });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

exports.reassignOwnerLead = async (req, res) => {
  try {
    if (!['Owner', 'Business Owner'].includes(req.user.role)) return res.status(403).json({ success: false, message: 'Only a Business Owner can override lead assignments.' });
    const { adminId, managerId, employeeId, assigneeRole, reason } = req.body || {};
    const lead = await SalesLead.findOne({ _id: req.params.leadId, tenantId: req.tenantId });
    if (!lead) return res.status(404).json({ success: false, message: 'Lead not found in your company.' });
    const role = assigneeRole || (employeeId ? 'employee' : managerId ? 'manager' : adminId ? 'admin' : 'unassigned');
    if (!['admin', 'manager', 'employee', 'unassigned'].includes(role)) return res.status(400).json({ success: false, message: 'Choose a valid assignment level.' });
    let admin = adminId && role !== 'unassigned' ? await User.findOne({ _id: adminId, tenantId: req.tenantId, role: { $in: ['Admin', 'Business Admin'] }, accountStatus: 'Approved', isActive: { $ne: false } }).select('_id name').lean() : null;
    if ((role === 'admin' || adminId) && !admin) return res.status(400).json({ success: false, message: 'Choose an active company Admin.' });
    const manager = managerId ? await User.findOne({ _id: managerId, tenantId: req.tenantId, role: { $in: ['Sales Manager', 'Manager'] }, accountStatus: 'Approved', isActive: { $ne: false } }).select('_id name reportingAdminId reportingManagerName').lean() : null;
    if (role === 'manager' && (!managerId || !manager)) return res.status(400).json({ success: false, message: 'Choose an active Sales Manager from your company.' });
    if (['manager', 'employee'].includes(role)) {
      const managerAdminId = String(manager?.reportingAdminId || '');
      if (!admin && managerAdminId) admin = await User.findOne({ _id: managerAdminId, tenantId: req.tenantId, role: { $in: ['Admin', 'Business Admin'] }, accountStatus: 'Approved', isActive: { $ne: false } }).select('_id name').lean();
      if (!admin || (managerAdminId && managerAdminId !== String(admin._id))) return res.status(400).json({ success: false, message: 'Choose an Admin that matches the selected Manager reporting line.' });
    }
    if ((role === 'admin' || adminId) && !admin) return res.status(400).json({ success: false, message: 'Choose an active company Admin.' });
    const employee = employeeId ? await User.findOne({ _id: employeeId, tenantId: req.tenantId, role: { $in: ['Sales Executive', 'Sales Employee'] }, accountStatus: 'Approved', isActive: { $ne: false } }).select('_id name reportingManagerId reportingAdminId reportingManagerName').lean() : null;
    if (role === 'employee' && (!employeeId || !employee)) return res.status(400).json({ success: false, message: 'Choose an active Sales Employee from your company.' });
    if (role === 'employee' && (!manager || (String(employee.reportingManagerId || '') !== String(manager._id) && String(employee.reportingManagerName || '').trim().toLowerCase() !== String(manager.name || '').trim().toLowerCase()))) return res.status(400).json({ success: false, message: 'The selected Sales Employee must report to the selected Manager.' });
    if (role === 'employee' && employee.reportingAdminId && String(employee.reportingAdminId) !== String(admin?._id)) return res.status(400).json({ success: false, message: 'The selected Sales Employee does not report to the selected Admin.' });
    const note = String(reason || '').trim();
    if (note.length < 4) return res.status(400).json({ success: false, message: 'Add a short reason for this owner override.' });

    const previousManager = lead.assignedManagerName || '';
    const previousEmployee = lead.assignedToName || '';
    const previousAdmin = lead.assignedAdminName || '';
    const nextAdmin = role === 'admin' || (admin && ['manager', 'employee'].includes(role)) ? admin.name : role === 'unassigned' ? '' : previousAdmin;
    const nextManager = role === 'manager' || role === 'employee' ? manager.name : role === 'unassigned' || role === 'admin' ? '' : previousManager;
    const nextEmployee = role === 'employee' ? employee.name : role === 'unassigned' || role === 'admin' || role === 'manager' ? '' : previousEmployee;
    const nextAdminId = role === 'unassigned' ? null : role === 'admin' || admin ? admin?._id || null : lead.assignedAdminId || null;
    const nextManagerId = ['manager', 'employee'].includes(role) ? manager?._id || null : null;
    const nextEmployeeId = role === 'employee' ? employee?._id || null : null;
    const assignedAt = new Date();
    const historyEntry = {
      fromAdmin: previousAdmin,
      toAdmin: nextAdmin,
      fromManager: previousManager,
      toManager: nextManager,
      fromEmployee: previousEmployee,
      toEmployee: nextEmployee,
      fromAdminId: lead.assignedAdminId || null,
      toAdminId: nextAdminId,
      fromManagerId: lead.assignedManagerId || null,
      toManagerId: nextManagerId,
      fromEmployeeId: lead.assignedTo || null,
      toEmployeeId: nextEmployeeId,
      assigneeRole: role,
      assignedBy: req.user.name,
      assignedByRole: req.user.role,
      note,
      timestamp: assignedAt,
    };
    const timelineEntry = {
      type: 'Assigned',
      title: role === 'unassigned' ? 'Owner removed lead assignment' : `Owner assigned lead to ${nextAdmin || nextManager || nextEmployee}`,
      description: note,
      actorName: req.user.name,
      createdAt: assignedAt,
    };
    const leadUpdate = {
      $set: {
        assignedAdminId: nextAdminId, assignedAdminName: nextAdmin || undefined,
        assignedManagerId: nextManagerId, assignedManagerName: nextManager || undefined,
        assignedTo: nextEmployeeId, assignedToName: nextEmployee || 'Unassigned',
        assignedByName: req.user.name, assignedAt, assignmentNotes: note,
        ...(role !== 'unassigned' && ['New', 'Under Review'].includes(lead.lifecycleStage) ? { lifecycleStage: 'Assigned' } : {}),
      },
      $push: { assignmentHistory: historyEntry, timeline: { $each: [timelineEntry], $position: 0 } },
      $inc: { __v: 1 },
    };
    const updatedLead = await SalesLead.findOneAndUpdate(
      { _id: lead._id, tenantId: req.tenantId, __v: lead.__v || 0 },
      leadUpdate,
      { new: true, runValidators: true },
    ).select('_id leadId customerName');
    if (!updatedLead) return res.status(409).json({ success: false, message: 'This lead changed while you were assigning it. Refresh the page and try again.' });
    await PlatformAuditLog.create({ actor: req.user._id, actorName: req.user.name || 'Business Owner', actorEmail: req.user.email, action: 'lead.owner_reassigned', targetType: 'SalesLead', targetId: String(lead._id), targetLabel: lead.leadId, tenantId: req.tenantId, reason: note, details: { assigneeRole: role, fromAdmin: previousAdmin, toAdmin: nextAdmin, fromManager: previousManager, toManager: nextManager, fromEmployee: previousEmployee, toEmployee: nextEmployee }, source: 'Business Owner Lead Management' });
    const recipientId = req.body?.notifyAssignee === false ? null : role === 'admin' ? admin?._id : role === 'manager' || role === 'employee' ? (role === 'manager' ? manager?._id : employee?._id) : null;
    if (recipientId) {
      const notifCount = await EmployeeNotification.countDocuments({ tenantId: req.tenantId });
      await EmployeeNotification.create({ tenantId: req.tenantId, notifId: `NTF-${String(notifCount + 1).padStart(6, '0')}`, employee: recipientId, category: 'Lead', title: 'Lead assigned by Business Owner', message: `${lead.leadId} · ${lead.customerName}: ${note}`, relatedType: 'SalesLead', relatedId: String(lead._id) });
    }
    return res.json({ success: true, message: 'Lead assignment updated.', data: { _id: updatedLead._id } });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

exports.archiveOwnerLeads = async (req, res) => {
  try {
    if (!['Owner', 'Business Owner'].includes(req.user.role)) return res.status(403).json({ success: false, message: 'Only the Business Owner can archive company leads.' });
    const ids = [...new Set((Array.isArray(req.body?.leadIds) ? req.body.leadIds : []).map(String))];
    const reason = String(req.body?.reason || '').trim();
    if (!ids.length || ids.length > 100 || ids.some((id) => !mongoose.Types.ObjectId.isValid(id))) return res.status(400).json({ success: false, message: 'Select between 1 and 100 valid lead records.' });
    if (reason.length < 4) return res.status(400).json({ success: false, message: 'Add a short archive reason.' });
    const leads = await SalesLead.find({ _id: { $in: ids }, tenantId: req.tenantId, isArchived: { $ne: true } }).select('_id leadId customerName timeline').lean();
    if (leads.length !== ids.length) return res.status(404).json({ success: false, message: 'One or more selected leads are unavailable in this company or already archived.' });
    const timestamp = new Date();
    await Promise.all(leads.map((lead) => SalesLead.updateOne({ _id: lead._id, tenantId: req.tenantId }, { $set: { isArchived: true }, $push: { timeline: { type: 'StatusChange', title: 'Lead archived by Business Owner', description: reason, actorName: req.user.name, createdAt: timestamp } } })));
    await PlatformAuditLog.create({ actor: req.user._id, actorName: req.user.name || 'Business Owner', actorEmail: req.user.email, action: 'lead.bulk_archived', targetType: 'SalesLead', targetLabel: `${leads.length} leads`, tenantId: req.tenantId, reason, details: { leadIds: leads.map((lead) => lead.leadId) }, source: 'Business Owner Lead Management' });
    return res.json({ success: true, message: `${leads.length} leads archived.`, data: { archived: leads.length } });
  } catch (err) { return res.status(500).json({ success: false, message: err.message }); }
};

exports.auditOwnerLeadExport = async (req, res) => {
  try {
    if (!['Owner', 'Business Owner'].includes(req.user.role)) return res.status(403).json({ success: false, message: 'Only the Business Owner can export company leads.' });
    const count = Math.max(0, Math.min(1000000, Number(req.body?.count) || 0));
    await PlatformAuditLog.create({ actor: req.user._id, actorName: req.user.name || 'Business Owner', actorEmail: req.user.email, action: 'lead.exported', targetType: 'SalesLead', targetLabel: `${count} lead records`, tenantId: req.tenantId, reason: 'Business Owner exported lead records', details: { count, format: String(req.body?.format || 'CSV'), filters: req.body?.filters || {} }, source: 'Business Owner Lead Management' });
    return res.json({ success: true });
  } catch (err) { return res.status(500).json({ success: false, message: err.message }); }
};

exports.updateOwnerLeadPriority = async (req, res) => {
  try {
    if (!['Owner', 'Business Owner'].includes(req.user.role)) return res.status(403).json({ success: false, message: 'Only the Business Owner can update lead priority.' });
    const ids = [...new Set((Array.isArray(req.body?.leadIds) ? req.body.leadIds : []).map(String))];
    const priority = String(req.body?.priority || '');
    if (!ids.length || ids.length > 100 || ids.some((id) => !mongoose.Types.ObjectId.isValid(id))) return res.status(400).json({ success: false, message: 'Select between 1 and 100 valid lead records.' });
    if (!['Low', 'Medium', 'High', 'Urgent'].includes(priority)) return res.status(400).json({ success: false, message: 'Choose a valid lead priority.' });
    const result = await SalesLead.updateMany({ _id: { $in: ids }, tenantId: req.tenantId, isArchived: { $ne: true } }, { $set: { priority } });
    if (result.matchedCount !== ids.length) return res.status(404).json({ success: false, message: 'One or more selected leads are unavailable.' });
    await PlatformAuditLog.create({ actor: req.user._id, actorName: req.user.name || 'Business Owner', actorEmail: req.user.email, action: 'lead.bulk_priority_updated', targetType: 'SalesLead', targetLabel: `${ids.length} leads`, tenantId: req.tenantId, reason: `Priority changed to ${priority}`, details: { leadIds: ids, priority }, source: 'Business Owner Lead Management' });
    return res.json({ success: true, message: `Priority updated for ${ids.length} leads.` });
  } catch (err) { return res.status(500).json({ success: false, message: err.message }); }
};

exports.getOwnerDashboard = async (req, res) => {
  try {
    const tenantId = req.tenantId;
    const [tenant, users, customers, leads, deals, quotations, invoices, payments, tickets, conversations, config, overdueTasks, followUps, teamTasks] = await Promise.all([
      Tenant.findById(tenantId).lean(),
      User.find({ tenantId }).select('-password -activeSessions').sort({ createdAt: -1 }).lean(),
      Customer.find({ tenantId }).populate('assignedEmployee', 'name employeeId role reportingManagerName department').sort({ createdAt: -1 }).lean(),
      SalesLead.find({ tenantId }).sort({ createdAt: -1 }).lean(),
      SalesDeal.find({ tenantId }).sort({ createdAt: -1 }).lean(),
      Quotation.find({ tenantId })
        .populate({ path: 'createdBy', select: 'name employeeId role reportingManagerId', populate: { path: 'reportingManagerId', select: 'name employeeId' } })
        .sort({ createdAt: -1 }).lean(),
      Invoice.find({ tenantId }).populate('customer', 'name companyName customerId email mobile').sort({ createdAt: -1 }).lean(),
      Payment.find({ tenantId }).populate('customer', 'name companyName customerId email mobile').sort({ createdAt: -1 }).lean(),
      SupportTicket.find({ tenantId }).populate('assignedTo', 'name employeeId role reportingManagerName department').populate('customer', 'name companyName customerId email mobile').sort({ createdAt: -1 }).lean(),
      SalesConversation.find({ tenantId }).populate('employee', 'name employeeId role reportingManagerName department').populate('customer', 'name companyName customerId email mobile').populate('lead', 'leadId customerName companyName').sort({ lastMessageAt: -1 }).lean(),
      BusinessAdminConfig.findOne({ tenantId }).lean(),
      Task.find({ tenantId, $or: [{ status: 'Overdue' }, { status: { $in: ['Pending', 'In Progress'] }, dueDate: { $lt: new Date() } }] })
        .select('taskId title taskType priority dueDate status assignedTo customer')
        .sort({ dueDate: 1 })
        .limit(200)
        .lean(),
      FollowUp.find({ tenantId })
        .populate('employee', 'name employeeId role reportingManagerName department')
        .populate('lead', 'leadId customerName companyName lifecycleStage')
        .sort({ followUpDate: -1 })
        .lean(),
      Task.find({ tenantId })
        .populate('assignedTo', 'name employeeId role reportingManagerName department')
        .populate('createdBy', 'name employeeId')
        .populate('customer', 'name companyName')
        .sort({ dueDate: -1 })
        .lean(),
    ]);
    const adminActivity = await PlatformAuditLog.find({ tenantId, targetType: 'User', action: /^team\.admin_/ }).sort({ createdAt: -1 }).limit(100).lean();

    const wonDeals = deals.filter((d) => d.stage === 'Won');
    const wonRevenue = wonDeals.reduce((s, d) => s + (Number(d.dealValue) || 0), 0);
    const pipelineValue = deals.filter((d) => !['Won', 'Lost'].includes(d.stage)).reduce((s, d) => s + (Number(d.dealValue) || 0), 0);
    const invoicedAmount = invoices.reduce((s, i) => s + (Number(i.totalAmount || i.amount) || 0), 0);
    const collectedAmount = payments.filter((p) => ['Verified', 'Completed', 'Paid'].includes(p.status)).reduce((s, p) => s + (Number(p.amount) || 0), 0);

    return res.status(200).json({
      success: true,
      data: {
        owner: {
          _id: req.user._id,
          name: req.user.name,
          email: req.user.email,
          role: req.user.role,
          employeeId: req.user.employeeId,
        },
        tenant: tenant || {},
        kpis: {
          totalEmployees: users.filter((u) => !['Owner', 'Business Owner', 'Super Admin'].includes(u.role)).length,
          activeEmployees: users.filter((u) => !['Owner', 'Business Owner', 'Super Admin'].includes(u.role) && u.accountStatus === 'Approved' && u.isActive !== false).length,
          totalAdmins: users.filter((u) => u.role === 'Admin' || u.role === 'Business Admin').length,
          totalManagers: users.filter((u) => u.role === 'Sales Manager').length,
          totalExecutives: users.filter((u) => u.role === 'Sales Executive').length,
          totalCustomers: customers.length,
          totalLeads: leads.length,
          unassignedLeads: leads.filter((l) => !l.assignedTo).length,
          totalDeals: deals.length,
          wonDeals: wonDeals.length,
          wonRevenue,
          pipelineValue,
          invoicedAmount,
          collectedAmount,
          pendingQuotations: quotations.filter((q) => q.status === 'Pending Approval' || q.status === 'Pending').length,
          openTickets: tickets.filter((t) => t.status !== 'Resolved' && t.status !== 'Closed').length,
          overdueTasks: overdueTasks.length,
        },
        users,
        customers,
        leads,
        deals,
        quotations,
        invoices,
        payments,
        tickets,
        conversations,
        overdueTasks,
        followUps,
        teamTasks,
        adminActivity,
        config: config || {},
      },
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

const leadOwnerFields = ['customerName', 'companyName', 'phone', 'alternatePhone', 'email', 'location', 'address', 'website', 'designation', 'source', 'campaignName', 'productInterestedIn', 'estimatedBudget', 'quantity', 'expectedTimeline', 'businessRequirements', 'specialInstructions', 'priority', 'lifecycleStage', 'activityOutcome', 'lostReason', 'nextFollowUpAt'];
const dealOwnerFields = ['dealName', 'customerName', 'companyName', 'productService', 'dealValue', 'probability', 'stage', 'expectedClosingDate', 'nextAction', 'lostReason'];

exports.createOwnerSalesRecord = async (req, res) => {
  try {
    const { recordType, ...payload } = req.body;
    const tenantId = req.tenantId;
    if (recordType === 'lead') {
      if (!String(payload.customerName || '').trim() || !String(payload.phone || '').trim()) return res.status(400).json({ success: false, message: 'Lead name and phone are required.' });
      const count = await SalesLead.countDocuments({ tenantId });
      const lead = await SalesLead.create({
        tenantId, leadId: `LD-${count + 1001}`, customerName: payload.customerName.trim(), companyName: payload.companyName,
        phone: String(payload.phone).trim(), email: payload.email, source: payload.source || 'Manual Entry',
        productInterestedIn: payload.productInterestedIn || 'Enterprise CRM Suite', estimatedBudget: Number(payload.estimatedBudget) || 0,
        priority: payload.priority || 'Medium', lifecycleStage: payload.lifecycleStage || 'New', assignedTo: null,
        assignedToName: 'Unassigned', timeline: [{ type: 'Created', title: 'Lead created by business owner', actorName: req.user.name }],
      });
      return res.status(201).json({ success: true, data: lead });
    }
    if (recordType === 'deal') {
      if (!String(payload.dealName || '').trim() || !String(payload.customerName || '').trim() || !String(payload.productService || '').trim()) return res.status(400).json({ success: false, message: 'Deal name, customer, and product/service are required.' });
      const count = await SalesDeal.countDocuments({ tenantId });
      const deal = await SalesDeal.create({
        tenantId, dealId: `DEAL-${count + 3001}`, dealName: payload.dealName.trim(), customerName: payload.customerName.trim(),
        companyName: payload.companyName, productService: payload.productService.trim(), dealValue: Number(payload.dealValue) || 0,
        stage: payload.stage || 'New Opportunity', expectedClosingDate: payload.expectedClosingDate || undefined,
        nextAction: payload.nextAction, owner: req.user._id, ownerName: req.user.name,
        stageHistory: [{ fromStage: 'Created', toStage: payload.stage || 'New Opportunity', actorName: req.user.name, note: 'Created by business owner' }],
      });
      return res.status(201).json({ success: true, data: deal });
    }
    return res.status(400).json({ success: false, message: 'Choose a valid sales record type.' });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

exports.updateOwnerSalesRecord = async (req, res) => {
  try {
    const { recordType, ...payload } = req.body;
    const Model = recordType === 'lead' ? SalesLead : recordType === 'deal' ? SalesDeal : null;
    if (!Model) return res.status(400).json({ success: false, message: 'Choose a valid sales record type.' });
    const fields = recordType === 'lead' ? leadOwnerFields : dealOwnerFields;
    const updates = Object.fromEntries(fields.filter((field) => payload[field] !== undefined).map((field) => [field, payload[field]]));
    if (updates.email !== undefined) updates.email = String(updates.email).trim().toLowerCase();
    if (updates.dealValue !== undefined) updates.dealValue = Number(updates.dealValue) || 0;
    if (updates.estimatedBudget !== undefined) updates.estimatedBudget = Number(updates.estimatedBudget) || 0;
    if (recordType === 'deal' && updates.stage) {
      const current = await SalesDeal.findOne({ _id: req.params.recordId, tenantId: req.tenantId });
      if (!current) return res.status(404).json({ success: false, message: 'Sales record not found in your company.' });
      if (updates.stage !== current.stage) current.stageHistory.push({ fromStage: current.stage, toStage: updates.stage, actorName: req.user.name, note: 'Updated by business owner' });
      if (updates.dealValue !== undefined && updates.dealValue !== current.dealValue) current.valueHistory.push({ previousValue: current.dealValue, newValue: updates.dealValue, updatedBy: req.user.name });
      Object.assign(current, updates);
      const probabilityByStage = { 'New Opportunity': 15, Qualification: 30, 'Requirement Analysis': 45, Proposal: 60, Negotiation: 75, 'Verbal Confirmation': 90, Won: 100, Lost: 0 };
      if (updates.probability === undefined) current.probability = probabilityByStage[current.stage] ?? current.probability;
      if (current.stage === 'Won' && !current.wonAt) current.wonAt = new Date();
      if (current.stage === 'Lost' && !current.lostAt) current.lostAt = new Date();
      await current.save();
      return res.status(200).json({ success: true, data: current });
    }
    const updated = await Model.findOneAndUpdate({ _id: req.params.recordId, tenantId: req.tenantId }, { $set: updates }, { new: true, runValidators: true });
    if (!updated) return res.status(404).json({ success: false, message: 'Sales record not found in your company.' });
    return res.status(200).json({ success: true, data: updated });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

exports.deleteOwnerSalesRecord = async (req, res) => {
  try {
    const { recordType, confirmation } = req.body;
    const Model = recordType === 'lead' ? SalesLead : recordType === 'deal' ? SalesDeal : null;
    if (!Model) return res.status(400).json({ success: false, message: 'Choose a valid sales record type.' });
    if (confirmation !== 'DELETE') return res.status(400).json({ success: false, message: 'Type DELETE to confirm permanent removal.' });
    if (recordType === 'lead' && await SalesDeal.exists({ tenantId: req.tenantId, linkedLead: req.params.recordId })) {
      return res.status(409).json({ success: false, message: 'This lead is linked to a deal. Remove or relink the deal before deleting this lead.' });
    }
    const deleted = await Model.findOneAndDelete({ _id: req.params.recordId, tenantId: req.tenantId });
    if (!deleted) return res.status(404).json({ success: false, message: 'Sales record not found in your company.' });
    return res.status(200).json({ success: true, message: `${recordType === 'lead' ? 'Lead' : 'Deal'} removed.` });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

exports.appointBusinessAdmin = async (req, res) => {
  try {
    const tenantId = req.tenantId;
    const { name, email, password, mobile, department, designation, role, reportingManagerId, reportingManagerName, reportingAdminId, joiningDate } = req.body;
    const allowedRole = ['Admin', 'Sales Manager', 'Sales Executive'].includes(role) ? role : 'Admin';
    const roleDepartment = allowedRole === 'Admin' ? 'Administration' : 'Sales';
    const suppliedDepartment = String(department || '').trim();
    const normalizedDepartment = allowedRole !== 'Admin' && suppliedDepartment.toLowerCase() === 'administration'
      ? roleDepartment
      : (suppliedDepartment || roleDepartment);
    const normalizedDesignation = String(designation || '').trim() || (allowedRole === 'Admin' ? 'Business Administrator' : allowedRole);
    const cleanName = String(name || '').trim();
    const cleanEmail = String(email || '').trim().toLowerCase();
    const cleanMobile = String(mobile || '').replace(/[\s()+-]/g, '');
    if (!cleanName || !cleanEmail || !/^\S+@\S+\.\S+$/.test(cleanEmail)) return res.status(400).json({ success: false, message: 'Enter a valid full name and email address.' });
    if (!/^\d{7,15}$/.test(cleanMobile)) return res.status(400).json({ success: false, message: 'Enter a valid mobile number with 7 to 15 digits.' });
    if (allowedRole === 'Admin' && (!normalizedDepartment || !normalizedDesignation)) return res.status(400).json({ success: false, message: 'Department and designation are required for an Admin.' });
    const joining = joiningDate ? new Date(joiningDate) : new Date();
    if (Number.isNaN(joining.getTime())) return res.status(400).json({ success: false, message: 'Enter a valid joining date.' });
    let selectedManager = null;
    if (allowedRole === 'Sales Executive') {
      // A new Sales Executive is unassigned unless the owner explicitly chooses a Manager.
      // Derive the reporting Admin from that Manager to avoid stale or mismatched form values.
      if (reportingManagerId) {
        const manager = await User.findOne({ _id: reportingManagerId, tenantId, role: { $in: ['Sales Manager', 'Manager'] }, isActive: { $ne: false }, accountStatus: 'Approved' }).select('_id name reportingAdminId').lean();
        if (!manager) return res.status(400).json({ success: false, message: 'Choose an active Manager from this company.' });
        const managerAdminId = manager.reportingAdminId?._id || manager.reportingAdminId;
        if (!managerAdminId) return res.status(400).json({ success: false, message: 'The selected Manager is not linked to an Admin.' });
        const admin = await User.findOne({ _id: managerAdminId, tenantId, role: { $in: ['Admin', 'Business Admin'] }, isActive: { $ne: false }, accountStatus: 'Approved' }).select('_id').lean();
        if (!admin || (reportingAdminId && String(reportingAdminId) !== String(admin._id))) return res.status(400).json({ success: false, message: 'The selected Manager has an invalid Admin assignment.' });
        selectedManager = { ...manager, reportingAdminId: admin._id };
      }
    }
    if (allowedRole === 'Sales Manager' && reportingAdminId) {
      const admin = await User.findOne({ _id: reportingAdminId, tenantId, role: { $in: ['Admin', 'Business Admin'] }, isActive: { $ne: false }, accountStatus: 'Approved' }).select('_id name').lean();
      if (!admin) return res.status(400).json({ success: false, message: 'Select an active Admin from this company.' });
    }
    const exists = await User.findOne({ tenantId, email: cleanEmail }).select('_id').lean();
    if (exists) return res.status(409).json({ success: false, message: 'An account with this email already exists in your company.' });

    let employeeId;
    const idPrefix = allowedRole === 'Admin' ? 'ADM' : allowedRole === 'Sales Manager' ? 'MGR' : 'EMP';
    do {
      employeeId = `${idPrefix}-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
    } while (await User.exists({ tenantId, employeeId }));
    const requiresInvitation = false;
    const invitationToken = null;
    const generatedPassword = password;
    const adminUser = await User.create({
      tenantId,
      name: cleanName,
      email: cleanEmail,
      password: generatedPassword,
      mobile: String(mobile).trim(),
      role: allowedRole,
      employeeId,
      department: normalizedDepartment,
      designation: normalizedDesignation,
      reportingManagerId: allowedRole === 'Sales Executive' ? selectedManager?._id : (reportingManagerId || undefined),
      reportingManagerName: allowedRole === 'Sales Executive' ? selectedManager?.name : (reportingManagerName || undefined),
      reportingAdminId: allowedRole === 'Sales Executive' ? selectedManager?.reportingAdminId : (reportingAdminId || undefined),
      joiningDate: joining,
      accountStatus: requiresInvitation ? 'Pending' : 'Approved',
      isActive: !requiresInvitation,
      invitationStatus: requiresInvitation ? 'Pending' : 'Not Required',
      invitationTokenHash: invitationToken ? crypto.createHash('sha256').update(invitationToken).digest('hex') : undefined,
      invitationExpiresAt: invitationToken ? new Date(Date.now() + 48 * 60 * 60 * 1000) : undefined,
      permissions: allowedRole === 'Admin' ? [] : ['view', 'create', 'edit', 'export', 'approve', 'assign'],
    });
    await PlatformAuditLog.create({ actor: req.user._id, actorName: req.user.name || 'Business Owner', actorEmail: req.user.email, action: requiresInvitation ? (allowedRole === 'Admin' ? 'team.admin_invited' : 'team.sales_employee_invited') : 'team.manager_created', targetType: 'User', targetId: String(adminUser._id), targetLabel: adminUser.email, tenantId, reason: `Business Owner created a ${allowedRole} account`, details: { employeeId: adminUser.employeeId, department: adminUser.department, reportingAdminId: adminUser.reportingAdminId ? String(adminUser.reportingAdminId) : null, reportingManagerId: adminUser.reportingManagerId ? String(adminUser.reportingManagerId) : null, invitationExpiresAt: adminUser.invitationExpiresAt }, source: 'Business Owner Team Management' });
    return res.status(201).json({ success: true, data: { _id: adminUser._id, name: adminUser.name, email: adminUser.email, role: adminUser.role, employeeId: adminUser.employeeId, invitationStatus: adminUser.invitationStatus, invitationExpiresAt: adminUser.invitationExpiresAt, invitationToken } });
  } catch (err) {
    if (err.code === 11000) return res.status(409).json({ success: false, message: 'An account with this email or Admin ID already exists in your company.' });
    return res.status(500).json({ success: false, message: err.message });
  }
};

exports.resendBusinessAdminInvitation = async (req, res) => {
  try {
    const admin = await User.findOne({ _id: req.params.userId, tenantId: req.tenantId, role: { $in: ['Admin', 'Business Admin', 'Sales Executive'] }, invitationStatus: 'Pending', accountStatus: 'Pending' });
    if (!admin) return res.status(404).json({ success: false, message: 'Pending Admin or Sales Employee invitation was not found in your company.' });
    const token = crypto.randomBytes(32).toString('hex');
    admin.invitationTokenHash = crypto.createHash('sha256').update(token).digest('hex');
    admin.invitationExpiresAt = new Date(Date.now() + 48 * 60 * 60 * 1000);
    await admin.save();
    await PlatformAuditLog.create({ actor: req.user._id, actorName: req.user.name || 'Business Owner', actorEmail: req.user.email, action: admin.role === 'Sales Executive' ? 'team.sales_employee_invitation_resent' : 'team.admin_invitation_resent', targetType: 'User', targetId: String(admin._id), targetLabel: admin.email, tenantId: req.tenantId, reason: 'Business Owner generated a replacement single-use account invitation', details: { invitationExpiresAt: admin.invitationExpiresAt }, source: 'Business Owner Team Management' });
    return res.json({ success: true, data: { invitationToken: token, invitationExpiresAt: admin.invitationExpiresAt } });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

exports.createBusinessAdminPasswordReset = async (req, res) => {
  try {
    const admin = await User.findOne({ _id: req.params.userId, tenantId: req.tenantId, role: { $in: ['Admin', 'Business Admin', 'Sales Executive'] }, isActive: true, accountStatus: 'Approved' });
    if (!admin) return res.status(404).json({ success: false, message: 'Active Admin or Sales Employee account was not found in your company.' });
    const token = crypto.randomBytes(32).toString('hex');
    admin.passwordResetTokenHash = crypto.createHash('sha256').update(token).digest('hex');
    admin.passwordResetExpiresAt = new Date(Date.now() + 60 * 60 * 1000);
    await admin.save();
    await PlatformAuditLog.create({ actor: req.user._id, actorName: req.user.name || 'Business Owner', actorEmail: req.user.email, action: admin.role === 'Sales Executive' ? 'team.sales_employee_password_reset_requested' : 'team.admin_password_reset_requested', targetType: 'User', targetId: String(admin._id), targetLabel: admin.email, tenantId: req.tenantId, reason: 'Business Owner generated a one-time, expiring password-reset link', details: { expiresAt: admin.passwordResetExpiresAt }, source: 'Business Owner Team Management' });
    return res.json({ success: true, data: { passwordResetToken: token, expiresAt: admin.passwordResetExpiresAt } });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

exports.updateAdminByOwner = async (req, res) => {
  try {
    const tenantId = req.tenantId;
    const { userId } = req.params;
    const { accountStatus, isActive, permissions, department, designation, name, mobile, joiningDate, reason, reassignManagerToAdminId } = req.body;
    const update = {};
    if (accountStatus) update.accountStatus = accountStatus;
    if (typeof isActive === 'boolean') update.isActive = isActive;
    if (Array.isArray(permissions)) update.permissions = permissions;
    if (department !== undefined) {
      if (!String(department).trim()) return res.status(400).json({ success: false, message: 'Department is required.' });
      update.department = String(department).trim();
    }
    if (designation !== undefined) {
      if (!String(designation).trim()) return res.status(400).json({ success: false, message: 'Designation is required.' });
      update.designation = String(designation).trim();
    }
    if (name !== undefined) {
      if (!String(name).trim()) return res.status(400).json({ success: false, message: 'Full name is required.' });
      update.name = String(name).trim();
    }
    if (mobile !== undefined) {
      const digits = String(mobile).replace(/[\s()+-]/g, '');
      if (!/^\d{7,15}$/.test(digits)) return res.status(400).json({ success: false, message: 'Enter a valid mobile number with 7 to 15 digits.' });
      update.mobile = String(mobile).trim();
    }
    if (joiningDate !== undefined) {
      const date = new Date(joiningDate);
      if (Number.isNaN(date.getTime())) return res.status(400).json({ success: false, message: 'Enter a valid joining date.' });
      update.joiningDate = date;
    }
    const admin = await User.findOne({ _id: userId, tenantId, role: { $in: ['Admin', 'Business Admin'] } });
    if (!admin) return res.status(404).json({ success: false, message: 'Admin account not found in your company.' });
    if (update.name && update.name !== admin.name) {
      await User.updateMany(
        { tenantId, role: 'Sales Manager', $or: [{ reportingAdminId: admin._id }, { reportingManagerName: admin.name }] },
        { $set: { reportingAdminId: admin._id, reportingManagerName: update.name } },
      );
    }
    let reassignedManagers = 0;
    if (isActive === false || accountStatus === 'Suspended') {
      if (!String(reason || '').trim()) return res.status(400).json({ success: false, message: 'A reason is required to deactivate an Admin.' });
      const managers = await User.find({ tenantId, role: 'Sales Manager', $or: [{ reportingAdminId: admin._id }, { reportingManagerName: admin.name }] }).select('_id').lean();
      if (managers.length) {
        const replacement = reassignManagerToAdminId && reassignManagerToAdminId !== String(admin._id)
          ? await User.findOne({ _id: reassignManagerToAdminId, tenantId, role: { $in: ['Admin', 'Business Admin'] }, isActive: { $ne: false }, accountStatus: 'Approved' }).select('_id name').lean()
          : null;
        if (!replacement) return res.status(409).json({ success: false, message: `Reassign ${managers.length} manager(s) to another active Admin before deactivation.` });
        const result = await User.updateMany({ tenantId, role: 'Sales Manager', _id: { $in: managers.map((manager) => manager._id) } }, { $set: { reportingAdminId: replacement._id, reportingManagerName: replacement.name } });
        reassignedManagers = result.modifiedCount || 0;
      }
      admin.activeSessions = [];
      update.isActive = false;
      update.accountStatus = 'Approved';
    }
    if (isActive === true) update.isActive = true;
    Object.assign(admin, update);
    await admin.save();
    const updated = await User.findOne({ _id: admin._id, tenantId }).select('-password -activeSessions -invitationTokenHash').lean();
    await PlatformAuditLog.create({ actor: req.user._id, actorName: req.user.name || 'Business Owner', actorEmail: req.user.email, action: isActive === false ? 'team.admin_deactivated' : isActive === true ? 'team.admin_activated' : 'team.admin_updated', targetType: 'User', targetId: String(admin._id), targetLabel: admin.email, tenantId, reason: String(reason || 'Business Owner updated an Admin profile').trim(), details: { fields: Object.keys(update), reassignedManagers }, source: 'Business Owner Team Management' });
    return res.status(200).json({ success: true, data: updated });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

const OWNER_MANAGEABLE_ROLES = ['Admin', 'Business Admin', 'Sales Manager', 'Sales Executive', 'Support Executive', 'Accounts User'];
const OWNER_MANAGEABLE_PERMISSIONS = ['view', 'create', 'edit', 'delete', 'export', 'import', 'assign', 'transfer', 'approve', 'verify', 'archive', 'restore'];
const OWNER_PROTECTED_TEAM_ROLES = ['Owner', 'Business Owner', 'Super Admin'];

exports.updateStaffByOwner = async (req, res) => {
  try {
    const staff = await User.findOne({ _id: req.params.userId, tenantId: req.tenantId });
    if (!staff || OWNER_PROTECTED_TEAM_ROLES.includes(staff.role)) {
      return res.status(404).json({ success: false, message: 'Staff account not found in your company.' });
    }

    const body = req.body || {};
    const update = {};
    const stringFields = ['name', 'mobile', 'employeeId', 'department', 'designation', 'reportingManagerName', 'availabilityStatus', 'avatar'];
    for (const field of stringFields) {
      if (body[field] !== undefined) update[field] = typeof body[field] === 'string' ? body[field].trim() : body[field];
    }
    const effectiveRole = body.role || staff.role;
    if (['Sales Manager', 'Sales Executive'].includes(effectiveRole)) {
      const departmentValue = body.department !== undefined ? String(body.department || '').trim() : String(staff.department || '').trim();
      if (!departmentValue || departmentValue.toLowerCase() === 'administration') update.department = 'Sales';
      const designationValue = body.designation !== undefined ? String(body.designation || '').trim() : String(staff.designation || '').trim();
      if (!designationValue || ['admin', 'business administrator'].includes(designationValue.toLowerCase())) update.designation = effectiveRole;
    }
    if (body.name !== undefined && !update.name) {
      return res.status(400).json({ success: false, message: 'Employee name cannot be empty.' });
    }
    if (body.email !== undefined) {
      const email = String(body.email).trim().toLowerCase();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        return res.status(400).json({ success: false, message: 'Enter a valid work email address.' });
      }
      const duplicate = await User.findOne({ tenantId: req.tenantId, email, _id: { $ne: staff._id } }).select('_id').lean();
      if (duplicate) return res.status(409).json({ success: false, message: 'That email is already used by another account in this company.' });
      update.email = email;
    }
    if (body.role !== undefined) {
      if (!OWNER_MANAGEABLE_ROLES.includes(body.role)) {
        return res.status(400).json({ success: false, message: 'Choose a valid company staff role.' });
      }
      update.role = body.role;
    }
    if (body.permissions !== undefined) {
      if (!Array.isArray(body.permissions) || body.permissions.some((permission) => !OWNER_MANAGEABLE_PERMISSIONS.includes(permission))) {
        return res.status(400).json({ success: false, message: 'One or more permissions are invalid.' });
      }
      update.permissions = [...new Set(body.permissions)];
    }
    if (body.monthlySalesTarget !== undefined) {
      const target = Number(body.monthlySalesTarget);
      if (!Number.isFinite(target) || target < 0) return res.status(400).json({ success: false, message: 'Monthly target must be zero or a positive number.' });
      update.monthlySalesTarget = target;
    }
    if (body.joiningDate !== undefined && String(body.joiningDate || '').trim()) {
      const joiningDate = new Date(body.joiningDate);
      if (Number.isNaN(joiningDate.getTime())) return res.status(400).json({ success: false, message: 'Enter a valid joining date.' });
      update.joiningDate = joiningDate;
    }
    if (effectiveRole === 'Sales Manager' && body.reportingAdminId !== undefined) {
      const reportingAdminId = String(body.reportingAdminId || '').trim();
      if (!reportingAdminId) {
        update.reportingAdminId = null;
        update.reportingManagerName = '';
      } else {
        const reportingAdmin = await User.findOne({ _id: reportingAdminId, tenantId: req.tenantId, role: { $in: ['Admin', 'Business Admin'] }, isActive: { $ne: false }, accountStatus: 'Approved' }).select('_id name').lean();
        if (!reportingAdmin) return res.status(400).json({ success: false, message: 'Select an active Admin from this company.' });
        update.reportingAdminId = reportingAdmin._id;
        update.reportingManagerName = reportingAdmin.name;
      }
    }
    if (['Sales Executive', 'Sales Employee', 'Sales'].includes(effectiveRole) && (body.reportingManagerId !== undefined || body.reportingAdminId !== undefined)) {
      const requestedManagerId = body.reportingManagerId === undefined ? String(staff.reportingManagerId || '') : String(body.reportingManagerId || '').trim();
      const requestedAdminId = body.reportingAdminId === undefined ? String(staff.reportingAdminId || '') : String(body.reportingAdminId || '').trim();
      const manager = requestedManagerId
        ? await User.findOne({ _id: requestedManagerId, tenantId: req.tenantId, role: { $in: ['Sales Manager', 'Manager'] }, isActive: { $ne: false }, accountStatus: 'Approved' }).select('_id name reportingAdminId').lean()
        : null;
      const resolvedAdminId = requestedAdminId || String(manager?.reportingAdminId || '');
      const admin = resolvedAdminId
        ? await User.findOne({ _id: resolvedAdminId, tenantId: req.tenantId, role: { $in: ['Admin', 'Business Admin'] }, isActive: { $ne: false }, accountStatus: 'Approved' }).select('_id').lean()
        : null;
      if (!admin) return res.status(400).json({ success: false, message: 'Choose an active Admin from this company.' });
      if (requestedManagerId && (!manager || String(manager.reportingAdminId || '') !== String(admin._id))) {
        return res.status(400).json({ success: false, message: 'Choose an active Manager reporting to the selected active Admin.' });
      }
      update.reportingAdminId = admin._id;
      update.reportingManagerId = manager?._id || null;
      update.reportingManagerName = manager?.name || '';
    }
    if (body.accountStatus !== undefined) {
      if (!['Pending', 'Approved', 'Rejected'].includes(body.accountStatus)) return res.status(400).json({ success: false, message: 'Choose a valid account status.' });
      update.accountStatus = body.accountStatus;
    }
    if (body.isActive !== undefined) {
      if (typeof body.isActive !== 'boolean') return res.status(400).json({ success: false, message: 'Active state must be true or false.' });
      update.isActive = body.isActive;
    }

    if (['Sales Manager', 'Sales Executive'].includes(staff.role) && body.isActive === false && !String(body.reason || '').trim()) {
      return res.status(400).json({ success: false, message: 'A reason is required to deactivate this account.' });
    }
    if (['Sales Manager', 'Sales Executive'].includes(staff.role) && body.isActive === false) {
      staff.activeSessions = [];
      update.accountStatus = 'Approved';
    }
    if (['Sales Manager', 'Sales Executive'].includes(staff.role) && body.isActive === true) update.accountStatus = 'Approved';

    Object.assign(staff, update);
    await staff.save();
    const safeStaff = await User.findOne({ _id: staff._id, tenantId: req.tenantId }).select('-password -activeSessions').lean();
    if (['Sales Manager', 'Manager', 'Sales Executive', 'Sales Employee', 'Sales'].includes(staff.role)) {
      const employee = ['Sales Executive', 'Sales Employee', 'Sales'].includes(staff.role);
      const prefix = employee ? 'sales_employee' : 'manager';
      await PlatformAuditLog.create({ actor: req.user._id, actorName: req.user.name || 'Business Owner', actorEmail: req.user.email, action: body.isActive === false ? `team.${prefix}_deactivated` : body.isActive === true ? `team.${prefix}_activated` : body.reportingManagerId !== undefined ? 'team.sales_employee_reporting_manager_changed' : body.reportingAdminId !== undefined ? `team.${prefix}_reporting_admin_changed` : `team.${prefix}_updated`, targetType: 'User', targetId: String(staff._id), targetLabel: staff.email, tenantId: req.tenantId, reason: String(body.reason || `Business Owner updated ${employee ? 'Sales Employee' : 'Manager'} profile`).trim(), details: { fields: Object.keys(update), reportingAdminId: staff.reportingAdminId ? String(staff.reportingAdminId) : null, reportingManagerId: staff.reportingManagerId ? String(staff.reportingManagerId) : null }, source: 'Business Owner Team Management' });
    }
    return res.status(200).json({ success: true, message: 'Staff profile updated.', data: safeStaff });
  } catch (err) {
    if (err.code === 11000) return res.status(409).json({ success: false, message: 'That email or employee ID is already in use.' });
    if (err.name === 'ValidationError') return res.status(400).json({ success: false, message: err.message });
    return res.status(500).json({ success: false, message: err.message });
  }
};

exports.deleteStaffByOwner = async (req, res) => {
  try {
    const staff = await User.findOne({ _id: req.params.userId, tenantId: req.tenantId });
    if (!staff || OWNER_PROTECTED_TEAM_ROLES.includes(staff.role)) {
      return res.status(404).json({ success: false, message: 'Staff account not found in your company.' });
    }
    const confirmationEmail = String(req.body?.confirmationEmail || '').trim().toLowerCase();
    if (!confirmationEmail || confirmationEmail !== staff.email.toLowerCase()) {
      return res.status(400).json({ success: false, message: 'Enter the staff member’s exact email to confirm permanent deletion.' });
    }
    const staffId = staff._id;
    const reportField = ['Admin', 'Business Admin'].includes(staff.role) ? 'reportingAdminId' : 'reportingManagerId';
    const leadAssignmentField = ['Admin', 'Business Admin'].includes(staff.role) ? 'assignedAdminId' : staff.role === 'Sales Manager' ? 'assignedManagerId' : 'assignedTo';
    const [directReports, assignedLeads, assignedCustomers, openTasks] = await Promise.all([
      User.countDocuments({ tenantId: req.tenantId, [reportField]: staffId }),
      SalesLead.countDocuments({ tenantId: req.tenantId, [leadAssignmentField]: staffId }),
      Customer.countDocuments({ tenantId: req.tenantId, assignedEmployee: staffId }),
      Task.countDocuments({ tenantId: req.tenantId, assignedTo: staffId, status: { $nin: ['Completed', 'Cancelled'] } }),
    ]);
    if (directReports || assignedLeads || assignedCustomers || openTasks) {
      const blockers = [];
      if (directReports) blockers.push(`${directReports} direct report${directReports === 1 ? '' : 's'}`);
      if (assignedLeads) blockers.push(`${assignedLeads} assigned lead${assignedLeads === 1 ? '' : 's'}`);
      if (assignedCustomers) blockers.push(`${assignedCustomers} assigned customer${assignedCustomers === 1 ? '' : 's'}`);
      if (openTasks) blockers.push(`${openTasks} open task${openTasks === 1 ? '' : 's'}`);
      return res.status(409).json({ success: false, message: `Reassign or close ${blockers.join(', ')} before deleting this account. This protects reporting and customer history.` });
    }
    await PlatformAuditLog.create({ actor: req.user._id, actorName: req.user.name || 'Business Owner', actorEmail: req.user.email, action: 'team.staff_deleted', targetType: 'User', targetId: String(staff._id), targetLabel: staff.email, tenantId: req.tenantId, reason: 'Business Owner permanently deleted staff account after dependency checks', details: { role: staff.role, employeeId: staff.employeeId || null }, source: 'Business Owner Team Management' });
    await User.deleteOne({ _id: staff._id, tenantId: req.tenantId });
    return res.status(200).json({ success: true, message: `Staff account ${staff.email} was permanently deleted.` });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

exports.resetStaffPasswordByOwner = async (req, res) => {
  try {
    const password = String(req.body.password || '');
    if (password.length < 10 || !/[a-z]/.test(password) || !/[A-Z]/.test(password) || !/\d/.test(password) || !/[^A-Za-z0-9]/.test(password)) {
      return res.status(400).json({ success: false, message: 'Password must be at least 10 characters and include uppercase, lowercase, number, and symbol.' });
    }

    const user = await User.findOne({ _id: req.params.userId, tenantId: req.tenantId }).select('+password');
    if (!user || ['Owner', 'Business Owner', 'Super Admin'].includes(user.role)) {
      return res.status(404).json({ success: false, message: 'Staff account not found in your company.' });
    }

    user.password = password;
    await user.save();
    return res.status(200).json({ success: true, message: 'Staff password reset successfully.' });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

exports.updateCompanyByOwner = async (req, res) => {
  try {
    const tenantId = req.tenantId;
    const { name, gstin, pan, legalStructure, registrationNumber, industry, address, city, state, postalCode, country, officialEmail, officialMobile, website, currency, timezone, masterKey, companyProfile, businessInfo, companyConfig, documents, changeReason } = req.body;
    const update = {};
    if (name) update.name = name;
    if (gstin !== undefined) update.gstin = gstin;
    if (pan !== undefined) update.pan = pan;
    if (legalStructure !== undefined) update.legalStructure = legalStructure;
    if (registrationNumber !== undefined) update.registrationNumber = registrationNumber;
    if (industry !== undefined) update.industry = industry;
    if (address !== undefined) update.address = address;
    if (city !== undefined) update.city = city;
    if (state !== undefined) update.state = state;
    if (postalCode !== undefined) update.postalCode = postalCode;
    if (country !== undefined) update.country = country;
    if (officialEmail !== undefined) update.officialEmail = officialEmail;
    if (officialMobile !== undefined) update.officialMobile = officialMobile;
    if (website !== undefined) update.website = website;
    if (currency !== undefined) update['settings.currency'] = currency;
    if (timezone !== undefined) update['settings.timezone'] = timezone;
    if (companyProfile !== undefined) update['settings.companyProfile'] = companyProfile;
    if (businessInfo !== undefined) update['settings.businessInfo'] = businessInfo;
    if (companyConfig !== undefined) update['settings.companyConfig'] = companyConfig;
    if (documents !== undefined) update['settings.companyDocuments'] = documents;
    if (changeReason) {
      await PlatformAuditLog.create({
        actor: req.user._id,
        actorName: req.user.name || 'Business Owner',
        actorEmail: req.user.email,
        action: 'company.updated',
        targetType: 'Tenant',
        targetId: String(tenantId),
        targetLabel: name || 'Company Management',
        tenantId,
        reason: String(changeReason).trim(),
        source: 'Business Owner Company Management',
      }).catch(() => { });
    }
    if (masterKey !== undefined) {
      const normalizedMasterKey = String(masterKey).trim();
      if (!normalizedMasterKey) {
        return res.status(400).json({ success: false, message: 'Company Master Key cannot be empty.' });
      }
      const existingTenant = await Tenant.findOne({ masterKey: normalizedMasterKey, _id: { $ne: tenantId } }).select('_id').lean();
      if (existingTenant) {
        return res.status(409).json({ success: false, message: 'This Company Master Key is already in use. Choose another key.' });
      }
      update.masterKey = normalizedMasterKey;
    }

    const updated = await Tenant.findByIdAndUpdate(tenantId, { $set: update }, { new: true }).lean();
    if (!updated) return res.status(404).json({ success: false, message: 'Company not found.' });
    return res.status(200).json({ success: true, data: updated });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

exports.updateOwnerSettings = async (req, res) => {
  try {
    if (!['Owner', 'Business Owner'].includes(req.user.role)) return res.status(403).json({ success: false, message: 'Only the Business Owner can update owner preferences.' });
    const { name, email, mobile, currency, timezone } = req.body || {};
    const normalizedName = String(name || '').trim();
    const normalizedEmail = String(email || '').trim().toLowerCase();
    if (normalizedName.length < 2) return res.status(400).json({ success: false, message: 'Enter your name.' });
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) return res.status(400).json({ success: false, message: 'Enter a valid email address.' });
    if (!/^[A-Z]{3}$/.test(String(currency || ''))) return res.status(400).json({ success: false, message: 'Currency must be a three-letter ISO code.' });
    if (String(timezone || '').trim().length < 3 || String(timezone).length > 80) return res.status(400).json({ success: false, message: 'Enter a valid time zone.' });
    const duplicate = await User.findOne({ tenantId: req.tenantId, email: normalizedEmail, _id: { $ne: req.user._id } }).select('_id').lean();
    if (duplicate) return res.status(409).json({ success: false, message: 'That email is already used in this company.' });
    const user = await User.findOneAndUpdate({ _id: req.user._id, tenantId: req.tenantId }, { $set: { name: normalizedName, email: normalizedEmail, mobile: String(mobile || '').trim() } }, { new: true, runValidators: true }).select('name email mobile role').lean();
    if (!user) return res.status(404).json({ success: false, message: 'Owner account not found.' });
    const tenant = await Tenant.findByIdAndUpdate(req.tenantId, { $set: { 'settings.currency': currency, 'settings.timezone': String(timezone).trim() } }, { new: true }).select('name settings').lean();
    return res.json({ success: true, data: { owner: user, tenant } });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

const OWNER_MANAGED_ROLES = ['Admin', 'Sales Manager', 'Sales Executive', 'Support Executive', 'Accounts User', 'Customer Portal User'];
const OWNER_PROTECTED_ROLES = new Set(['Owner', 'Business Owner', 'Super Admin']);
const OWNER_PERMISSION_MODULES = ['dashboard', 'leads', 'team', 'assignments', 'reports', 'activity', 'company', 'settings'];
const OWNER_PERMISSION_ACTIONS = ['view', 'create', 'edit', 'delete', 'export', 'import', 'approve', 'assign'];
const OWNER_PERMISSION_SCOPES = ['own', 'assigned', 'team', 'department', 'company'];

const validateOwnerModulePermissions = (value) => {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return 'Permissions must be a module map.';
  const clean = {};
  for (const [moduleKey, grant] of Object.entries(value)) {
    if (!OWNER_PERMISSION_MODULES.includes(moduleKey)) return `Unknown module: ${moduleKey}.`;
    if (!grant || typeof grant !== 'object' || Array.isArray(grant)) return `Invalid grant for ${moduleKey}.`;
    const actions = Array.isArray(grant.actions) ? [...new Set(grant.actions)] : [];
    if (actions.some((action) => !OWNER_PERMISSION_ACTIONS.includes(action))) return `Invalid action in ${moduleKey}.`;
    const scope = grant.scope || 'own';
    if (!OWNER_PERMISSION_SCOPES.includes(scope)) return `Invalid scope in ${moduleKey}.`;
    if (actions.length) clean[moduleKey] = { actions, scope };
  }
  return clean;
};

const writeOwnerAccessAudit = async (req, { action, targetType, targetId, targetLabel, reason, details }) => {
  const actor = req.user;
  await PlatformAuditLog.create({
    actor: actor._id,
    actorName: actor.name || actor.email || 'Business Owner',
    actorEmail: actor.email,
    action,
    targetType,
    targetId: String(targetId || ''),
    targetLabel: String(targetLabel || ''),
    tenantId: req.tenantId,
    reason: String(reason).trim(),
    details: details || {},
    source: 'Business Owner Role & Permission Management',
  });
};

exports.getOwnerRoleAccess = async (req, res) => {
  try {
    if (!['Owner', 'Business Owner'].includes(req.user.role)) return res.status(403).json({ success: false, message: 'Only the Business Owner can manage roles and permissions.' });
    const tenantId = req.tenantId;
    const [users, roleConfigs, audit] = await Promise.all([
      User.find({ tenantId, role: { $nin: ['Owner', 'Business Owner', 'Super Admin'] } })
        .select('_id name email mobile role department designation employeeId accountStatus invitationStatus isActive permissions modulePermissions createdAt updatedAt lastLogin')
        .sort({ name: 1 }).lean(),
      OwnerRolePermission.find({ tenantId }).select('role modulePermissions updatedBy updatedAt').lean(),
      PlatformAuditLog.find({ tenantId, targetType: { $in: ['OwnerRolePermission', 'UserRoleAccess'] } })
        .sort({ createdAt: -1 }).limit(100).select('actorName actorEmail action targetType targetId targetLabel reason details createdAt').lean(),
    ]);
    const normalizedUsers = users.map((user) => ({ ...user, role: user.role === 'Business Admin' ? 'Admin' : user.role }));
    return res.json({ success: true, data: { roles: OWNER_MANAGED_ROLES, modules: OWNER_PERMISSION_MODULES, actions: OWNER_PERMISSION_ACTIONS, scopes: OWNER_PERMISSION_SCOPES, users: normalizedUsers, rolePermissions: roleConfigs, audit } });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

exports.updateOwnerUserRoleAccess = async (req, res) => {
  try {
    if (!['Owner', 'Business Owner'].includes(req.user.role)) return res.status(403).json({ success: false, message: 'Only the Business Owner can manage roles and permissions.' });
    if (!mongoose.Types.ObjectId.isValid(req.params.userId)) return res.status(400).json({ success: false, message: 'Invalid user ID.' });
    const role = String(req.body?.role || '').trim();
    const reason = String(req.body?.reason || '').trim();
    if (!OWNER_MANAGED_ROLES.includes(role) || OWNER_PROTECTED_ROLES.has(role)) return res.status(400).json({ success: false, message: 'Select an allowed company role.' });
    if (reason.length < 5) return res.status(400).json({ success: false, message: 'Enter a reason of at least 5 characters.' });
    const user = await User.findOne({ _id: req.params.userId, tenantId: req.tenantId });
    if (!user || OWNER_PROTECTED_ROLES.has(user.role)) return res.status(404).json({ success: false, message: 'Company team member not found.' });
    const oldRole = user.role === 'Business Admin' ? 'Admin' : user.role;
    user.role = role;
    // Role changes clear stale explicit grants. The owner must grant access again deliberately.
    user.modulePermissions = undefined;
    user.markModified('modulePermissions');
    await user.save();
    await writeOwnerAccessAudit(req, { action: 'Role changed', targetType: 'UserRoleAccess', targetId: user._id, targetLabel: user.name, reason, details: { fromRole: oldRole, toRole: role } });
    return res.json({ success: true, data: { _id: user._id, role: user.role, modulePermissions: user.modulePermissions } });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

exports.updateOwnerRolePermissions = async (req, res) => {
  try {
    if (!['Owner', 'Business Owner'].includes(req.user.role)) return res.status(403).json({ success: false, message: 'Only the Business Owner can manage roles and permissions.' });
    const role = String(req.params.role || '').trim();
    const reason = String(req.body?.reason || '').trim();
    if (!OWNER_MANAGED_ROLES.includes(role) || OWNER_PROTECTED_ROLES.has(role)) return res.status(400).json({ success: false, message: 'This role cannot be configured here.' });
    if (reason.length < 5) return res.status(400).json({ success: false, message: 'Enter a reason of at least 5 characters.' });
    const validated = validateOwnerModulePermissions(req.body?.modulePermissions);
    if (typeof validated === 'string') return res.status(400).json({ success: false, message: validated });
    if (role === 'Customer Portal User' && Object.keys(validated).length) return res.status(400).json({ success: false, message: 'Customer Portal User cannot receive internal company module access.' });
    const config = await OwnerRolePermission.findOneAndUpdate(
      { tenantId: req.tenantId, role },
      { $set: { modulePermissions: validated, updatedBy: req.user._id } },
      { new: true, upsert: true, runValidators: true, setDefaultsOnInsert: true },
    ).lean();
    await writeOwnerAccessAudit(req, { action: 'Role permissions updated', targetType: 'OwnerRolePermission', targetId: config._id, targetLabel: role, reason, details: { modulePermissions: validated } });
    return res.json({ success: true, data: config });
  } catch (err) {
    if (err.code === 11000) return res.status(409).json({ success: false, message: 'Role permissions changed at the same time. Refresh and try again.' });
    return res.status(500).json({ success: false, message: err.message });
  }
};

exports.deleteOwnerRolePermissions = async (req, res) => {
  try {
    if (!['Owner', 'Business Owner'].includes(req.user.role)) return res.status(403).json({ success: false, message: 'Only the Business Owner can manage roles and permissions.' });
    const role = String(req.params.role || '').trim();
    const reason = String(req.body?.reason || '').trim();
    if (!OWNER_MANAGED_ROLES.includes(role) || OWNER_PROTECTED_ROLES.has(role)) return res.status(400).json({ success: false, message: 'This role cannot be reset here.' });
    if (reason.length < 5) return res.status(400).json({ success: false, message: 'Enter a reason of at least 5 characters.' });
    const config = await OwnerRolePermission.findOneAndDelete({ tenantId: req.tenantId, role });
    if (!config) return res.status(404).json({ success: false, message: 'No saved permission profile exists for this role.' });
    await writeOwnerAccessAudit(req, { action: 'Role permissions reset', targetType: 'OwnerRolePermission', targetId: config._id, targetLabel: role, reason, details: {} });
    return res.json({ success: true, message: 'Role permissions reset. No module access is implied.' });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

exports.sendCredentialsEmail = async (req, res) => {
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
      service: 'gmail',
      auth: { user, pass },
    });
    await transporter.sendMail({
      from: `"${companyName || 'CRM Portal'}" <${user}>`,
      replyTo: user,
      to: email,
      headers: { 'X-Priority': '3', 'X-Mailer': 'CRM Portal' },
      subject: `Welcome to ${companyName || 'Company'} — Your ${role || 'CRM'} Account Details`,
      text: `Hello ${name || 'Team Member'},\n\nYour ${role || 'CRM'} workspace account has been activated.\n\nSign-in Email: ${email}\nAccess Passcode: ${password}\n${masterKey ? `Company Key: ${masterKey}\n` : ''}\nYou can sign in anytime and update your passcode from Settings.`,
      html: `<div style="font-family:Arial,sans-serif;max-width:520px;margin:0 auto;padding:20px;border:1px solid #e2e8f0;border-radius:12px;">
        <h2 style="color:#1e1b4b;margin-top:0;">Welcome to ${companyName || 'CRM Portal'}</h2>
        <p style="color:#334155;">Hello <strong>${name || 'Team Member'}</strong>, your <strong>${role || 'CRM'}</strong> workspace account is ready.</p>
        <div style="background:#f8fafc;padding:14px;border-radius:8px;border:1px solid #cbd5e1;margin:14px 0;">
          <p style="margin:4px 0;"><strong>Sign-in Email:</strong> ${email}</p>
          <p style="margin:4px 0;"><strong>Access Passcode:</strong> ${password}</p>
          ${masterKey ? `<p style="margin:4px 0;"><strong>Company Key:</strong> ${masterKey}</p>` : ''}
        </div>
        <p style="color:#64748b;font-size:12px;">You can sign in anytime and update your passcode from Settings.</p>
      </div>`,
    });
    res.json({ success: true, message: `Credentials email sent to ${email}.` });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message || 'Failed to send email.' });
  }
};

exports.updateOwnerLeadDetails = async (req, res) => {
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
};
