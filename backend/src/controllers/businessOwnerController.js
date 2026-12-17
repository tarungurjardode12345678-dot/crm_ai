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
const { Task } = require('../models/CRMOperations');
const { FollowUp, SalesConversation } = require('../models/SalesWorkspaceAssets');

exports.getOwnerDashboard = async (req, res) => {
  try {
    const tenantId = req.tenantId;
    const [tenant, users, customers, leads, deals, quotations, invoices, payments, tickets, conversations, config, overdueTasks, followUps, teamTasks] = await Promise.all([
      Tenant.findById(tenantId).lean(),
      User.find({ tenantId }).select('-password -activeSessions').sort({ createdAt: -1 }).lean(),
      Customer.find({ tenantId }).populate('assignedEmployee', 'name employeeId role reportingManagerName department').sort({ createdAt: -1 }).lean(),
      SalesLead.find({ tenantId }).sort({ createdAt: -1 }).lean(),
      SalesDeal.find({ tenantId }).sort({ createdAt: -1 }).lean(),
      Quotation.find({ tenantId }).sort({ createdAt: -1 }).lean(),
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
          totalEmployees: users.filter((u) => !['Customer Portal User', 'Owner', 'Business Owner', 'Super Admin'].includes(u.role)).length,
          activeEmployees: users.filter((u) => !['Customer Portal User', 'Owner', 'Business Owner', 'Super Admin'].includes(u.role) && u.accountStatus === 'Approved' && u.isActive !== false).length,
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
    const { name, email, password, mobile, department, designation, role, reportingManagerId, reportingManagerName } = req.body;
    const allowedRole = ['Admin', 'Sales Manager', 'Sales Executive'].includes(role) ? role : 'Admin';
    if (!name || !email || !password) {
      return res.status(400).json({ success: false, message: 'Name, email, and password are required.' });
    }
    const exists = await User.findOne({ tenantId, email: String(email).toLowerCase() }).select('_id').lean();
    if (exists) return res.status(400).json({ success: false, message: 'An account with this email already exists in your company.' });

    const adminUser = await User.create({
      tenantId,
      name,
      email: String(email).toLowerCase(),
      password,
      mobile,
      role: allowedRole,
      employeeId: `${allowedRole === 'Admin' ? 'ADM' : allowedRole === 'Sales Manager' ? 'MGR' : 'EMP'}-${Date.now().toString().slice(-5)}`,
      department: department || 'Administration',
      designation: designation || allowedRole,
      reportingManagerId: reportingManagerId || undefined,
      reportingManagerName: reportingManagerName || undefined,
      accountStatus: 'Approved',
      permissions: ['view', 'create', 'edit', 'export', 'approve', 'assign'],
    });
    return res.status(201).json({ success: true, data: { _id: adminUser._id, name: adminUser.name, email: adminUser.email, role: adminUser.role } });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

exports.updateAdminByOwner = async (req, res) => {
  try {
    const tenantId = req.tenantId;
    const { userId } = req.params;
    const { accountStatus, isActive, permissions, department, designation } = req.body;
    const update = {};
    if (accountStatus) update.accountStatus = accountStatus;
    if (typeof isActive === 'boolean') update.isActive = isActive;
    if (Array.isArray(permissions)) update.permissions = permissions;
    if (department !== undefined) update.department = department;
    if (designation !== undefined) update.designation = designation;

    const updated = await User.findOneAndUpdate({ _id: userId, tenantId }, { $set: update }, { new: true }).select('-password');
    if (!updated) return res.status(404).json({ success: false, message: 'User not found in your company.' });
    return res.status(200).json({ success: true, data: updated });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

const OWNER_MANAGEABLE_ROLES = ['Admin', 'Business Admin', 'Sales Manager', 'Sales Executive', 'Support Executive', 'Accounts User'];
const OWNER_MANAGEABLE_PERMISSIONS = ['view', 'create', 'edit', 'delete', 'export', 'import', 'assign', 'transfer', 'approve', 'verify', 'archive', 'restore'];
const OWNER_PROTECTED_ROLES = ['Owner', 'Business Owner', 'Super Admin', 'Customer Portal User'];

exports.updateStaffByOwner = async (req, res) => {
  try {
    const staff = await User.findOne({ _id: req.params.userId, tenantId: req.tenantId });
    if (!staff || OWNER_PROTECTED_ROLES.includes(staff.role)) {
      return res.status(404).json({ success: false, message: 'Staff account not found in your company.' });
    }

    const body = req.body || {};
    const update = {};
    const stringFields = ['name', 'mobile', 'employeeId', 'department', 'designation', 'reportingManagerName', 'availabilityStatus', 'avatar'];
    for (const field of stringFields) {
      if (body[field] !== undefined) update[field] = typeof body[field] === 'string' ? body[field].trim() : body[field];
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
    if (body.joiningDate !== undefined) {
      const joiningDate = new Date(body.joiningDate);
      if (Number.isNaN(joiningDate.getTime())) return res.status(400).json({ success: false, message: 'Enter a valid joining date.' });
      update.joiningDate = joiningDate;
    }
    if (body.accountStatus !== undefined) {
      if (!['Pending', 'Approved', 'Rejected'].includes(body.accountStatus)) return res.status(400).json({ success: false, message: 'Choose a valid account status.' });
      update.accountStatus = body.accountStatus;
    }
    if (body.isActive !== undefined) {
      if (typeof body.isActive !== 'boolean') return res.status(400).json({ success: false, message: 'Active state must be true or false.' });
      update.isActive = body.isActive;
    }

    Object.assign(staff, update);
    await staff.save();
    const safeStaff = await User.findOne({ _id: staff._id, tenantId: req.tenantId }).select('-password -activeSessions').lean();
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
    if (!staff || OWNER_PROTECTED_ROLES.includes(staff.role)) {
      return res.status(404).json({ success: false, message: 'Staff account not found in your company.' });
    }
    const confirmationEmail = String(req.body?.confirmationEmail || '').trim().toLowerCase();
    if (!confirmationEmail || confirmationEmail !== staff.email.toLowerCase()) {
      return res.status(400).json({ success: false, message: 'Enter the staff member’s exact email to confirm permanent deletion.' });
    }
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
    if (!user || ['Owner', 'Business Owner', 'Super Admin', 'Customer Portal User'].includes(user.role)) {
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
    const { name, gstin, pan, legalStructure, registrationNumber, industry, address, city, state, postalCode, country, officialEmail, officialMobile, website, currency, timezone, masterKey } = req.body;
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
