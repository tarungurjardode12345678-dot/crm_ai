const mongoose = require('mongoose');

// Section 9: Customer Documents (Enterprise DMS Vault)
const documentSchema = new mongoose.Schema(
  {
    tenantId: { type: mongoose.Schema.Types.ObjectId, ref: 'Tenant', required: true, index: true },
    customer: { type: mongoose.Schema.Types.ObjectId, ref: 'Customer', required: true, index: true },
    documentId: { type: String, required: true },
    title: { type: String, required: true, trim: true },
    description: { type: String },
    category: {
      type: String,
      enum: [
        'Customer Profile Documents',
        'Identity Documents',
        'Business Registration Documents',
        'GST Documents',
        'Agreements',
        'Signed Contracts',
        'Project Documents',
        'Quotations',
        'Invoices',
        'Payment Receipts',
        'Product / Service Documents',
        'Support Attachments',
        'Other Documents'
      ],
      default: 'Project Documents'
    },
    project: { type: mongoose.Schema.Types.ObjectId, ref: 'Project' },
    projectCode: { type: String },
    projectName: { type: String },
    fileName: { type: String },
    fileUrl: { type: String, required: true },
    fileSize: { type: String, default: '1.2 MB' },
    fileType: { type: String, default: 'PDF' },
    version: { type: String, default: 'v1.0' },
    isConfidential: { type: Boolean, default: true },
    uploadedByName: { type: String },
    uploadedByMobile: { type: String },
    reviewedByName: { type: String },
    reviewRemarks: { type: String },
    rejectionReason: { type: String },
    reviewedAt: { type: Date },
    versionHistory: [
      {
        version: { type: String },
        fileUrl: { type: String },
        fileSize: { type: String },
        updatedByName: { type: String },
        notes: { type: String },
        uploadedAt: { type: Date, default: Date.now }
      }
    ],
    status: {
      type: String,
      enum: ['Uploaded', 'Pending Verification', 'Verified', 'Rejected', 'Expired', 'Archived'],
      default: 'Pending Verification',
      index: true
    },
    expiryDate: { type: Date },
    uploadedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' }
  },
  { timestamps: true }
);

documentSchema.index({ tenantId: 1, customer: 1, category: 1 });
const CustomerDocument = mongoose.model('CustomerDocument', documentSchema);

// Section 19: Contracts & Agreements (Enterprise CLM)
const contractSchema = new mongoose.Schema(
  {
    tenantId: { type: mongoose.Schema.Types.ObjectId, ref: 'Tenant', required: true, index: true },
    customer: { type: mongoose.Schema.Types.ObjectId, ref: 'Customer', required: true, index: true },
    contractNumber: { type: String, required: true },
    contractType: {
      type: String,
      enum: [
        'MSA (Master Service Agreement)',
        'NDA (Non-Disclosure Agreement)',
        'SOW (Statement of Work)',
        'SLA (Service Level Agreement)',
        'DPA (Data Processing Addendum)',
        'AMC / Retainer'
      ],
      default: 'MSA (Master Service Agreement)'
    },
    title: { type: String, required: true },
    description: { type: String },
    project: { type: mongoose.Schema.Types.ObjectId, ref: 'Project' },
    projectCode: { type: String },
    projectName: { type: String },
    startDate: { type: Date, required: true },
    endDate: { type: Date, required: true },
    contractValue: { type: Number, required: true, default: 0 },
    autoRenew: { type: Boolean, default: false },
    slaTerms: {
      uptimeGuarantee: { type: String, default: '99.9% Enterprise SLA' },
      responseTimeP1: { type: String, default: '15 Minutes Critical SLA' },
      supportWindow: { type: String, default: '24x7 Priority Desk' },
      jurisdiction: { type: String, default: 'Indore / Mumbai, India' }
    },
    clauses: [
      {
        heading: { type: String },
        summary: { type: String }
      }
    ],
    vendorSignatory: {
      name: { type: String, default: 'Vikram Mehta' },
      designation: { type: String, default: 'Account Director' },
      signedAt: { type: Date, default: Date.now }
    },
    clientSignature: {
      signedByName: { type: String },
      signedByDesignation: { type: String },
      signedByMobile: { type: String },
      signedAt: { type: Date },
      remarks: { type: String }
    },
    amendmentHistory: [
      {
        actor: { type: String },
        action: { type: String },
        note: { type: String },
        timestamp: { type: Date, default: Date.now }
      }
    ],
    renewalHistory: [
      {
        actor: { type: String },
        previousEndDate: { type: String },
        newEndDate: { type: String },
        renewedValue: { type: Number },
        timestamp: { type: Date, default: Date.now }
      }
    ],
    status: {
      type: String,
      enum: [
        'Draft',
        'Pending Approval',
        'Sent for Signature',
        'Amendment Requested',
        'Active',
        'Expiring',
        'Expired',
        'Renewed',
        'Cancelled'
      ],
      default: 'Sent for Signature',
      index: true
    },
    documentUrl: { type: String }
  },
  { timestamps: true }
);

contractSchema.index({ tenantId: 1, customer: 1, status: 1 });
const CustomerContract = mongoose.model('CustomerContract', contractSchema);

module.exports = { CustomerDocument, CustomerContract };
