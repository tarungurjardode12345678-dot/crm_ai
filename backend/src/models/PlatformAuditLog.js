const mongoose = require('mongoose');

const platformAuditLogSchema = new mongoose.Schema({
  actor: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  actorName: { type: String, required: true, trim: true },
  actorEmail: { type: String, trim: true, lowercase: true },
  action: { type: String, required: true, trim: true, index: true },
  targetType: { type: String, required: true, trim: true, index: true },
  targetId: { type: String, trim: true },
  targetLabel: { type: String, trim: true },
  tenantId: { type: mongoose.Schema.Types.ObjectId, ref: 'Tenant', index: true },
  reason: { type: String, required: true, trim: true },
  details: { type: mongoose.Schema.Types.Mixed, default: {} },
  source: { type: String, default: 'Platform Admin Console' },
}, { timestamps: true });

platformAuditLogSchema.index({ createdAt: -1, tenantId: 1 });

module.exports = mongoose.model('PlatformAuditLog', platformAuditLogSchema);
