const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const User = require('../models/User');
const Tenant = require('../models/Tenant');
const OwnerAccountRequest = require('../models/OwnerAccountRequest');
const PlatformAuditLog = require('../models/PlatformAuditLog');

const signToken = (userOrId) => {
  if (!process.env.JWT_SECRET) {
    throw new Error('JWT_SECRET environment variable is not configured.');
  }
  const payload =
    userOrId && typeof userOrId === 'object'
      ? {
        id: userOrId._id || userOrId.id,
        name: userOrId.name,
        email: userOrId.email,
        role: userOrId.role,
        tenantId: userOrId.tenantId,
        employeeId: userOrId.employeeId,
      }
      : { id: userOrId };

  return jwt.sign(payload, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRE || '90d',
  });
};

exports.acceptBusinessAdminInvitation = async (req, res) => {
  try {
    const token = String(req.body?.token || '');
    const password = String(req.body?.password || '');
    if (!/^[a-f0-9]{64}$/i.test(token)) return res.status(400).json({ success: false, message: 'This invitation link is invalid.' });
    if (password.length < 10 || !/[a-z]/.test(password) || !/[A-Z]/.test(password) || !/\d/.test(password) || !/[^A-Za-z0-9]/.test(password)) {
      return res.status(400).json({ success: false, message: 'Use at least 10 characters with uppercase, lowercase, a number, and a symbol.' });
    }
    const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
    const isPasswordReset = req.body?.mode === 'reset';
    const user = isPasswordReset
      ? await User.findOne({ passwordResetTokenHash: tokenHash, passwordResetExpiresAt: { $gt: new Date() }, role: { $in: ['Admin', 'Business Admin', 'Sales Executive'] }, isActive: true, accountStatus: 'Approved' }).select('+password +passwordResetTokenHash +passwordResetExpiresAt')
      : await User.findOne({ invitationTokenHash: tokenHash, invitationExpiresAt: { $gt: new Date() }, role: { $in: ['Admin', 'Business Admin', 'Sales Executive'] }, accountStatus: 'Pending' }).select('+password +invitationTokenHash +invitationExpiresAt');
    if (!user) return res.status(400).json({ success: false, message: `This ${isPasswordReset ? 'password reset' : 'invitation'} link has expired or has already been used. Ask the owner for a new link.` });
    user.password = password;
    if (isPasswordReset) {
      user.passwordResetTokenHash = undefined;
      user.passwordResetExpiresAt = undefined;
    } else {
      user.isActive = true;
      user.accountStatus = 'Approved';
      user.invitationStatus = 'Accepted';
      user.invitationTokenHash = undefined;
      user.invitationExpiresAt = undefined;
    }
    await user.save();
    await PlatformAuditLog.create({ actor: user._id, actorName: user.name, actorEmail: user.email, action: isPasswordReset ? 'team.admin_password_reset_completed' : user.role === 'Sales Executive' ? 'team.sales_employee_invitation_accepted' : 'team.admin_invitation_accepted', targetType: 'User', targetId: String(user._id), targetLabel: user.email, tenantId: user.tenantId, reason: isPasswordReset ? 'Admin completed a one-time password reset' : 'Account owner accepted a single-use invitation and set a password', details: { employeeId: user.employeeId, role: user.role }, source: 'Business Owner Team Management' });
    return res.json({ success: true, message: isPasswordReset ? 'Password updated. Sign in with your new password and company key.' : 'Invitation accepted. You can now sign in with your new password and company key.' });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

/**
 * Submit a Business Owner account request for Super Admin approval.
 * POST /api/v1/auth/register-tenant
 */

exports.registerTenant = async (req, res) => {
  try {
    const { tenantName, slug: requestedSlug, adminName, email: requestedEmail, password, mobile } = req.body || {};
    const cleanTenantName = String(tenantName || '').trim();
    const cleanOwnerName = String(adminName || '').trim();
    const email = String(requestedEmail || '').trim().toLowerCase();
    const slug = String(requestedSlug || cleanTenantName).trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    const cleanPassword = String(password || '');

    if (!cleanTenantName || !cleanOwnerName || !email || !cleanPassword || !slug) {
      return res.status(400).json({ success: false, message: 'Please provide company name, owner name, valid email, password, and workspace slug.' });
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res.status(400).json({ success: false, message: 'Please provide a valid work email.' });
    }
    if (cleanPassword.length < 8 || cleanPassword.length > 128) {
      return res.status(400).json({ success: false, message: 'Use a password between 8 and 128 characters.' });
    }
    if (cleanTenantName.length > 160 || cleanOwnerName.length > 120 || slug.length > 80) {
      return res.status(400).json({ success: false, message: 'One or more registration fields are too long.' });
    }

    const [existingTenant, existingUser, existingRequest] = await Promise.all([
      Tenant.exists({ slug }),
      User.exists({ email }),
      OwnerAccountRequest.exists({ status: { $in: ['Pending', 'Processing'] }, $or: [{ slug }, { email }] }),
    ]);
    if (existingTenant) return res.status(409).json({ success: false, message: 'Organization slug is already in use.' });
    if (existingUser) return res.status(409).json({ success: false, message: 'An account already uses this email. Please sign in or use another email.' });
    if (existingRequest) return res.status(409).json({ success: false, message: 'A request for this email or workspace is already awaiting review.' });

    const passwordHash = await bcrypt.hash(cleanPassword, 10);
    const request = await OwnerAccountRequest.create({
      tenantName: cleanTenantName,
      slug,
      ownerName: cleanOwnerName,
      email,
      passwordHash,
      mobile: String(mobile || '').trim(),
      status: 'Pending',
    });

    return res.status(202).json({
      success: true,
      pendingApproval: true,
      message: 'Your owner account request was sent to the platform administrator. You can sign in after it is approved.',
      requestId: request._id,
    });
  } catch (err) {
    if (err && err.code === 11000) return res.status(409).json({ success: false, message: 'A request or organization with this email or workspace is already registered.' });
    res.status(500).json({ success: false, message: err.message });
  }
};

/**
 * User Login
 * POST /api/v1/auth/login
 */
exports.login = async (req, res) => {
  try {
    const { email, password, managerSecretKey, companyId } = req.body;
    const companyMasterKey = String(req.body.companyMasterKey || managerSecretKey || '').trim();

    if (!email || !password) {
      return res.status(400).json({ success: false, message: 'Please provide email and password' });
    }

    // A company key selects the tenant first. Email is only unique inside a tenant,
    // so looking it up globally can select another company's account.
    let tenant = null;
    if (companyId) {
      if (!/^[a-f\d]{24}$/i.test(String(companyId))) {
        return res.status(400).json({ success: false, message: 'Select a valid company.' });
      }
      tenant = await Tenant.findOne({ _id: companyId, status: 'active' }).select('_id masterKey').lean();
      if (!tenant) {
        return res.status(403).json({ success: false, message: 'Selected company is not active.' });
      }
      // Customer portal accounts can select their workspace without exposing
      // the company's staff security key. Staff key validation happens below.
    } else if (companyMasterKey) {
      // Keep compatibility with clients that send the company key without a company ID.
      tenant = await Tenant.findOne({ masterKey: companyMasterKey, status: 'active' }).select('_id masterKey').lean();
    }
    if (companyMasterKey && !tenant) {
      return res.status(403).json({ success: false, message: 'Invalid Company Master / Security Key.' });
    }

    const userQuery = { email: email.toLowerCase(), ...(tenant ? { tenantId: tenant._id } : {}) };
    const user = await User.findOne(userQuery).select('+password');

    if (!user || !(await user.matchPassword(password))) {
      const ownerRequest = await OwnerAccountRequest.findOne({ email: email.toLowerCase(), status: { $in: ['Pending', 'Processing'] } }).select('+passwordHash');
      if (ownerRequest?.passwordHash && await bcrypt.compare(password, ownerRequest.passwordHash)) {
        return res.status(403).json({ success: false, accountStatus: 'Pending', message: 'Your Business Owner account request is awaiting Super Admin approval. You can sign in after it is approved.' });
      }
      return res.status(401).json({ success: false, message: 'Invalid email or password credentials' });
    }

    if (user.role === 'Customer Portal User') {
      return res.status(403).json({ success: false, message: 'Customer Portal accounts are no longer supported.' });
    }

    if (!user.isActive || ['Inactive', 'Suspended'].includes(user.accountStatus)) {
      return res.status(403).json({ success: false, message: 'Your account has been deactivated. Contact Admin.' });
    }
    if (user.accountStatus === 'Pending') {
      return res.status(403).json({ success: false, accountStatus: 'Pending', message: 'Your account is pending Sales Manager approval.' });
    }
    if (user.accountStatus === 'Rejected') {
      return res.status(403).json({ success: false, accountStatus: 'Rejected', message: 'Your account request was rejected by the Sales Manager.' });
    }

    if (user.role !== 'Super Admin') {
      const accountTenant = await Tenant.findById(user.tenantId).select('status').lean();
      if (!accountTenant || accountTenant.status !== 'active') {
        return res.status(403).json({ success: false, message: 'This organization is not active. Contact your platform administrator.' });
      }
    }

    const requiresCompanyKey = !['Owner', 'Business Owner', 'Super Admin'].includes(user.role);
    if (requiresCompanyKey && (!companyMasterKey || !tenant || String(tenant.masterKey || '').trim() !== companyMasterKey)) {
      return res.status(403).json({ success: false, message: 'Company Master Key is required for staff login.' });
    }

    // High performance background non-blocking lastLogin update
    // ab ye logi ke bad ik ik chij 
    User.updateOne({ _id: user._id }, { $set: { lastLogin: new Date() } }).exec();
    if (['Admin', 'Business Admin'].includes(user.role)) {
      PlatformAuditLog.create({ actor: user._id, actorName: user.name, actorEmail: user.email, action: 'team.admin_login', targetType: 'User', targetId: String(user._id), targetLabel: user.email, tenantId: user.tenantId, reason: 'Admin signed in successfully', details: {}, source: 'Authentication' }).catch(() => { });
    }

    const token = signToken(user);

    res.status(200).json({
      success: true,
      token,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        mobile: user.mobile,
        role: user.role,
        tenantId: user.tenantId,
        employeeId: user.employeeId,
        designation: user.designation,
        department: user.department,
        reportingManagerName: user.reportingManagerName,
        availabilityStatus: user.availabilityStatus,
        monthlySalesTarget: user.monthlySalesTarget,
        joiningDate: user.joiningDate,
        permissions: user.permissions || []
      }
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

/**
 * Register Sales Employee (Shared Multi-Tenant SaaS Auth)
 * POST /api/v1/auth/register-sales
 */
exports.registerSalesEmployee = async (req, res) => {
  try {
    const { name, email, password, mobile, designation, department, monthlySalesTarget, role, managerSecretKey, companyMasterKey, companyName, gstin, industry, address } = req.body;
    const isOwnerSignup = role === 'Owner' || role === 'Business Owner';
    const allowedRole = isOwnerSignup
      ? 'Owner'
      : role === 'Sales Manager'
        ? 'Sales Manager'
        : role === 'Admin' || role === 'Business Admin'
          ? 'Admin'
          : 'Sales Executive';

    if (allowedRole === 'Sales Manager' || allowedRole === 'Admin') {
      const expectedKey = process.env.MANAGER_SECRET_KEY || '123456789';
      if (String(managerSecretKey || '').trim() !== expectedKey) {
        return res.status(403).json({ success: false, message: `Invalid ${allowedRole} Security Key.` });
      }
    }

    if (!name || !email || !password) {
      return res.status(400).json({ success: false, message: 'Please provide name, email, and password.' });
    }

    let tenant;
    if (isOwnerSignup) {
      const mKey = String(companyMasterKey || '').trim();
      if (!mKey) {
        return res.status(400).json({ success: false, message: 'Please set a Company Master Key for your organization.' });
      }
      const keyTaken = await Tenant.findOne({ masterKey: mKey }).select('_id').lean();
      if (keyTaken) {
        return res.status(400).json({ success: false, message: 'This Company Master Key is already in use. Choose another key.' });
      }
      const slugBase = String(companyName || name || 'company').toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 24);
      tenant = await Tenant.create({
        name: companyName || `${name} Enterprise`,
        slug: `${slugBase}-${Date.now().toString().slice(-5)}`,
        masterKey: mKey,
        gstin: gstin || '',
        industry: industry || 'Enterprise Services',
        address: address || '',
        officialEmail: email.toLowerCase(),
        officialMobile: mobile || '',
      });
    } else if (companyMasterKey && String(companyMasterKey).trim()) {
      tenant = await Tenant.findOne({ masterKey: String(companyMasterKey).trim(), status: 'active' }).lean();
      if (!tenant) {
        const suspendedTenant = await Tenant.exists({ masterKey: String(companyMasterKey).trim() });
        return res.status(403).json({ success: false, message: suspendedTenant ? 'This organization is suspended. New accounts cannot be created right now.' : 'Invalid Company Master Key. Please check with your Business Owner.' });
      }
    } else {
      tenant = await Tenant.findOne({ status: 'active' }).lean();
      if (!tenant) {
        tenant = await Tenant.create({ name: 'Balaji Enterprise', slug: 'balaji' });
      }
    }

    const existingUser = await User.findOne({ tenantId: tenant._id, email: email.toLowerCase() }).select('_id').lean();
    if (existingUser) {
      return res.status(400).json({ success: false, message: 'An employee account with this email already exists.' });
    }

    const empCode = `EMP-${Date.now().toString().slice(-5)}`;
    const user = await User.create({
      tenantId: tenant._id,
      name,
      email: email.toLowerCase(),
      password,
      mobile: mobile,
      role: allowedRole,
      employeeId: empCode,
      designation: designation || (allowedRole === 'Sales Manager' ? 'Sales Manager' : 'Senior Sales Executive'),
      department: department || 'Enterprise Sales & Revenue',
      availabilityStatus: 'Available',
      monthlySalesTarget: Number(monthlySalesTarget) || (allowedRole === 'Sales Manager' ? 2500000 : 500000),
      accountStatus: allowedRole === 'Sales Manager' || allowedRole === 'Admin' || allowedRole === 'Owner' ? 'Approved' : 'Pending',
      permissions: allowedRole === 'Sales Manager' || allowedRole === 'Admin' || allowedRole === 'Owner' ? ['view', 'create', 'edit', 'export', 'approve', 'assign'] : ['view', 'create', 'edit', 'export']
    });

    if (allowedRole !== 'Sales Manager' && allowedRole !== 'Admin' && allowedRole !== 'Owner') {
      return res.status(201).json({
        success: true,
        pendingApproval: true,
        message: 'Account request submitted! Waiting for Sales Manager approval.',
        user: {
          id: user._id,
          name: user.name,
          email: user.email,
          role: user.role,
          tenantId: user.tenantId,
          employeeId: user.employeeId,
          accountStatus: user.accountStatus
        }
      });
    }

    const token = signToken(user);

    res.status(201).json({
      success: true,
      token,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        mobile: user.mobile,
        role: user.role,
        tenantId: user.tenantId,
        employeeId: user.employeeId,
        designation: user.designation,
        department: user.department,
        reportingManagerName: user.reportingManagerName,
        availabilityStatus: user.availabilityStatus,
        monthlySalesTarget: user.monthlySalesTarget,
        joiningDate: user.joiningDate,
        permissions: user.permissions
      }
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

/**
 * Get Current User Profile
 * GET /api/v1/auth/me
 */
exports.getMe = async (req, res) => {
  try {
    const user = await User.findById(req.user.id).populate('tenantId', 'name slug settings');
    res.status(200).json({ success: true, data: user });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};


/**
 * Live Account Approval Status Check (for pending Sales Executives)
 */
exports.getAccountStatus = async (req, res) => {
  try {
    const email = String(req.query.email || '').toLowerCase().trim();
    if (!email) {
      return res.status(400).json({ success: false, message: 'Email is required' });
    }
    const user = await User.findOne({ email }).select('name email role accountStatus employeeId').lean();
    if (!user) {
      return res.status(404).json({ success: false, message: 'Account not found' });
    }
    return res.status(200).json({ success: true, data: user });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

// Reused by the isolated platform-admin login endpoint.
exports.signToken = signToken;
