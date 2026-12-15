const mongoose = require('mongoose');

const platformOrganizationNoteSchema = new mongoose.Schema({
  tenantId: { type: mongoose.Schema.Types.ObjectId, ref: 'Tenant', required: true, index: true },
  body: { type: String, required: true, trim: true, maxlength: 5000 },
  category: { type: String, enum: ['General', 'Verification', 'Billing', 'Security', 'Support'], default: 'General' },
  reminderAt: { type: Date },
  author: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  authorName: { type: String, required: true, trim: true },
}, { timestamps: true });

platformOrganizationNoteSchema.index({ tenantId: 1, createdAt: -1 });

module.exports = mongoose.model('PlatformOrganizationNote', platformOrganizationNoteSchema);
