const mongoose = require('mongoose');

const leadNoteSchema = new mongoose.Schema(
  {
    content: { type: String, required: true, trim: true },
    author: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    authorName: { type: String, default: 'Sales Executive' },
    isInternal: { type: Boolean, default: true },
    isPinned: { type: Boolean, default: false },
    attachments: [{ fileName: String, fileUrl: String }],
    updatedAt: { type: Date }
  },
  { timestamps: true }
);

const leadTimelineSchema = new mongoose.Schema({
  type: {
    type: String,
    enum: ['Created', 'Assigned', 'Call', 'WhatsApp', 'Email', 'Reply', 'Meeting', 'FollowUp', 'StatusChange', 'Quotation', 'Converted', 'Note', 'Escalation'],
    default: 'StatusChange'
  },
  title: { type: String, required: true },
  description: { type: String },
  actorName: { type: String },
  createdAt: { type: Date, default: Date.now }
});

const salesLeadSchema = new mongoose.Schema(
  {
    tenantId: { type: mongoose.Schema.Types.ObjectId, ref: 'Tenant', required: true, index: true },
    leadId: { type: String, required: true, trim: true }, // e.g., LD-1001
    customer: { type: mongoose.Schema.Types.ObjectId, ref: 'Customer' },

    // Basic Info
    customerName: { type: String, required: true, trim: true },
    companyName: { type: String, trim: true },
    phone: { type: String, required: true, trim: true },
    alternatePhone: { type: String, trim: true },
    email: { type: String, lowercase: true, trim: true },
    location: { type: String, trim: true },
    country: { type: String, trim: true },
    state: { type: String, trim: true },
    city: { type: String, trim: true },
    address: { type: String, trim: true },
    website: { type: String, trim: true },
    designation: { type: String, trim: true },

    // Source & Campaign Info
    source: {
      type: String,
      enum: [
        'WhatsApp',
        'Instagram',
        'Facebook',
        'LinkedIn',
        'Website',
        'Phone Call',
        'Referral',
        'Manual Entry',
        'Campaign',
        'Other External Integration'
      ],
      default: 'Website',
      index: true
    },
    sourcePlatform: { type: String },
    projectPlatforms: [{ type: String, trim: true }],
    campaignName: { type: String },
    originalInquiryMessage: { type: String },
    inquiryAt: { type: Date, default: Date.now },

    // Requirements & Scoring
    productInterestedIn: { type: String, default: 'Enterprise SaaS Suite' },
    projectName: { type: String, trim: true },
    projectType: { type: String, trim: true },
    requiredFeatures: { type: String, trim: true },
    referenceUrl: { type: String, trim: true },
    budgetCurrency: { type: String, default: 'INR', trim: true },
    estimatedBudget: { type: Number, default: 0 },
    quantity: { type: Number, default: 1 },
    expectedTimeline: { type: String },
    expectedPurchaseDate: { type: Date },
    expectedStartDate: { type: Date },
    expectedCompletionDate: { type: Date },
    businessRequirements: { type: String },
    specialInstructions: { type: String },

    priority: {
      type: String,
      enum: ['Low', 'Medium', 'High', 'Urgent'],
      default: 'Medium',
      index: true
    },
    leadScore: { type: Number, default: 65, min: 0, max: 100 },

    // Distinct Lifecycle Stage vs Outcome Label
    lifecycleStage: {
      type: String,
      enum: [
        'New',
        'Under Review',
        'Assigned',
        'Contacted',
        'Requirement Gathering',
        'Interested',
        'Qualified',
        'Proposal Sent',
        'Negotiation',
        'Won',
        'Lost',
        'On Hold'
      ],
      default: 'Assigned',
      index: true
    },
    statusUpdatedBy: { type: String, trim: true },
    activityOutcome: {
      type: String,
      enum: [
        'None',
        'Follow-up Pending',
        'Not Reachable',
        'No Response',
        'Call Back Requested',
        'Not Interested',
        'Invalid Contact'
      ],
      default: 'None'
    },
    lostReason: { type: String },

    // Assignment Governance (Immutable by employee unless requested)
    assignedManagerId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null, index: true },
    assignedManagerName: { type: String, trim: true },
    assignedAdminId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null, index: true },
    assignedAdminName: { type: String, trim: true },
    assignedTo: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: false, default: null, index: true },
    assignedToName: { type: String },
    assignedByName: { type: String, trim: true },
    assignedAt: { type: Date },
    assignmentNotes: { type: String },
    assignmentHistory: [
      {
        fromEmployee: String,
        toEmployee: String,
        fromManager: String,
        toManager: String,
        fromAdmin: String,
        toAdmin: String,
        fromEmployeeId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
        toEmployeeId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
        fromManagerId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
        toManagerId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
        fromAdminId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
        toAdminId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
        assigneeRole: { type: String, enum: ['admin', 'manager', 'employee', 'unassigned'] },
        assignedBy: String,
        assignedByRole: String,
        note: String,
        timestamp: { type: Date, default: Date.now }
      }
    ],
    reassignmentRequested: { type: Boolean, default: false },
    reassignmentReason: { type: String },

    // SLA, Duplicate, Productivity Flags
    slaDeadlineAt: { type: Date },
    firstContactedAt: { type: Date },
    lastContactedAt: { type: Date },
    nextFollowUpAt: { type: Date, index: true },
    unreadMessagesCount: { type: Number, default: 0 },
    isDuplicateFlagged: { type: Boolean, default: false },
    duplicateOfLeadId: { type: String },
    duplicateReason: { type: String },
    isPinned: { type: Boolean, default: false },
    isArchived: { type: Boolean, default: false, index: true },
    convertedDealId: { type: String },

    attachments: [
      {
        fileName: String,
        fileUrl: String,
        fileType: String,
        uploadedByName: String,
        uploadedAt: { type: Date, default: Date.now }
      }
    ],
    notes: [leadNoteSchema],
    timeline: [leadTimelineSchema]
  },
  { timestamps: true }
);

// High-concurrency multi-tenant indexes (500K-1M+ records scale)
salesLeadSchema.index({ tenantId: 1, leadId: 1 }, { unique: true });
salesLeadSchema.index({ tenantId: 1, assignedTo: 1, lifecycleStage: 1, updatedAt: -1 });
salesLeadSchema.index({ tenantId: 1, assignedTo: 1, nextFollowUpAt: 1 });
salesLeadSchema.index({ tenantId: 1, phone: 1 });
salesLeadSchema.index({ tenantId: 1, email: 1 });

module.exports = mongoose.model('SalesLead', salesLeadSchema);
