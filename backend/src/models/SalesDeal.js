const mongoose = require('mongoose');

const dealPaymentSchema = new mongoose.Schema({
  amount: { type: Number, required: true, min: 0.01 },
  recordedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  recordedByName: { type: String, trim: true },
  recordedAt: { type: Date, default: Date.now },
  paymentMode: { type: String, trim: true },
  transactionId: { type: String, trim: true },
  paymentProof: { type: String, trim: true },
  status: { type: String, enum: ['Completed'], default: 'Completed' },
}, { _id: true });

const salesDealSchema = new mongoose.Schema(
  {
    tenantId: { type: mongoose.Schema.Types.ObjectId, ref: 'Tenant', required: true, index: true },
    dealId: { type: String, required: true, trim: true }, // DEAL-3001
    dealName: { type: String, required: true, trim: true },
    customer: { type: mongoose.Schema.Types.ObjectId, ref: 'Customer', index: true },
    customerName: { type: String, required: true },
    companyName: { type: String },
    linkedLead: { type: mongoose.Schema.Types.ObjectId, ref: 'SalesLead' },
    linkedLeadCode: { type: String },
    productService: { type: String, required: true },
    dealValue: { type: Number, required: true, default: 0 },
    paidAmount: { type: Number, default: 0, min: 0 },
    paymentHistory: { type: [dealPaymentSchema], default: [] },
    probability: { type: Number, default: 25, min: 0, max: 100 },
    stage: {
      type: String,
      enum: [
        'New Opportunity',
        'Qualification',
        'Requirement Analysis',
        'Proposal',
        'Negotiation',
        'Verbal Confirmation',
        'Won',
        'Lost'
      ],
      default: 'New Opportunity',
      index: true
    },
    expectedClosingDate: { type: Date },
    nextAction: { type: String },
    linkedQuotation: { type: mongoose.Schema.Types.ObjectId, ref: 'Quotation' },
    linkedQuotationNumber: { type: String },
    lostReason: { type: String },
    owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    ownerName: { type: String },
    wonAt: { type: Date },
    lostAt: { type: Date },
    valueHistory: [
      {
        previousValue: Number,
        newValue: Number,
        updatedBy: String,
        timestamp: { type: Date, default: Date.now }
      }
    ],
    stageHistory: [
      {
        fromStage: String,
        toStage: String,
        actorName: String,
        note: String,
        timestamp: { type: Date, default: Date.now }
      }
    ],
    notes: [
      {
        content: String,
        authorName: String,
        createdAt: { type: Date, default: Date.now }
      }
    ]
  },
  { timestamps: true }
);

salesDealSchema.index({ tenantId: 1, dealId: 1 }, { unique: true });
salesDealSchema.index({ tenantId: 1, owner: 1, stage: 1, updatedAt: -1 });

module.exports = mongoose.model('SalesDeal', salesDealSchema);
