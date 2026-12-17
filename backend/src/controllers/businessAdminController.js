const User = require('../models/User');
const Tenant = require('../models/Tenant');
const Customer = require('../models/Customer');
const SalesLead = require('../models/SalesLead');
const SalesDeal = require('../models/SalesDeal');
const SupportTicket = require('../models/SupportTicket');
const SalesQuotation = require('../models/Quotation');
const { FollowUp: SalesFollowUp, CallLog: SalesCallLog, SalesConversation, EmployeeNotification } = require('../models/SalesWorkspaceAssets');
const BusinessAdminConfig = require('../models/BusinessAdminConfig');
const { Task } = require('../models/CRMOperations');

async function getOrCreateConfig(tenantId) {
  let cfg = await BusinessAdminConfig.findOne({ tenantId });
  if (!cfg) {
    cfg = await BusinessAdminConfig.create({
      tenantId,
      departments: [
        { name: 'Enterprise Sales', code: 'ENT-SLS', headName: 'Company Owner', status: 'Active' },
        { name: 'Customer Success', code: 'CS-DESK', headName: 'Support Lead', status: 'Active' },
      ],
      teams: [
        { name: 'Inbound & Portal Team', department: 'Enterprise Sales', managerName: 'Company Owner', capacity: 15, status: 'Active' },
      ],
      branches: [
        { name: 'Headquarters', city: 'Mumbai', managerName: 'Company Owner', status: 'Active' },
      ],
    });
  }
  return cfg;
}

exports.getAdminDashboard = async (req, res) => {
  try {
    const tenantId = req.tenantId;
    const [tenant, users, customers, leads, deals, quotes, followUps, tasks, calls, tickets, conversations, initialNotifications, config] = await Promise.all([
      Tenant.findById(tenantId).select('name slug').lean(),
      User.find({ tenantId }).select('-password').sort({ createdAt: -1 }).lean(),
      Customer.find({ tenantId }).populate('assignedEmployee', 'name employeeId role reportingManagerName department').sort({ createdAt: -1 }).lean(),
      SalesLead.find({ tenantId }).sort({ createdAt: -1 }).lean(),
      SalesDeal.find({ tenantId }).sort({ createdAt: -1 }).lean(),
      SalesQuotation.find({ tenantId }).sort({ createdAt: -1 }).lean(),
      SalesFollowUp.find({ tenantId }).populate('employee', 'name employeeId role reportingManagerName department').populate('lead', 'leadId customerName companyName lifecycleStage').sort({ followUpDate: -1 }).lean(),
      Task.find({ tenantId }).populate('assignedTo', 'name employeeId role reportingManagerName department').populate('createdBy', 'name employeeId').populate('customer', 'name companyName').sort({ dueDate: -1 }).lean(),
      SalesCallLog.find({ tenantId }).lean(),
      SupportTicket.find({ tenantId }).populate('assignedTo', 'name employeeId role reportingManagerName department').populate('customer', 'name companyName customerId email mobile').sort({ createdAt: -1 }).lean(),
      SalesConversation.find({ tenantId }).populate('employee', 'name employeeId role reportingManagerName department').populate('customer', 'name companyName customerId email mobile').populate('lead', 'leadId customerName companyName').sort({ lastMessageAt: -1 }).lean(),
      EmployeeNotification.find({ tenantId, employee: req.user._id }).sort({ createdAt: -1 }).lean(),
      getOrCreateConfig(tenantId),
    ]);

    // Backfill recent unassigned portal enquiries once so leads received before
    // the notification inbox was enabled are still visible to this admin.
    const catchUpLeads = leads.filter((lead) =>
      lead.sourcePlatform === 'Customer Portal'
      && !lead.assignedManagerId
      && !lead.assignedTo
      && Date.now() - new Date(lead.createdAt || 0).getTime() <= 30 * 24 * 60 * 60 * 1000
    );
    if (catchUpLeads.length) {
      await EmployeeNotification.bulkWrite(catchUpLeads.map((lead) => ({
        updateOne: {
          filter: { tenantId, employee: req.user._id, relatedType: 'SalesLead', relatedId: String(lead._id) },
          update: { $setOnInsert: {
            tenantId,
            employee: req.user._id,
            notifId: `ENQ-${lead._id}-${req.user._id}`,
            category: 'Lead',
            title: 'New customer enquiry received',
            message: `${lead.customerName} submitted “${lead.productInterestedIn}”. Assign it to a sales manager to begin follow-up.`,
            relatedType: 'SalesLead',
            relatedId: String(lead._id),
            isRead: false,
          } },
          upsert: true,
        },
      })), { ordered: false });
    }
    const notifications = catchUpLeads.length
      ? await EmployeeNotification.find({ tenantId, employee: req.user._id }).sort({ createdAt: -1 }).lean()
      : initialNotifications;

    const activeUsers = users.filter((u) => u.isActive !== false && u.accountStatus !== 'Suspended').length;
    const salesExecs = users.filter((u) => ['Sales Executive', 'Sales Employee'].includes(u.role));
    const salesManagers = users.filter((u) => u.role === 'Sales Manager');
    const wonDeals = deals.filter((d) => d.stage === 'Closed Won');
    const totalPipelineValue = deals.reduce((s, d) => s + Number(d.dealValue || 0), 0);
    const totalWonRevenue = wonDeals.reduce((s, d) => s + Number(d.dealValue || 0), 0);
    const pendingApprovals = quotes.filter((q) => q.status === 'Pending Approval').length + users.filter((u) => u.accountStatus === 'Pending').length;

    return res.status(200).json({
      success: true,
      data: {
        tenant: {
          name: tenant?.name || 'Company',
          companyId: tenant?.slug || String(tenantId),
          tenantId: String(tenantId),
        },
        admin: {
          name: req.user.name,
          email: req.user.email,
          role: req.user.role,
          tenantId: String(tenantId),
        },
        kpis: {
          totalUsers: users.length,
          activeUsers,
          inactiveUsers: users.length - activeUsers,
          totalCustomers: customers.length,
          totalSalesExecutives: salesExecs.length,
          totalSalesManagers: salesManagers.length,
          totalLeads: leads.length,
          assignedLeads: leads.filter((l) => Boolean(l.assignedTo)).length,
          unassignedLeads: leads.filter((l) => !l.assignedTo).length,
          totalDeals: deals.length,
          wonDeals: wonDeals.length,
          totalPipelineValue,
          totalWonRevenue,
          pendingApprovals,
          openTickets: tickets.filter((t) => t.status !== 'Closed' && t.status !== 'Resolved').length,
          pendingTasks: tasks.filter((t) => t.status !== 'Completed').length,
          totalFollowUps: followUps.length,
          totalCalls: calls.length,
          departmentsCount: config.departments?.length || 0,
          teamsCount: config.teams?.length || 0,
        },
        users,
        customers,
        leads,
        deals,
        quotes,
        tickets,
        conversations,
        notifications,
        unreadNotifications: notifications.filter((n) => !n.isRead).length,
        followUps,
        tasks,
        config,
      },
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

exports.markAdminNotificationRead = async (req, res) => {
  try {
    const notification = await EmployeeNotification.findOneAndUpdate(
      { _id: req.params.notificationId, tenantId: req.tenantId, employee: req.user._id },
      { $set: { isRead: true } },
      { new: true }
    ).lean();
    if (!notification) return res.status(404).json({ success: false, message: 'Notification not found.' });
    return res.status(200).json({ success: true, data: notification });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

exports.markAllAdminNotificationsRead = async (req, res) => {
  try {
    const result = await EmployeeNotification.updateMany(
      { tenantId: req.tenantId, employee: req.user._id, isRead: false },
      { $set: { isRead: true } }
    );
    return res.status(200).json({ success: true, data: { markedRead: result.modifiedCount } });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

exports.createUserByAdmin = async (req, res) => {
  try {
    const tenantId = req.tenantId;
    const { name, email, password, mobile, role, designation, department, monthlySalesTarget, reportingManagerId, reportingManagerName } = req.body;
    if (!name || !email || !password || !role) {
      return res.status(400).json({ success: false, message: 'Name, email, password, and role are required.' });
    }
    const allowedRoles = ['Sales Manager', 'Sales Executive', 'Customer Portal User'];
    if (!allowedRoles.includes(role)) {
      return res.status(400).json({ success: false, message: 'Invalid role.' });
    }
    const existing = await User.findOne({ tenantId, email: String(email).toLowerCase().trim() }).select('_id').lean();
    if (existing) {
      return res.status(400).json({ success: false, message: 'User with this email already exists.' });
    }
    const empCode = role === 'Customer Portal User' ? undefined : `EMP-${Date.now().toString().slice(-5)}`;
    const user = await User.create({
      tenantId,
      name: String(name).trim(),
      email: String(email).toLowerCase().trim(),
      password,
      mobile: mobile || '+91 98200 11223',
      role,
      employeeId: empCode,
      designation: designation || role,
      department: department || 'Enterprise Sales',
      reportingManagerId: reportingManagerId || undefined,
      reportingManagerName: reportingManagerName || undefined,
      monthlySalesTarget: Number(monthlySalesTarget) || 500000,
      accountStatus: 'Approved',
      isActive: true,
      permissions: role === 'Sales Manager'
        ? ['view', 'create', 'edit', 'export', 'approve', 'assign']
        : ['view', 'create', 'edit', 'export'],
    });

    await BusinessAdminConfig.updateOne(
      { tenantId },
      {
        $push: {
          auditLogs: {
            $each: [{ actorName: req.user.name, action: 'User Created', target: user.email, details: `Role: ${role}` }],
            $slice: -100,
          },
        },
      }
    );

    return res.status(201).json({ success: true, data: { _id: user._id, name: user.name, email: user.email, role: user.role } });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

exports.updateUserStatusByAdmin = async (req, res) => {
  try {
    const tenantId = req.tenantId;
    const { userId } = req.params;
    const { isActive, accountStatus, name, email, mobile, role, department, designation, reportingManagerName, monthlySalesTarget } = req.body;
    const update = {};
    if (typeof isActive === 'boolean') update.isActive = isActive;
    if (accountStatus) update.accountStatus = accountStatus;
    if (name) update.name = name;
    if (email) update.email = String(email).toLowerCase().trim();
    if (mobile !== undefined) update.mobile = mobile;
    if (role) update.role = role;
    if (department !== undefined) update.department = department;
    if (designation !== undefined) update.designation = designation;
    if (reportingManagerName !== undefined) update.reportingManagerName = reportingManagerName;
    if (monthlySalesTarget !== undefined) update.monthlySalesTarget = Number(monthlySalesTarget);

    const updated = await User.findOneAndUpdate({ _id: userId, tenantId }, { $set: update }, { new: true }).select('-password');
    if (!updated) return res.status(404).json({ success: false, message: 'User not found.' });

    await BusinessAdminConfig.updateOne(
      { tenantId },
      {
        $push: {
          auditLogs: {
            $each: [{ actorName: req.user.name, action: 'User Status Updated', target: updated.email, details: JSON.stringify(update) }],
            $slice: -100,
          },
        },
      }
    );
    return res.status(200).json({ success: true, data: updated });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

exports.addOrgUnit = async (req, res) => {
  try {
    const tenantId = req.tenantId;
    const { kind, payload } = req.body; // kind: 'departments' | 'teams' | 'branches'
    if (!['departments', 'teams', 'branches'].includes(kind) || !payload?.name) {
      return res.status(400).json({ success: false, message: 'Valid kind and name are required.' });
    }
    const cfg = await getOrCreateConfig(tenantId);
    cfg[kind].push(payload);
    cfg.auditLogs.push({ actorName: req.user.name, action: `Added ${kind}`, target: payload.name, details: 'Organization structure updated' });
    await cfg.save();
    return res.status(201).json({ success: true, data: cfg });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

exports.updateAdminConfig = async (req, res) => {
  try {
    const tenantId = req.tenantId;
    const { companyProfile, slaRules, dashboardAccess } = req.body;
    const cfg = await getOrCreateConfig(tenantId);
    if (companyProfile) cfg.companyProfile = { ...cfg.companyProfile, ...companyProfile };
    if (slaRules) cfg.slaRules = { ...cfg.slaRules, ...slaRules };
    if (dashboardAccess) cfg.dashboardAccess = { ...cfg.dashboardAccess, ...dashboardAccess };
    cfg.auditLogs.push({ actorName: req.user.name, action: 'Settings Updated', target: 'Organization Config', details: 'Updated SLA / Access / Profile' });
    await cfg.save();
    return res.status(200).json({ success: true, data: cfg });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

exports.deleteUserByAdmin = async (req, res) => {
  try {
    const tenantId = req.tenantId;
    const { userId } = req.params;
    const deleted = await User.findOneAndDelete({ _id: userId, tenantId });
    if (!deleted) return res.status(404).json({ success: false, message: 'User not found.' });
    await BusinessAdminConfig.updateOne(
      { tenantId },
      {
        $push: {
          auditLogs: {
            $each: [{ actorName: req.user.name, action: 'User Deleted', target: deleted.email, details: `Role: ${deleted.role}` }],
            $slice: -100,
          },
        },
      }
    );
    return res.status(200).json({ success: true, message: 'User deleted.' });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

exports.assignLeadToManager = async (req, res) => {
  try {
    const tenantId = req.tenantId;
    const { leadId } = req.params;
    const { managerId } = req.body;
    const manager = await User.findOne({ _id: managerId, tenantId, role: 'Sales Manager' }).select('name email').lean();
    if (!manager) return res.status(404).json({ success: false, message: 'Sales Manager not found.' });

    const updated = await SalesLead.findOneAndUpdate(
      { _id: leadId, tenantId },
      { $set: { assignedManagerId: manager._id, assignedManagerName: manager.name, status: 'Assigned to Manager' } },
      { new: true }
    );
    if (!updated) return res.status(404).json({ success: false, message: 'Lead not found.' });
    return res.status(200).json({ success: true, data: updated });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};
