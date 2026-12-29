const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const mongoose = require('mongoose');
const User = require('../models/User');
const Tenant = require('../models/Tenant');
const Customer = require('../models/Customer');
const SalesDeal = require('../models/SalesDeal');
const SalesLead = require('../models/SalesLead');
const Invoice = require('../models/Invoice');
const Payment = require('../models/Payment');
const SupportTicket = require('../models/SupportTicket');
const BusinessAdminConfig = require('../models/BusinessAdminConfig');
const PlatformAuditLog = require('../models/PlatformAuditLog');
const PlatformOrganizationNote = require('../models/PlatformOrganizationNote');
const PlatformSettings = require('../models/PlatformSettings');
const OwnerAccountRequest = require('../models/OwnerAccountRequest');
const { signToken } = require('./authController');
const { sendOwnerAccountCreatedEmail } = require('../utils/ownerAccountMailer');

const fail = (res, error, status = 500) => res.status(status).json({ success: false, message: error.message || 'Request failed.' });
const validId = (id) => mongoose.isValidObjectId(id);
const pageArgs = (query) => ({ page: Math.max(1, Number(query.page) || 1), limit: Math.min(100, Math.max(1, Number(query.limit) || 20)) });
const reasonFrom = (body) => String(body.reason || '').trim();
const logAction = async (req, { action, targetType, targetId, targetLabel, tenantId, reason, details = {} }) => PlatformAuditLog.create({
  actor: req.user._id, actorName: req.user.name, actorEmail: req.user.email, action, targetType,
  targetId: targetId ? String(targetId) : undefined, targetLabel, tenantId, reason, details,
});
const safeTenant = (tenant) => {
  if (!tenant) return null;
  const { _id, name, slug, logo, industry, country, plan, status, createdAt } = tenant;
  return { _id, name, slug, logo: logo || '', industry, country, plan, status, createdAt };
};
const pagination = (page, limit, total) => ({ page, limit, total, pages: Math.ceil(total / limit) });

exports.login = async (req, res) => {
  try {
    const email = String(req.body.email || '').trim().toLowerCase();
    const password = String(req.body.password || '');
    if (!email || !password) return fail(res, new Error('Email and password are required.'), 400);
    const matches = await User.find({ email, role: 'Super Admin' }).select('+password').limit(2);
    if (!matches.length || matches.length > 1 || !await bcrypt.compare(password, matches[0].password)) {
      return fail(res, new Error('Invalid platform administrator credentials.'), 401);
    }
    const user = matches[0];
    if (!user.isActive || user.accountStatus !== 'Approved') return fail(res, new Error('This platform administrator account is inactive or not approved.'), 403);
    user.lastLogin = new Date();
    await user.save({ validateBeforeSave: false });
    return res.json({ success: true, token: signToken(user), user: { id: user._id, name: user.name, email: user.email, role: user.role } });
  } catch (error) { return fail(res, error); }
};

exports.setupStatus = async (_req, res) => {
  try {
    const existing = await User.exists({ role: 'Super Admin' });
    const setupKey = process.env.PLATFORM_ADMIN_SETUP_KEY || '';
    const tenantExists = await Tenant.exists({ status: 'active' });
    // Local development can use one-time setup without a deployment secret.
    // Production keeps the long, out-of-band setup-key requirement.
    const configured = process.env.NODE_ENV !== 'production' || setupKey.length >= 32;
    return res.json({ success: true, data: { setupAvailable: !existing && configured && Boolean(tenantExists), reason: existing ? 'already_configured' : !configured ? 'backend_setup_required' : !tenantExists ? 'active_organization_required' : null } });
  } catch (error) { return fail(res, error); }
};

exports.registerPlatformAdmin = async (req, res) => {
  try {
    const name = String(req.body.name || '').trim();
    const email = String(req.body.email || '').trim().toLowerCase();
    const password = String(req.body.password || '');
    if (!name || !email || !password) return fail(res, new Error('Name, work email and password are required.'), 400);
    const production = process.env.NODE_ENV === 'production';
    const setupKey = String(process.env.PLATFORM_ADMIN_SETUP_KEY || '');
    const submittedKey = String(req.body.setupKey || '');
    if (production) {
      if (setupKey.length < 32) return fail(res, new Error('Initial platform setup is not configured on the backend.'), 503);
      const expected = Buffer.from(setupKey);
      const submitted = Buffer.from(submittedKey);
      if (expected.length !== submitted.length || !crypto.timingSafeEqual(expected, submitted)) {
        return fail(res, new Error('Invalid platform setup key.'), 401);
      }
    }
    if (password.length < (production ? 14 : 6)) return fail(res, new Error(`Use a password with at least ${production ? 14 : 6} characters.`), 400);
    if (await User.exists({ role: 'Super Admin' })) return fail(res, new Error('The platform administrator account has already been created.'), 409);
    if (await User.exists({ email })) return fail(res, new Error('An account already exists for this email.'), 409);
    const tenant = await Tenant.findOne({ status: 'active' }).select('_id').sort({ createdAt: 1 }).lean();
    if (!tenant) return fail(res, new Error('Create an active organization before setting up the platform account.'), 409);
    const user = await User.create({ tenantId: tenant._id, name, email, password, role: 'Super Admin', isActive: true, accountStatus: 'Approved', permissions: ['view', 'create', 'edit', 'export', 'approve'] });
    await PlatformAuditLog.create({ actor: user._id, actorName: user.name, actorEmail: user.email, action: 'platform_admin.initial_account_created', targetType: 'platform_admin', targetId: String(user._id), targetLabel: user.email, tenantId: user.tenantId, reason: 'Completed one-time protected platform administrator setup' });
    return res.status(201).json({ success: true, token: signToken(user), user: { id: user._id, name: user.name, email: user.email, role: user.role } });
  } catch (error) {
    if (error.code === 11000) return fail(res, new Error('The platform administrator account has already been created.'), 409);
    return fail(res, error, error.name === 'ValidationError' ? 400 : 500);
  }
};

exports.me = async (req, res) => res.json({ success: true, data: { id: req.user._id, name: req.user.name, email: req.user.email, role: req.user.role } });

exports.dashboard = async (_req, res) => {
  try {
    const [orgTotal, organizations, userTotal, activeUsers, customers, leads, deals, tickets, openTickets, invoices, payments, recentTenants, recentUsers, audits] = await Promise.all([
      Tenant.countDocuments(), Tenant.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]), User.countDocuments({ role: { $ne: 'Super Admin' } }), User.countDocuments({ role: { $ne: 'Super Admin' }, isActive: true, accountStatus: 'Approved' }), Customer.countDocuments(), SalesLead.countDocuments(), SalesDeal.countDocuments(), SupportTicket.countDocuments(), SupportTicket.countDocuments({ status: { $nin: ['Resolved', 'Closed'] } }), Invoice.aggregate([{ $group: { _id: null, total: { $sum: '$totalAmount' }, count: { $sum: 1 } } }]), Payment.aggregate([{ $match: { status: { $nin: ['Failed', 'Refunded'] } } }, { $group: { _id: null, total: { $sum: '$amount' }, count: { $sum: 1 } } }]), Tenant.find().select('name slug plan status createdAt').sort({ createdAt: -1 }).limit(5).lean(), User.find({ role: { $ne: 'Super Admin' } }).select('name email role isActive accountStatus createdAt tenantId').populate('tenantId', 'name').sort({ createdAt: -1 }).limit(5).lean(), PlatformAuditLog.find().select('action targetType targetLabel actorName createdAt').sort({ createdAt: -1 }).limit(8).lean(),
    ]);
    const activity = [
      ...audits.map((entry) => ({ ...entry, source: 'platform_audit' })),
      ...recentTenants.map((tenant) => ({ action: 'organization.created', targetType: 'organization', targetLabel: tenant.name, actorName: 'Organization record', createdAt: tenant.createdAt, source: 'record_created' })),
      ...recentUsers.map((account) => ({ action: 'user.created', targetType: 'user', targetLabel: account.name, actorName: account.tenantId?.name || 'Workspace account', createdAt: account.createdAt, source: 'record_created' })),
    ].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()).slice(0, 8);
    return res.json({ success: true, data: { metrics: { organizations: orgTotal, activeOrganizations: organizations.find((x) => x._id === 'active')?.count || 0, suspendedOrganizations: organizations.find((x) => x._id === 'suspended')?.count || 0, users: userTotal, activeUsers, customers, leads, deals, tickets, openTickets, crmInvoiceValue: invoices[0]?.total || 0, crmPayments: payments[0]?.total || 0 }, organizationStatus: organizations, recentOrganizations: recentTenants.map(safeTenant), recentUsers: recentUsers.map((u) => ({ ...u, tenant: safeTenant(u.tenantId), tenantId: undefined })), activity, platformHealth: { api: 'online', database: mongoose.connection.readyState === 1 ? 'connected' : 'disconnected', checkedAt: new Date() }, unavailableMetrics: ['SaaS subscription revenue, plan pricing and renewals', 'Storage usage and API request volume', 'Payment gateway/refund operations', 'Identity verification documents'] } });
  } catch (error) { return fail(res, error); }
};

exports.organizations = async (req, res) => {
  try {
    const { page, limit } = pageArgs(req.query); const filter = {};
    if (req.query.status === 'deleted') filter._id = { $exists: false };
    else if (req.query.status && ['active', 'suspended', 'cancelled'].includes(req.query.status)) filter.status = req.query.status;
    if (req.query.plan && ['starter', 'professional', 'enterprise'].includes(req.query.plan)) filter.plan = req.query.plan;
    if (req.query.industry) filter.industry = new RegExp(String(req.query.industry).slice(0, 60).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    if (req.query.country) filter.country = new RegExp(String(req.query.country).slice(0, 60).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    if (req.query.q) { const q = new RegExp(String(req.query.q).slice(0, 100).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i'); filter.$or = [{ name: q }, { slug: q }, { officialEmail: q }, { industry: q }, { country: q }]; }
    const [rows, total, groupedStatuses, deletedCount] = await Promise.all([
      Tenant.find(filter).select('-masterKey -gstin -pan -registrationNumber').sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).lean(),
      Tenant.countDocuments(filter),
      Tenant.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]),
      PlatformAuditLog.countDocuments({ action: 'organization.permanently_deleted' }),
    ]);
    const ids = rows.map((r) => r._id);
    const [owners, counts] = await Promise.all([User.find({ tenantId: { $in: ids }, role: { $in: ['Owner', 'Business Owner'] } }).select('tenantId name email isActive').lean(), User.aggregate([{ $match: { tenantId: { $in: ids }, role: { $ne: 'Super Admin' } } }, { $group: { _id: '$tenantId', count: { $sum: 1 } } }])]);
    const result = rows.map((row) => ({ ...safeTenant(row), owner: owners.find((o) => String(o.tenantId) === String(row._id)) || null, userCount: counts.find((c) => String(c._id) === String(row._id))?.count || 0 }));
    res.json({ success: true, data: result, pagination: pagination(page, limit, total), statusCounts: { active: groupedStatuses.find((x) => x._id === 'active')?.count || 0, suspended: groupedStatuses.find((x) => x._id === 'suspended')?.count || 0, cancelled: groupedStatuses.find((x) => x._id === 'cancelled')?.count || 0, deleted: deletedCount, total: groupedStatuses.reduce((sum, x) => sum + x.count, 0) } });
  } catch (error) { return fail(res, error); }
};

exports.organization = async (req, res) => {
  try {
    if (!validId(req.params.id)) return fail(res, new Error('Invalid organization id.'), 400);
    const tenant = await Tenant.findById(req.params.id).select('-masterKey -gstin -pan -registrationNumber').lean();
    if (!tenant) return fail(res, new Error('Organization not found.'), 404);
    const [members, customers, deals, tickets, notes, audit] = await Promise.all([
      User.aggregate([{ $match: { tenantId: tenant._id, role: { $ne: 'Super Admin' } } }, { $group: { _id: '$role', count: { $sum: 1 } } }]), Customer.countDocuments({ tenantId: tenant._id }), SalesDeal.countDocuments({ tenantId: tenant._id }), SupportTicket.countDocuments({ tenantId: tenant._id }), PlatformOrganizationNote.find({ tenantId: tenant._id }).populate('author', 'name email').sort({ createdAt: -1 }).limit(50).lean(), BusinessAdminConfig.findOne({ tenantId: tenant._id }).select('auditLogs').lean(),
    ]);
    const owner = await User.findOne({ tenantId: tenant._id, role: { $in: ['Owner', 'Business Owner'] } }).select('name email mobile isActive createdAt').lean();
    res.json({ success: true, data: { organization: safeTenant(tenant), owner, memberRoles: members, usage: { customers, deals, tickets }, notes, companyAudit: (audit?.auditLogs || []).slice(-20).reverse() } });
  } catch (error) { return fail(res, error); }
};

exports.updateOrganization = async (req, res) => {
  try {
    if (!validId(req.params.id)) return fail(res, new Error('Invalid organization id.'), 400);
    const reason = reasonFrom(req.body); if (reason.length < 5) return fail(res, new Error('Provide a reason of at least 5 characters.'), 400);
    const allowed = ['name', 'industry', 'legalStructure', 'officialEmail', 'officialMobile', 'country', 'state', 'city', 'address', 'website', 'plan', 'status'];
    const updates = Object.fromEntries(allowed.filter((key) => req.body[key] !== undefined).map((key) => [key, typeof req.body[key] === 'string' ? req.body[key].trim() : req.body[key]]));
    if (!Object.keys(updates).length) return fail(res, new Error('No editable fields provided.'), 400);
    if (updates.plan && !['starter', 'professional', 'enterprise'].includes(updates.plan)) return fail(res, new Error('Invalid plan tier.'), 400);
    if (updates.status && !['active', 'suspended', 'cancelled'].includes(updates.status)) return fail(res, new Error('Invalid organization status.'), 400);
    const tenant = await Tenant.findByIdAndUpdate(req.params.id, { $set: updates }, { new: true, runValidators: true }).select('-masterKey -gstin -pan -registrationNumber').lean();
    if (!tenant) return fail(res, new Error('Organization not found.'), 404);
    await logAction(req, { action: 'organization.updated', targetType: 'organization', targetId: tenant._id, targetLabel: tenant.name, tenantId: tenant._id, reason, details: updates });
    res.json({ success: true, data: safeTenant(tenant) });
  } catch (error) { return fail(res, error, error.name === 'ValidationError' ? 400 : 500); }
};

exports.deleteOrganization = async (req, res) => {
  let session;
  try {
    if (!validId(req.params.id)) return fail(res, new Error('Invalid organization id.'), 400);
    const tenant = await Tenant.findById(req.params.id).select('_id name').lean();
    if (!tenant) return fail(res, new Error('Organization not found.'), 404);
    if (req.body.confirmDelete !== true) {
      return fail(res, new Error('Confirm permanent organization deletion before continuing.'), 400);
    }

    session = await mongoose.startSession();
    let deletedRecords = 0;
    await session.withTransaction(async () => {
      deletedRecords = 0;
      const collections = await mongoose.connection.db.listCollections({}, { nameOnly: true }).toArray();
      const tenantIds = [tenant._id, String(tenant._id)];
      for (const entry of collections) {
        if (entry.name === Tenant.collection.name || entry.type === 'view' || entry.name.startsWith('system.')) continue;
        const tenantFilter = { tenantId: { $in: tenantIds } };
        // Platform administrators are global accounts; their tenant reference
        // must never cause an organization purge to remove their login record.
        if (entry.name === User.collection.name) tenantFilter.role = { $ne: 'Super Admin' };
        const result = await mongoose.connection.db.collection(entry.name).deleteMany(tenantFilter, { session });
        deletedRecords += result.deletedCount || 0;
      }
      const tenantResult = await Tenant.deleteOne({ _id: tenant._id }, { session });
      deletedRecords += tenantResult.deletedCount || 0;
      await PlatformAuditLog.create([{
        actor: req.user._id,
        actorName: req.user.name,
        actorEmail: req.user.email,
        action: 'organization.permanently_deleted',
        targetType: 'organization',
        targetLabel: 'Organization data permanently deleted',
        reason: 'Permanent organization deletion confirmed by platform administrator',
        details: { deletedRecords },
      }], { session });
    });
    return res.json({ success: true, message: 'Organization and its tenant data were permanently deleted.', data: { deletedRecords } });
  } catch (error) {
    return fail(res, error, error.name === 'ValidationError' ? 400 : 500);
  } finally {
    if (session) await session.endSession();
  }
};

exports.notes = async (req, res) => {
  try {
    if (!validId(req.params.id)) return fail(res, new Error('Invalid organization id.'), 400);
    if (!await Tenant.exists({ _id: req.params.id })) return fail(res, new Error('Organization not found.'), 404);
    const notes = await PlatformOrganizationNote.find({ tenantId: req.params.id }).populate('author', 'name email').sort({ createdAt: -1 }).limit(100).lean();
    res.json({ success: true, data: notes });
  } catch (error) { return fail(res, error); }
};
exports.addNote = async (req, res) => {
  try {
    if (!validId(req.params.id)) return fail(res, new Error('Invalid organization id.'), 400);
    if (!await Tenant.exists({ _id: req.params.id })) return fail(res, new Error('Organization not found.'), 404);
    const body = String(req.body.body || '').trim(); if (!body) return fail(res, new Error('Note text is required.'), 400);
    const note = await PlatformOrganizationNote.create({ tenantId: req.params.id, body, category: req.body.category, reminderAt: req.body.reminderAt || undefined, author: req.user._id, authorName: req.user.name });
    await logAction(req, { action: 'organization.note_added', targetType: 'organization', targetId: req.params.id, targetLabel: req.params.id, tenantId: req.params.id, reason: 'Internal platform note added', details: { category: note.category } });
    res.status(201).json({ success: true, data: note });
  } catch (error) { return fail(res, error, error.name === 'ValidationError' ? 400 : 500); }
};

exports.users = async (req, res) => {
  try {
    const { page, limit } = pageArgs(req.query); const filter = { role: { $ne: 'Super Admin' } };
    if (req.query.role === 'owner') filter.role = { $in: ['Owner', 'Business Owner'] };
    else if (req.query.role && req.query.role !== 'all') filter.role = req.query.role;
    if (req.query.tenantId && validId(req.query.tenantId)) filter.tenantId = req.query.tenantId;
    if (req.query.status === 'active') filter.isActive = true; if (req.query.status === 'inactive') filter.isActive = false;
    if (req.query.q) { const q = new RegExp(String(req.query.q).slice(0, 100).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i'); filter.$or = [{ name: q }, { email: q }, { role: q }]; }
    const [data, total] = await Promise.all([User.find(filter).select('name email mobile role isActive accountStatus lastLogin createdAt tenantId').populate('tenantId', 'name slug status').sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).lean(), User.countDocuments(filter)]);
    res.json({ success: true, data, pagination: pagination(page, limit, total) });
  } catch (error) { return fail(res, error); }
};
exports.updateUser = async (req, res) => {
  try {
    if (!validId(req.params.id)) return fail(res, new Error('Invalid user id.'), 400);
    const reason = reasonFrom(req.body); if (reason.length < 5) return fail(res, new Error('Provide a reason of at least 5 characters.'), 400);
    if (String(req.params.id) === String(req.user._id)) return fail(res, new Error('You cannot change your own platform account status.'), 400);
    const user = await User.findOne({ _id: req.params.id, role: { $ne: 'Super Admin' } }); if (!user) return fail(res, new Error('User not found.'), 404);
    const changes = {};
    if (typeof req.body.isActive === 'boolean') { user.isActive = req.body.isActive; changes.isActive = user.isActive; }
    if (req.body.accountStatus && ['Pending', 'Approved', 'Rejected'].includes(req.body.accountStatus)) { user.accountStatus = req.body.accountStatus; changes.accountStatus = user.accountStatus; }
    if (!Object.keys(changes).length) return fail(res, new Error('Provide a valid isActive or accountStatus value.'), 400);
    await user.save({ validateBeforeSave: false });
    await logAction(req, { action: 'user.status_updated', targetType: 'user', targetId: user._id, targetLabel: user.email, tenantId: user.tenantId, reason, details: changes });
    res.json({ success: true, data: { id: user._id, name: user.name, email: user.email, role: user.role, isActive: user.isActive, accountStatus: user.accountStatus } });
  } catch (error) { return fail(res, error); }
};

exports.ownerRequests = async (req, res) => {
  try {
    const q = String(req.query.q || '').trim().slice(0, 100);
    const filter = { status: 'Pending' };
    if (q) {
      const safe = q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const match = new RegExp(safe, 'i');
      filter.$or = [{ tenantName: match }, { ownerName: match }, { email: match }, { slug: match }];
    }
    const [data, total] = await Promise.all([
      OwnerAccountRequest.find(filter).select('-passwordHash').sort({ createdAt: -1 }).limit(100).lean(),
      OwnerAccountRequest.countDocuments(filter),
    ]);
    return res.json({ success: true, data, total });
  } catch (error) { return fail(res, error); }
};

exports.createOwner = async (req, res) => {
  let tenant;
  try {
    const tenantName = String(req.body.tenantName || '').trim();
    const name = String(req.body.adminName || '').trim();
    const email = String(req.body.email || '').trim().toLowerCase();
    const password = String(req.body.password || '');
    const mobile = String(req.body.mobile || '').trim();
    const slug = String(req.body.slug || tenantName).trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    if (!tenantName || !name || !email || !password || !slug) return fail(res, new Error('Company name, owner name, email, password, and workspace slug are required.'), 400);
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return fail(res, new Error('Enter a valid owner email address.'), 400);
    if (password.length < 8 || password.length > 128) return fail(res, new Error('Use a password between 8 and 128 characters.'), 400);
    if (tenantName.length > 160 || name.length > 120 || slug.length > 80) return fail(res, new Error('One or more owner details are too long.'), 400);

    const [existingTenant, existingUser, pendingRequest] = await Promise.all([
      Tenant.exists({ slug }),
      User.exists({ email }),
      OwnerAccountRequest.exists({ status: { $in: ['Pending', 'Processing'] }, $or: [{ slug }, { email }] }),
    ]);
    if (existingTenant) return fail(res, new Error('Workspace slug is already in use.'), 409);
    if (existingUser) return fail(res, new Error('An account already uses this email.'), 409);
    if (pendingRequest) return fail(res, new Error('A request for this email or workspace is awaiting review. Review it from Owner requests first.'), 409);

    tenant = await Tenant.create({ name: tenantName, slug, status: 'active' });
    const owner = await User.create({
      tenantId: tenant._id,
      name,
      email,
      password,
      mobile,
      role: 'Business Owner',
      designation: 'Business Owner',
      isActive: true,
      accountStatus: 'Approved',
      permissions: ['view', 'create', 'edit', 'delete', 'export', 'import', 'assign', 'transfer', 'approve', 'verify', 'archive', 'restore'],
    });
    try {
      await logAction(req, { action: 'owner.account_created', targetType: 'user', targetId: owner._id, targetLabel: owner.email, tenantId: tenant._id, reason: 'Business Owner account created from platform owner management', details: { company: tenant.name, slug: tenant.slug } });
    } catch (auditError) {
      console.error('[owner account creation audit]', auditError.message);
    }
    let emailNotification = { sent: false, to: owner.email };
    try {
      const delivery = await sendOwnerAccountCreatedEmail({ recipient: owner.email, owner, tenant, createdBy: req.user, initialPassword: password });
      emailNotification = { ...emailNotification, sent: true, deliveryStatus: 'accepted_by_smtp', messageId: delivery.messageId };
    } catch (emailError) {
      console.error('[owner account notification email]', emailError.message);
      emailNotification.message = 'Owner account was created, but the notification email could not be sent. Check the SMTP configuration.';
    }
    return res.status(201).json({ success: true, message: 'Business Owner account created.', emailNotification, data: { id: owner._id, name: owner.name, email: owner.email, mobile: owner.mobile, role: owner.role, accountStatus: owner.accountStatus, isActive: owner.isActive, tenantId: { _id: tenant._id, name: tenant.name, slug: tenant.slug, status: tenant.status }, createdAt: owner.createdAt } });
  } catch (error) {
    if (tenant) await Tenant.deleteOne({ _id: tenant._id }).catch(() => {});
    if (error && error.code === 11000) return fail(res, new Error('An account or organization with these details already exists.'), 409);
    return fail(res, error, error.name === 'ValidationError' ? 400 : 500);
  }
};

exports.decideOwnerRequest = async (req, res) => {
  let request;
  let tenant;
  let owner;
  try {
    if (!validId(req.params.id)) return fail(res, new Error('Invalid owner request id.'), 400);
    const decision = String(req.body.decision || '').toLowerCase();
    if (!['approve', 'reject'].includes(decision)) return fail(res, new Error('Choose approve or reject.'), 400);
    const reason = reasonFrom(req.body);
    if (reason.length < 5) return fail(res, new Error('Provide a reason of at least 5 characters.'), 400);

    request = await OwnerAccountRequest.findOneAndUpdate(
      { _id: req.params.id, status: 'Pending' },
      { $set: { status: decision === 'approve' ? 'Processing' : 'Rejected', reviewedBy: req.user._id, reviewedAt: new Date(), reviewReason: reason } },
      { new: true },
    ).select('+passwordHash');
    if (!request) return fail(res, new Error('This owner request was already reviewed or no longer exists.'), 409);

    if (decision === 'reject') {
      await OwnerAccountRequest.updateOne({ _id: request._id }, { $unset: { passwordHash: 1 } });
      await logAction(req, { action: 'owner_request.rejected', targetType: 'owner_account_request', targetId: request._id, targetLabel: request.email, reason, details: { company: request.tenantName, slug: request.slug } });
      return res.json({ success: true, message: 'Owner request rejected.', data: { id: request._id, status: 'Rejected' } });
    }

    if (await Tenant.exists({ slug: request.slug }) || await User.exists({ email: request.email })) {
      await OwnerAccountRequest.updateOne({ _id: request._id, status: 'Processing' }, { $set: { status: 'Pending' }, $unset: { reviewedBy: 1, reviewedAt: 1, reviewReason: 1 } });
      return fail(res, new Error('This email or workspace is already in use. Review the request before retrying.'), 409);
    }

    tenant = await Tenant.create({ name: request.tenantName, slug: request.slug, status: 'active' });
    owner = new User({
      tenantId: tenant._id,
      name: request.ownerName,
      email: request.email,
      password: request.passwordHash,
      mobile: request.mobile,
      role: 'Business Owner',
      designation: 'Business Owner',
      isActive: true,
      accountStatus: 'Approved',
      permissions: ['view', 'create', 'edit', 'delete', 'export', 'import', 'assign', 'transfer', 'approve', 'verify', 'archive', 'restore'],
    });
    owner.$locals.passwordIsAlreadyHashed = true;
    await owner.save();
    const finalized = await OwnerAccountRequest.updateOne(
      { _id: request._id, status: 'Processing' },
      { $set: { status: 'Approved', tenantId: tenant._id }, $unset: { passwordHash: 1 } },
    );
    if (!finalized.modifiedCount) throw new Error('Owner request could not be finalized. Please retry the approval.');
    try {
      await logAction(req, { action: 'owner_request.approved', targetType: 'owner_account_request', targetId: request._id, targetLabel: request.email, tenantId: tenant._id, reason, details: { company: tenant.name, slug: tenant.slug, ownerId: String(owner._id) } });
    } catch (auditError) {
      console.error('[owner request approval audit]', auditError.message);
    }
    return res.json({ success: true, message: 'Owner request approved. The owner can now sign in.', data: { id: request._id, status: 'Approved', tenantId: tenant._id, ownerId: owner._id } });
  } catch (error) {
    if (owner) await User.deleteOne({ _id: owner._id }).catch(() => {});
    if (tenant) await Tenant.deleteOne({ _id: tenant._id }).catch(() => {});
    if (request && request.status === 'Processing') {
      await OwnerAccountRequest.updateOne({ _id: request._id, status: 'Processing' }, { $set: { status: 'Pending' }, $unset: { reviewedBy: 1, reviewedAt: 1, reviewReason: 1 } }).catch(() => {});
    }
    return fail(res, error, error.name === 'ValidationError' ? 400 : 500);
  }
};

exports.plans = async (_req, res) => {
  try {
    const tiers = await Tenant.aggregate([{ $group: { _id: '$plan', organizations: { $sum: 1 }, active: { $sum: { $cond: [{ $eq: ['$status', 'active'] }, 1, 0] } } } }, { $sort: { _id: 1 } }]);
    res.json({ success: true, data: { catalogSource: 'Tenant schema plan tiers', pricingConfigured: false, tiers: ['starter', 'professional', 'enterprise'].map((name) => ({ name, organizations: tiers.find((x) => x._id === name)?.organizations || 0, active: tiers.find((x) => x._id === name)?.active || 0 })) } });
  } catch (error) { return fail(res, error); }
};
exports.billing = async (req, res) => {
  try {
    const { page, limit } = pageArgs(req.query); const filter = {};
    if (req.query.tenantId && validId(req.query.tenantId)) filter.tenantId = req.query.tenantId;
    if (req.query.status) filter.status = req.query.status;
    const [data, total, summary] = await Promise.all([Invoice.find(filter).select('tenantId invoiceNumber invoiceDate dueDate totalAmount amountPaid balanceDue status createdAt').populate('tenantId', 'name').sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).lean(), Invoice.countDocuments(filter), Invoice.aggregate([{ $match: filter }, { $group: { _id: null, invoiceValue: { $sum: '$totalAmount' }, paid: { $sum: '$amountPaid' }, outstanding: { $sum: '$balanceDue' } } }])]);
    res.json({ success: true, data, summary: summary[0] || { invoiceValue: 0, paid: 0, outstanding: 0 }, pagination: pagination(page, limit, total), dataType: 'CRM customer invoices (not platform subscription billing)' });
  } catch (error) { return fail(res, error); }
};
exports.payments = async (req, res) => {
  try {
    const { page, limit } = pageArgs(req.query); const filter = {};
    if (req.query.tenantId && validId(req.query.tenantId)) filter.tenantId = req.query.tenantId;
    if (req.query.status) filter.status = req.query.status;
    const [data, total] = await Promise.all([Payment.find(filter).select('tenantId receiptNumber amount paymentDate paymentMode status isVerified createdAt').populate('tenantId', 'name').sort({ paymentDate: -1 }).skip((page - 1) * limit).limit(limit).lean(), Payment.countDocuments(filter)]);
    res.json({ success: true, data, pagination: pagination(page, limit, total), dataType: 'CRM customer payments (no platform payment gateway integration)' });
  } catch (error) { return fail(res, error); }
};

exports.tickets = async (req, res) => {
  try {
    const { page, limit } = pageArgs(req.query); const filter = {};
    if (req.query.status && req.query.status !== 'all') filter.status = req.query.status;
    if (req.query.priority && req.query.priority !== 'all') filter.priority = req.query.priority;
    if (req.query.tenantId && validId(req.query.tenantId)) filter.tenantId = req.query.tenantId;
    if (req.query.q) { const q = new RegExp(String(req.query.q).slice(0, 100).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i'); filter.$or = [{ ticketId: q }, { title: q }, { category: q }]; }
    const [data, total] = await Promise.all([SupportTicket.find(filter).select('tenantId ticketId title category priority status raisedByName raisedByEmail assignedTo createdAt updatedAt customerRating').populate('tenantId', 'name').populate('assignedTo', 'name email').sort({ updatedAt: -1 }).skip((page - 1) * limit).limit(limit).lean(), SupportTicket.countDocuments(filter)]);
    res.json({ success: true, data, pagination: pagination(page, limit, total) });
  } catch (error) { return fail(res, error); }
};
exports.updateTicket = async (req, res) => {
  try {
    const reason = reasonFrom(req.body); if (reason.length < 5) return fail(res, new Error('Provide a reason of at least 5 characters.'), 400);
    const allowed = ['Open', 'Assigned', 'In Progress', 'Waiting for Customer', 'Waiting for Internal Team', 'Escalated', 'Resolved', 'Closed', 'Reopened'];
    if (!allowed.includes(req.body.status)) return fail(res, new Error('Invalid ticket status.'), 400);
    const ticket = await SupportTicket.findByIdAndUpdate(req.params.id, { $set: { status: req.body.status, ...(req.body.status === 'Resolved' ? { resolutionDate: new Date() } : {}) } }, { new: true, runValidators: true });
    if (!ticket) return fail(res, new Error('Ticket not found.'), 404);
    await logAction(req, { action: 'support_ticket.status_updated', targetType: 'support_ticket', targetId: ticket._id, targetLabel: ticket.ticketId, tenantId: ticket.tenantId, reason, details: { status: ticket.status } });
    res.json({ success: true, data: { id: ticket._id, ticketId: ticket.ticketId, status: ticket.status } });
  } catch (error) { return fail(res, error, error.name === 'ValidationError' ? 400 : 500); }
};

exports.audit = async (req, res) => {
  try {
    const { page, limit } = pageArgs(req.query); const filter = {};
    if (req.query.targetType) filter.targetType = req.query.targetType;
    if (req.query.q) { const q = new RegExp(String(req.query.q).slice(0, 100).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i'); filter.$or = [{ action: q }, { targetLabel: q }, { actorName: q }, { reason: q }]; }
    const [data, total] = await Promise.all([PlatformAuditLog.find(filter).populate('tenantId', 'name').sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).lean(), PlatformAuditLog.countDocuments(filter)]);
    res.json({ success: true, data, pagination: pagination(page, limit, total), coverage: 'Platform console actions recorded from this release onward; historical company audit entries are shown separately in organization detail.' });
  } catch (error) { return fail(res, error); }
};
exports.settings = async (_req, res) => {
  try { const data = await PlatformSettings.findOneAndUpdate({ key: 'global' }, { $setOnInsert: { key: 'global' } }, { new: true, upsert: true, setDefaultsOnInsert: true }).select('-__v').lean(); res.json({ success: true, data }); }
  catch (error) { return fail(res, error); }
};
exports.updateSettings = async (req, res) => {
  try {
    const reason = reasonFrom(req.body); if (reason.length < 5) return fail(res, new Error('Provide a reason of at least 5 characters.'), 400);
    const allowed = ['platformName', 'supportEmail', 'defaultCountry', 'defaultCurrency', 'locale'];
    const updates = Object.fromEntries(allowed.filter((key) => req.body[key] !== undefined).map((key) => [key, String(req.body[key]).trim()]));
    const data = await PlatformSettings.findOneAndUpdate({ key: 'global' }, { $set: { ...updates, updatedBy: req.user._id }, $setOnInsert: { key: 'global' } }, { new: true, upsert: true, runValidators: true, setDefaultsOnInsert: true }).select('-__v').lean();
    await logAction(req, { action: 'platform.settings_updated', targetType: 'settings', targetLabel: 'Global platform settings', reason, details: updates }); res.json({ success: true, data });
  } catch (error) { return fail(res, error, error.name === 'ValidationError' ? 400 : 500); }
};
