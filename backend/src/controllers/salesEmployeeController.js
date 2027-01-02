const mongoose = require('mongoose');
const User = require('../models/User');
const Tenant = require('../models/Tenant');
const Customer = require('../models/Customer');
const SupportTicket = require('../models/SupportTicket');
const SalesLead = require('../models/SalesLead');
const SalesDeal = require('../models/SalesDeal');
const Quotation = require('../models/Quotation');
const { Meeting, Task, Activity } = require('../models/CRMOperations');
const {
  FollowUp,
  CallLog,
  SalesConversation,
  EmployeeNotification,
  CatalogProduct
} = require('../models/SalesWorkspaceAssets');

const isToday = (d) => {
  if (!d) return false;
  const date = new Date(d);
  const now = new Date();
  return (
    date.getFullYear() === now.getFullYear() &&
    date.getMonth() === now.getMonth() &&
    date.getDate() === now.getDate()
  );
};

// Safely resolve or provision a Customer document for a Sales Lead / Request
async function ensureCustomerForLead({ tenantId, userId, customerId, leadDoc, fallbackName, fallbackPhone, fallbackEmail, companyName }) {
  if (customerId && mongoose.Types.ObjectId.isValid(customerId)) {
    const found = await Customer.findOne({ _id: customerId, tenantId }).lean();
    if (found) return found;
  }
  if (leadDoc?.customer) {
    const linked = await Customer.findOne({ _id: leadDoc.customer, tenantId }).lean();
    if (linked) return linked;
  }
  const phone = leadDoc?.phone || fallbackPhone || '9820011223';
  const email = (leadDoc?.email || fallbackEmail || `lead-${Date.now()}@client.crm`).toLowerCase();
  const existing = await Customer.findOne({
    tenantId,
    $or: [{ email }, ...(phone ? [{ mobile: phone }] : [])]
  }).lean();
  if (existing) return existing;

  const autoCustId = `CUST-${Date.now().toString().slice(-6)}`;
  const resolvedCompanyName = leadDoc?.companyName || companyName || undefined;
  const created = await Customer.create({
    tenantId,
    customerId: autoCustId,
    name: leadDoc?.customerName || fallbackName || 'Enterprise Prospect',
    ...(resolvedCompanyName ? { companyName: resolvedCompanyName, customerType: 'Business' } : { customerType: 'Individual' }),
    email,
    mobile: phone,
    status: 'Active',
    assignedEmployee: userId,
    businessRequirements: leadDoc?.businessRequirements || leadDoc?.originalInquiryMessage || ''
  });
  if (leadDoc?._id) {
    await SalesLead.updateOne({ _id: leadDoc._id }, { $set: { customer: created._id } }).exec();
  }
  return created.toObject();
}

/**
 * 1. Sales Employee Complete Overview Dashboard
 * GET /api/v1/sales/dashboard
 * High-concurrency parallel lean aggregation scoped strictly to tenantId + employeeId
 */
exports.getSalesDashboard = async (req, res) => {
  try {
    const tenantId = req.tenantId;
    const empId = req.user._id;
    const now = new Date();

    const leads = await SalesLead.find({ tenantId, assignedTo: empId }).sort({ isPinned: -1, updatedAt: -1 }).limit(300).lean();
    const leadCustomerIds = leads.map((l) => l.customer).filter(Boolean);

    const [
      tenant,
      customers,
      deals,
      quotations,
      tasks,
      followUps,
      meetings,
      calls,
      conversations,
      supportTickets,
      notifications,
      products
    ] = await Promise.all([
      Tenant.findById(tenantId).select('name slug logo').lean(),
      Customer.find({ tenantId, $or: [{ assignedEmployee: empId }, { createdBy: empId }, { _id: { $in: leadCustomerIds } }] }).populate('createdBy', 'name email').populate('notes.author', 'name email').populate('attachments.uploadedBy', 'name email').sort({ updatedAt: -1 }).limit(200).lean(),
      SalesDeal.find({ tenantId, owner: empId }).sort({ updatedAt: -1 }).limit(200).lean(),
      Quotation.find({ tenantId, createdBy: empId }).populate('deliveryPreparedBy', 'name email').populate('sentToClientBy', 'name email').sort({ createdAt: -1 }).limit(150).lean(),
      Task.find({ tenantId, assignedTo: empId }).populate('customer', 'name companyName mobile email').populate('createdBy', 'name').populate('assignedTo', 'name').sort({ dueDate: 1 }).limit(200).lean(),
      FollowUp.find({ tenantId, employee: empId }).sort({ followUpDate: 1 }).limit(200).lean(),
      Meeting.find({ tenantId, assignedEmployee: empId }).populate('customer', 'name companyName').sort({ date: -1 }).limit(150).lean(),
      CallLog.find({ tenantId, employee: empId }).sort({ calledAt: -1 }).limit(150).lean(),
      SalesConversation.find({ tenantId, employee: empId }).sort({ lastMessageAt: -1 }).limit(150).lean(),
      SupportTicket.find({ tenantId }).populate('customer', 'name companyName email mobile').sort({ updatedAt: -1 }).limit(300).lean(),
      EmployeeNotification.find({ tenantId, employee: empId }).sort({ createdAt: -1 }).limit(100).lean(),
      CatalogProduct.find({ tenantId, isAvailable: true }).limit(50).lean()
    ]);
    const customerActivities = await Activity.find({
      tenantId,
      customer: { $in: customers.map((customer) => customer._id) },
    }).populate('performedBy', 'name email').sort({ createdAt: -1 }).limit(1000).lean();

    const ticketConversations = supportTickets.map((ticket) => {
      const messages = (ticket.replies || []).map((reply) => ({
        _id: reply._id,
        senderType: reply.senderRole === 'Customer' ? 'Customer' : reply.senderRole === 'AI' ? 'AI' : 'Employee',
        senderName: reply.senderName || (reply.senderRole === 'AI' ? 'AI Assistant' : 'Customer'),
        text: reply.message,
        timestamp: reply.createdAt,
        isInternalNote: Boolean(reply.isInternalNote),
        attachment: reply.attachments?.[0] ? { name: reply.attachments[0].fileName, dataUrl: reply.attachments[0].fileUrl } : undefined,
      }));
      if (!messages.length && ticket.description) messages.push({ senderType: 'Customer', senderName: ticket.raisedByName || ticket.customer?.name || 'Customer', text: ticket.description, timestamp: ticket.createdAt });
      const latest = messages[messages.length - 1];
      return {
        _id: `ticket:${ticket._id}`,
        _sourceType: 'SupportTicket',
        ticketId: ticket.ticketId,
        conversationId: ticket.ticketId,
        customer: ticket.customer?._id,
        customerName: ticket.customer?.name || ticket.raisedByName || 'Customer',
        companyName: ticket.customer?.companyName || '',
        phone: ticket.raisedByMobile || ticket.customer?.mobile || '',
        email: ticket.raisedByEmail || ticket.customer?.email || '',
        platform: 'Website Inquiry',
        isRead: true,
        unreadCount: 0,
        lastMessageAt: latest?.timestamp || ticket.updatedAt || ticket.createdAt,
        lastMessagePreview: latest?.text || ticket.title,
        messages,
        ticketTitle: ticket.title,
        ticketStatus: ticket.status,
      };
    });
    const unifiedConversations = [...conversations, ...ticketConversations].sort((a, b) => new Date(b.lastMessageAt || b.updatedAt || 0) - new Date(a.lastMessageAt || a.updatedAt || 0));

    const wonDeals = deals.filter((d) => d.stage === 'Won');
    const convertedRevenue = wonDeals.reduce((sum, d) => sum + (Number(d.dealValue) || 0), 0);
    const totalQuotationValue = quotations.reduce((sum, q) => sum + (Number(q.totalAmount) || 0), 0);
    const expectedRevenue = deals
      .filter((d) => d.stage !== 'Won' && d.stage !== 'Lost')
      .reduce((sum, d) => sum + ((Number(d.dealValue) || 0) * ((Number(d.probability) || 30) / 100)), 0);

    const overdueFollowUps = followUps.filter(
      (f) => f.status !== 'Completed' && (f.status === 'Overdue' || new Date(f.followUpDate) < now)
    );
    const pendingFollowUps = followUps.filter((f) => f.status !== 'Completed');

    const pendingTasks = tasks.filter((t) => t.status !== 'Completed' && t.status !== 'Cancelled');
    const completedTasks = tasks.filter((t) => t.status === 'Completed');
    const todayTasks = tasks.filter((t) => isToday(t.dueDate));

    const kpis = {
      totalAssignedLeads: leads.length,
      newLeads: leads.filter((l) => l.lifecycleStage === 'New' || l.lifecycleStage === 'Assigned').length,
      uncontactedLeads: leads.filter((l) => !l.lastContactedAt).length,
      contactedLeads: leads.filter((l) => l.lifecycleStage === 'Contacted').length,
      interestedLeads: leads.filter((l) => l.lifecycleStage === 'Interested').length,
      qualifiedLeads: leads.filter((l) => l.lifecycleStage === 'Qualified').length,
      proposalSentLeads: leads.filter((l) => l.lifecycleStage === 'Proposal Sent').length,
      negotiationLeads: leads.filter((l) => l.lifecycleStage === 'Negotiation').length,
      wonLeads: leads.filter((l) => l.lifecycleStage === 'Won').length,
      lostLeads: leads.filter((l) => l.lifecycleStage === 'Lost').length,
      followUpPending: pendingFollowUps.length,
      overdueFollowUps: overdueFollowUps.length,
      todaysTasks: todayTasks.length,
      pendingTasks: pendingTasks.length,
      completedTasks: completedTasks.length,
      upcomingMeetings: meetings.filter((m) => !['Completed', 'Cancelled'].includes(m.status)).length,
      totalCustomers: customers.length,
      totalDeals: deals.length,
      totalQuotationValue: Math.round(totalQuotationValue),
      convertedRevenue: Math.round(convertedRevenue)
    };

    const monthlyTarget = Number(req.user.monthlySalesTarget) || 500000;
    const targetAchievementPct = Math.min(100, Math.round((convertedRevenue / monthlyTarget) * 100));
    const conversionRate = leads.length > 0 ? Math.round(((kpis.wonLeads + wonDeals.length) / Math.max(leads.length, deals.length)) * 100) : 0;

    // Source breakdown for performance chart
    const sourceMap = {};
    leads.forEach((l) => {
      sourceMap[l.source] = (sourceMap[l.source] || 0) + 1;
    });

    res.status(200).json({
      success: true,
      data: {
        employee: {
          id: req.user._id,
          name: req.user.name,
          email: req.user.email,
          mobile: req.user.mobile || '',
          employeeId: req.user.employeeId || `EMP-${String(req.user._id).slice(-5).toUpperCase()}`,
          designation: req.user.designation || 'Sales Executive',
          department: req.user.department || 'Enterprise Sales',
          reportingManagerName: req.user.reportingManagerName || 'Unassigned',
          availabilityStatus: req.user.availabilityStatus || 'Available',
          monthlySalesTarget: monthlyTarget,
          joiningDate: req.user.joiningDate || req.user.createdAt,
          role: req.user.role,
          permissions: req.user.permissions || ['view', 'create', 'edit', 'export'],
          organizationName: tenant?.name || 'Company',
          organizationId: tenant?.slug || String(tenantId),
          organizationLogo: tenant?.logo || '',
          tenantId: String(tenantId),
        },
        kpis,
        targetProgress: {
          monthlyTarget,
          achievedAmount: convertedRevenue,
          remainingTarget: Math.max(0, monthlyTarget - convertedRevenue),
          achievementPct: targetAchievementPct,
          dealsWonCount: wonDeals.length,
          expectedRevenue: Math.round(expectedRevenue),
          conversionRate
        },
        sourceBreakdown: Object.entries(sourceMap).map(([source, count]) => ({ source, count })),
        leads,
        customers,
        customerActivities,
        deals,
        quotations,
        tasks,
        followUps,
        meetings,
        calls,
        conversations: unifiedConversations,
        notifications,
        products
      }
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

/**
 * 2. Leads Management CRUD, Duplicate Check, Notes, Reassignment, Bulk & Convert to Deal
 */
exports.createLead = async (req, res) => {
  try {
    const tenantId = req.tenantId;
    const emp = req.user;
    const {
      customerName,
      companyName,
      phone,
      alternatePhone,
      email,
      location,
      address,
      website,
      designation,
      source = 'Manual Entry',
      campaignName,
      originalInquiryMessage,
      productInterestedIn = 'Enterprise CRM Suite',
      estimatedBudget = 0,
      quantity = 1,
      expectedTimeline = '1-2 Months',
      businessRequirements,
      specialInstructions,
      priority = 'Medium'
    } = req.body;

    if (!customerName || !phone) {
      return res.status(400).json({ success: false, message: 'Customer name and phone number are required.' });
    }

    // Duplicate Detection inside Tenant
    const dupMatch = await SalesLead.findOne({
      tenantId,
      $or: [
        { phone: String(phone).trim() },
        ...(email ? [{ email: String(email).toLowerCase().trim() }] : [])
      ]
    })
      .select('leadId customerName source')
      .lean();

    const count = await SalesLead.countDocuments({ tenantId });
    const leadId = `LD-${count + 1001}`;

    const scoreBase = Number(estimatedBudget) >= 200000 ? 85 : Number(estimatedBudget) >= 75000 ? 72 : 58;
    const lead = await SalesLead.create({
      tenantId,
      leadId,
      customerName,
      companyName,
      phone: String(phone).trim(),
      alternatePhone,
      email: email ? String(email).toLowerCase().trim() : undefined,
      location,
      address,
      website,
      designation,
      source,
      sourcePlatform: source,
      campaignName,
      originalInquiryMessage,
      productInterestedIn,
      estimatedBudget: Number(estimatedBudget) || 0,
      quantity: Number(quantity) || 1,
      expectedTimeline,
      businessRequirements,
      specialInstructions,
      priority,
      leadScore: scoreBase,
      lifecycleStage: req.body.assignedTo ? 'Assigned' : 'New',
      assignedTo: req.body.assignedTo || null,
      assignedToName: req.body.assignedTo ? emp.name : 'Unassigned',
      slaDeadlineAt: new Date(Date.now() + 30 * 60000), // 30 min SLA response rule
      isDuplicateFlagged: Boolean(dupMatch),
      duplicateOfLeadId: dupMatch?.leadId,
      duplicateReason: dupMatch ? `Matched phone/email with existing lead ${dupMatch.leadId} (${dupMatch.customerName})` : undefined,
      timeline: [
        {
          type: 'Created',
          title: `Lead Created (${source})`,
          description: `${customerName} inquiry logged for ${productInterestedIn}.`,
          actorName: emp.name
        }
      ]
    });

    res.status(201).json({ success: true, data: lead, duplicateDetected: Boolean(dupMatch) });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

exports.updateLead = async (req, res) => {
  try {
    const lead = await SalesLead.findOne({ _id: req.params.id, tenantId: req.tenantId, assignedTo: req.user._id });
    if (!lead) return res.status(404).json({ success: false, message: 'Authorized lead not found.' });

    const {
      lifecycleStage,
      activityOutcome,
      priority,
      lostReason,
      businessRequirements,
      estimatedBudget,
      expectedTimeline,
      isPinned,
      unreadMessagesCount
    } = req.body;

    if (lifecycleStage && lifecycleStage !== lead.lifecycleStage) {
      if (lifecycleStage === 'Lost' && !lostReason) {
        return res.status(400).json({ success: false, message: 'Lost reason is required when marking lead Lost.' });
      }
      lead.lifecycleStage = lifecycleStage;
      if (!lead.firstContactedAt && lifecycleStage !== 'New' && lifecycleStage !== 'Assigned') {
        lead.firstContactedAt = new Date();
      }
      lead.lastContactedAt = new Date();
      lead.timeline.unshift({
        type: 'StatusChange',
        title: `Stage Updated to ${lifecycleStage}`,
        description: lostReason ? `Reason: ${lostReason}` : `Updated by ${req.user.name}`,
        actorName: req.user.name
      });
    }

    if (activityOutcome !== undefined) lead.activityOutcome = activityOutcome;
    if (priority !== undefined) lead.priority = priority;
    if (lostReason !== undefined) lead.lostReason = lostReason;
    if (businessRequirements !== undefined) lead.businessRequirements = businessRequirements;
    if (estimatedBudget !== undefined) lead.estimatedBudget = Number(estimatedBudget) || 0;
    if (expectedTimeline !== undefined) lead.expectedTimeline = expectedTimeline;
    if (isPinned !== undefined) lead.isPinned = Boolean(isPinned);
    if (unreadMessagesCount !== undefined) lead.unreadMessagesCount = Number(unreadMessagesCount) || 0;

    await lead.save();
    res.status(200).json({ success: true, data: lead });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

exports.manageLeadNote = async (req, res) => {
  try {
    const lead = await SalesLead.findOne({ _id: req.params.id, tenantId: req.tenantId, assignedTo: req.user._id });
    if (!lead) return res.status(404).json({ success: false, message: 'Lead not found.' });

    const { action = 'add', noteId, content, isInternal = true, isPinned = false } = req.body;
    if (action === 'add') {
      if (!content) return res.status(400).json({ success: false, message: 'Note content required.' });
      lead.notes.unshift({
        content,
        author: req.user._id,
        authorName: req.user.name,
        isInternal: Boolean(isInternal),
        isPinned: Boolean(isPinned)
      });
      lead.timeline.unshift({
        type: 'Note',
        title: isInternal ? 'Internal Note Added' : 'Shared Note Added',
        description: content.slice(0, 140),
        actorName: req.user.name
      });
    } else if (action === 'toggle_pin' && noteId) {
      const target = lead.notes.id(noteId);
      if (target) target.isPinned = !target.isPinned;
    } else if (action === 'delete' && noteId) {
      lead.notes = lead.notes.filter((n) => String(n._id) !== String(noteId));
    }

    await lead.save();
    res.status(200).json({ success: true, data: lead });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

exports.convertLeadToDeal = async (req, res) => {
  let createdDealId;
  let createdQuotationId;
  try {
    const lead = await SalesLead.findOne({ _id: req.params.id, tenantId: req.tenantId, assignedTo: req.user._id });
    if (!lead) return res.status(404).json({ success: false, message: 'Lead not found.' });
    if (lead.convertedDealId || await SalesDeal.exists({ tenantId: req.tenantId, linkedLead: lead._id })) {
      return res.status(409).json({ success: false, message: 'This lead is already linked to a deal.' });
    }
    const { dealName, dealValue: rawDealValue, productService, quotation = {}, paymentReceived = {} } = req.body || {};
    const dealValueInput = Number(rawDealValue);
    if (!Number.isFinite(dealValueInput) || dealValueInput <= 0) return res.status(400).json({ success: false, message: 'Enter the final agreed deal amount.' });
    const dealValue = Math.round((dealValueInput + Number.EPSILON) * 100) / 100;
    const resolvedProduct = String(productService || lead.productInterestedIn || lead.projectType || '').trim();
    const quoteTitle = String(quotation.title || '').trim();
    const quoteDescription = String(quotation.description || '').trim();
    if (!String(dealName || '').trim() || !resolvedProduct || !quoteTitle || !quoteDescription) {
      return res.status(400).json({ success: false, message: 'Deal name, product or service, quotation title, and quotation scope are required.' });
    }
    const paymentAmountInput = Number(paymentReceived.amount || 0);
    if (!Number.isFinite(paymentAmountInput) || paymentAmountInput < 0 || paymentAmountInput > dealValue) {
      return res.status(400).json({ success: false, message: 'Payment received must be between zero and the final deal amount.' });
    }
    const paymentAmount = Math.round((paymentAmountInput + Number.EPSILON) * 100) / 100;
    const paymentProof = String(paymentReceived.paymentProof || '').trim();
    const paymentMode = String(paymentReceived.paymentMode || '').trim();
    const transactionId = String(paymentReceived.transactionId || '').trim();
    const agreementDocument = String(quotation.agreementDocument || '').trim();
    const validUpload = (value) => !value || (/^data:(application\/pdf|image\/(png|jpeg|jpg));base64,/.test(value) && value.length <= 3000000);
    if (!validUpload(paymentProof) || !validUpload(agreementDocument)) {
      return res.status(400).json({ success: false, message: 'Payment proof and agreement attachment must be PDF or image files up to 2 MB each.' });
    }
    if (paymentAmount === 0 && (paymentMode || transactionId || paymentProof)) {
      return res.status(400).json({ success: false, message: 'Enter the amount received to save payment details or proof.' });
    }
    const customer = await ensureCustomerForLead({
      tenantId: req.tenantId,
      userId: req.user._id,
      leadDoc: lead
    });

    const dealCount = await SalesDeal.countDocuments({ tenantId: req.tenantId });
    const dealId = `DEAL-${dealCount + 3001}`;

    const deal = await SalesDeal.create({
      tenantId: req.tenantId,
      dealId,
      dealName: String(dealName).trim(),
      customer: customer._id,
      customerName: customer.name,
      companyName: customer.companyName,
      linkedLead: lead._id,
      linkedLeadCode: lead.leadId,
      productService: resolvedProduct,
      dealValue,
      paidAmount: paymentAmount,
      paymentHistory: paymentAmount > 0 ? [{
        amount: paymentAmount,
        recordedBy: req.user._id,
        recordedByName: req.user.name || req.user.email,
        recordedAt: new Date(),
        paymentMode,
        transactionId,
        paymentProof,
        status: 'Completed',
      }] : [],
      probability: 100,
      stage: 'Won',
      wonAt: new Date(),
      nextAction: 'Deal confirmed',
      owner: req.user._id,
      ownerName: req.user.name,
      stageHistory: [
        { fromStage: 'Lead', toStage: 'Won', actorName: req.user.name, note: `Deal confirmed from ${lead.leadId}` }
      ]
    });

    createdDealId = deal._id;
    const quotationCount = await Quotation.countDocuments({ tenantId: req.tenantId });
    const savedQuotation = await Quotation.create({
      tenantId: req.tenantId,
      quotationNumber: `QTN-${quotationCount + 2001}`,
      title: quoteTitle,
      customerName: customer.companyName || customer.name,
      customerEmail: customer.email || '',
      customerPhone: customer.mobile || customer.phone || '',
      preparedByName: `${req.user.name} (${req.user.designation || 'Sales Executive'})`,
      customer: customer._id,
      salesLead: lead._id,
      salesDeal: deal._id,
      validUntil: new Date(Date.now() + 30 * 86400000),
      lineItems: [{ product: resolvedProduct, description: quoteDescription, quantity: 1, unitPrice: dealValue, discount: 0, taxPercent: 0, taxAmount: 0, subtotal: dealValue, total: dealValue }],
      subtotal: dealValue,
      discountTotal: 0,
      taxTotal: 0,
      totalAmount: dealValue,
      termsAndConditions: String(quotation.termsAndConditions || '').trim(),
      agreementDetails: String(quotation.agreementDetails || '').trim(),
      agreementDocument,
      status: 'Accepted',
      createdBy: req.user._id,
    });
    createdQuotationId = savedQuotation._id;
    deal.linkedQuotation = savedQuotation._id;
    deal.linkedQuotationNumber = savedQuotation.quotationNumber;
    await deal.save();

    lead.lifecycleStage = 'Won';
    lead.convertedDealId = deal.dealId;
    lead.customer = customer._id;
    lead.timeline.unshift({
      type: 'Converted',
      title: `Converted to Deal ${deal.dealId}`,
      description: `Opportunity value ₹${deal.dealValue.toLocaleString('en-IN')}`,
      actorName: req.user.name
    });
    await lead.save();

    res.status(201).json({ success: true, data: { deal, quotation: savedQuotation, lead, customer } });
  } catch (err) {
    if (createdQuotationId) await Quotation.deleteOne({ _id: createdQuotationId, tenantId: req.tenantId }).catch(() => {});
    if (createdDealId) await SalesDeal.deleteOne({ _id: createdDealId, tenantId: req.tenantId }).catch(() => {});
    res.status(500).json({ success: false, message: err.message });
  }
};

exports.reportDuplicateOrReassign = async (req, res) => {
  try {
    const lead = await SalesLead.findOne({ _id: req.params.id, tenantId: req.tenantId, assignedTo: req.user._id });
    if (!lead) return res.status(404).json({ success: false, message: 'Lead not found.' });

    const { action, reason, duplicateOfLeadId } = req.body;
    if (action === 'duplicate') {
      lead.isDuplicateFlagged = true;
      lead.duplicateOfLeadId = duplicateOfLeadId || lead.duplicateOfLeadId;
      lead.duplicateReason = reason || 'Reported as duplicate to Admin by Sales Executive';
      lead.timeline.unshift({
        type: 'Escalation',
        title: 'Flagged as Duplicate Lead',
        description: lead.duplicateReason,
        actorName: req.user.name
      });
    } else if (action === 'reassign') {
      lead.reassignmentRequested = true;
      lead.reassignmentReason = reason || 'Requested reassignment to Territory Manager';
      lead.timeline.unshift({
        type: 'Escalation',
        title: 'Reassignment Requested',
        description: lead.reassignmentReason,
        actorName: req.user.name
      });
    }
    await lead.save();
    res.status(200).json({ success: true, data: lead });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

exports.bulkLeadAction = async (req, res) => {
  try {
    const { leadIds = [], lifecycleStage, priority } = req.body;
    if (!Array.isArray(leadIds) || leadIds.length === 0) {
      return res.status(400).json({ success: false, message: 'Select at least one lead.' });
    }
    const update = {};
    if (lifecycleStage) update.lifecycleStage = lifecycleStage;
    if (priority) update.priority = priority;

    await SalesLead.updateMany(
      { _id: { $in: leadIds }, tenantId: req.tenantId, assignedTo: req.user._id },
      { $set: update }
    );
    res.status(200).json({ success: true, message: `${leadIds.length} leads updated.` });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

/**
 * 3. Customer CRM Actions (Allowed Updates, Category Segment, Notes)
 */
exports.customerInteraction = async (req, res) => {
  try {
    const customer = await Customer.findOne({
      _id: req.params.id,
      tenantId: req.tenantId,
      $or: [{ assignedEmployee: req.user._id }, { createdBy: req.user._id }]
    });
    if (!customer) return res.status(404).json({ success: false, message: 'Authorized customer not found.' });

    const { note, segment, companyName, gstNumber, city, completeAddress, actionType, description } = req.body;
    if (note) {
      customer.notes.unshift({ text: note, author: req.user._id });
    }
    if (segment) customer.segment = segment;
    if (companyName) customer.companyName = companyName;
    if (gstNumber) customer.gstNumber = gstNumber;
    if (completeAddress) {
      customer.addresses = customer.addresses || [];
      if (customer.addresses[0]) {
        customer.addresses[0].completeAddress = completeAddress;
        if (city) customer.addresses[0].city = city;
      } else {
        customer.addresses.push({ type: 'Billing', completeAddress, city: city || 'Indore' });
      }
    }
    customer.lastInteraction = new Date();
    await customer.save();

    const profileChanges = [
      companyName ? `Company: ${companyName}` : '',
      gstNumber ? 'GST details updated' : '',
      completeAddress ? `Address updated${city ? ` (${city})` : ''}` : '',
      segment ? `Segment changed to ${segment}` : '',
    ].filter(Boolean);
    if (profileChanges.length) {
      await Activity.create({
        tenantId: req.tenantId,
        customer: customer._id,
        type: 'StatusChange',
        title: 'Customer profile updated',
        description: profileChanges.join(' · '),
        performedBy: req.user._id,
      });
    }
    if (['WhatsApp', 'Email'].includes(actionType)) {
      await Activity.create({
        tenantId: req.tenantId,
        customer: customer._id,
        type: actionType,
        title: actionType === 'WhatsApp' ? 'WhatsApp handoff opened' : 'Email handoff opened',
        description: description || 'Sales employee opened a customer communication handoff.',
        performedBy: req.user._id,
      });
    }

    res.status(200).json({ success: true, data: customer });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

/**
 * 4. Unified Omnichannel Inbox
 */
exports.createConversation = async (req, res) => {
  try {
    const { customerName, companyName, phone, email, platform = 'WhatsApp Business', leadId, initialMessage } = req.body;
    if (!customerName || !initialMessage) {
      return res.status(400).json({ success: false, message: 'Customer name and message text are required.' });
    }
    const count = await SalesConversation.countDocuments({ tenantId: req.tenantId });
    const conv = await SalesConversation.create({
      tenantId: req.tenantId,
      conversationId: `INB-${count + 4001}`,
      employee: req.user._id,
      ...(leadId && mongoose.Types.ObjectId.isValid(leadId) ? { lead: leadId } : {}),
      customerName,
      companyName,
      phone,
      email,
      platform,
      isRead: true,
      unreadCount: 0,
      lastMessagePreview: initialMessage,
      messages: [
        {
          senderType: 'Employee',
          senderName: req.user.name,
          text: initialMessage,
          status: 'Sent'
        }
      ]
    });
    res.status(201).json({ success: true, data: conv });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

exports.sendInboxMessage = async (req, res) => {
  try {
    const conv = await SalesConversation.findOne({ _id: req.params.id, tenantId: req.tenantId, employee: req.user._id });
    if (!conv) return res.status(404).json({ success: false, message: 'Conversation not found.' });

    const { action = 'reply', text, isInternalNote = false, templateUsed } = req.body;
    if (action === 'mark_read') {
      conv.isRead = true;
      conv.unreadCount = 0;
    } else if (text) {
      conv.messages.push({
        senderType: isInternalNote ? 'InternalNote' : 'Employee',
        senderName: req.user.name,
        text,
        templateUsed,
        status: isInternalNote ? 'Internal' : 'Delivered'
      });
      conv.lastMessageAt = new Date();
      conv.lastMessagePreview = isInternalNote ? `[Internal Note] ${text}` : text;
      conv.isRead = true;
      conv.unreadCount = 0;
    }
    await conv.save();
    res.status(200).json({ success: true, data: conv });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

/**
 * 5. Deals / Pipeline Management
 */
exports.createDeal = async (req, res) => {
  try {
    const { dealName, customerName, companyName, productService = 'Enterprise SaaS', dealValue = 0, stage = 'New Opportunity', expectedClosingDate, nextAction, leadId } = req.body;
    if (!dealName || !customerName) {
      return res.status(400).json({ success: false, message: 'Deal name and customer name are required.' });
    }
    const leadDoc = leadId && mongoose.Types.ObjectId.isValid(leadId) ? await SalesLead.findById(leadId) : null;
    const customer = await ensureCustomerForLead({
      tenantId: req.tenantId,
      userId: req.user._id,
      leadDoc,
      fallbackName: customerName,
      companyName
    });

    const count = await SalesDeal.countDocuments({ tenantId: req.tenantId });
    const deal = await SalesDeal.create({
      tenantId: req.tenantId,
      dealId: `DEAL-${count + 3001}`,
      dealName,
      customer: customer._id,
      customerName: customer.name,
      companyName: customer.companyName,
      ...(leadDoc ? { linkedLead: leadDoc._id, linkedLeadCode: leadDoc.leadId } : {}),
      productService,
      dealValue: Number(dealValue) || 0,
      probability: stage === 'Won' ? 100 : stage === 'Negotiation' ? 75 : stage === 'Proposal' ? 60 : 30,
      stage,
      expectedClosingDate: expectedClosingDate ? new Date(expectedClosingDate) : new Date(Date.now() + 21 * 86400000),
      nextAction: nextAction || 'Follow up with buyer',
      owner: req.user._id,
      ownerName: req.user.name,
      stageHistory: [{ fromStage: 'Created', toStage: stage, actorName: req.user.name, note: 'Deal initiated' }]
    });

    res.status(201).json({ success: true, data: deal });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

exports.updateDealStage = async (req, res) => {
  try {
    const deal = await SalesDeal.findOne({ _id: req.params.id, tenantId: req.tenantId, owner: req.user._id });
    if (!deal) return res.status(404).json({ success: false, message: 'Authorized deal not found.' });

    const { stage, dealValue, lostReason, note, nextAction } = req.body;
    if (stage === 'Lost' && !lostReason) {
      return res.status(400).json({ success: false, message: 'Mandatory Lost reason is required.' });
    }

    if (dealValue !== undefined && (!Number.isFinite(Number(dealValue)) || Number(dealValue) < Number(deal.paidAmount || 0))) {
      return res.status(409).json({ success: false, message: `Deal value cannot be lower than the ${Number(deal.paidAmount || 0).toLocaleString('en-IN')} already paid.` });
    }

    if (dealValue !== undefined && Number(dealValue) !== deal.dealValue) {
      deal.valueHistory.push({
        previousValue: deal.dealValue,
        newValue: Number(dealValue),
        updatedBy: req.user.name
      });
      deal.dealValue = Number(dealValue);
    }

    if (stage && stage !== deal.stage) {
      const prev = deal.stage;
      deal.stage = stage;
      const probMap = {
        'New Opportunity': 15,
        Qualification: 30,
        'Requirement Analysis': 45,
        Proposal: 60,
        Negotiation: 75,
        'Verbal Confirmation': 90,
        Won: 100,
        Lost: 0
      };
      deal.probability = probMap[stage] ?? deal.probability;
      if (stage === 'Won') deal.wonAt = new Date();
      if (stage === 'Lost') {
        deal.lostAt = new Date();
        deal.lostReason = lostReason;
      }
      deal.stageHistory.push({
        fromStage: prev,
        toStage: stage,
        actorName: req.user.name,
        note: note || lostReason || 'Stage moved in pipeline'
      });

      if (deal.linkedLead && (stage === 'Won' || stage === 'Lost')) {
        await SalesLead.updateOne(
          { _id: deal.linkedLead },
          { $set: { lifecycleStage: stage, ...(lostReason ? { lostReason } : {}) } }
        ).exec();
      }
    }

    if (nextAction !== undefined) deal.nextAction = nextAction;
    if (note) deal.notes.unshift({ content: note, authorName: req.user.name });

    await deal.save();
    res.status(200).json({ success: true, data: deal });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

/** Record a payment installment and optional image proof for the employee's own deal. */
exports.recordDealPayment = async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid deal ID.' });
    }
    const amountInput = Number(req.body?.amount);
    if (!Number.isFinite(amountInput) || amountInput <= 0) {
      return res.status(400).json({ success: false, message: 'Enter a payment amount greater than zero.' });
    }
    const amount = Math.round((amountInput + Number.EPSILON) * 100) / 100;
    const paymentMode = String(req.body?.paymentMode || '').trim();
    const transactionId = String(req.body?.transactionId || '').trim();
    const paymentProof = String(req.body?.paymentProof || '').trim();
    if (paymentProof && (!/^data:image\/(png|jpeg|webp);base64,/.test(paymentProof) || paymentProof.length > 2800000)) {
      return res.status(400).json({ success: false, message: 'Payment proof must be a PNG, JPEG, or WebP image up to 2 MB.' });
    }

    const updated = await SalesDeal.findOneAndUpdate(
      {
        _id: req.params.id,
        tenantId: req.tenantId,
        owner: req.user._id,
        $expr: {
          $lte: [
            { $add: [{ $ifNull: ['$paidAmount', 0] }, amount] },
            { $ifNull: ['$dealValue', 0] },
          ],
        },
      },
      {
        $inc: { paidAmount: amount },
        $push: {
          paymentHistory: {
            amount,
            recordedBy: req.user._id,
            recordedByName: req.user.name || req.user.email,
            recordedAt: new Date(),
            paymentMode,
            transactionId,
            paymentProof,
            status: 'Completed',
          },
        },
      },
      { new: true, runValidators: true, select: 'dealId dealName dealValue paidAmount paymentHistory' }
    ).lean();

    if (!updated) {
      const current = await SalesDeal.findOne({ _id: req.params.id, tenantId: req.tenantId, owner: req.user._id }).select('dealValue paidAmount').lean();
      if (!current) return res.status(404).json({ success: false, message: 'Authorized deal not found.' });
      const remainingAmount = Math.max(0, Number(current.dealValue || 0) - Number(current.paidAmount || 0));
      return res.status(409).json({ success: false, message: `Payment exceeds the remaining balance of INR ${remainingAmount.toLocaleString('en-IN')}.` });
    }

    return res.status(200).json({
      success: true,
      message: 'Payment recorded successfully.',
      data: { ...updated, remainingAmount: Math.max(0, Number(updated.dealValue || 0) - Number(updated.paidAmount || 0)) },
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message || 'Could not record this payment.' });
  }
};

/**
 * 6. Quotations Creation & Approval Workflow
 */
exports.createSalesQuotation = async (req, res) => {
  try {
    const {
      customerId,
      customerName,
      customerPhone,
      customerEmail,
      leadId,
      dealId,
      title,
      validDays = 15,
      lineItems = [],
      items = [],
      termsAndConditions,
      deliveryDetails,
      submitForApproval = false
    } = req.body;

    const leadDoc = leadId && mongoose.Types.ObjectId.isValid(leadId)
      ? await SalesLead.findOne({ _id: leadId, tenantId: req.tenantId, assignedTo: req.user._id })
      : null;
    if (leadId && !leadDoc) return res.status(404).json({ success: false, message: 'Linked lead was not found in your assigned workspace.' });
    if (customerId && !mongoose.Types.ObjectId.isValid(customerId)) {
      return res.status(400).json({ success: false, message: 'Select a valid customer account for this quotation.' });
    }
    if (customerId && !(await Customer.exists({ _id: customerId, tenantId: req.tenantId }))) {
      return res.status(404).json({ success: false, message: 'Selected customer account was not found in this company.' });
    }
    const customer = await ensureCustomerForLead({
      tenantId: req.tenantId,
      userId: req.user._id,
      customerId,
      leadDoc,
      fallbackName: customerName || 'Enterprise Client',
      fallbackPhone: customerPhone,
      fallbackEmail: customerEmail
    });

    const quoteItems = Array.isArray(lineItems) && lineItems.length ? lineItems : (Array.isArray(items) ? items : []);

    let subtotal = 0;
    let discountTotal = 0;
    let taxTotal = 0;
    const processed = (quoteItems.length > 0 ? quoteItems : [{ product: title || 'CRM License', quantity: 1, unitPrice: 50000, discount: 0, taxPercent: 18 }]).map((item) => {
      const qty = Math.max(1, Number(item.quantity) || 1);
      const price = Math.max(0, Number(item.unitPrice) || 0);
      const disc = Math.min(100, Math.max(0, Number(item.discount) || 0));
      const taxPct = Math.max(0, Number(item.taxPercent ?? 18));
      const lineBase = qty * price;
      const lineDisc = (lineBase * disc) / 100;
      const taxable = lineBase - lineDisc;
      const taxAmt = (taxable * taxPct) / 100;
      subtotal += lineBase;
      discountTotal += lineDisc;
      taxTotal += taxAmt;
      return {
        product: item.product,
        description: item.description,
        quantity: qty,
        unitPrice: price,
        discount: disc,
        taxPercent: taxPct,
        taxAmount: Math.round(taxAmt),
        subtotal: Math.round(lineBase),
        total: Math.round(taxable + taxAmt)
      };
    });

    const grandTotal = Math.round(subtotal - discountTotal + taxTotal);
    const count = await Quotation.countDocuments({ tenantId: req.tenantId });
    const quotationNumber = `QTN-${count + 2001}`;

    const quotation = await Quotation.create({
      tenantId: req.tenantId,
      quotationNumber,
      title: title || `Proposal for ${customer.companyName || customer.name}`,
      customerName: customer.companyName || customer.name || customerName,
      customerEmail: customer.email || customerEmail,
      customerPhone: customer.mobile || customer.phone || customerPhone,
      preparedByName: `${req.user.name} (${req.user.designation || 'Sales Executive'})`,
      customer: customer._id,
      ...(leadDoc ? { salesLead: leadDoc._id } : {}),
      ...(dealId && mongoose.Types.ObjectId.isValid(dealId) ? { salesDeal: dealId } : {}),
      validUntil: new Date(Date.now() + Number(validDays) * 86400000),
      lineItems: processed,
      subtotal: Math.round(subtotal),
      discountTotal: Math.round(discountTotal),
      taxTotal: Math.round(taxTotal),
      totalAmount: grandTotal,
      termsAndConditions: termsAndConditions || '40% Advance, 40% Delivery UAT, 20% Final Handover.',
      deliveryDetails: deliveryDetails || 'Standard Cloud Deployment (14-30 Days)',
      status: submitForApproval ? 'Pending Approval' : 'Draft',
      ...(submitForApproval ? { submittedForApprovalAt: new Date() } : {}),
      createdBy: req.user._id
    });

    if (leadDoc) {
      leadDoc.timeline.unshift({
        type: 'Quotation',
        title: `Quotation ${quotationNumber} Created`,
        description: `Amount ₹${grandTotal.toLocaleString('en-IN')} (${quotation.status})`,
        actorName: req.user.name
      });
      await leadDoc.save();
    }

    // Notify manager(s) when quotation is submitted for approval
    if (submitForApproval) {
      try {
        const managers = await User.find({
          tenantId: req.tenantId,
          role: 'Sales Manager',
          accountStatus: { $nin: ['Pending', 'Rejected'] },
          isActive: { $ne: false },
        }).select('_id name employeeId').lean();

        if (managers.length > 0) {
          await EmployeeNotification.insertMany(
            managers.map((m) => ({
              tenantId: req.tenantId,
              employee: m._id,
              category: 'Customer',
              relatedType: 'Quotation',
              relatedId: quotation._id.toString(),
              title: 'New Quotation Pending Approval',
              message: `${req.user.name} submitted quotation ${quotation.quotationNumber} (₹${grandTotal.toLocaleString('en-IN')}) for ${customer.companyName || customer.name} awaiting your approval.`,
              isRead: false,
            }))
          );
        }
      } catch (notifyErr) {
        console.error('Manager notification failed:', notifyErr.message);
      }
    }

    res.status(201).json({ success: true, data: quotation });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

exports.salesQuotationAction = async (req, res) => {
  try {
    const quotation = await Quotation.findOne({ _id: req.params.id, tenantId: req.tenantId, createdBy: req.user._id });
    if (!quotation) return res.status(404).json({ success: false, message: 'Quotation not found.' });

    const { action, notes, title, customerId, customerName, customerPhone, customerEmail, items, subtotal, discountAmount, taxAmount, totalAmount, deliveryDetails, termsAndConditions } = req.body;
    if (action === 'edit') {
      if (title !== undefined) quotation.title = title;
      if (customerName !== undefined) quotation.customerName = customerName;
      if (customerId !== undefined) {
        if (!mongoose.Types.ObjectId.isValid(customerId)) return res.status(400).json({ success: false, message: 'Select a valid customer account.' });
        const selectedCustomer = await Customer.findOne({ _id: customerId, tenantId: req.tenantId }).lean();
        if (!selectedCustomer) return res.status(404).json({ success: false, message: 'Selected customer account was not found in this company.' });
        quotation.customer = selectedCustomer._id;
        quotation.customerName = selectedCustomer.companyName || selectedCustomer.name || customerName;
        quotation.customerEmail = selectedCustomer.email || customerEmail;
        quotation.customerPhone = selectedCustomer.mobile || selectedCustomer.phone || customerPhone;
      }
      if (Array.isArray(items)) quotation.lineItems = items;
      if (subtotal !== undefined) quotation.subtotal = subtotal;
      if (discountAmount !== undefined) quotation.discountTotal = discountAmount;
      if (taxAmount !== undefined) quotation.taxTotal = taxAmount;
      if (totalAmount !== undefined) quotation.totalAmount = totalAmount;
      if (deliveryDetails !== undefined) quotation.deliveryDetails = deliveryDetails;
      if (termsAndConditions !== undefined) quotation.termsAndConditions = termsAndConditions;
    } else if (action === 'delete') {
      await Quotation.deleteOne({ _id: quotation._id, tenantId: req.tenantId });
      return res.status(200).json({ success: true, message: 'Quotation deleted.' });
    } else if (action === 'submit_approval') {
      quotation.status = 'Pending Approval';
      quotation.submittedForApprovalAt = new Date();
    } else if (action === 'send_customer') {
      quotation.status = 'Sent';
      quotation.sentToClientAt = new Date();
      quotation.sentToClientBy = req.user._id;
      quotation.deliveryChannel = ['email', 'whatsapp'].includes(String(req.body.deliveryChannel || '').toLowerCase()) ? String(req.body.deliveryChannel).toLowerCase() : undefined;
    } else if (action === 'record_delivery') {
      const channel = String(req.body.deliveryChannel || '').toLowerCase();
      if (!['email', 'whatsapp'].includes(channel)) return res.status(400).json({ success: false, message: 'Choose email or WhatsApp delivery.' });
      quotation.deliveryChannel = channel;
      quotation.deliveryPreparedAt = new Date();
      quotation.deliveryPreparedBy = req.user._id;
    } else if (action === 'request_revision') {
      quotation.status = 'Revision Requested';
      quotation.revisionNotes = notes || 'Sales revision requested';
    } else if (action === 'duplicate') {
      const count = await Quotation.countDocuments({ tenantId: req.tenantId });
      const copy = await Quotation.create({
        ...quotation.toObject(),
        _id: undefined,
        quotationNumber: `QTN-${count + 2001}`,
        status: 'Draft',
        createdAt: undefined,
        updatedAt: undefined
      });
      return res.status(201).json({ success: true, data: copy });
    }

    await quotation.save();
    if (action === 'send_customer') {
      await Activity.create({
        tenantId: req.tenantId,
        customer: quotation.customer,
        type: 'Quotation',
        title: `New quotation ${quotation.quotationNumber}`,
        description: `Quotation ${quotation.quotationNumber} (${quotation.title || 'Commercial proposal'}) has been approved and is ready for customer delivery. The sales representative prepared a ${String(req.body.deliveryChannel || 'manual').toUpperCase()} delivery handoff.`,
        metadata: { quotationId: quotation._id.toString(), quotationNumber: quotation.quotationNumber, channel: req.body.deliveryChannel || 'manual' },
        performedBy: req.user._id,
      });
    }
    res.status(200).json({ success: true, data: quotation });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

/**
 * 7. Tasks Management
 */
exports.createSalesTask = async (req, res) => {
  try {
    const { title, description, taskType = 'Customer Call', priority = 'Medium', dueDate, dueTime, customerId, customerName, leadId } = req.body;
    if (!title) return res.status(400).json({ success: false, message: 'Task title is required.' });

    const leadDoc = leadId && mongoose.Types.ObjectId.isValid(leadId) ? await SalesLead.findById(leadId) : null;
    const customer = await ensureCustomerForLead({
      tenantId: req.tenantId,
      userId: req.user._id,
      customerId,
      leadDoc,
      fallbackName: customerName || 'Sales Workspace Contact'
    });

    const count = await Task.countDocuments({ tenantId: req.tenantId });
    const task = await Task.create({
      tenantId: req.tenantId,
      taskId: `TSK-${count + 5001}`,
      title,
      description,
      taskType,
      customer: customer._id,
      assignedTo: req.user._id,
      priority,
      dueDate: dueDate ? new Date(dueDate) : new Date(Date.now() + 86400000),
      dueTime: dueTime || '11:00 AM',
      status: 'Pending',
      createdBy: req.user._id
    });

    const populated = await Task.findById(task._id).populate('customer', 'name companyName mobile email').lean();
    res.status(201).json({ success: true, data: populated });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

exports.updateSalesTask = async (req, res) => {
  try {
    const task = await Task.findOne({ _id: req.params.id, tenantId: req.tenantId, assignedTo: req.user._id });
    if (!task) return res.status(404).json({ success: false, message: 'Task not found.' });

    const { status, completionNotes, dueDate, dueTime, priority } = req.body;
    if (status) {
      task.status = status;
      if (status === 'Completed') task.completedAt = new Date();
    }
    if (completionNotes !== undefined) task.completionNotes = completionNotes;
    if (dueDate) task.dueDate = new Date(dueDate);
    if (dueTime) task.dueTime = dueTime;
    if (priority) task.priority = priority;

    await task.save();
    const populated = await Task.findById(task._id).populate('customer', 'name companyName mobile email').lean();
    res.status(200).json({ success: true, data: populated });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

/**
 * 8. Follow-ups Management (Create, Complete w/ Outcome + Auto Next Follow-Up, Reschedule)
 */
exports.createFollowUp = async (req, res) => {
  try {
    const { leadId, customerId, customerName, phone, followUpDate, followUpTime = '11:00 AM', followUpType = 'Phone Call', note, expectedOutcome, reminderMinutes = 15, isReminder = false, reminderDays } = req.body;
    if (!customerName && !leadId) return res.status(400).json({ success: false, message: 'Customer or Lead is required.' });

    const leadDoc = leadId && mongoose.Types.ObjectId.isValid(leadId) ? await SalesLead.findById(leadId) : null;
    const customerDoc = customerId && mongoose.Types.ObjectId.isValid(customerId)
      ? await Customer.findOne({ _id: customerId, tenantId: req.tenantId, $or: [{ assignedEmployee: req.user._id }, { createdBy: req.user._id }] }).select('_id name mobile')
      : null;
    if (customerId && !customerDoc) return res.status(404).json({ success: false, message: 'Authorized customer account not found.' });
    const count = await FollowUp.countDocuments({ tenantId: req.tenantId });
    const fDate = followUpDate ? new Date(followUpDate) : new Date(Date.now() + 86400000);

    const fu = await FollowUp.create({
      tenantId: req.tenantId,
      followUpId: `FU-${count + 6001}`,
      employee: req.user._id,
      employeeName: req.user.name,
      ...(leadDoc ? { lead: leadDoc._id, leadCode: leadDoc.leadId } : {}),
      ...((customerDoc?._id || leadDoc?.customer) ? { customer: customerDoc?._id || leadDoc.customer } : {}),
      customerName: leadDoc?.customerName || customerName,
      phone: leadDoc?.phone || phone || '',
      followUpDate: fDate,
      followUpTime,
      followUpType,
      isReminder: Boolean(isReminder),
      ...(reminderDays !== undefined && reminderDays !== '' ? { reminderDays: Math.max(0, Math.min(365, Number(reminderDays) || 0)) } : {}),
      note,
      expectedOutcome,
      reminderMinutes: Number(reminderMinutes) || 15,
      status: 'Upcoming'
    });

    if (leadDoc) {
      leadDoc.nextFollowUpAt = fDate;
      leadDoc.timeline.unshift({
        type: 'FollowUp',
        title: `Follow-up Scheduled (${followUpType})`,
        description: `${fDate.toDateString()} at ${followUpTime} — ${note || 'Planned call'}`,
        actorName: req.user.name
      });
      await leadDoc.save();
    }

    res.status(201).json({ success: true, data: fu });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

exports.completeOrRescheduleFollowUp = async (req, res) => {
  try {
    const fu = await FollowUp.findOne({ _id: req.params.id, tenantId: req.tenantId, employee: req.user._id });
    if (!fu) return res.status(404).json({ success: false, message: 'Follow-up not found.' });

    const { action = 'complete', contacted = true, customerResponse, summary, interestLevel, nextAction, nextFollowUpDate, updatedLeadStatus, newDate, newTime, reason } = req.body;

    if (action === 'reschedule') {
      fu.rescheduleHistory.push({
        previousDate: fu.followUpDate ? new Date(fu.followUpDate).toISOString().split('T')[0] : '',
        newDate: newDate || '',
        reason: reason || 'Rescheduled by Sales Executive',
        actorName: req.user.name
      });
      if (newDate) {
        const parsed = new Date(String(newDate).includes('T') ? newDate : `${newDate}T12:00:00`);
        if (!Number.isNaN(parsed.getTime())) fu.followUpDate = parsed;
      }
      if (newTime) fu.followUpTime = newTime;
      if (reason) fu.note = reason;
      fu.status = 'Rescheduled';
      await fu.save();
      return res.status(200).json({ success: true, data: fu });
    }

    fu.status = 'Completed';
    fu.completionDetails = {
      contacted: Boolean(contacted),
      customerResponse,
      summary,
      interestLevel,
      nextAction,
      nextFollowUpDate,
      updatedLeadStatus,
      completedAt: new Date()
    };
    await fu.save();

    if (fu.lead) {
      const leadUpdate = { lastContactedAt: new Date() };
      if (updatedLeadStatus) leadUpdate.lifecycleStage = updatedLeadStatus;
      await SalesLead.updateOne(
        { _id: fu.lead },
        {
          $set: leadUpdate,
          $push: {
            timeline: {
              $each: [{
                type: 'FollowUp',
                title: `Follow-up Completed (${fu.followUpType})`,
                description: summary || customerResponse || 'Completed by employee',
                actorName: req.user.name
              }],
              $position: 0
            }
          }
        }
      ).exec();
    }

    let nextFu = null;
    if (nextFollowUpDate) {
      const cnt = await FollowUp.countDocuments({ tenantId: req.tenantId });
      nextFu = await FollowUp.create({
        tenantId: req.tenantId,
        followUpId: `FU-${cnt + 6001}`,
        employee: req.user._id,
        employeeName: req.user.name,
        ...(fu.lead ? { lead: fu.lead, leadCode: fu.leadCode } : {}),
        customerName: fu.customerName,
        phone: fu.phone,
        followUpDate: new Date(nextFollowUpDate),
        followUpTime: '11:00 AM',
        followUpType: fu.followUpType,
        note: nextAction || 'Scheduled post completion',
        status: 'Upcoming'
      });
    }

    res.status(200).json({ success: true, data: fu, nextFollowUp: nextFu });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

/**
 * 9. Meetings Management
 */
exports.createSalesMeeting = async (req, res) => {
  try {
    const { title, customerName, customerId, leadId, meetingType = 'Sales Discussion', date, startTime = '11:00 AM', endTime = '11:45 AM', location = 'Google Meet', onlineMeetingLink, agenda, description } = req.body;
    if (!title) return res.status(400).json({ success: false, message: 'Meeting title is required.' });

    const leadDoc = leadId && mongoose.Types.ObjectId.isValid(leadId) ? await SalesLead.findById(leadId) : null;
    const customer = await ensureCustomerForLead({
      tenantId: req.tenantId,
      userId: req.user._id,
      customerId,
      leadDoc,
      fallbackName: customerName || 'Enterprise Prospect'
    });

    const count = await Meeting.countDocuments({ tenantId: req.tenantId });
    const mtgId = `MTG-${count + 501}`;
    const meeting = await Meeting.create({
      tenantId: req.tenantId,
      meetingId: mtgId,
      title,
      description: description || agenda,
      meetingType,
      customer: customer._id,
      assignedEmployee: req.user._id,
      hostName: `${req.user.name} (${req.user.designation || 'Sales Executive'})`,
      date: date ? new Date(date) : new Date(Date.now() + 86400000),
      startTime,
      endTime,
      location,
      onlineMeetingLink: onlineMeetingLink || (location.includes('Offline') ? '' : `https://meet.google.com/crm-${mtgId.toLowerCase()}`),
      agendaItems: agenda ? [{ topic: agenda, owner: req.user.name, durationMins: 30 }] : [],
      status: 'Scheduled'
    });

    const populated = await Meeting.findById(meeting._id).populate('customer', 'name companyName').lean();
    res.status(201).json({ success: true, data: populated });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

exports.salesMeetingAction = async (req, res) => {
  try {
    const meeting = await Meeting.findOne({ _id: req.params.id, tenantId: req.tenantId, assignedEmployee: req.user._id });
    if (!meeting) return res.status(404).json({ success: false, message: 'Meeting not found.' });

    const { action, date, startTime, endTime, title, meetingType, location, agenda, onlineMeetingLink, momSummary, outcome, reason } = req.body;
    if (action === 'reschedule') {
      if (date) meeting.date = new Date(date);
      if (startTime) meeting.startTime = startTime;
      if (endTime) meeting.endTime = endTime;
      meeting.status = 'Rescheduled';
    } else if (action === 'edit') {
      if (title !== undefined) meeting.title = String(title).trim();
      if (meetingType !== undefined) meeting.meetingType = meetingType;
      if (date) meeting.date = new Date(date);
      if (startTime !== undefined) meeting.startTime = startTime;
      if (endTime !== undefined) meeting.endTime = endTime;
      if (location !== undefined) meeting.location = location;
      if (onlineMeetingLink !== undefined) meeting.onlineMeetingLink = onlineMeetingLink;
      if (agenda !== undefined) {
        meeting.description = agenda;
        meeting.agendaItems = agenda ? [{ topic: agenda, owner: req.user.name, durationMins: 30 }] : [];
      }
    } else if (action === 'complete') {
      meeting.status = 'Completed';
      if (momSummary) meeting.momSummary = momSummary;
      if (outcome) meeting.outcome = outcome;
    } else if (action === 'no_show') {
      meeting.status = 'No-show';
      meeting.outcome = reason || 'Customer did not join scheduled call';
    } else if (action === 'cancel') {
      meeting.status = 'Cancelled';
      meeting.cancellationReason = reason || 'Cancelled';
    }

    await meeting.save();
    const populated = await Meeting.findById(meeting._id).populate('customer', 'name companyName').lean();
    res.status(200).json({ success: true, data: populated });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

/**
 * 10. Call Logging & History
 */
exports.logSalesCall = async (req, res) => {
  try {
    const {
      leadId,
      customerId,
      customerName,
      phone,
      direction = 'Outgoing',
      durationSeconds = 180,
      callStatus = 'Completed',
      outcome = 'Connected',
      notes,
      recordingUrl,
      recordingDataUrl,
      recordingMimeType,
      recordingDurationSeconds = 0,
      sendToSenior = false,
      seniorManagerName,
      seniorReviewNote
    } = req.body;
    if (!customerName || !phone) return res.status(400).json({ success: false, message: 'Customer name and phone are required.' });

    const leadDoc = leadId && mongoose.Types.ObjectId.isValid(leadId) ? await SalesLead.findById(leadId) : null;
    const customerDoc = customerId && mongoose.Types.ObjectId.isValid(customerId)
      ? await Customer.findOne({ _id: customerId, tenantId: req.tenantId, $or: [{ assignedEmployee: req.user._id }, { createdBy: req.user._id }] }).select('_id name')
      : null;
    if (customerId && !customerDoc) return res.status(404).json({ success: false, message: 'Authorized customer account not found.' });
    const count = await CallLog.countDocuments({ tenantId: req.tenantId });
    const callCode = `CALL-${count + 8001}`;
    const mgrName = seniorManagerName || req.user.reportingManagerName || 'Senior Sales Manager';
    const effectiveDur = Number(recordingDurationSeconds) > 0 ? Number(recordingDurationSeconds) : (Number(durationSeconds) || 0);

    const call = await CallLog.create({
      tenantId: req.tenantId,
      callId: callCode,
      employee: req.user._id,
      employeeName: req.user.name,
      ...(leadDoc ? { lead: leadDoc._id, leadCode: leadDoc.leadId } : {}),
      ...((customerDoc?._id || leadDoc?.customer) ? { customer: customerDoc?._id || leadDoc.customer } : {}),
      customerName: leadDoc?.customerName || customerName,
      phone,
      direction,
      durationSeconds: effectiveDur,
      callStatus,
      outcome,
      notes,
      ...(recordingUrl ? { recordingUrl } : {}),
      ...(recordingDataUrl ? { recordingDataUrl, recordingMimeType: recordingMimeType || 'audio/webm', recordingDurationSeconds: effectiveDur } : {}),
      ...(sendToSenior ? { sentToSenior: true, sentToSeniorAt: new Date(), seniorManagerName: mgrName, seniorReviewNote: seniorReviewNote || 'Submitted by Sales Executive' } : {})
    });

    if (leadDoc) {
      if (!leadDoc.firstContactedAt) leadDoc.firstContactedAt = new Date();
      leadDoc.lastContactedAt = new Date();
      if (outcome === 'Interested') leadDoc.lifecycleStage = 'Interested';
      else if (leadDoc.lifecycleStage === 'Assigned' || leadDoc.lifecycleStage === 'New') {
        leadDoc.lifecycleStage = 'Contacted';
      }
      leadDoc.timeline.unshift({
        type: 'Call',
        title: `${direction} Call — ${outcome}${recordingDataUrl || recordingUrl ? ' (Recorded)' : ''}`,
        description: `${effectiveDur}s • ${notes || 'Logged from Sales Desk'}${sendToSenior ? ` • Recording shared with ${mgrName}` : ''}`,
        actorName: req.user.name
      });
      await leadDoc.save();
    }

    if (sendToSenior) {
      const notifCount = await EmployeeNotification.countDocuments({ tenantId: req.tenantId });
      await EmployeeNotification.create({
        tenantId: req.tenantId,
        notifId: `NTF-${notifCount + 9001}`,
        employee: req.user._id,
        category: 'Lead',
        title: `Recording Sent to ${mgrName}`,
        message: `Call ${callCode} recording with ${call.customerName} (${phone}) forwarded for senior review.`,
        relatedType: 'CallLog',
        relatedId: String(call._id)
      });
    }

    res.status(201).json({ success: true, data: call });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

exports.sendCallRecordingToSenior = async (req, res) => {
  try {
    const call = await CallLog.findOne({ _id: req.params.id, tenantId: req.tenantId, employee: req.user._id });
    if (!call) return res.status(404).json({ success: false, message: 'Call record not found.' });

    const mgrName = req.body.seniorManagerName || req.user.reportingManagerName || 'Senior Sales Manager';
    call.sentToSenior = true;
    call.sentToSeniorAt = new Date();
    call.seniorManagerName = mgrName;
    if (req.body.note) call.seniorReviewNote = req.body.note;
    await call.save();

    if (call.lead) {
      await SalesLead.updateOne(
        { _id: call.lead },
        {
          $push: {
            timeline: {
              $each: [{
                type: 'Call',
                title: `Call Recording Shared with ${mgrName}`,
                description: `${call.callId} (${call.customerName}) — ${call.seniorReviewNote || 'Submitted for senior feedback'}`,
                actorName: req.user.name
              }],
              $position: 0
            }
          }
        }
      ).exec();
    }

    const notifCount = await EmployeeNotification.countDocuments({ tenantId: req.tenantId });
    await EmployeeNotification.create({
      tenantId: req.tenantId,
      notifId: `NTF-${notifCount + 9001}`,
      employee: req.user._id,
      category: 'Lead',
      title: `Recording Forwarded to ${mgrName}`,
      message: `${call.callId} audio recording for ${call.customerName} is now shared with ${mgrName}.`,
      relatedType: 'CallLog',
      relatedId: String(call._id)
    });

    res.status(200).json({ success: true, data: call });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

/**
 * 11. Notifications, Profile & Availability (Non-privileged fields only!), Password Change
 */
exports.notificationsAction = async (req, res) => {
  try {
    const { action = 'read_all', id } = req.body;
    if (action === 'read_all') {
      await EmployeeNotification.updateMany(
        { tenantId: req.tenantId, employee: req.user._id, isRead: false },
        { $set: { isRead: true } }
      );
    } else if (action === 'read_one' && id) {
      await EmployeeNotification.updateOne(
        { _id: id, tenantId: req.tenantId, employee: req.user._id },
        { $set: { isRead: true } }
      );
    } else if (action === 'delete' && id) {
      await EmployeeNotification.deleteOne({ _id: id, tenantId: req.tenantId, employee: req.user._id });
    }
    const items = await EmployeeNotification.find({ tenantId: req.tenantId, employee: req.user._id }).sort({ createdAt: -1 }).limit(100).lean();
    res.status(200).json({ success: true, data: items });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

exports.updateEmployeeProfile = async (req, res) => {
  try {
    // STRICT RBAC: Employee CANNOT self-modify role, permissions, tenantId, or sales target!
    const { name, mobile, availabilityStatus, avatar } = req.body;
    const allowedUpdate = {};
    if (name) allowedUpdate.name = name;
    if (mobile) allowedUpdate.mobile = mobile;
    if (typeof avatar === 'string') allowedUpdate.avatar = avatar;
    if (availabilityStatus && ['Available', 'Busy', 'On Leave', 'Offline'].includes(availabilityStatus)) {
      allowedUpdate.availabilityStatus = availabilityStatus;
    }

    const updated = await User.findByIdAndUpdate(req.user._id, { $set: allowedUpdate }, { new: true }).lean();
    res.status(200).json({ success: true, data: updated });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

exports.changeEmployeePassword = async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body;
    if (!currentPassword || !newPassword || String(newPassword).length < 6) {
      return res.status(400).json({ success: false, message: 'Provide current password and new password (min 6 chars).' });
    }
    const user = await User.findById(req.user._id).select('+password');
    if (!user || !(await user.matchPassword(currentPassword))) {
      return res.status(401).json({ success: false, message: 'Current password is incorrect.' });
    }
    user.password = newPassword;
    await user.save();
    res.status(200).json({ success: true, message: 'Password updated securely.' });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

/**
 * 12. AI Sales Assistant Helper (Drafts, Summaries & Next Best Action — Employee Reviewed!)
 */
exports.aiSalesAssist = async (req, res) => {
  try {
    const { leadId, conversationId, ticketId, mode = 'summary' } = req.body;
    if (leadId && mongoose.Types.ObjectId.isValid(leadId)) {
      const lead = await SalesLead.findOne({ _id: leadId, tenantId: req.tenantId, assignedTo: req.user._id }).lean();
      if (!lead) return res.status(404).json({ success: false, message: 'Lead not found.' });

      const summary = `Lead ${lead.leadId} (${lead.customerName}${lead.companyName ? ` @ ${lead.companyName}` : ''}) arrived from ${lead.source} with an estimated budget of ₹${(lead.estimatedBudget || 0).toLocaleString('en-IN')} for ${lead.productInterestedIn}. Current stage: ${lead.lifecycleStage} (Score: ${lead.leadScore}/100).`;
      const draft = `Hi ${lead.customerName}, thank you for connecting via ${lead.source} regarding ${lead.productInterestedIn}. Based on your timeline (${lead.expectedTimeline || 'upcoming sprint'}), I would love to share a quick demo and tailored commercial proposal. Shall we connect today at 4:00 PM IST? — ${req.user.name}`;
      const nextBestAction = !lead.firstContactedAt
        ? 'PRIORITY SLA: Call customer immediately to record initial requirement & confirm buying timeline.'
        : lead.lifecycleStage === 'Qualified'
          ? 'Convert Lead to Pipeline Deal and draft formal GST Quotation for Manager Approval.'
          : 'Schedule a 15-minute Product Demo + follow-up reminder.';

      return res.status(200).json({ success: true, data: { mode, summary, draft, nextBestAction } });
    }

    if (ticketId) {
      const ticket = await SupportTicket.findOne({ tenantId: req.tenantId, ticketId }).lean();
      if (!ticket) return res.status(404).json({ success: false, message: 'Customer conversation not found.' });
      const latest = [...(ticket.replies || [])].reverse().find((reply) => !reply.isInternalNote);
      return res.status(200).json({
        success: true,
        data: {
          mode,
          summary: `${ticket.ticketId} · ${ticket.title} · ${ticket.status}. Latest customer message: "${latest?.message || ticket.description || ''}"`,
          suggestedReply: `Hello ${ticket.raisedByName || 'there'}, thank you for contacting us about ${ticket.title}. I’m reviewing this with our team and will follow up with the next steps shortly. Regards, ${req.user.name}`,
          nextBestAction: 'Review the customer request, confirm the relevant details, and send an accurate reply.'
        }
      });
    }

    if (conversationId && mongoose.Types.ObjectId.isValid(conversationId)) {
      const conv = await SalesConversation.findOne({ _id: conversationId, tenantId: req.tenantId, employee: req.user._id }).lean();
      if (!conv) return res.status(404).json({ success: false, message: 'Conversation not found.' });
      const msgCount = (conv.messages || []).length;
      return res.status(200).json({
        success: true,
        data: {
          mode,
          summary: `${msgCount} messages exchanged via ${conv.platform} with ${conv.customerName}. Latest: "${conv.lastMessagePreview || ''}"`,
          draft: `Hi ${conv.customerName}, thanks for the update! Let us finalize the scope and send over the approved commercial estimate for review. Regards, ${req.user.name}`,
          nextBestAction: 'Reply promptly using approved template and link thread to active Deal.'
        }
      });
    }

    res.status(200).json({
      success: true,
      data: {
        summary: 'Focus on High-Priority SLA leads and pending follow-ups first.',
        draft: 'Hello! Following up regarding your enterprise CRM requirements.',
        nextBestAction: 'Clear overdue follow-ups and submit draft quotations for approval.'
      }
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

/**
 * 13. Realistic Multi-Platform Demo Workspace Seeder (On-Demand for Employee Account)
 */
exports.seedSalesDemoWorkspace = async (req, res) => {
  try {
    const tenantId = req.tenantId;
    const empId = req.user._id;
    const empName = req.user.name;

    const existingCount = await SalesLead.countDocuments({ tenantId, assignedTo: empId });
    if (existingCount > 0) {
      return res.status(200).json({ success: true, message: 'Workspace already has live sales records.' });
    }

    const baseLeadCount = await SalesLead.countDocuments({ tenantId });
    const baseCustCount = await Customer.countDocuments({ tenantId });

    const cust1 = await Customer.create({
      tenantId,
      customerId: `CUST-${baseCustCount + 501}`,
      name: 'Rohan Kulkarni',
      companyName: 'Apex FinTech Solutions Pvt Ltd',
      email: `rohan.apex.${Date.now().toString().slice(-4)}@fintech.in`,
      mobile: '+91 98230 44110',
      gstNumber: '27AABCA9921M1Z4',
      segment: 'High-Value',
      status: 'Active',
      assignedEmployee: empId,
      addresses: [{ type: 'Billing', city: 'Pune', state: 'Maharashtra', completeAddress: 'Baner Tech Park, Tower B', pincode: '411045', isDefault: true }]
    });

    const leadSamples = await SalesLead.create([
      {
        tenantId,
        leadId: `LD-${baseLeadCount + 1001}`,
        customer: cust1._id,
        customerName: 'Rohan Kulkarni',
        companyName: 'Apex FinTech Solutions Pvt Ltd',
        phone: '+91 98230 44110',
        email: cust1.email,
        location: 'Pune, Maharashtra',
        source: 'WhatsApp',
        campaignName: 'Q4 Enterprise SaaS Ads',
        originalInquiryMessage: 'Looking for multi-tenant CRM with automated GST invoicing for 45 agents.',
        productInterestedIn: 'Enterprise CRM + Billing Suite',
        estimatedBudget: 320000,
        quantity: 45,
        expectedTimeline: '3 Weeks',
        priority: 'Urgent',
        leadScore: 92,
        lifecycleStage: 'Negotiation',
        assignedTo: empId,
        assignedToName: empName,
        slaDeadlineAt: new Date(Date.now() + 25 * 60000),
        firstContactedAt: new Date(Date.now() - 86400000),
        lastContactedAt: new Date(Date.now() - 3600000),
        nextFollowUpAt: new Date(Date.now() + 7200000),
        unreadMessagesCount: 2,
        isPinned: true,
        timeline: [
          { type: 'Created', title: 'WhatsApp Lead Captured', description: '45-seat Enterprise CRM request', actorName: 'System' },
          { type: 'Call', title: 'Discovery Call Connected', description: 'Confirmed ₹3.2L budget & Pune office deployment', actorName: empName }
        ],
        notes: [{ content: 'CTO requested SSO & audit trail demo on Thursday.', author: empId, authorName: empName, isPinned: true, isInternal: true }]
      },
      {
        tenantId,
        leadId: `LD-${baseLeadCount + 1002}`,
        customerName: 'Ananya Verma',
        companyName: 'NovaCare Health Clinics',
        phone: '+91 98112 77345',
        email: `ananya.${Date.now().toString().slice(-4)}@novacare.in`,
        location: 'Bengaluru, Karnataka',
        source: 'Instagram',
        campaignName: 'Clinic Automation Reel',
        originalInquiryMessage: 'Need appointment & patient enquiry CRM linked with WhatsApp reminders.',
        productInterestedIn: 'Healthcare Lead & Support Desk',
        estimatedBudget: 185000,
        quantity: 12,
        expectedTimeline: '1 Month',
        priority: 'High',
        leadScore: 81,
        lifecycleStage: 'Assigned',
        assignedTo: empId,
        assignedToName: empName,
        slaDeadlineAt: new Date(Date.now() + 18 * 60000),
        unreadMessagesCount: 1,
        timeline: [{ type: 'Created', title: 'Instagram Lead Form Submitted', description: 'Clinic chain CRM inquiry', actorName: 'Meta Webhook' }]
      },
      {
        tenantId,
        leadId: `LD-${baseLeadCount + 1003}`,
        customerName: 'Siddharth Joshi',
        companyName: 'Kinetix Logistics India',
        phone: '+91 99001 55219',
        email: `sid.${Date.now().toString().slice(-4)}@kinetix.co.in`,
        location: 'Indore, MP',
        source: 'LinkedIn',
        originalInquiryMessage: 'Interested in fleet partner onboarding & SLA tracking portal.',
        productInterestedIn: 'B2B Partner Portal + CLM',
        estimatedBudget: 240000,
        expectedTimeline: '45 Days',
        priority: 'Medium',
        leadScore: 76,
        lifecycleStage: 'Proposal Sent',
        assignedTo: empId,
        assignedToName: empName,
        firstContactedAt: new Date(Date.now() - 172800000),
        lastContactedAt: new Date(Date.now() - 72000000),
        nextFollowUpAt: new Date(Date.now() - 3600000), // overdue!
        timeline: [{ type: 'Quotation', title: 'Proposal Sent', description: 'Shared ₹2.4L estimate', actorName: empName }]
      }
    ]);

    const dealCount = await SalesDeal.countDocuments({ tenantId });
    await SalesDeal.create([
      {
        tenantId,
        dealId: `DEAL-${dealCount + 3001}`,
        dealName: 'Apex FinTech — 45 Seat CRM Rollout',
        customer: cust1._id,
        customerName: 'Rohan Kulkarni',
        companyName: 'Apex FinTech Solutions Pvt Ltd',
        linkedLead: leadSamples[0]._id,
        linkedLeadCode: leadSamples[0].leadId,
        productService: 'Enterprise CRM + Billing Suite',
        dealValue: 320000,
        probability: 80,
        stage: 'Negotiation',
        expectedClosingDate: new Date(Date.now() + 10 * 86400000),
        nextAction: 'Finalize MSA & 40% advance milestone',
        owner: empId,
        ownerName: empName
      }
    ]);

    await FollowUp.create([
      {
        tenantId,
        followUpId: `FU-${Date.now().toString().slice(-5)}1`,
        employee: empId,
        employeeName: empName,
        lead: leadSamples[0]._id,
        leadCode: leadSamples[0].leadId,
        customerName: 'Rohan Kulkarni',
        phone: '+91 98230 44110',
        followUpDate: new Date(Date.now() + 3600000),
        followUpTime: '04:00 PM',
        followUpType: 'Quotation Discussion',
        note: 'Walk through annual discount slab with Finance Lead',
        status: 'Upcoming'
      },
      {
        tenantId,
        followUpId: `FU-${Date.now().toString().slice(-5)}2`,
        employee: empId,
        employeeName: empName,
        lead: leadSamples[2]._id,
        leadCode: leadSamples[2].leadId,
        customerName: 'Siddharth Joshi',
        phone: '+91 99001 55219',
        followUpDate: new Date(Date.now() - 7200000),
        followUpTime: '10:30 AM',
        followUpType: 'Phone Call',
        note: 'Confirm SOW sign-off status',
        status: 'Overdue'
      }
    ]);

    await CallLog.create([
      {
        tenantId,
        callId: `CALL-${Date.now().toString().slice(-5)}1`,
        employee: empId,
        employeeName: empName,
        lead: leadSamples[0]._id,
        leadCode: leadSamples[0].leadId,
        customerName: 'Rohan Kulkarni',
        phone: '+91 98230 44110',
        direction: 'Outgoing',
        durationSeconds: 420,
        outcome: 'Interested',
        notes: 'Discussed SSO security & multi-branch invoicing.'
      }
    ]);

    await SalesConversation.create([
      {
        tenantId,
        conversationId: `INB-${Date.now().toString().slice(-5)}1`,
        employee: empId,
        lead: leadSamples[0]._id,
        leadCode: leadSamples[0].leadId,
        customer: cust1._id,
        customerName: 'Rohan Kulkarni',
        companyName: 'Apex FinTech Solutions Pvt Ltd',
        phone: '+91 98230 44110',
        platform: 'WhatsApp Business',
        isRead: false,
        unreadCount: 2,
        lastMessagePreview: 'Can we schedule the security architecture walkthrough tomorrow at 3 PM?',
        messages: [
          { senderType: 'Employee', senderName: empName, text: 'Hi Rohan, shared your custom CRM proposal PDF!' },
          { senderType: 'Customer', senderName: 'Rohan Kulkarni', text: 'Received, team is reviewing it now.' },
          { senderType: 'Customer', senderName: 'Rohan Kulkarni', text: 'Can we schedule the security architecture walkthrough tomorrow at 3 PM?' }
        ]
      },
      {
        tenantId,
        conversationId: `INB-${Date.now().toString().slice(-5)}2`,
        employee: empId,
        lead: leadSamples[1]._id,
        leadCode: leadSamples[1].leadId,
        customerName: 'Ananya Verma',
        companyName: 'NovaCare Health Clinics',
        phone: '+91 98112 77345',
        platform: 'Instagram',
        isRead: false,
        unreadCount: 1,
        lastMessagePreview: 'Hi, please share pricing for 12 clinic branches.',
        messages: [
          { senderType: 'Customer', senderName: 'Ananya Verma', text: 'Hi, please share pricing for 12 clinic branches.' }
        ]
      }
    ]);

    await EmployeeNotification.create([
      {
        tenantId,
        notifId: `NTF-${Date.now().toString().slice(-5)}1`,
        employee: empId,
        category: 'Lead',
        title: 'SLA Alert: New Instagram Lead',
        message: 'Ananya Verma (NovaCare) awaits first contact within 18 minutes.',
        relatedType: 'Lead',
        relatedId: leadSamples[1].leadId,
        isRead: false
      },
      {
        tenantId,
        notifId: `NTF-${Date.now().toString().slice(-5)}2`,
        employee: empId,
        category: 'Follow-up',
        title: 'Overdue Follow-up Reminder',
        message: 'Siddharth Joshi (Kinetix Logistics) follow-up was due at 10:30 AM.',
        relatedType: 'FollowUp',
        relatedId: leadSamples[2].leadId,
        isRead: false
      }
    ]);

    const existingProds = await CatalogProduct.countDocuments({ tenantId });
    if (existingProds === 0) {
      await CatalogProduct.create([
        {
          tenantId,
          sku: `CRM-ENT-${Date.now().toString().slice(-3)}`,
          name: 'Enterprise Multi-Tenant CRM Suite',
          category: 'SaaS Platform',
          description: 'Leads, Deals, GST Quotations, Support Helpdesk & Customer Management',
          unitPrice: 125000,
          taxPercent: 18,
          unit: 'Annual License',
          variants: ['Standard (15 Seats)', 'Enterprise (50 Seats)', 'Unlimited']
        },
        {
          tenantId,
          sku: `CRM-AI-${Date.now().toString().slice(-3)}`,
          name: 'AI Sales Copilot & Omnichannel Pack',
          category: 'Add-On',
          description: 'WhatsApp/Instagram/LinkedIn Unified Inbox + AI Drafts & Lead Scoring',
          unitPrice: 45000,
          taxPercent: 18,
          unit: 'Annual Add-On',
          variants: ['Starter', 'Scale']
        }
      ]);
    }

    res.status(201).json({ success: true, message: 'Sample enterprise sales data seeded cleanly.' });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};
