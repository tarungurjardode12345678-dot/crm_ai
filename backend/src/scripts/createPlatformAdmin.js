require('dotenv').config({ path: require('path').join(__dirname, '../../.env') });
const mongoose = require('mongoose');
const connectDB = require('../config/db');
const User = require('../models/User');
const Tenant = require('../models/Tenant');

async function createPlatformAdmin() {
  const { PLATFORM_ADMIN_NAME, PLATFORM_ADMIN_EMAIL, PLATFORM_ADMIN_PASSWORD, PLATFORM_ADMIN_TENANT_ID } = process.env;
  if (!PLATFORM_ADMIN_NAME || !PLATFORM_ADMIN_EMAIL || !PLATFORM_ADMIN_PASSWORD || !PLATFORM_ADMIN_TENANT_ID) {
    throw new Error('Set PLATFORM_ADMIN_NAME, PLATFORM_ADMIN_EMAIL, PLATFORM_ADMIN_PASSWORD, and PLATFORM_ADMIN_TENANT_ID for this one-time command.');
  }
  if (PLATFORM_ADMIN_PASSWORD.length < 14) throw new Error('Use a unique password with at least 14 characters.');
  if (!mongoose.isValidObjectId(PLATFORM_ADMIN_TENANT_ID)) throw new Error('PLATFORM_ADMIN_TENANT_ID must be a valid organization id.');

  await connectDB();
  const email = PLATFORM_ADMIN_EMAIL.trim().toLowerCase();
  if (await User.exists({ role: 'Super Admin' })) throw new Error('A platform Super Admin already exists; only one is allowed.');
  if (await User.exists({ email })) throw new Error('An account with this email already exists. Choose a new email; this script never changes an existing account.');
  const tenant = await Tenant.findById(PLATFORM_ADMIN_TENANT_ID).select('_id').lean();
  if (!tenant) throw new Error('The organization for the required user tenantId was not found.');

  const user = await User.create({ tenantId: tenant._id, name: PLATFORM_ADMIN_NAME.trim(), email, password: PLATFORM_ADMIN_PASSWORD, role: 'Super Admin', isActive: true, accountStatus: 'Approved', permissions: ['view', 'create', 'edit', 'export', 'approve'] });
  console.log(`Created platform administrator ${user.email}. Store the password securely; it is not displayed by this command.`);
}

createPlatformAdmin()
  .catch((error) => { console.error(`[Platform admin setup] ${error.message}`); process.exitCode = 1; })
  .finally(async () => { if (mongoose.connection.readyState) await mongoose.disconnect(); });
