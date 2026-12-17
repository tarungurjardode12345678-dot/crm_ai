const jwt = require('jsonwebtoken');
const User = require('../models/User');
const Tenant = require('../models/Tenant');
const Customer = require('../models/Customer');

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
        customerId: userOrId.customerId,
        employeeId: userOrId.employeeId,
      }
      : { id: userOrId };

  return jwt.sign(payload, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRE || '15d',
  });
};

/**
 * Register Enterprise Tenant & Admin
 * POST /api/v1/auth/register-tenant
 * isme new comapny ka admin register karega 
 * Matlab jab koi nayi company tumhara CRM use karna chahegi, toh ye function:
1. Company ki details lega.
2. Check karega ki company pehle se registered toh nahi hai.
3. Company ka Tenant record banayega.
   Us company ka Admin account banayega.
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

    const token = signToken(user);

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
exports.getPortalCompanies = async (req, res) => {
  try {
    const companies = await Tenant.find({ status: 'active' }).select('_id name slug').sort({ name: 1 }).lean();
    return res.status(200).json({ success: true, data: companies });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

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
    let user = null;
    if (!tenant && !companyMasterKey) {
      // Customer portal identities can have a tenant-local CRM profile in more than
      // one company. Resolve the shared email/password identity without asking the
      // customer to choose a workspace at sign-in.
      const portalUsers = await User.find({ email: email.toLowerCase(), role: 'Customer Portal User' })
        .select('+password')
        .populate('customerId')
        .sort({ createdAt: 1 });
      for (const candidate of portalUsers) {
        if (await candidate.matchPassword(password)) {
          user = candidate;
          break;
        }
      }
    }
    if (!user) user = await User.findOne(userQuery).select('+password').populate('customerId');

    // A customer can use one portal identity in multiple companies. A valid
    // company access key plus their existing password links the session to the
    // matching tenant-scoped CRM customer record without crossing tenant data.
    if (!user && tenant) {
      const existingPortalUser = await User.findOne({ email: email.toLowerCase(), role: 'Customer Portal User' }).select('+password');
      const targetCustomer = await Customer.findOne({ tenantId: tenant._id, email: email.toLowerCase() }).lean();
      if (existingPortalUser && existingPortalUser.isActive && existingPortalUser.accountStatus === 'Approved' && targetCustomer && await existingPortalUser.matchPassword(password)) {
        try {
          user = await User.create({
            tenantId: tenant._id,
            name: existingPortalUser.name,
            email: email.toLowerCase(),
            password,
            mobile: targetCustomer.mobile || existingPortalUser.mobile,
            role: 'Customer Portal User',
            customerId: targetCustomer._id,
            permissions: ['view', 'create', 'export'],
            accountStatus: 'Approved',
          });
          await user.populate('customerId');
        } catch (linkError) {
          if (linkError.code !== 11000) throw linkError;
          user = await User.findOne(userQuery).select('+password').populate('customerId');
        }
      }
    }

    if (!user || !(await user.matchPassword(password))) {
      return res.status(401).json({ success: false, message: 'Invalid email or password credentials' });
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

    if (user.role !== 'Super Admin') {
      const accountTenant = await Tenant.findById(user.tenantId).select('status').lean();
      if (!accountTenant || accountTenant.status !== 'active') {
        return res.status(403).json({ success: false, message: 'This organization is not active. Contact your platform administrator.' });
      }
    }

    const requiresCompanyKey = !['Owner', 'Business Owner', 'Super Admin', 'Customer Portal User'].includes(user.role);
    if (requiresCompanyKey && (!companyMasterKey || !tenant || String(tenant.masterKey || '').trim() !== companyMasterKey)) {
      return res.status(403).json({ success: false, message: 'Company Master Key is required for staff login.' });
    }

    // High performance background non-blocking lastLogin update
    // ab ye logi ke bad ik ik chij 
    User.updateOne({ _id: user._id }, { $set: { lastLogin: new Date() } }).exec();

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
        customerId: user.customerId,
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
 * Register Customer Portal User & Profile
 * POST /api/v1/auth/register-customer
 * Customer Portal par customer ka account register karna, uska Customer Profile banana, Login Credentials create karna aur JWT Token generate karna.
 */
exports.registerCustomer = async (req, res) => {
  try {
    const { name, companyName, email, password, mobile, city, address, gstNumber, companyId } = req.body;

    if (!name || !email || !password) {
      return res.status(400).json({ success: false, message: 'Please provide name, email, and password.' });
    }

    const normalizedEmail = email.toLowerCase().trim();
    let tenant;
    if (companyId && !/^[a-f\d]{24}$/i.test(String(companyId))) {
      return res.status(400).json({ success: false, message: 'Select a valid company workspace.' });
    }
    if (companyId) {
      tenant = await Tenant.findOne({ _id: companyId, status: 'active' }).lean();
      if (!tenant) return res.status(403).json({ success: false, message: 'Selected company workspace is not active.' });
    }
    if (!tenant) {
      const matchingCustomerTenants = await Customer.find({ email: normalizedEmail }).select('tenantId').lean();
      const tenantIds = [...new Set(matchingCustomerTenants.map((record) => String(record.tenantId)))];
      tenant = tenantIds.length
        ? await Tenant.findOne({ _id: { $in: tenantIds }, status: 'active' }).sort({ createdAt: 1 }).lean()
        : await Tenant.findOne({ status: 'active' }).sort({ createdAt: 1 }).lean();
      if (!tenant) {
        tenant = await Tenant.create({ name: 'Balaji Enterprise', slug: 'balaji' });
      }
    }

    const existingUser = await User.findOne({ tenantId: tenant._id, email: normalizedEmail }).select('_id').lean();
    if (existingUser) {
      return res.status(400).json({ success: false, message: 'An account with this email already exists in the selected company.' });
    }

    // High performance sequential customer identifier
    const autoId = `CUST-${Date.now().toString().slice(-6)}`;

    // Attach the portal identity to the existing tenant CRM customer record
    // whenever Sales already created one for this email.
    let customer = await Customer.findOne({ tenantId: tenant._id, email: normalizedEmail });
    if (!customer) customer = await Customer.create({
      tenantId: tenant._id,
      customerId: autoId,
      name,
      companyName: companyName || `${name} Corp`,
      email: normalizedEmail,
      mobile: mobile,
      gstNumber: gstNumber || '',
      status: 'Active',
      healthStatus: 'Excellent',
      engagementScore: 95,
      addresses: [
        {
          type: 'Billing',
          completeAddress: address || 'Corporate Headquarters',
          city: city,
          state: 'Maharashtra',
          pincode: (address && address.match(/\b\d{6}\b/)) ? address.match(/\b\d{6}\b/)[0] : '400001',
          country: 'India',
          isDefault: true
        }
      ]
    });

    // Create user login credentials strictly bound to customerId and tenantId
    const user = await User.create({
      tenantId: tenant._id,
      name,
      email: email.toLowerCase(),
      password,
      mobile: mobile,
      role: 'Customer Portal User',
      customerId: customer._id,
      permissions: ['view', 'create', 'export']
    });

    const token = signToken(user);

    res.status(201).json({
      success: true,
      token,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        tenantId: user.tenantId,
        customerId: customer._id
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
      tenant = await Tenant.findOne({ masterKey: String(companyMasterKey).trim() }).lean();
      if (!tenant) {
        return res.status(403).json({ success: false, message: 'Invalid Company Master Key. Please check with your Business Owner.' });
      }
    } else {
      tenant = await Tenant.findOne().lean();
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
      reportingManagerName: allowedRole === 'Sales Manager' ? 'Business Admin / VP Sales' : 'Vikram Mehta (VP Sales)',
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
    const user = await User.findById(req.user.id).populate('tenantId', 'name slug settings').populate('customerId');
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
