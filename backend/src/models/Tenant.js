const mongoose = require('mongoose');

const tenantSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    masterKey: { type: String, trim: true, index: true },
    gstin: { type: String, trim: true },
    pan: { type: String, trim: true, uppercase: true },
    legalStructure: { type: String, trim: true },
    registrationNumber: { type: String, trim: true },
    industry: { type: String, trim: true },
    address: { type: String, trim: true },
    city: { type: String, trim: true },
    state: { type: String, trim: true },
    postalCode: { type: String, trim: true },
    country: { type: String, trim: true },
    officialEmail: { type: String, trim: true },
    officialMobile: { type: String, trim: true },
    website: { type: String, trim: true },
    logo: { type: String, default: '' },
    plan: { type: String, enum: ['starter', 'professional', 'enterprise'], default: 'enterprise' },
    status: { type: String, enum: ['active', 'suspended', 'cancelled'], default: 'active' },
    settings: {
      currency: { type: String, default: 'INR' },
      timezone: { type: String, default: 'Asia/Kolkata' },
      leadPrefix: { type: String, default: 'LEAD-' },
      customerPrefix: { type: String, default: 'CUST-' },
      quotationPrefix: { type: String, default: 'QTN-' },
      invoicePrefix: { type: String, default: 'INV-' },
      ticketPrefix: { type: String, default: 'TCK-' }
    }
  },
  { timestamps: true }
);

tenantSchema.index({ status: 1, name: 1 });

module.exports = mongoose.model('Tenant', tenantSchema);
