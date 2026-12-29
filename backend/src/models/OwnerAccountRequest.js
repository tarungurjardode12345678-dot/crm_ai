const mongoose = require('mongoose');

const ownerAccountRequestSchema = new mongoose.Schema({
  tenantName: { type: String, required: true, trim: true },
  slug: { type: String, required: true, lowercase: true, trim: true },
  ownerName: { type: String, required: true, trim: true },
  email: { type: String, required: true, lowercase: true, trim: true },
  passwordHash: { type: String, select: false },
  mobile: { type: String, trim: true },
  status: { type: String, enum: ['Pending', 'Processing', 'Approved', 'Rejected'], default: 'Pending' },
  reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  reviewedAt: { type: Date },
  reviewReason: { type: String, trim: true },
  tenantId: { type: mongoose.Schema.Types.ObjectId, ref: 'Tenant' },
}, { timestamps: true });

ownerAccountRequestSchema.index({ slug: 1 }, { unique: true, partialFilterExpression: { status: 'Pending' } });
ownerAccountRequestSchema.index({ email: 1 }, { unique: true, partialFilterExpression: { status: 'Pending' } });
ownerAccountRequestSchema.index({ status: 1, createdAt: -1 });

module.exports = mongoose.model('OwnerAccountRequest', ownerAccountRequestSchema);
