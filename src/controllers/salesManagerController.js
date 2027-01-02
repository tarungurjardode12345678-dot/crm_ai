const mongoose = require('mongoose');
const User = require('../models/User');
const SalesLead = require('../models/SalesLead');
const SalesDeal = require('../models/SalesDeal');
const Customer = require('../models/Customer');
const Quotation = require('../models/Quotation');
const { Meeting, Task } = require('../models/CRMOperations');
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

    const [
      teamUsers,
      leads,
      deals,
      customers,
      quotations,
      tasks,
      followUps,
      meetings,
      calls,
    ] = await Promise.all([
      User.find({
        tenantId,
        role: { $in: ['Sales Executive', 'Sales Employee', 'Sales Manager'] },
        accountStatus: { $nin: ['Pending', 'Rejected'] },
        isActive: { $ne: false },
      })
        .select('-password -__v')
        .sort({ name: 1 })
        .lean(),
      SalesLead.find({ tenantId })
        .populate('assignedTo', 'name employeeId email availabilityStatus')
        .sort({ updatedAt: -1 })
        .limit(400)
        .lean(),
      SalesDeal.find({ tenantId })
        .populate('owner', 'name employeeId')
        .sort({ updatedAt: -1 })
        .limit(300)
        .lean(),
      Customer.find({ tenantId })
        .populate('assignedEmployee', 'name employeeId')
        .sort({ updatedAt: -1 })
        .limit(300)
        .lean(),
      Quotation.find({ tenantId })
        .populate('createdBy', 'name employeeId')
        .sort({ createdAt: -1 })
        .limit(200)
        .lean(),
      Task.find({ tenantId })
        .populate('assignedTo', 'name employeeId')
        .populate('customer', 'name companyName')
        .sort({ dueDate: 1 })
        .limit(250)
        .lean(),
      FollowUp.find({ tenantId })
        .populate('employee', 'name employeeId')
        .sort({ followUpDate: 1 })
        .limit(250)
        .lean(),
      Meeting.find({ tenantId })
        .populate('assignedEmployee', 'name employeeId')
        .populate('customer', 'name companyName')
        .sort({ date: -1 })
        .limit(200)
        .lean(),
      CallLog.find({ tenantId })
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
      const revenue = empWonDeals.reduce((s, d) => s + (Number(d.dealValue) || 0), 0);
      const target = Number(emp.monthlySalesTarget) || 500000;
      const achievementPct = Math.min(100, Math.round((revenue / target) * 100));

      return {
        ...emp,
        stats: {
          assignedLeads: empLeads.length,
          pendingFollowUps: empFollowUps.filter((f) => f.status !== 'Completed').length,
          totalDeals: empDeals.length,
          wonDeals: empWonDeals.length,
          lostDeals: empDeals.filter((d) => d.stage === 'Lost').length,
          callsCount: empCalls.length,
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

    const emp = await User.findOne({ _id: employeeId, tenantId: req.tenantId }).select('name email').lean();
    if (!emp) return res.status(404).json({ success: false, message: 'Target employee not found in tenant.' });

    await SalesLead.updateMany(
      { _id: { $in: leadIds }, tenantId: req.tenantId },
      {
        $set: {
          assignedTo: emp._id,
          assignedToName: emp.name,
          assignedAt: new Date(),
          lifecycleStage: 'Assigned',
        },
        $push: {
          timeline: {
            eventType: 'Assigned',
            title: `Assigned to ${emp.name} by Manager ${req.user.name}`,
            description: reason || 'Manager workload distribution',
            actorName: req.user.name,
            createdAt: new Date(),
          },
        },
      }
    );

    await EmployeeNotification.create({
      tenantId: req.tenantId,
      notifId: `NTF-${Date.now().toString().slice(-6)}`,
      employee: emp._id,
      category: 'Lead',
      title: `${leadIds.length} Lead(s) Assigned`,
      message: `${req.user.name} assigned ${leadIds.length} lead(s) to you. ${reason ? `Note: ${reason}` : ''}`,
    });

    res.status(200).json({ success: true, message: `${leadIds.length} lead(s) assigned to ${emp.name}.` });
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

/**
 * 3. Approve or Reject Pending Quotation
 */
exports.reviewQuotation = async (req, res) => {
  try {
    const { decision, reason } = req.body;
    const quotation = await Quotation.findOne({ _id: req.params.id, tenantId: req.tenantId });
    if (!quotation) return res.status(404).json({ success: false, message: 'Quotation not found.' });

    if (decision === 'approve') {
      quotation.status = 'Approved';
      quotation.approvedBy = req.user._id;
      quotation.approvedAt = new Date();
    } else if (decision === 'reject') {
      if (!reason || !String(reason).trim()) {
        return res.status(400).json({ success: false, message: 'Rejection reason is mandatory.' });
      }
      quotation.status = 'Revision Requested';
      quotation.revisionNotes = reason.trim();
    } else {
      return res.status(400).json({ success: false, message: 'Decision must be approve or reject.' });
    }

    await quotation.save();

    if (quotation.createdBy) {
      await EmployeeNotification.create({
        tenantId: req.tenantId,
        employee: quotation.createdBy,
        category: 'Customer',
        title: `Quotation ${quotation.quotationNumber} ${decision === 'approve' ? 'Approved' : 'Revision Requested'}`,
        message:
          decision === 'approve'
            ? `${req.user.name} approved quotation ${quotation.quotationNumber} for ${quotation.customerName}.`
            : `${req.user.name} requested revision on ${quotation.quotationNumber}: ${reason}`,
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

    const emp = await User.findOneAndUpdate(
      { _id: employeeId, tenantId: req.tenantId },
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

/**
 * 5. Create & Assign Task to Team Employee
 */
exports.assignTask = async (req, res) => {
  try {
    const { employeeId, title, description, priority = 'High', taskType = 'General Sales Task', dueDate, dueTime = '05:00 PM' } = req.body;
    if (!mongoose.Types.ObjectId.isValid(employeeId) || !title) {
      return res.status(400).json({ success: false, message: 'Valid employeeId and task title required.' });
    }

    const count = await Task.countDocuments({ tenantId: req.tenantId });
    const task = await Task.create({
      tenantId: req.tenantId,
      taskId: `TSK-${count + 3001}`,
      title,
      description,
      assignedTo: employeeId,
      assignedBy: req.user._id,
      priority,
      taskType,
      dueDate: dueDate ? new Date(`${dueDate}T12:00:00`) : new Date(Date.now() + 86400000),
      dueTime,
      status: 'Pending',
    });

    await EmployeeNotification.create({
      tenantId: req.tenantId,
      employee: employeeId,
      category: 'Task & Meeting',
      title: `New Task Assigned: ${title}`,
      message: `${req.user.name} assigned a ${priority} priority task (${task.taskId}).`,
    });

    res.status(201).json({ success: true, data: task });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

/**
 * 6. Broadcast Team Announcement
 */
exports.sendAnnouncement = async (req, res) => {
  try {
    const { title, message, employeeId } = req.body;
    if (!title || !message) {
      return res.status(400).json({ success: false, message: 'Announcement title and message are required.' });
    }

    const targets = employeeId && mongoose.Types.ObjectId.isValid(employeeId)
      ? [{ _id: employeeId }]
      : await User.find({ tenantId: req.tenantId, role: { $in: ['Sales Executive', 'Sales Employee'] }, isActive: { $ne: false } }).select('_id').lean();

    if (targets.length > 0) {
      await EmployeeNotification.insertMany(
        targets.map((t) => ({
          tenantId: req.tenantId,
          employee: t._id,
          category: 'System',
          title: `Manager Announcement: ${title}`,
          message,
        }))
      );
    }

    res.status(201).json({ success: true, message: `Announcement sent to ${targets.length} team member(s).` });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};


// GET /api/v1/sales-manager/account-requests
exports.getAccountRequests = async (req, res) => {
  try {
    const tenantId = req.user.tenantId;
    const requests = await User.find({ tenantId, role: 'Sales Executive' })
      .select('name email mobile employeeId designation department accountStatus createdAt')
      .sort({ createdAt: -1 })
      .lean();
    return res.status(200).json({ success: true, data: requests });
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
