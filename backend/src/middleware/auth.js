const jwt = require('jsonwebtoken');
const User = require('../models/User');
const Tenant = require('../models/Tenant');

/**
 * Enterprise Auth & Multi-Tenant Isolation Middleware
 * Enforces:
 * 1. Valid JWT Token
 * 2. Active User Status
 * 3. Exact Tenant Context (prevents data leak between companies/users)
 */
const protect = async (req, res, next) => {
  let token;
  if (req.headers.authorization && req.headers.authorization.startsWith('Bearer')) {
    token = req.headers.authorization.split(' ')[1];
  }

  if (!token) {
    return res.status(401).json({
      success: false,
      message: 'Not authorized to access this route. Bearer token missing.'
    });
  }

  try {
    if (!process.env.JWT_SECRET) {
      return res.status(500).json({
        success: false,
        message: 'Server authentication configuration error.'
      });
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const user = await User.findById(decoded.id);

    if (!user || !user.isActive) {
      return res.status(401).json({
        success: false,
        message: 'The user belonging to this token no longer exists or is deactivated.'
      });
    }

    if (user.role !== 'Super Admin') {
      const tenant = await Tenant.findById(user.tenantId).select('status').lean();
      if (!tenant || tenant.status !== 'active') {
        return res.status(403).json({
          success: false,
          message: 'This organization is not active. Contact your platform administrator.'
        });
      }
    }

    // Tenant Isolation
    req.user = user;
    req.tenantId = user.tenantId;
    next();
  } catch (err) {
    return res.status(401).json({
      success: false,
      message: 'Token verification failed or expired. Please login again.'
    });
  }
};

/**
 * Role-Based Access Control Middleware (Section 23)
 * @param  {...string} roles Allowed roles ('Admin', 'Sales Manager', 'Accounts User', etc.)
 */
const authorize = (...roles) => {
  return (req, res, next) => {
    if (!roles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        message: `User role '${req.user.role}' is not authorized to access this resource`
      });
    }
    next();
  };
};

/**
 * Granular Permission Control (Section 23.7)
 * Checks if user has specific action permission ('view', 'create', 'edit', 'delete', 'verify', 'approve')
 */
const checkPermission = (action) => {
  return (req, res, next) => {
    // Admin always has all permissions
    if (req.user.role === 'Admin') return next();

    if (!req.user.permissions || !req.user.permissions.includes(action)) {
      return res.status(403).json({
        success: false,
        message: `Action forbidden: Missing '${action}' permission`
      });
    }
    next();
  };
};

module.exports = { protect, authorize, checkPermission };
