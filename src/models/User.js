const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const userSchema = new mongoose.Schema(
  {
    tenantId: { type: mongoose.Schema.Types.ObjectId, ref: 'Tenant', required: true, index: true },
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, lowercase: true, trim: true },
    password: { type: String, required: true, select: false },
    mobile: { type: String, trim: true },
    role: {
      type: String,
      enum: ['Admin', 'Sales Manager', 'Sales Executive', 'Support Executive', 'Accounts User'],
      default: 'Sales Executive'
    },
    // Granular permissions for 23.7
    permissions: [{
      type: String,
      enum: ['view', 'create', 'edit', 'delete', 'export', 'import', 'assign', 'transfer', 'approve', 'verify', 'archive', 'restore']
    }],
    // Enterprise Employee Fields (Sales, Support, Accounts)
    employeeId: { type: String, trim: true },
    designation: { type: String, default: 'Sales Executive', trim: true },
    department: { type: String, default: 'Enterprise Sales', trim: true },
    joiningDate: { type: Date, default: Date.now },
    reportingManagerName: { type: String, trim: true },
    availabilityStatus: {
      type: String,
      enum: ['Available', 'Busy', 'On Leave', 'Offline'],
      default: 'Available'
    },
    monthlySalesTarget: { type: Number, default: 500000 },
    avatar: { type: String },
    isActive: { type: Boolean, default: true },
    accountStatus: { type: String, enum: ['Pending', 'Approved', 'Rejected'], default: 'Approved' },
    lastLogin: { type: Date },
    activeSessions: [{ device: String, ip: String, tokenHash: String, loggedInAt: Date }]
  },
  { timestamps: true }
);

// Compound index for multi-tenant isolation
userSchema.index({ tenantId: 1, email: 1 }, { unique: true });
userSchema.index({ tenantId: 1, role: 1, isActive: 1 });

userSchema.pre('save', async function (next) {
  if (!this.isModified('password')) return next();
  const salt = await bcrypt.genSalt(10);
  this.password = await bcrypt.hash(this.password, salt);
  next();
});

userSchema.methods.matchPassword = async function (enteredPassword) {
  return await bcrypt.compare(enteredPassword, this.password);
};

module.exports = mongoose.model('User', userSchema);
