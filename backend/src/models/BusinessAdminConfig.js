const mongoose = require('mongoose');

const businessAdminConfigSchema = new mongoose.Schema(
  {
    tenantId: { type: mongoose.Schema.Types.ObjectId, ref: 'Tenant', required: true, unique: true, index: true },
    companyProfile: {
      companyName: { type: String, trim: true },
      officialEmail: { type: String, trim: true, lowercase: true },
      phone: { type: String, trim: true },
      currency: { type: String, trim: true },
      timezone: { type: String, trim: true },
      gstNumber: { type: String, default: '' },
    },
    departments: [
      {
        name: { type: String, required: true },
        code: { type: String, default: 'DEPT' },
        headName: { type: String, default: 'Unassigned' },
        status: { type: String, enum: ['Active', 'Archived'], default: 'Active' },
      },
    ],
    teams: [
      {
        name: { type: String, required: true },
        department: { type: String, default: 'Sales' },
        managerName: { type: String, default: 'Unassigned' },
        capacity: { type: Number, default: 10 },
        status: { type: String, enum: ['Active', 'Archived'], default: 'Active' },
      },
    ],
    branches: [
      {
        name: { type: String, required: true },
        city: { type: String, default: '' },
        managerName: { type: String, default: 'Unassigned' },
        status: { type: String, enum: ['Active', 'Inactive'], default: 'Active' },
      },
    ],
    slaRules: {
      newLeadResponseMins: { type: Number, default: 30 },
      inquiryResponseMins: { type: Number, default: 60 },
      followUpEscalationHours: { type: Number, default: 24 },
      longPendingThresholdHours: { type: Number, default: 120 },
      autoEscalateToManager: { type: Boolean, default: true },
    },
    dashboardAccess: {
      customerPortalEnabled: { type: Boolean, default: true },
      salesExecPortalEnabled: { type: Boolean, default: true },
      salesManagerPortalEnabled: { type: Boolean, default: true },
      selfRegistrationEnabled: { type: Boolean, default: true },
    },
    auditLogs: [
      {
        actorName: String,
        action: String,
        target: String,
        details: String,
        createdAt: { type: Date, default: Date.now },
      },
    ],
  },
  { timestamps: true }
);

module.exports = mongoose.model('BusinessAdminConfig', businessAdminConfigSchema);
