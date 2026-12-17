const mongoose = require('mongoose');

const ticketReplySchema = new mongoose.Schema({
  sender: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  senderRole: { type: String, enum: ['Customer', 'Support Executive', 'Admin', 'AI'], default: 'Support Executive' },
  senderName: { type: String, trim: true },
  senderMobile: { type: String, trim: true },
  senderEmail: { type: String, lowercase: true, trim: true },
  message: { type: String, required: true },
  attachments: [{ fileName: String, fileUrl: String }],
  isInternalNote: { type: Boolean, default: false },
  createdAt: { type: Date, default: Date.now }
});

const supportTicketSchema = new mongoose.Schema(
  {
    tenantId: { type: mongoose.Schema.Types.ObjectId, ref: 'Tenant', required: true, index: true },
    ticketId: { type: String, required: true }, // TCK-9001
    customer: { type: mongoose.Schema.Types.ObjectId, ref: 'Customer', required: true, index: true },
    raisedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    raisedByName: { type: String, trim: true },
    raisedByMobile: { type: String, trim: true },
    raisedByEmail: { type: String, lowercase: true, trim: true },
    project: { type: mongoose.Schema.Types.ObjectId, ref: 'Project' },
    projectCode: { type: String, trim: true },
    projectName: { type: String, trim: true },
    relatedEnquiryRef: { type: String, trim: true },
    relatedEnquiryTitle: { type: String, trim: true },
    title: { type: String, required: true, trim: true },
    description: { type: String, required: true },
    category: {
      type: String,
      enum: ['Technical', 'Billing', 'Account', 'Feature Request', 'Bug', 'General Enquiry'],
      default: 'General Enquiry'
    },
    priority: {
      type: String,
      enum: ['Critical', 'High', 'Medium', 'Low'],
      default: 'Medium'
    },
    assignedTo: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    status: {
      type: String,
      enum: ['Open', 'Assigned', 'In Progress', 'Waiting for Customer', 'Waiting for Internal Team', 'Escalated', 'Resolved', 'Closed', 'Reopened'],
      default: 'Open',
      index: true
    },
    replies: [ticketReplySchema],
    firstResponseAt: { type: Date },
    resolutionDate: { type: Date },
    resolutionSummary: { type: String },
    customerRating: { type: Number, min: 1, max: 5 },
    customerFeedback: { type: String }
  },
  { timestamps: true }
);

supportTicketSchema.index({ tenantId: 1, ticketId: 1 }, { unique: true });
supportTicketSchema.index({ tenantId: 1, customer: 1, status: 1 });
supportTicketSchema.index({ tenantId: 1, priority: 1 });

module.exports = mongoose.model('SupportTicket', supportTicketSchema);
