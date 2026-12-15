const mongoose = require('mongoose');

const platformSettingsSchema = new mongoose.Schema({
  key: { type: String, default: 'global', unique: true, immutable: true },
  platformName: { type: String, default: 'CRM Platform', trim: true, maxlength: 100 },
  supportEmail: { type: String, default: '', trim: true, lowercase: true },
  defaultCountry: { type: String, default: 'India', trim: true, maxlength: 80 },
  defaultCurrency: { type: String, default: 'INR', trim: true, uppercase: true, maxlength: 3 },
  locale: { type: String, default: 'en-IN', trim: true, maxlength: 20 },
  updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
}, { timestamps: true });

module.exports = mongoose.model('PlatformSettings', platformSettingsSchema);
