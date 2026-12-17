const mongoose = require('mongoose');

// 1. Customer Follow-Up Model
const followUpSchema = new mongoose.Schema(
  {
    tenantId: { type: mongoose.Schema.Types.ObjectId, ref: 'Tenant', required: true, index: true },
    followUpId: { type: String, required: true },
    employee: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    employeeName: { type: String },
    lead: { type: mongoose.Schema.Types.ObjectId, ref: 'SalesLead' },
    leadCode: { type: String },
    customer: { type: mongoose.Schema.Types.ObjectId, ref: 'Customer' },
    customerName: { type: String, required: true },
    phone: { type: String },
    followUpDate: { type: Date, required: true, index: true },
    followUpTime: { type: String, default: '11:00 AM' },
    followUpType: {
      type: String,
      enum: [
        'Phone Call',
        'WhatsApp',
        'Email',
        'Meeting',
        'Product Demo',
        'Price Discussion',
        'Quotation Discussion',
        'Payment Discussion'
      ],
      default: 'Phone Call'
    },
    isReminder: { type: Boolean, default: false, index: true },
    reminderDays: { type: Number, min: 0, max: 365 },
    reminderMinutes: { type: Number, default: 15 },
    note: { type: String },
    expectedOutcome: { type: String },
    status: {
      type: String,
      enum: ['Upcoming', 'Overdue', 'Completed', 'Missed', 'Rescheduled'],
      default: 'Upcoming',
      index: true
    },
    completionDetails: {
      contacted: Boolean,
      customerResponse: String,
      summary: String,
      interestLevel: String,
      nextAction: String,
      nextFollowUpDate: String,
      updatedLeadStatus: String,
      completedAt: Date
    },
    rescheduleHistory: [
      {
        previousDate: String,
        newDate: String,
        reason: String,
        actorName: String,
        timestamp: { type: Date, default: Date.now }
      }
    ]
  },
  { timestamps: true }
);

followUpSchema.index({ tenantId: 1, employee: 1, status: 1, followUpDate: 1 });
const FollowUp = mongoose.model('FollowUp', followUpSchema);

// 2. Call Management & Call Log Model
const callLogSchema = new mongoose.Schema(
  {
    tenantId: { type: mongoose.Schema.Types.ObjectId, ref: 'Tenant', required: true, index: true },
    callId: { type: String, required: true },
    employee: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    employeeName: { type: String },
    lead: { type: mongoose.Schema.Types.ObjectId, ref: 'SalesLead' },
    leadCode: { type: String },
    customer: { type: mongoose.Schema.Types.ObjectId, ref: 'Customer' },
    customerName: { type: String, required: true },
    phone: { type: String, required: true },
    direction: { type: String, enum: ['Outgoing', 'Incoming'], default: 'Outgoing' },
    durationSeconds: { type: Number, default: 0 },
    callStatus: { type: String, enum: ['Completed', 'Missed', 'Busy', 'Failed'], default: 'Completed' },
    outcome: {
      type: String,
      enum: [
        'Connected',
        'Not Answered',
        'Busy',
        'Call Back Requested',
        'Wrong Number',
        'Not Reachable',
        'Interested',
        'Not Interested'
      ],
      default: 'Connected'
    },
    notes: { type: String },
    recordingUrl: { type: String },
    recordingDataUrl: { type: String },
    recordingMimeType: { type: String },
    recordingDurationSeconds: { type: Number, default: 0 },
    sentToSenior: { type: Boolean, default: false },
    sentToSeniorAt: { type: Date },
    seniorManagerName: { type: String },
    seniorReviewNote: { type: String },
    calledAt: { type: Date, default: Date.now, index: true }
  },
  { timestamps: true }
);

callLogSchema.index({ tenantId: 1, employee: 1, calledAt: -1 });
const CallLog = mongoose.model('CallLog', callLogSchema);

// 3. Unified Omnichannel Conversation / Inbox Model
const salesConversationSchema = new mongoose.Schema(
  {
    tenantId: { type: mongoose.Schema.Types.ObjectId, ref: 'Tenant', required: true, index: true },
    conversationId: { type: String, required: true },
    employee: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    lead: { type: mongoose.Schema.Types.ObjectId, ref: 'SalesLead' },
    leadCode: { type: String },
    customer: { type: mongoose.Schema.Types.ObjectId, ref: 'Customer' },
    customerName: { type: String, required: true },
    companyName: { type: String },
    phone: { type: String },
    email: { type: String },
    platform: {
      type: String,
      enum: [
        'WhatsApp Business',
        'Instagram',
        'Facebook Messenger',
        'LinkedIn',
        'Website Inquiry',
        'Email',
        'Manual Communication Log'
      ],
      default: 'WhatsApp Business',
      index: true
    },
    isRead: { type: Boolean, default: false, index: true },
    unreadCount: { type: Number, default: 1 },
    lastMessageAt: { type: Date, default: Date.now, index: true },
    lastMessagePreview: { type: String },
    messages: [
      {
        senderType: { type: String, enum: ['Customer', 'Employee', 'InternalNote', 'AI'], default: 'Customer' },
        senderName: String,
        text: String,
        templateUsed: String,
        attachmentUrl: String,
        status: { type: String, default: 'Delivered' },
        timestamp: { type: Date, default: Date.now }
      }
    ]
  },
  { timestamps: true }
);

salesConversationSchema.index({ tenantId: 1, employee: 1, isRead: 1, lastMessageAt: -1 });
const SalesConversation = mongoose.model('SalesConversation', salesConversationSchema);

// 4. Employee Notification & Reminder Model
const employeeNotificationSchema = new mongoose.Schema(
  {
    tenantId: { type: mongoose.Schema.Types.ObjectId, ref: 'Tenant', required: true, index: true },
    notifId: { type: String, required: true },
    employee: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    category: {
      type: String,
      enum: ['Lead', 'Follow-up', 'Customer', 'Task & Meeting', 'System'],
      default: 'Lead',
      index: true
    },
    title: { type: String, required: true },
    message: { type: String, required: true },
    relatedType: { type: String },
    relatedId: { type: String },
    isRead: { type: Boolean, default: false, index: true }
  },
  { timestamps: true }
);

employeeNotificationSchema.index({ tenantId: 1, employee: 1, isRead: 1, createdAt: -1 });
const EmployeeNotification = mongoose.model('EmployeeNotification', employeeNotificationSchema);

// 5. Enterprise Product & Service Catalogue
const catalogProductSchema = new mongoose.Schema(
  {
    tenantId: { type: mongoose.Schema.Types.ObjectId, ref: 'Tenant', required: true, index: true },
    sku: { type: String, required: true },
    name: { type: String, required: true, trim: true },
    category: { type: String, default: 'Software & SaaS' },
    description: { type: String },
    unitPrice: { type: Number, required: true, default: 0 },
    taxPercent: { type: Number, default: 18 },
    unit: { type: String, default: 'License / Project' },
    variants: [String],
    documentUrl: { type: String },
    isAvailable: { type: Boolean, default: true, index: true }
  },
  { timestamps: true }
);

catalogProductSchema.index({ tenantId: 1, sku: 1 }, { unique: true });
const CatalogProduct = mongoose.model('CatalogProduct', catalogProductSchema);

module.exports = {
  FollowUp,
  CallLog,
  SalesConversation,
  EmployeeNotification,
  CatalogProduct
};
