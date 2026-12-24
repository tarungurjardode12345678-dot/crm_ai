const jwt = require('jsonwebtoken');
const User = require('../models/User');
const Tenant = require('../models/Tenant');

const signToken = (id) => {
  if (!process.env.JWT_SECRET) {
    throw new Error('JWT_SECRET environment variable is not configured.');
  }
  return jwt.sign({ id }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRE || '30d'
  });
};

/**
 * Register Enterprise Tenant & Admin
 * POST /api/v1/auth/register-tenant
 */
exports.registerTenant = async (req, res) => {
  try {
    const { tenantName, slug, adminName, email, password, mobile } = req.body;

    if (!tenantName || !slug || !adminName || !email || !password) {
      return res.status(400).json({
        success: false,
        message: 'Please provide tenantName, slug, adminName, email, and password.'
      });
    }

    const existingTenant = await Tenant.findOne({ slug: slug.toLowerCase() });
    if (existingTenant) {
      return res.status(400).json({ success: false, message: 'Organization slug is already in use.' });
    }

    const tenant = await Tenant.create({
      name: tenantName,
      slug: slug.toLowerCase()
    });

    const user = await User.create({
      tenantId: tenant._id,
      name: adminName,
      email: email.toLowerCase(),
      password,
      mobile,
      role: 'Admin',
      permissions: ['view', 'create', 'edit', 'delete', 'export', 'import', 'assign', 'transfer', 'approve', 'verify', 'archive', 'restore']
    });

    const token = signToken(user._id);

    res.status(201).json({
      success: true,
      token,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        tenantId: user.tenantId
      }
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

/**
 * User Login
 * POST /api/v1/auth/login
 */
exports.login = async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ success: false, message: 'Please provide email and password' });
    }

    const user = await User.findOne({ email: email.toLowerCase() }).select('+password');

    if (!user || !(await user.matchPassword(password))) {
      return res.status(401).json({ success: false, message: 'Invalid email or password credentials' });
    }

    if (user.role === 'Customer Portal User') {
      return res.status(403).json({ success: false, message: 'Customer Portal accounts are no longer supported.' });
    }

    if (!user.isActive) {
      return res.status(403).json({ success: false, message: 'Your account has been deactivated. Contact Admin.' });
    }
    if (user.accountStatus === 'Pending') {
      return res.status(403).json({ success: false, accountStatus: 'Pending', message: 'Your account is pending Sales Manager approval.' });
    }
    if (user.accountStatus === 'Rejected') {
      return res.status(403).json({ success: false, accountStatus: 'Rejected', message: 'Your account request was rejected by the Sales Manager.' });
    }

    // High performance background non-blocking lastLogin update
    User.updateOne({ _id: user._id }, { $set: { lastLogin: new Date() } }).exec();

    const token = signToken(user._id);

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
    const { name, email, password, mobile, designation, department, monthlySalesTarget, role, managerSecretKey } = req.body;
    const allowedRole = role === 'Sales Manager' ? 'Sales Manager' : 'Sales Executive';

    if (allowedRole === 'Sales Manager' && String(managerSecretKey || '').trim() !== (process.env.MANAGER_SECRET_KEY || '123456789')) {
      return res.status(403).json({ success: false, message: 'Invalid Sales Manager Security Key.' });
    }

    if (!name || !email || !password) {
      return res.status(400).json({ success: false, message: 'Please provide name, email, and password.' });
    }

    let tenant = await Tenant.findOne().lean();
    if (!tenant) {
      tenant = await Tenant.create({ name: 'Balaji Enterprise', slug: 'balaji' });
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
      mobile: mobile || '+91 98200 11223',
      role: allowedRole,
      employeeId: empCode,
      designation: designation || (allowedRole === 'Sales Manager' ? 'Sales Manager' : 'Senior Sales Executive'),
      department: department || 'Enterprise Sales & Revenue',
      availabilityStatus: 'Available',
      monthlySalesTarget: Number(monthlySalesTarget) || (allowedRole === 'Sales Manager' ? 2500000 : 500000),
      accountStatus: allowedRole === 'Sales Manager' ? 'Approved' : 'Pending',
      permissions: allowedRole === 'Sales Manager' ? ['view', 'create', 'edit', 'export', 'approve', 'assign'] : ['view', 'create', 'edit', 'export']
    });

    if (allowedRole !== 'Sales Manager') {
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

    const token = signToken(user._id);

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
