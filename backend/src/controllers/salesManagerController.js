const mongoose = require('mongoose');
const User = require('../models/User');
const Tenant = require('../models/Tenant');
const SalesLead = require('../models/SalesLead');
const SalesDeal = require('../models/SalesDeal');
const Customer = require('../models/Customer');
const Quotation = require('../models/Quotation');
const { Meeting, Task, Activity } = require('../models/CRMOperations');
const { FollowUp, CallLog, EmployeeNotification } = require('../models/SalesWorkspaceAssets');

const isToday = (dt) => {
  if (!dt) return false;
  const d = new Date(dt);
  const now = new Date();
  return d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth() && d.getDate() === now.getDate();
};

/**
 * 1. Sales Manager Workspace Dashboard (Tenant-scoped, Strict RBAC)
 */
exports.getManagerDashboard = async (req, res) => {
  try {
    const tenantId = req.tenantId;
    const now = new Date();

    const [tenant, teamUsers] = await Promise.all([
      Tenant.findById(tenantId).select('name slug logo').lean(),
      User.find({
        tenantId,
        $or: [
          { _id: req.user._id },
          {
            role: { $in: ['Sales Executive', 'Sales Employee'] },
            reportingManagerId: req.user._id,
          },
        ],
        accountStatus: { $nin: ['Pending', 'Rejected'] },
        isActive: { $ne: false },
      })
        .select('-password -__v')
        .sort({ name: 1 })
        .lean(),
    ]);

    const teamIds = teamUsers.map((u) => u._id);

    const [
      leads,
      deals,
      customers,
      quotations,
      tasks,
      followUps,
      meetings,
      calls,
    ] = await Promise.all([
      SalesLead.find({
        tenantId,
        $or: [{ assignedManagerId: req.user._id }, { assignedTo: { $in: teamIds } }],
      })
        .populate('assignedTo', 'name employeeId email availabilityStatus')
        .sort({ updatedAt: -1 })
        .limit(400)
        .lean(),
      SalesDeal.find({ tenantId, owner: { $in: teamIds } })
        .populate('owner', 'name employeeId')
        .populate({ path: 'customer', select: 'name companyName customerId email mobile assignedEmployee', populate: { path: 'assignedEmployee', select: 'name employeeId' } })
        .sort({ updatedAt: -1 })
        .limit(300)
        .lean(),
      Customer.find({ tenantId, $or: [{ assignedEmployee: { $in: teamIds } }, { createdBy: { $in: teamIds } }] })
        .populate('assignedEmployee', 'name employeeId')
        .populate('createdBy', 'name employeeId')
        .sort({ updatedAt: -1 })
        .limit(300)
        .lean(),
      Quotation.find({ tenantId, createdBy: { $in: teamIds } })
        .populate('createdBy', 'name employeeId')
        .sort({ createdAt: -1 })
        .limit(200)
        .lean(),
      Task.find({ tenantId, assignedTo: { $in: teamIds } })
        .populate('assignedTo', 'name employeeId')
        .populate('customer', 'name companyName')
        .sort({ dueDate: 1 })
        .limit(250)
        .lean(),
      FollowUp.find({ tenantId, employee: { $in: teamIds } })
        .populate('employee', 'name employeeId')
        .sort({ followUpDate: 1 })
        .limit(250)
        .lean(),
      Meeting.find({ tenantId, assignedEmployee: { $in: teamIds } })
        .populate('assignedEmployee', 'name employeeId')
        .populate('customer', 'name companyName')
        .sort({ date: -1 })
        .limit(200)
        .lean(),
      CallLog.find({ tenantId, employee: { $in: teamIds } })
        .populate('employee', 'name employeeId')
        .sort({ calledAt: -1 })
        .limit(200)
        .lean(),
    ]);

    const executives = teamUsers.filter((u) => u.role !== 'Sales Manager');
    // Enrich each team member with live DB metrics
    const teamMembers = executives.map((emp) => {
      const empIdStr = String(emp._id);
      const empLeads = leads.filter((l) => String(l.assignedTo?._id || l.assignedTo || '') === empIdStr);
      const empDeals = deals.filter((d) => String(d.owner?._id || d.owner || '') === empIdStr);
      const empWonDeals = empDeals.filter((d) => d.stage === 'Won');
      const empFollowUps = followUps.filter((f) => String(f.employee?._id || f.employee || '') === empIdStr);
      const empCalls = calls.filter((c) => String(c.employee?._id || c.employee || '') === empIdStr);
      const empTasks = tasks.filter((t) => String(t.assignedTo?._id || t.assignedTo || '') === empIdStr);
      const empCustomers = customers.filter((c) => String(c.assignedEmployee?._id || c.assignedEmployee || '') === empIdStr);
      const empMeetings = meetings.filter((m) => String(m.assignedEmployee?._id || m.assignedEmployee || '') === empIdStr);
      const empQuotations = quotations.filter((q) => String(q.createdBy?._id || q.createdBy || '') === empIdStr);
      const revenue = empWonDeals.reduce((s, d) => s + (Number(d.dealValue) || 0), 0);
      const target = Number(emp.monthlySalesTarget) || 500000;
      const achievementPct = Math.min(100, Math.round((revenue / target) * 100));

      return {
        ...emp,
        stats: {
          assignedLeads: empLeads.length,
          clients: empCustomers.length,
          pendingFollowUps: empFollowUps.filter((f) => f.status !== 'Completed').length,
          totalFollowUps: empFollowUps.length,
          totalDeals: empDeals.length,
          wonDeals: empWonDeals.length,
          lostDeals: empDeals.filter((d) => d.stage === 'Lost').length,
          callsCount: empCalls.length,
          meetingsCount: empMeetings.length,
          quotationsCount: empQuotations.length,
          pendingTasks: empTasks.filter((t) => t.status !== 'Completed').length,
          revenue,
          target,
          achievementPct,
        },
      };
    });

    const unassignedLeads = leads.filter((l) => !l.assignedTo);
    const assignedLeads = leads.filter((l) => Boolean(l.assignedTo));
    const wonDeals = deals.filter((d) => d.stage === 'Won');
    const lostDeals = deals.filter((d) => d.stage === 'Lost');
    const openDeals = deals.filter((d) => d.stage !== 'Won' && d.stage !== 'Lost');
    const monthlyRevenue = wonDeals.reduce((s, d) => s + (Number(d.dealValue) || 0), 0);
    const totalPipelineValue = openDeals.reduce((s, d) => s + (Number(d.dealValue) || 0), 0);
    const monthlyTeamTarget = executives.reduce((s, e) => s + (Number(e.monthlySalesTarget) || 500000), 0) || Number(req.user.monthlySalesTarget) || 2500000;
    const pendingQuotations = quotations.filter((q) => q.status === 'Pending Approval');

    const kpis = {
      totalTeamMembers: teamMembers.length,
      activeEmployees: teamMembers.filter((e) => e.availabilityStatus === 'Available').length,
      totalAssignedLeads: assignedLeads.length,
      unassignedLeads: unassignedLeads.length,
      newLeadsToday: leads.filter((l) => isToday(l.createdAt)).length,
      leadsInProgress: leads.filter((l) => !['Won', 'Lost'].includes(l.lifecycleStage)).length,
      followUpsDueToday: followUps.filter((f) => f.status !== 'Completed' && isToday(f.followUpDate)).length,
      overdueFollowUps: followUps.filter((f) => f.status !== 'Completed' && new Date(f.followUpDate) < now).length,
      qualifiedLeads: leads.filter((l) => ['Qualified', 'Proposal Sent', 'Negotiation'].includes(l.lifecycleStage)).length,
      totalDeals: deals.length,
      wonDeals: wonDeals.length,
      lostDeals: lostDeals.length,
      totalPipelineValue: Math.round(totalPipelineValue),
      monthlyRevenue: Math.round(monthlyRevenue),
      monthlyTeamTarget: Math.round(monthlyTeamTarget),
      targetAchievementPct: Math.min(100, Math.round((monthlyRevenue / Math.max(1, monthlyTeamTarget)) * 100)),
      pendingQuotations: pendingQuotations.length,
      pendingApprovals: pendingQuotations.length,
    };

    res.status(200).json({
      success: true,
      data: {
        tenant: {
          name: tenant?.name || 'Company',
          companyId: tenant?.slug || String(tenantId),
          tenantId: String(tenantId),
          logo: tenant?.logo || '',
        },
        manager: {
          id: req.user._id,
          name: req.user.name,
          email: req.user.email,
          employeeId: req.user.employeeId,
          designation: req.user.designation || 'Sales Manager',
          department: req.user.department || 'Enterprise Sales',
          availabilityStatus: req.user.availabilityStatus || 'Available',
          role: req.user.role,
        },
        kpis,
        teamMembers,
        leads,
        unassignedLeads,
        deals,
        customers,
        quotations,
        tasks,
        followUps,
        meetings,
        calls,
      },
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

/**
 * 2. Assign / Bulk Reassign Leads to Sales Employee
 */
exports.assignLeads = async (req, res) => {
  try {
    const { leadIds, employeeId, reason } = req.body;
    if (!Array.isArray(leadIds) || leadIds.length === 0 || !mongoose.Types.ObjectId.isValid(employeeId)) {
      return res.status(400).json({ success: false, message: 'Valid leadIds array and employeeId are required.' });
    }

    const emp = await User.findOne({ _id: employeeId, tenantId: req.tenantId, role: { $in: ['Sales Executive', 'Sales Employee'] }, isActive: { $ne: false }, accountStatus: 'Approved' }).select('name email reportingManagerId reportingManagerName').lean();
    if (!emp) return res.status(404).json({ success: false, message: 'Target employee not found in tenant.' });
    const isOwnTeamMember = String(emp.reportingManagerId || '') === String(req.user._id);
    if (req.user.role === 'Sales Manager' && !isOwnTeamMember) return res.status(403).json({ success: false, message: 'You can assign leads only to your own team members.' });
    let leadScope = {};
    if (req.user.role === 'Sales Manager') {
      const teamEmployeeIds = await User.find({
        tenantId: req.tenantId,
        role: { $in: ['Sales Executive', 'Sales Employee'] },
        reportingManagerId: req.user._id,
      }).distinct('_id');
      leadScope = {
        $or: [
          { assignedManagerId: req.user._id },
          { assignedTo: { $in: teamEmployeeIds } },
        ]
      };
    }
    const leads = await SalesLead.find({ _id: { $in: [...new Set(leadIds.map(String))] }, tenantId: req.tenantId, ...leadScope });
    if (leads.length === 0) return res.status(404).json({ success: false, message: 'No matching leads found in your company.' });
    const note = String(reason || 'Manager workload distribution').trim();
    const assignedAt = new Date();
    await Promise.all(leads.map(async (lead) => {
      lead.assignmentHistory.push({
        fromManager: lead.assignedManagerName || '', toManager: req.user.name,
        fromEmployee: lead.assignedToName || '', toEmployee: emp.name,
        assignedBy: req.user.name, assignedByRole: req.user.role, note, timestamp: assignedAt,
      });
      if (req.user.role === 'Sales Manager') {
        lead.assignedManagerId = req.user._id;
        lead.assignedManagerName = req.user.name;
      }
      lead.assignedTo = emp._id;
      lead.assignedToName = emp.name;
      lead.assignedByName = req.user.name;
      lead.assignedAt = assignedAt;
      lead.assignmentNotes = note;
      if (lead.lifecycleStage === 'New') lead.lifecycleStage = 'Assigned';
      lead.timeline.unshift({
        type: 'Assigned',
        title: `Assigned to ${emp.name} by Manager ${req.user.name}`,
        description: note,
        actorName: req.user.name,
        createdAt: assignedAt,
      });
      await lead.save();
    }));

    await EmployeeNotification.create({
      tenantId: req.tenantId,
      notifId: `NTF-${Date.now().toString().slice(-6)}`,
      employee: emp._id,
      category: 'Lead',
      title: `${leads.length} Lead(s) Assigned`,
      message: `${req.user.name} assigned ${leads.length} lead(s) to you. ${reason ? `Note: ${reason}` : ''}`,
    });

    res.status(200).json({ success: true, message: `${leads.length} lead(s) assigned to ${emp.name}.` });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

/** Record an installment against a deal owned by this manager's team. */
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
    const deal = await SalesDeal.findOne({ _id: req.params.id, tenantId: req.tenantId }).select('_id owner dealValue paidAmount').lean();
    if (!deal) return res.status(404).json({ success: false, message: 'Deal not found in your company.' });

    if (req.user.role === 'Sales Manager') {
      const ownerInTeam = String(deal.owner) === String(req.user._id) || await User.exists({
        _id: deal.owner,
        tenantId: req.tenantId,
        isActive: { $ne: false },
        accountStatus: { $nin: ['Pending', 'Rejected'] },
        $or: [
          { reportingManagerId: req.user._id },
          { reportingManagerName: req.user.name },
        ],
      });
      if (!ownerInTeam) return res.status(403).json({ success: false, message: 'You can record payments only for deals owned by your team.' });
    }

    const updated = await SalesDeal.findOneAndUpdate(
      {
        _id: deal._id,
        tenantId: req.tenantId,
        owner: deal.owner,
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
          },
        },
      },
      { new: true, runValidators: true, select: 'dealId dealValue paidAmount paymentHistory' }
    ).lean();

    if (!updated) {
      const current = await SalesDeal.findOne({ _id: deal._id, tenantId: req.tenantId }).select('dealValue paidAmount').lean();
      if (!current) return res.status(404).json({ success: false, message: 'Deal not found in your company.' });
      const remainingAmount = Math.max(0, Number(current.dealValue || 0) - Number(current.paidAmount || 0));
      return res.status(409).json({ success: false, message: `Payment exceeds the remaining deal balance of INR ${remainingAmount.toLocaleString('en-IN')}.` });
    }

    return res.status(200).json({
      success: true,
      message: 'Payment recorded.',
      data: {
        ...updated,
        remainingAmount: Math.max(0, Number(updated.dealValue || 0) - Number(updated.paidAmount || 0)),
      },
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message || 'Could not record the deal payment.' });
  }
};

/** Update the agreed deal value without reducing it below payments already recorded. */
exports.updateDealValue = async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid deal ID.' });
    }
    const valueInput = Number(req.body?.dealValue);
    if (!Number.isFinite(valueInput) || valueInput <= 0) {
      return res.status(400).json({ success: false, message: 'Enter a deal value greater than zero.' });
    }
    const dealValue = Math.round((valueInput + Number.EPSILON) * 100) / 100;
    const deal = await SalesDeal.findOne({ _id: req.params.id, tenantId: req.tenantId }).select('_id owner dealValue paidAmount valueHistory').lean();
    if (!deal) return res.status(404).json({ success: false, message: 'Deal not found in your company.' });

    if (req.user.role === 'Sales Manager') {
      const ownerInTeam = String(deal.owner) === String(req.user._id) || await User.exists({
        _id: deal.owner,
        tenantId: req.tenantId,
        isActive: { $ne: false },
        accountStatus: { $nin: ['Pending', 'Rejected'] },
        $or: [
          { reportingManagerId: req.user._id },
          { reportingManagerName: req.user.name },
        ],
      });
      if (!ownerInTeam) return res.status(403).json({ success: false, message: 'You can edit deal values only for deals owned by your team.' });
    }

    const paidAmount = Number(deal.paidAmount || 0);
    if (dealValue < paidAmount) {
      return res.status(409).json({ success: false, message: `Deal value cannot be lower than the ${paidAmount.toLocaleString('en-IN')} already paid.` });
    }
    if (dealValue === Number(deal.dealValue || 0)) {
      return res.status(200).json({ success: true, message: 'Deal value is unchanged.', data: deal });
    }

    const updated = await SalesDeal.findOneAndUpdate(
      {
        _id: deal._id,
        tenantId: req.tenantId,
        owner: deal.owner,
        dealValue: deal.dealValue,
        $expr: { $lte: [{ $ifNull: ['$paidAmount', 0] }, dealValue] },
      },
      {
        $set: { dealValue },
        $push: {
          valueHistory: {
            previousValue: Number(deal.dealValue || 0),
            newValue: dealValue,
            updatedBy: req.user.name || req.user.email,
            timestamp: new Date(),
          },
        },
      },
      { new: true, runValidators: true }
    ).lean();

    if (!updated) return res.status(409).json({ success: false, message: 'Deal changed while you were editing it. Refresh and try again.' });
    return res.status(200).json({ success: true, message: 'Deal value updated.', data: updated });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message || 'Could not update the deal value.' });
  }
};

/** Update a lead stage from the selected employee's manager view. */
exports.updateTeamLeadStage = async (req, res) => {
  try {
    const { lifecycleStage, lostReason = '' } = req.body;
    const validStages = [
      'New', 'Under Review', 'Assigned', 'Contacted', 'Requirement Gathering',
      'Interested', 'Qualified', 'Proposal Sent', 'Negotiation', 'Won', 'Lost', 'On Hold',
    ];
    if (!validStages.includes(lifecycleStage)) {
      return res.status(400).json({ success: false, message: 'Select a valid lead status.' });
    }

    const lead = await SalesLead.findOne({ _id: req.params.id, tenantId: req.tenantId })
      .populate('assignedTo', 'name reportingManagerId reportingManagerName');
    if (!lead) return res.status(404).json({ success: false, message: 'Lead not found in your company.' });

    const employee = lead.assignedTo;
    if (!employee) return res.status(409).json({ success: false, message: 'This lead is not assigned to an employee.' });
    if (req.user.role === 'Sales Manager') {
      const reportsToManager = String(employee.reportingManagerId || '') === String(req.user._id) ||
        employee.reportingManagerName === req.user.name;
      const assignedByManager = String(lead.assignedManagerId || '') === String(req.user._id) ||
        lead.assignedManagerName === req.user.name;
      if (!reportsToManager && !assignedByManager) {
        return res.status(403).json({ success: false, message: 'You can update leads assigned to your team only.' });
      }
    }
    if (lifecycleStage === 'Lost' && !String(lostReason).trim()) {
      return res.status(400).json({ success: false, message: 'A reason is required when marking a lead as Lost.' });
    }

    const previousStage = lead.lifecycleStage;
    lead.lifecycleStage = lifecycleStage;
    lead.statusUpdatedBy = req.user.name || req.user.email || 'Sales Manager';
    if (lifecycleStage === 'Lost') lead.lostReason = String(lostReason).trim();
    if (!lead.firstContactedAt && !['New', 'Under Review', 'Assigned'].includes(lifecycleStage)) {
      lead.firstContactedAt = new Date();
    }
    if (previousStage !== lifecycleStage) {
      lead.timeline.unshift({
        type: 'StatusChange',
        title: `Lead status changed to ${lifecycleStage}`,
        description: `Updated by ${req.user.name || 'Sales Manager'}${lifecycleStage === 'Lost' ? `: ${String(lostReason).trim()}` : ''}`,
        actorName: req.user.name || 'Sales Manager',
        createdAt: new Date(),
      });
    }
    await lead.save();

    return res.status(200).json({
      success: true,
      data: { _id: lead._id, leadId: lead.leadId, lifecycleStage: lead.lifecycleStage, statusUpdatedBy: lead.statusUpdatedBy },
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message || 'Failed to update lead status.' });
  }
};

/**
 * 3. Approve or Reject Pending Quotation
 */
exports.reviewQuotation = async (req, res) => {
  try {
    const { decision, reason } = req.body;
    const quotation = await Quotation.findOne({ _id: req.params.id, tenantId: req.tenantId });
    if (!quotation) return res.status(404).json({ success: false, message: 'Quotation not found.' });

    if (decision === 'approve') {
      const populated = await Quotation.findOne({ _id: req.params.id, tenantId: req.tenantId }).populate('customer', 'name companyName mobile phone email').lean();
      quotation.status = 'Sent';
      quotation.approvedBy = req.user._id;
      quotation.approvedAt = new Date();
      quotation.sentToClientAt = new Date();
      quotation.sentToClientBy = req.user._id;
      await quotation.save();

      const cust = populated?.customer || {};
      const phone = cust.mobile || cust.phone || '';
      const email = cust.email || '';
      if (quotation.createdBy) {
        await EmployeeNotification.create({
          tenantId: req.tenantId,
          employee: quotation.createdBy,
          category: 'Customer',
          relatedType: 'Quotation',
          relatedId: quotation._id.toString(),
          title: `Quotation ${quotation.quotationNumber} Approved & Published`,
          message: `${req.user.name} approved quotation ${quotation.quotationNumber} for customer ${cust.companyName || cust.name || 'Valued Client'}. It is ready for customer delivery${phone || email ? ` (Phone: ${phone || 'N/A'}, Email: ${email || 'N/A'})` : ''}.`,
          isRead: false,
        });
      }
      await Activity.create({
        tenantId: req.tenantId,
        customer: quotation.customer,
        type: 'Quotation',
        title: `Quotation ${quotation.quotationNumber} approved and shared`,
        description: `Your quotation ${quotation.quotationNumber} (${quotation.title || 'Commercial proposal'}) has been approved and has been approved and is ready for customer delivery.`,
        metadata: { quotationId: quotation._id.toString(), quotationNumber: quotation.quotationNumber, channel: 'portal' },
        performedBy: req.user._id,
      });
    } else if (decision === 'reject') {
      if (!reason || !String(reason).trim()) {
        return res.status(400).json({ success: false, message: 'Rejection reason is mandatory.' });
      }
      quotation.status = 'Rejected';
      quotation.rejectionReason = reason.trim();
    } else {
      return res.status(400).json({ success: false, message: 'Decision must be approve or reject.' });
    }

    await quotation.save();

    if (quotation.createdBy && decision !== 'approve') {
      await EmployeeNotification.create({
        tenantId: req.tenantId,
        employee: quotation.createdBy,
        category: 'Customer',
        relatedType: 'Quotation',
        relatedId: quotation._id.toString(),
        title: `Quotation ${quotation.quotationNumber} ${decision === 'approve' ? 'Approved' : 'Rejected'}`,
        message:
          decision === 'approve'
            ? `${req.user.name} approved quotation ${quotation.quotationNumber} for customer ${quotation.customerName || 'Valued Client'}. It is now ready to be sent to the client.`
            : `${req.user.name} rejected quotation ${quotation.quotationNumber}: ${reason.trim()}. You can revise and resubmit it for approval.`,
      });
    }

    res.status(200).json({ success: true, data: quotation });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

/**
 * 4. Set Individual Sales Employee Target
 */
exports.setEmployeeTarget = async (req, res) => {
  try {
    const { employeeId, monthlySalesTarget } = req.body;
    if (!mongoose.Types.ObjectId.isValid(employeeId) || Number(monthlySalesTarget) <= 0) {
      return res.status(400).json({ success: false, message: 'Valid employeeId and positive monthlySalesTarget required.' });
    }

    const employeeFilter = {
      _id: employeeId,
      tenantId: req.tenantId,
      role: { $in: ['Sales Executive', 'Sales Employee'] },
    };
    if (req.user.role === 'Sales Manager') {
      employeeFilter.$or = [
        { reportingManagerId: req.user._id },
      ];
    }
    const emp = await User.findOneAndUpdate(
      employeeFilter,
      { $set: { monthlySalesTarget: Number(monthlySalesTarget) } },
      { new: true }
    ).select('name monthlySalesTarget');

    if (!emp) return res.status(404).json({ success: false, message: 'Employee not found.' });

    await EmployeeNotification.create({
      tenantId: req.tenantId,
      notifId: `NTF-${Date.now().toString().slice(-6)}`,
      employee: emp._id,
      category: 'System',
      title: 'Monthly Sales Target Updated',
      message: `${req.user.name} updated your monthly sales target to ₹${Number(monthlySalesTarget).toLocaleString('en-IN')}.`,
    });

    res.status(200).json({ success: true, data: emp });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// GET /api/v1/sales-manager/account-requests
exports.getAccountRequests = async (req, res) => {
  try {
    // Sales Executive account requests are handled exclusively by Business Admin
    return res.status(200).json({ success: true, data: [] });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

// PATCH /api/v1/sales-manager/account-requests/:employeeId
exports.updateAccountRequest = async (req, res) => {
  try {
    const tenantId = req.user.tenantId;
    const { employeeId } = req.params;
    const { status } = req.body;
    if (!['Approved', 'Rejected', 'Pending'].includes(status)) {
      return res.status(400).json({ success: false, message: 'Invalid status' });
    }
    const updated = await User.findOneAndUpdate(
      { _id: employeeId, tenantId, role: 'Sales Executive' },
      { $set: { accountStatus: status, isActive: status !== 'Rejected' } },
      { new: true }
    ).select('name email employeeId accountStatus');
    if (!updated) {
      return res.status(404).json({ success: false, message: 'Employee request not found' });
    }
    return res.status(200).json({ success: true, data: updated });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};


// DELETE /api/v1/sales-manager/demo-data
exports.clearDemoData = async (req, res) => {
  try {
    const tenantId = req.tenantId;
    const demoNames = ['Rohan Kulkarni', 'Ananya Verma', 'Siddharth Joshi'];
    const demoRegex = /Rohan Kulkarni|Ananya Verma|Siddharth Joshi|Apex FinTech|NovaCare|Kinetix/i;

    const [leadsRes, dealsRes, custRes, fuRes, callsRes, tasksRes, quotesRes] = await Promise.all([
      SalesLead.deleteMany({ tenantId, customerName: { $in: demoNames } }),
      SalesDeal.deleteMany({ tenantId, $or: [{ customerName: { $in: demoNames } }, { dealName: demoRegex }] }),
      Customer.deleteMany({ tenantId, $or: [{ contactName: { $in: demoNames } }, { companyName: demoRegex }] }),
      SalesFollowUp.deleteMany({ tenantId, customerName: { $in: demoNames } }),
      SalesCallLog.deleteMany({ tenantId, customerName: { $in: demoNames } }),
      SalesTask.deleteMany({ tenantId, title: demoRegex }),
      SalesQuotation.deleteMany({ tenantId, customerName: { $in: demoNames } }),
    ]);

    const totalDeleted =
      (leadsRes.deletedCount || 0) +
      (dealsRes.deletedCount || 0) +
      (custRes.deletedCount || 0) +
      (fuRes.deletedCount || 0) +
      (callsRes.deletedCount || 0) +
      (tasksRes.deletedCount || 0) +
      (quotesRes.deletedCount || 0);

    return res.status(200).json({ success: true, deletedCount: totalDeleted });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};


// POST /api/v1/sales-manager/leads/auto-assign
exports.autoAssignLeads = async (req, res) => {
  try {
    const tenantId = req.tenantId;
    const leadScope = req.user.role === 'Sales Manager'
      ? { tenantId, $and: [{ $or: [{ assignedManagerId: req.user._id }, { assignedManagerName: req.user.name }] }, { $or: [{ assignedTo: null }, { assignedTo: { $exists: false } }] }], lifecycleStage: { $nin: ['Won', 'Lost'] } }
      : { tenantId, $or: [{ assignedTo: null }, { assignedTo: { $exists: false } }], lifecycleStage: { $nin: ['Won', 'Lost'] } };
    const unassigned = await SalesLead.find(leadScope);
    if (unassigned.length === 0) {
      return res.status(200).json({ success: true, assignedCount: 0, message: 'No unassigned leads to distribute.' });
    }
    const employeeScope = {
      tenantId,
      role: { $in: ['Sales Executive', 'Sales Employee'] },
      isActive: { $ne: false },
      accountStatus: 'Approved',
      ...(req.user.role === 'Sales Manager' ? { reportingManagerName: req.user.name } : {}),
    };
    const execs = await User.find(employeeScope).select('_id name').lean();

    if (execs.length === 0) {
      return res.status(400).json({ success: false, message: 'No active sales executives found.' });
    }

    const counts = await Promise.all(
      execs.map(async (e) => ({
        ...e,
        count: await SalesLead.countDocuments({ tenantId, assignedTo: e._id, ...(req.user.role === 'Sales Manager' ? { assignedManagerId: req.user._id } : {}) }),
      }))
    );

    for (const lead of unassigned) {
      counts.sort((a, b) => a.count - b.count);
      const target = counts[0];
      const assignedAt = new Date();
      const managerName = req.user.role === 'Sales Manager' ? req.user.name : (lead.assignedManagerName || '');
      lead.assignmentHistory.push({
        fromManager: lead.assignedManagerName || '', toManager: managerName,
        fromEmployee: lead.assignedToName || '', toEmployee: target.name,
        assignedBy: req.user.name, assignedByRole: req.user.role, note: 'Manager workload auto-distribution', timestamp: assignedAt,
      });
      if (req.user.role === 'Sales Manager') lead.assignedManagerId = req.user._id;
      lead.assignedManagerName = managerName || undefined;
      lead.assignedTo = target._id;
      lead.assignedToName = target.name;
      lead.assignedByName = req.user.name;
      lead.assignedAt = assignedAt;
      lead.assignmentNotes = 'Manager workload auto-distribution';
      if (lead.lifecycleStage === 'New') lead.lifecycleStage = 'Assigned';
      lead.timeline.unshift({ type: 'Assigned', title: `Auto-assigned to ${target.name}`, description: 'Manager workload auto-distribution', actorName: req.user.name, createdAt: assignedAt });
      await lead.save();
      target.count += 1;
    }

    return res.status(200).json({ success: true, assignedCount: unassigned.length });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};


// POST /api/v1/sales-manager/employees
exports.createEmployeeByManager = async (req, res) => {
  try {
    const tenantId = req.tenantId;
    const { name, email, password, mobile, designation, department, monthlySalesTarget } = req.body;
    if (!name || !email || !password) {
      return res.status(400).json({ success: false, message: 'Name, email, and password are required.' });
    }
    const existing = await User.findOne({ tenantId, email: String(email).toLowerCase().trim() }).select('_id').lean();
    if (existing) {
      return res.status(400).json({ success: false, message: 'An employee with this email already exists.' });
    }
    const empCode = `EMP-${Date.now().toString().slice(-5)}`;
    const emp = await User.create({
      tenantId,
      name: String(name).trim(),
      email: String(email).toLowerCase().trim(),
      password,
      mobile: mobile || '+91 98200 11223',
      role: 'Sales Executive',
      employeeId: empCode,
      designation: designation || 'Senior Sales Executive',
      department: department || 'Enterprise Sales & Revenue',
      reportingManagerName: req.user?.name || 'Sales Manager',
      availabilityStatus: 'Available',
      monthlySalesTarget: Number(monthlySalesTarget) || 500000,
      accountStatus: 'Approved',
      isActive: true,
      permissions: ['view', 'create', 'edit', 'export'],
    });
    return res.status(201).json({ success: true, data: { _id: emp._id, name: emp.name, email: emp.email, employeeId: emp.employeeId } });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};
