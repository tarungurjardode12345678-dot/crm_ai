const mongoose = require('mongoose');

const lineItemSchema = new mongoose.Schema({
  product: { type: String, required: true },
  description: { type: String },
  quantity: { type: Number, required: true, default: 1 },
  unitPrice: { type: Number, required: true, default: 0 },
  discount: { type: Number, default: 0 },
  taxPercent: { type: Number, default: 18 }, // GST rate
  taxAmount: { type: Number, default: 0 },
  subtotal: { type: Number, default: 0 },
  total: { type: Number, default: 0 }
});

const quotationSchema = new mongoose.Schema(
  {
    tenantId: { type: mongoose.Schema.Types.ObjectId, ref: 'Tenant', required: true, index: true },
    quotationNumber: { type: String, required: true }, // QTN-1001
    version: { type: Number, default: 1 },
    title: { type: String, trim: true },
    customerName: { type: String, trim: true },
    customerEmail: { type: String, trim: true, lowercase: true },
    customerPhone: { type: String, trim: true },
    preparedByName: { type: String, default: 'Vikram Mehta (Commercial Director)' },
    customer: { type: mongoose.Schema.Types.ObjectId, ref: 'Customer', required: true, index: true },
    opportunity: { type: mongoose.Schema.Types.ObjectId, ref: 'Opportunity' },
    salesLead: { type: mongoose.Schema.Types.ObjectId, ref: 'SalesLead' },
    salesDeal: { type: mongoose.Schema.Types.ObjectId, ref: 'SalesDeal' },
    quotationDate: { type: Date, default: Date.now },
    validUntil: { type: Date, required: true },
    lineItems: [lineItemSchema],
    subtotal: { type: Number, default: 0 },
    discountTotal: { type: Number, default: 0 },
    taxTotal: { type: Number, default: 0 },
    totalAmount: { type: Number, default: 0 },
    termsAndConditions: { type: String },
    agreementDetails: { type: String, trim: true },
    agreementDocument: { type: String, trim: true },
    deliveryDetails: { type: String },
    deliveryChannel: { type: String, enum: ['email', 'whatsapp'] },
    deliveryPreparedAt: { type: Date },
    deliveryPreparedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    submittedForApprovalAt: { type: Date },
    approvedByName: { type: String },
    approvedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    approvedAt: { type: Date },
    sentToClientAt: { type: Date },
    sentToClientBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    paymentMilestones: [
      {
        milestoneName: String,
        percentage: Number,
        amount: Number,
        dueDate: Date,
        status: { type: String, enum: ['Pending', 'Completed'], default: 'Pending' }
      }
    ],
    status: {
      type: String,
      enum: ['Draft', 'Pending Approval', 'Approved', 'Sent', 'Viewed', 'Accepted', 'Rejected', 'Revision Requested', 'Expired', 'Revised', 'Cancelled'],
      default: 'Draft',
      index: true
    },
    clientSignature: {
      signedByName: String,
      signedByMobile: String,
      signedAt: Date,
      remarks: String
    },
    negotiationHistory: [
      {
        requestedByName: String,
        requestedByMobile: String,
        targetBudget: Number,
        message: String,
        createdAt: { type: Date, default: Date.now }
      }
    ],
    convertedProject: { type: mongoose.Schema.Types.ObjectId, ref: 'Project' },
    convertedInvoice: { type: mongoose.Schema.Types.ObjectId, ref: 'Invoice' },
    rejectionReason: { type: String },
    revisionNotes: { type: String },
    pdfUrl: { type: String },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' }
  },
  { timestamps: true }
);

quotationSchema.index({ tenantId: 1, quotationNumber: 1, version: 1 }, { unique: true });
quotationSchema.index({ tenantId: 1, customer: 1, status: 1 });

module.exports = mongoose.model('Quotation', quotationSchema);
