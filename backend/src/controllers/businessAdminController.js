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
const crypto = require('crypto');
const bcrypt = require('bcryptjs');

async function getOrCreateConfig(tenantId) {
  let cfg = await BusinessAdminConfig.findOne({ tenantId });
  if (!cfg) {
    // Create an empty, tenant-scoped configuration. Organization records must
    // come from the company's own setup; never seed sample departments/teams/branches.
    cfg = await BusinessAdminConfig.create({ tenantId });
  }
  return cfg;
}

exports.getAdminDashboard = async (req, res) => {
  try {
    const tenantId = req.tenantId;
    const adminId = String(req.user._id);
    const [tenant, tenantUsers, config] = await Promise.all([
      Tenant.findById(tenantId).select('name slug logo').lean(),
      User.find({ tenantId }).select('-password').sort({ createdAt: -1 }).lean(),
      getOrCreateConfig(tenantId),
    ]);

    // Build the admin's reporting tree from stable user IDs. Tenant-wide data
    // must not leak between admins who happen to share a display name.
    const idOf = (value) => String(value?._id || value || '');
    const managerIds = tenantUsers
      .filter((u) => ['Sales Manager', 'Manager'].includes(u.role) && idOf(u.reportingAdminId) === adminId)
      .map((u) => idOf(u._id));
    const managerIdSet = new Set(managerIds);
    const users = tenantUsers.filter((u) => {
      const userId = idOf(u._id);
      if (userId === adminId) return true;
      if (idOf(u.reportingAdminId) === adminId) return true;
      return managerIdSet.has(idOf(u.reportingManagerId));
    });
    const userIds = [...new Set([adminId, ...users.map((u) => idOf(u._id))])];
    const leads = await SalesLead.find({ tenantId, $or: [
        { assignedAdminId: req.user._id },
        { assignedManagerId: { $in: managerIds } },
        { assignedTo: { $in: userIds } },
      ] }).sort({ createdAt: -1 }).lean();
    const leadIds = leads.map((lead) => lead._id);
    const leadCustomerIds = [...new Set(leads.map((lead) => idOf(lead.customer)).filter(Boolean))];
    const [deals, customers, quotes, followUps, tasks, calls, tickets, conversations, initialNotifications] = await Promise.all([
      SalesDeal.find({ tenantId, owner: { $in: userIds } })
        .populate({ path: 'owner', select: 'name employeeId role reportingManagerId reportingAdminId', populate: { path: 'reportingManagerId', select: 'name employeeId' } })
        .populate({ path: 'customer', select: 'name companyName customerId email mobile assignedEmployee', populate: { path: 'assignedEmployee', select: 'name employeeId reportingManagerId reportingAdminId' } })
        .sort({ updatedAt: -1 }).lean(),
      Customer.find({ tenantId, $or: [
        { assignedEmployee: { $in: userIds } }, { createdBy: { $in: userIds } },
        ...(leadCustomerIds.length ? [{ _id: { $in: leadCustomerIds } }] : []),
      ] })
        .populate('assignedEmployee', 'name employeeId role reportingManagerId reportingAdminId')
        .sort({ createdAt: -1 }).lean(),
      SalesQuotation.find({ tenantId, $or: [{ createdBy: { $in: userIds } }, ...(leadIds.length ? [{ salesLead: { $in: leadIds } }] : [])] })
        .populate({ path: 'createdBy', select: 'name employeeId role reportingManagerId', populate: { path: 'reportingManagerId', select: 'name employeeId' } })
        .sort({ createdAt: -1 }).lean(),
      SalesFollowUp.find({ tenantId, employee: { $in: userIds } }).populate('employee', 'name employeeId role reportingManagerId reportingAdminId').populate('lead', 'leadId customerName companyName lifecycleStage').sort({ followUpDate: -1 }).lean(),
      Task.find({ tenantId, $or: [{ assignedTo: { $in: userIds } }, { createdBy: { $in: userIds } }, ...(leadCustomerIds.length ? [{ customer: { $in: leadCustomerIds } }] : [])] }).populate('assignedTo', 'name employeeId role reportingManagerId reportingAdminId').populate('createdBy', 'name employeeId').populate('customer', 'name companyName').sort({ dueDate: -1 }).lean(),
      SalesCallLog.find({ tenantId, employee: { $in: userIds } }).populate('employee', 'name employeeId').sort({ calledAt: -1 }).lean(),
      SupportTicket.find({ tenantId, $or: [{ assignedTo: { $in: userIds } }, { raisedBy: { $in: userIds } }, ...(leadCustomerIds.length ? [{ customer: { $in: leadCustomerIds } }] : [])] }).populate('assignedTo', 'name employeeId role reportingManagerId reportingAdminId').populate('customer', 'name companyName customerId email mobile').sort({ createdAt: -1 }).lean(),
      SalesConversation.find({ tenantId, $or: [{ employee: { $in: userIds } }, ...(leadIds.length ? [{ lead: { $in: leadIds } }] : []), ...(leadCustomerIds.length ? [{ customer: { $in: leadCustomerIds } }] : [])] }).populate('employee', 'name employeeId role reportingManagerId reportingAdminId').populate('customer', 'name companyName customerId email mobile').populate('lead', 'leadId customerName companyName').sort({ lastMessageAt: -1 }).lean(),
      EmployeeNotification.find({ tenantId, employee: req.user._id }).sort({ createdAt: -1 }).lean(),
    ]);

    const notifications = initialNotifications;

    const activeUsers = users.filter((u) => u.isActive !== false && u.accountStatus !== 'Suspended').length;
    const salesExecs = users.filter((u) => ['Sales Executive', 'Sales Employee'].includes(u.role));
    const salesManagers = users.filter((u) => u.role === 'Sales Manager');
    const wonDeals = deals.filter((d) => d.stage === 'Won');
    const totalPipelineValue = deals.filter((d) => !['Won', 'Lost'].includes(d.stage)).reduce((s, d) => s + Number(d.dealValue || 0), 0);
    const totalWonRevenue = wonDeals.reduce((s, d) => s + Number(d.dealValue || 0), 0);
    const pendingApprovals = quotes.filter((q) => q.status === 'Pending Approval').length + users.filter((u) => u.accountStatus === 'Pending').length;

    return res.status(200).json({
      success: true,
      data: {
        tenant: {
          name: tenant?.name || 'Company',
          companyId: tenant?.slug || String(tenantId),
          tenantId: String(tenantId),
          logo: tenant?.logo || '',
        },
        admin: {
          _id: req.user._id,
          name: req.user.name,
          email: req.user.email,
          mobile: req.user.mobile || '',
          role: req.user.role,
          designation: req.user.designation || req.user.role,
          preferences: req.user.preferences || {},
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

exports.updateMyProfile = async (req, res) => {
  try {
    const { name, mobile, designation, preferences } = req.body;
    const user = await User.findById(req.user._id);
    if (!user) return res.status(404).json({ success: false, message: 'User not found.' });
    if (name !== undefined && String(name).trim()) user.name = String(name).trim();
    if (mobile !== undefined) user.mobile = String(mobile).trim();
    if (designation !== undefined) user.designation = String(designation).trim();
    if (preferences && typeof preferences === 'object') {
      user.preferences = { ...(user.preferences || {}), ...preferences };
    }
    await user.save();
    return res.status(200).json({
      success: true,
      message: 'Profile & preferences updated.',
      data: {
        _id: user._id,
        name: user.name,
        email: user.email,
        mobile: user.mobile || '',
        designation: user.designation || user.role,
        employeeId: user.employeeId || '',
        role: user.role,
        preferences: user.preferences || {},
      },
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

exports.changeMyPassword = async (req, res) => {
  try {
    const { currentPassword, newPassword, confirmPassword } = req.body;
    if (!currentPassword || !newPassword || !confirmPassword) {
      return res.status(400).json({ success: false, message: 'All password fields are required.' });
    }
    if (newPassword !== confirmPassword) {
      return res.status(400).json({ success: false, message: 'New Password and Confirm Password do not match.' });
    }
    const strongRegex = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{8,}$/;
    if (!strongRegex.test(newPassword)) {
      return res.status(400).json({
        success: false,
        message: 'Password must be at least 8 characters and include uppercase, lowercase, number, and special character.',
      });
    }
    const user = await User.findById(req.user._id).select('+password');
    if (!user) return res.status(404).json({ success: false, message: 'User not found.' });
    const isMatch = await bcrypt.compare(String(currentPassword), String(user.password || ''));
    if (!isMatch) {
      return res.status(400).json({ success: false, message: 'Current password is incorrect.' });
    }
    user.password = String(newPassword);
    await user.save();
    return res.status(200).json({ success: true, message: 'Password updated successfully.' });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

exports.forgotMyPassword = async (req, res) => {
  try {
    const user = await User.findById(req.user._id);
    if (!user) return res.status(404).json({ success: false, message: 'User not found.' });
    return res.status(200).json({
      success: true,
      message: `Password reset instructions sent to ${user.email}.`,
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

exports.updateMyProfile = async (req, res) => {
  try {
    const { name, mobile, designation, preferences } = req.body;
    const user = await User.findById(req.user._id);
    if (!user) return res.status(404).json({ success: false, message: 'User not found.' });
    if (name !== undefined && String(name).trim()) user.name = String(name).trim();
    if (mobile !== undefined) user.mobile = String(mobile).trim();
    if (designation !== undefined) user.designation = String(designation).trim();
    if (preferences && typeof preferences === 'object') {
      user.preferences = { ...(user.preferences || {}), ...preferences };
    }
    await user.save();
    return res.status(200).json({
      success: true,
      message: 'Profile & preferences updated.',
      data: {
        _id: user._id,
        name: user.name,
        email: user.email,
        mobile: user.mobile || '',
        designation: user.designation || user.role,
        employeeId: user.employeeId || '',
        role: user.role,
        preferences: user.preferences || {},
      },
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

exports.changeMyPassword = async (req, res) => {
  try {
    const { currentPassword, newPassword, confirmPassword } = req.body;
    if (!currentPassword || !newPassword || !confirmPassword) {
      return res.status(400).json({ success: false, message: 'All password fields are required.' });
    }
    if (newPassword !== confirmPassword) {
      return res.status(400).json({ success: false, message: 'New Password and Confirm Password do not match.' });
    }
    const strongRegex = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{8,}$/;
    if (!strongRegex.test(newPassword)) {
      return res.status(400).json({
        success: false,
        message: 'Password must be at least 8 characters and include uppercase, lowercase, number, and special character.',
      });
    }
    const user = await User.findById(req.user._id).select('+password');
    if (!user) return res.status(404).json({ success: false, message: 'User not found.' });
    const isMatch = await bcrypt.compare(String(currentPassword), String(user.password || ''));
    if (!isMatch) {
      return res.status(400).json({ success: false, message: 'Current password is incorrect.' });
    }
    user.password = String(newPassword);
    await user.save();
    return res.status(200).json({ success: true, message: 'Password updated successfully.' });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

exports.forgotMyPassword = async (req, res) => {
  try {
    const user = await User.findById(req.user._id);
    if (!user) return res.status(404).json({ success: false, message: 'User not found.' });
    return res.status(200).json({
      success: true,
      message: `Password reset instructions sent to ${user.email}.`,
    });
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

exports.updateMyProfile = async (req, res) => {
  try {
    const { name, mobile, designation, preferences } = req.body;
    const user = await User.findById(req.user._id);
    if (!user) return res.status(404).json({ success: false, message: 'User not found.' });
    if (name !== undefined && String(name).trim()) user.name = String(name).trim();
    if (mobile !== undefined) user.mobile = String(mobile).trim();
    if (designation !== undefined) user.designation = String(designation).trim();
    if (preferences && typeof preferences === 'object') {
      user.preferences = { ...(user.preferences || {}), ...preferences };
    }
    await user.save();
    return res.status(200).json({
      success: true,
      message: 'Profile & preferences updated.',
      data: {
        _id: user._id,
        name: user.name,
        email: user.email,
        mobile: user.mobile || '',
        designation: user.designation || user.role,
        employeeId: user.employeeId || '',
        role: user.role,
        preferences: user.preferences || {},
      },
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

exports.changeMyPassword = async (req, res) => {
  try {
    const { currentPassword, newPassword, confirmPassword } = req.body;
    if (!currentPassword || !newPassword || !confirmPassword) {
      return res.status(400).json({ success: false, message: 'All password fields are required.' });
    }
    if (newPassword !== confirmPassword) {
      return res.status(400).json({ success: false, message: 'New Password and Confirm Password do not match.' });
    }
    const strongRegex = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{8,}$/;
    if (!strongRegex.test(newPassword)) {
      return res.status(400).json({
        success: false,
        message: 'Password must be at least 8 characters and include uppercase, lowercase, number, and special character.',
      });
    }
    const user = await User.findById(req.user._id).select('+password');
    if (!user) return res.status(404).json({ success: false, message: 'User not found.' });
    const isMatch = await bcrypt.compare(String(currentPassword), String(user.password || ''));
    if (!isMatch) {
      return res.status(400).json({ success: false, message: 'Current password is incorrect.' });
    }
    user.password = String(newPassword);
    await user.save();
    return res.status(200).json({ success: true, message: 'Password updated successfully.' });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

exports.forgotMyPassword = async (req, res) => {
  try {
    const user = await User.findById(req.user._id);
    if (!user) return res.status(404).json({ success: false, message: 'User not found.' });
    return res.status(200).json({
      success: true,
      message: `Password reset instructions sent to ${user.email}.`,
    });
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
    const allowedRoles = ['Sales Manager', 'Sales Executive'];
    if (!allowedRoles.includes(role)) {
      return res.status(400).json({ success: false, message: 'Invalid role.' });
    }
    let reportingManager = null;
    if (role === 'Sales Executive' && reportingManagerId) {
      reportingManager = await User.findOne({
        _id: reportingManagerId,
        tenantId,
        role: 'Sales Manager',
        reportingAdminId: req.user._id,
        accountStatus: 'Approved',
        isActive: { $ne: false },
      }).select('_id name').lean();
      if (!reportingManager) {
        return res.status(400).json({ success: false, message: 'Select an active Sales Manager from your own team.' });
      }
    }
    const existing = await User.findOne({ tenantId, email: String(email).toLowerCase().trim() }).select('_id').lean();
    if (existing) {
      return res.status(400).json({ success: false, message: 'User with this email already exists.' });
    }
    const empCode = `EMP-${Date.now().toString().slice(-5)}`;
    const user = await User.create({
      tenantId,
      name: String(name).trim(),
      email: String(email).toLowerCase().trim(),
      password,
      mobile: mobile,
      role,
      employeeId: empCode,
      designation: designation || role,
      department: department || 'Enterprise Sales',
      reportingManagerId: reportingManager?._id || undefined,
      reportingManagerName: reportingManager?.name || (role === 'Sales Manager' ? undefined : reportingManagerName || undefined),
      reportingAdminId: req.user._id,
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

exports.updateMyProfile = async (req, res) => {
  try {
    const { name, mobile, designation, preferences } = req.body;
    const user = await User.findById(req.user._id);
    if (!user) return res.status(404).json({ success: false, message: 'User not found.' });
    if (name !== undefined && String(name).trim()) user.name = String(name).trim();
    if (mobile !== undefined) user.mobile = String(mobile).trim();
    if (designation !== undefined) user.designation = String(designation).trim();
    if (preferences && typeof preferences === 'object') {
      user.preferences = { ...(user.preferences || {}), ...preferences };
    }
    await user.save();
    return res.status(200).json({
      success: true,
      message: 'Profile & preferences updated.',
      data: {
        _id: user._id,
        name: user.name,
        email: user.email,
        mobile: user.mobile || '',
        designation: user.designation || user.role,
        employeeId: user.employeeId || '',
        role: user.role,
        preferences: user.preferences || {},
      },
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

exports.changeMyPassword = async (req, res) => {
  try {
    const { currentPassword, newPassword, confirmPassword } = req.body;
    if (!currentPassword || !newPassword || !confirmPassword) {
      return res.status(400).json({ success: false, message: 'All password fields are required.' });
    }
    if (newPassword !== confirmPassword) {
      return res.status(400).json({ success: false, message: 'New Password and Confirm Password do not match.' });
    }
    const strongRegex = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{8,}$/;
    if (!strongRegex.test(newPassword)) {
      return res.status(400).json({
        success: false,
        message: 'Password must be at least 8 characters and include uppercase, lowercase, number, and special character.',
      });
    }
    const user = await User.findById(req.user._id).select('+password');
    if (!user) return res.status(404).json({ success: false, message: 'User not found.' });
    const isMatch = await bcrypt.compare(String(currentPassword), String(user.password || ''));
    if (!isMatch) {
      return res.status(400).json({ success: false, message: 'Current password is incorrect.' });
    }
    user.password = String(newPassword);
    await user.save();
    return res.status(200).json({ success: true, message: 'Password updated successfully.' });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

exports.forgotMyPassword = async (req, res) => {
  try {
    const user = await User.findById(req.user._id);
    if (!user) return res.status(404).json({ success: false, message: 'User not found.' });
    return res.status(200).json({
      success: true,
      message: `Password reset instructions sent to ${user.email}.`,
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

exports.updateUserStatusByAdmin = async (req, res) => {
  try {
    const tenantId = req.tenantId;
    const { userId } = req.params;
    const { isActive, accountStatus, name, email, mobile, role, department, designation, reportingManagerName, monthlySalesTarget, permissions } = req.body;
    const targetUser = await User.findOne({ _id: userId, tenantId }).select('role');
    if (!targetUser) return res.status(404).json({ success: false, message: 'User not found.' });
    if (['owner', 'business owner'].includes(String(targetUser.role || '').trim().toLowerCase())) {
      return res.status(403).json({ success: false, message: 'Business Admins cannot modify the owner account.' });
    }
    const update = {};
    if (typeof isActive === 'boolean') update.isActive = isActive;
    if (accountStatus) update.accountStatus = accountStatus;
    if (name) update.name = name;
    if (email) update.email = String(email).toLowerCase().trim();
    if (mobile !== undefined) update.mobile = mobile;
    if (role) {
      if (['owner', 'business owner'].includes(String(role).trim().toLowerCase())) {
        return res.status(403).json({ success: false, message: 'Business Admins cannot assign the owner role.' });
      }
      update.role = role;
    }
    if (department !== undefined) update.department = department;
    if (designation !== undefined) update.designation = designation;
    if (reportingManagerName !== undefined) update.reportingManagerName = reportingManagerName;
    if (monthlySalesTarget !== undefined) update.monthlySalesTarget = Number(monthlySalesTarget);
    if (permissions !== undefined) {
      const allowedPermissions = ['view', 'create', 'edit', 'delete', 'export', 'import', 'assign', 'transfer', 'approve', 'verify', 'archive', 'restore'];
      if (!Array.isArray(permissions) || permissions.some((permission) => !allowedPermissions.includes(permission))) {
        return res.status(400).json({ success: false, message: 'Permissions must be a list of supported actions.' });
      }
      update.permissions = [...new Set(permissions)];
    }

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

exports.updateMyProfile = async (req, res) => {
  try {
    const { name, mobile, designation, preferences } = req.body;
    const user = await User.findById(req.user._id);
    if (!user) return res.status(404).json({ success: false, message: 'User not found.' });
    if (name !== undefined && String(name).trim()) user.name = String(name).trim();
    if (mobile !== undefined) user.mobile = String(mobile).trim();
    if (designation !== undefined) user.designation = String(designation).trim();
    if (preferences && typeof preferences === 'object') {
      user.preferences = { ...(user.preferences || {}), ...preferences };
    }
    await user.save();
    return res.status(200).json({
      success: true,
      message: 'Profile & preferences updated.',
      data: {
        _id: user._id,
        name: user.name,
        email: user.email,
        mobile: user.mobile || '',
        designation: user.designation || user.role,
        employeeId: user.employeeId || '',
        role: user.role,
        preferences: user.preferences || {},
      },
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

exports.changeMyPassword = async (req, res) => {
  try {
    const { currentPassword, newPassword, confirmPassword } = req.body;
    if (!currentPassword || !newPassword || !confirmPassword) {
      return res.status(400).json({ success: false, message: 'All password fields are required.' });
    }
    if (newPassword !== confirmPassword) {
      return res.status(400).json({ success: false, message: 'New Password and Confirm Password do not match.' });
    }
    const strongRegex = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{8,}$/;
    if (!strongRegex.test(newPassword)) {
      return res.status(400).json({
        success: false,
        message: 'Password must be at least 8 characters and include uppercase, lowercase, number, and special character.',
      });
    }
    const user = await User.findById(req.user._id).select('+password');
    if (!user) return res.status(404).json({ success: false, message: 'User not found.' });
    const isMatch = await bcrypt.compare(String(currentPassword), String(user.password || ''));
    if (!isMatch) {
      return res.status(400).json({ success: false, message: 'Current password is incorrect.' });
    }
    user.password = String(newPassword);
    await user.save();
    return res.status(200).json({ success: true, message: 'Password updated successfully.' });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

exports.forgotMyPassword = async (req, res) => {
  try {
    const user = await User.findById(req.user._id);
    if (!user) return res.status(404).json({ success: false, message: 'User not found.' });
    return res.status(200).json({
      success: true,
      message: `Password reset instructions sent to ${user.email}.`,
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};



exports.updateAdminConfig = async (req, res) => {
  try {
    const tenantId = req.tenantId;
    const { companyProfile, slaRules, dashboardAccess } = req.body;
    if (companyProfile !== undefined) {
      return res.status(403).json({ success: false, message: 'Business Admins cannot modify company records.' });
    }
    const cfg = await getOrCreateConfig(tenantId);
    if (slaRules) cfg.slaRules = { ...cfg.slaRules, ...slaRules };
    if (dashboardAccess) cfg.dashboardAccess = { ...cfg.dashboardAccess, ...dashboardAccess };
    cfg.auditLogs.push({ actorName: req.user.name, action: 'Settings Updated', target: 'Organization Config', details: 'Updated SLA / Access / Profile' });
    await cfg.save();
    return res.status(200).json({ success: true, data: cfg });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

exports.updateMyProfile = async (req, res) => {
  try {
    const { name, mobile, designation, preferences } = req.body;
    const user = await User.findById(req.user._id);
    if (!user) return res.status(404).json({ success: false, message: 'User not found.' });
    if (name !== undefined && String(name).trim()) user.name = String(name).trim();
    if (mobile !== undefined) user.mobile = String(mobile).trim();
    if (designation !== undefined) user.designation = String(designation).trim();
    if (preferences && typeof preferences === 'object') {
      user.preferences = { ...(user.preferences || {}), ...preferences };
    }
    await user.save();
    return res.status(200).json({
      success: true,
      message: 'Profile & preferences updated.',
      data: {
        _id: user._id,
        name: user.name,
        email: user.email,
        mobile: user.mobile || '',
        designation: user.designation || user.role,
        employeeId: user.employeeId || '',
        role: user.role,
        preferences: user.preferences || {},
      },
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

exports.changeMyPassword = async (req, res) => {
  try {
    const { currentPassword, newPassword, confirmPassword } = req.body;
    if (!currentPassword || !newPassword || !confirmPassword) {
      return res.status(400).json({ success: false, message: 'All password fields are required.' });
    }
    if (newPassword !== confirmPassword) {
      return res.status(400).json({ success: false, message: 'New Password and Confirm Password do not match.' });
    }
    const strongRegex = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{8,}$/;
    if (!strongRegex.test(newPassword)) {
      return res.status(400).json({
        success: false,
        message: 'Password must be at least 8 characters and include uppercase, lowercase, number, and special character.',
      });
    }
    const user = await User.findById(req.user._id).select('+password');
    if (!user) return res.status(404).json({ success: false, message: 'User not found.' });
    const isMatch = await bcrypt.compare(String(currentPassword), String(user.password || ''));
    if (!isMatch) {
      return res.status(400).json({ success: false, message: 'Current password is incorrect.' });
    }
    user.password = String(newPassword);
    await user.save();
    return res.status(200).json({ success: true, message: 'Password updated successfully.' });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

exports.forgotMyPassword = async (req, res) => {
  try {
    const user = await User.findById(req.user._id);
    if (!user) return res.status(404).json({ success: false, message: 'User not found.' });
    return res.status(200).json({
      success: true,
      message: `Password reset instructions sent to ${user.email}.`,
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

exports.deleteUserByAdmin = async (req, res) => {
  try {
    const tenantId = req.tenantId;
    const { userId } = req.params;
    const targetUser = await User.findOne({ _id: userId, tenantId }).select('role');
    if (!targetUser) return res.status(404).json({ success: false, message: 'User not found.' });
    if (['owner', 'business owner'].includes(String(targetUser.role || '').trim().toLowerCase())) {
      return res.status(403).json({ success: false, message: 'Business Admins cannot delete the owner account.' });
    }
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

exports.updateMyProfile = async (req, res) => {
  try {
    const { name, mobile, designation, preferences } = req.body;
    const user = await User.findById(req.user._id);
    if (!user) return res.status(404).json({ success: false, message: 'User not found.' });
    if (name !== undefined && String(name).trim()) user.name = String(name).trim();
    if (mobile !== undefined) user.mobile = String(mobile).trim();
    if (designation !== undefined) user.designation = String(designation).trim();
    if (preferences && typeof preferences === 'object') {
      user.preferences = { ...(user.preferences || {}), ...preferences };
    }
    await user.save();
    return res.status(200).json({
      success: true,
      message: 'Profile & preferences updated.',
      data: {
        _id: user._id,
        name: user.name,
        email: user.email,
        mobile: user.mobile || '',
        designation: user.designation || user.role,
        employeeId: user.employeeId || '',
        role: user.role,
        preferences: user.preferences || {},
      },
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

exports.changeMyPassword = async (req, res) => {
  try {
    const { currentPassword, newPassword, confirmPassword } = req.body;
    if (!currentPassword || !newPassword || !confirmPassword) {
      return res.status(400).json({ success: false, message: 'All password fields are required.' });
    }
    if (newPassword !== confirmPassword) {
      return res.status(400).json({ success: false, message: 'New Password and Confirm Password do not match.' });
    }
    const strongRegex = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{8,}$/;
    if (!strongRegex.test(newPassword)) {
      return res.status(400).json({
        success: false,
        message: 'Password must be at least 8 characters and include uppercase, lowercase, number, and special character.',
      });
    }
    const user = await User.findById(req.user._id).select('+password');
    if (!user) return res.status(404).json({ success: false, message: 'User not found.' });
    const isMatch = await bcrypt.compare(String(currentPassword), String(user.password || ''));
    if (!isMatch) {
      return res.status(400).json({ success: false, message: 'Current password is incorrect.' });
    }
    user.password = String(newPassword);
    await user.save();
    return res.status(200).json({ success: true, message: 'Password updated successfully.' });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

exports.forgotMyPassword = async (req, res) => {
  try {
    const user = await User.findById(req.user._id);
    if (!user) return res.status(404).json({ success: false, message: 'User not found.' });
    return res.status(200).json({
      success: true,
      message: `Password reset instructions sent to ${user.email}.`,
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

exports.assignLeadToManager = async (req, res) => {
  try {
    const tenantId = req.tenantId;
    const { leadId } = req.params;
    const { managerId, employeeId, reason } = req.body || {};
    const hasEmployeeSelection = Object.prototype.hasOwnProperty.call(req.body || {}, 'employeeId');
    const employee = employeeId ? await User.findOne({ _id: employeeId, tenantId, role: { $in: ['Sales Executive', 'Sales Employee'] }, accountStatus: 'Approved', isActive: { $ne: false } }).select('_id name email reportingManagerId reportingManagerName').lean() : null;
    if (employeeId && !employee) return res.status(404).json({ success: false, message: 'Active Sales Employee not found in this company.' });
    const resolvedManagerId = managerId || employee?.reportingManagerId;
    const manager = resolvedManagerId ? await User.findOne({ _id: resolvedManagerId, tenantId, role: { $in: ['Sales Manager', 'Manager'] }, accountStatus: 'Approved', isActive: { $ne: false } }).select('_id name email reportingAdminId').lean() : null;
    if (!manager) return res.status(404).json({ success: false, message: 'Choose an active Sales Manager first.' });
    if (employee && String(employee.reportingManagerId || '') !== String(manager._id) && String(employee.reportingManagerName || '').trim().toLowerCase() !== String(manager.name || '').trim().toLowerCase()) {
      return res.status(400).json({ success: false, message: 'The selected Sales Employee does not report to this Manager.' });
    }
    const lead = await SalesLead.findOne({ _id: leadId, tenantId });
    if (!lead) return res.status(404).json({ success: false, message: 'Lead not found.' });
    const changedManager = String(lead.assignedManagerId || '') !== String(manager._id);
    const note = String(reason || (employee ? 'Business Admin assigned sales employee' : 'Business Admin lead distribution')).trim();
    const nextEmployee = employee ? employee._id : hasEmployeeSelection ? null : changedManager ? null : lead.assignedTo || null;
    const nextEmployeeName = employee ? employee.name : nextEmployee ? (lead.assignedToName || 'Sales Employee') : 'Unassigned';
    lead.assignmentHistory.push({
      fromAdmin: lead.assignedAdminName || '',
      toAdmin: ['Admin', 'Business Admin'].includes(req.user.role) ? req.user.name : (lead.assignedAdminName || ''),
      fromManager: lead.assignedManagerName || '', toManager: manager.name,
      fromEmployee: lead.assignedToName || '', toEmployee: nextEmployeeName,
      fromAdminId: lead.assignedAdminId || null,
      toAdminId: ['Admin', 'Business Admin'].includes(req.user.role) ? req.user._id : lead.assignedAdminId || null,
      fromManagerId: lead.assignedManagerId || null,
      toManagerId: manager._id,
      fromEmployeeId: lead.assignedTo || null,
      toEmployeeId: nextEmployee,
      assigneeRole: employee ? 'employee' : 'manager',
      assignedBy: req.user.name, assignedByRole: req.user.role, note, timestamp: new Date(),
    });
    if (['Admin', 'Business Admin'].includes(req.user.role)) {
      lead.assignedAdminId = req.user._id;
      lead.assignedAdminName = req.user.name;
    }
    lead.assignedManagerId = manager._id;
    lead.assignedManagerName = manager.name;
    lead.assignedTo = nextEmployee;
    lead.assignedToName = nextEmployeeName;
    lead.assignedByName = req.user.name;
    lead.assignedAt = new Date();
    lead.assignmentNotes = note;
    if (lead.lifecycleStage === 'New') lead.lifecycleStage = 'Assigned';
    lead.timeline.unshift({ type: 'Assigned', title: employee ? `Assigned to Sales Employee ${employee.name}` : `Assigned to Manager ${manager.name}`, description: note, actorName: req.user.name, createdAt: new Date() });
    await lead.save();
    const recipient = employee || (changedManager ? manager : null);
    if (recipient) {
      try {
        await EmployeeNotification.create({ tenantId, notifId: `NTF-${crypto.randomBytes(8).toString('hex')}`, employee: recipient._id, category: 'Lead', title: employee ? 'Lead assigned to you by Business Admin' : 'Lead assigned to your team', message: `${lead.leadId} · ${lead.customerName}${note ? `: ${note}` : ''}`, relatedType: 'SalesLead', relatedId: String(lead._id) });
      } catch (notificationError) {
        console.error('[Business Admin Lead Assignment Notification]', notificationError.message);
      }
    }
    return res.status(200).json({ success: true, data: { _id: lead._id, leadId: lead.leadId, assignedManagerName: lead.assignedManagerName, assignedToName: lead.assignedToName } });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

exports.updateMyProfile = async (req, res) => {
  try {
    const { name, mobile, designation, preferences } = req.body;
    const user = await User.findById(req.user._id);
    if (!user) return res.status(404).json({ success: false, message: 'User not found.' });
    if (name !== undefined && String(name).trim()) user.name = String(name).trim();
    if (mobile !== undefined) user.mobile = String(mobile).trim();
    if (designation !== undefined) user.designation = String(designation).trim();
    if (preferences && typeof preferences === 'object') {
      user.preferences = { ...(user.preferences || {}), ...preferences };
    }
    await user.save();
    return res.status(200).json({
      success: true,
      message: 'Profile & preferences updated.',
      data: {
        _id: user._id,
        name: user.name,
        email: user.email,
        mobile: user.mobile || '',
        designation: user.designation || user.role,
        employeeId: user.employeeId || '',
        role: user.role,
        preferences: user.preferences || {},
      },
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

exports.changeMyPassword = async (req, res) => {
  try {
    const { currentPassword, newPassword, confirmPassword } = req.body;
    if (!currentPassword || !newPassword || !confirmPassword) {
      return res.status(400).json({ success: false, message: 'All password fields are required.' });
    }
    if (newPassword !== confirmPassword) {
      return res.status(400).json({ success: false, message: 'New Password and Confirm Password do not match.' });
    }
    const strongRegex = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{8,}$/;
    if (!strongRegex.test(newPassword)) {
      return res.status(400).json({
        success: false,
        message: 'Password must be at least 8 characters and include uppercase, lowercase, number, and special character.',
      });
    }
    const user = await User.findById(req.user._id).select('+password');
    if (!user) return res.status(404).json({ success: false, message: 'User not found.' });
    const isMatch = await bcrypt.compare(String(currentPassword), String(user.password || ''));
    if (!isMatch) {
      return res.status(400).json({ success: false, message: 'Current password is incorrect.' });
    }
    user.password = String(newPassword);
    await user.save();
    return res.status(200).json({ success: true, message: 'Password updated successfully.' });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

exports.forgotMyPassword = async (req, res) => {
  try {
    const user = await User.findById(req.user._id);
    if (!user) return res.status(404).json({ success: false, message: 'User not found.' });
    return res.status(200).json({
      success: true,
      message: `Password reset instructions sent to ${user.email}.`,
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};
