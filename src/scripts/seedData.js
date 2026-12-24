require('dotenv').config();
const mongoose = require('mongoose');
const Tenant = require('../models/Tenant');
const User = require('../models/User');
const Customer = require('../models/Customer');
const Quotation = require('../models/Quotation');
const Invoice = require('../models/Invoice');
const Payment = require('../models/Payment');
const Project = require('../models/Project');
const SupportTicket = require('../models/SupportTicket');
const { Meeting, Task, Activity } = require('../models/CRMOperations');
const { CustomerDocument, CustomerContract } = require('../models/CustomerAssets');

async function seed() {
  try {
    console.log('[Seeder] Connecting to MongoDB Atlas...');
    await mongoose.connect(process.env.MONGO_URI, { family: 4 });
    console.log('[Seeder] Connected.');

    let tenant = await Tenant.findOne({ slug: 'balaji-enterprises' });
    if (!tenant) {
      tenant = await Tenant.create({
        name: 'Balaji Sarkar Enterprises',
        slug: 'balaji-enterprises',
        plan: 'enterprise'
      });
    }

    let admin = await User.findOne({ email: 'admin@balaji.com' });
    if (!admin) {
      admin = await User.create({
        tenantId: tenant._id,
        name: 'Super Admin',
        email: 'admin@balaji.com',
        password: 'AdminPassword@123',
        mobile: '9876543210',
        role: 'Admin',
        permissions: ['view', 'create', 'edit', 'delete', 'export', 'import', 'assign', 'transfer', 'approve', 'verify', 'archive', 'restore']
      });
    }

    let customer = await Customer.findOne({ customerId: 'CUST-10001' });
    if (!customer) {
      customer = await Customer.create({
        tenantId: tenant._id,
        customerId: 'CUST-10001',
        name: 'Rajesh Sharma',
        firstName: 'Rajesh',
        lastName: 'Sharma',
        mobile: '9820098200',
        email: 'rajesh@sharmainfotech.com',
        companyName: 'Sharma Infotech Pvt Ltd',
        gstNumber: '27AAAAA0000A1Z5',
        customerType: 'Business',
        businessCategory: 'Information Technology',
        addresses: [
          {
            type: 'Billing',
            country: 'India',
            state: 'Maharashtra',
            city: 'Mumbai',
            area: 'Andheri East',
            completeAddress: 'Unit 402, Lotus Business Park, Veera Desai Road',
            pincode: '400053',
            isDefault: true
          }
        ],
        status: 'VIP',
        engagementScore: 92,
        healthStatus: 'Excellent',
        riskIndicator: 'Low',
        totalDealValue: 450000,
        totalAmountCollected: 300000,
        pendingAmount: 150000,
        assignedEmployee: admin._id,
        createdBy: admin._id
      });
    }

    // Documents
    let doc = await CustomerDocument.findOne({ customer: customer._id });
    if (!doc) {
      await CustomerDocument.create([
        {
          tenantId: tenant._id,
          customer: customer._id,
          documentId: 'DOC-101',
          title: 'Master Service Agreement 2026',
          category: 'Agreements',
          fileUrl: 'https://cdn.enterprise-crm.com/docs/msa_2026.pdf',
          fileSize: '2.4 MB',
          fileType: 'PDF',
          status: 'Verified'
        },
        {
          tenantId: tenant._id,
          customer: customer._id,
          documentId: 'DOC-102',
          title: 'GST Certificate',
          category: 'GST Documents',
          fileUrl: 'https://cdn.enterprise-crm.com/docs/gst_certificate.pdf',
          fileSize: '850 KB',
          fileType: 'PDF',
          status: 'Verified'
        }
      ]);
      console.log('[Seeder] Customer Documents seeded');
    }

    // Contracts
    let contract = await CustomerContract.findOne({ customer: customer._id });
    if (!contract) {
      await CustomerContract.create({
        tenantId: tenant._id,
        customer: customer._id,
        contractNumber: 'CNT-2026-009',
        title: 'Android Mobile App & Cloud Maintenance Contract',
        description: 'Comprehensive 1-year SLA with 99.9% uptime and round-the-clock incident response.',
        startDate: new Date(),
        endDate: new Date(Date.now() + 365 * 86400000),
        contractValue: 250000,
        status: 'Active'
      });
      console.log('[Seeder] Customer Contract seeded');
    }

    // Meetings
    let meeting = await Meeting.findOne({ customer: customer._id });
    if (!meeting) {
      await Meeting.create({
        tenantId: tenant._id,
        meetingId: 'MTG-501',
        title: 'Q4 Product Roadmap & Milestone Review',
        description: 'Discussion on architecture scaling and concurrency test results.',
        customer: customer._id,
        assignedEmployee: admin._id,
        date: new Date(Date.now() + 3 * 86400000),
        startTime: '03:30 PM',
        endTime: '04:30 PM',
        location: 'Google Meet',
        onlineMeetingLink: 'https://meet.google.com/crm-sarkar-demo',
        status: 'Scheduled'
      });
      console.log('[Seeder] Customer Meeting seeded');
    }

    console.log('[Seeder COMPLETED] All assets seeded successfully!');
    await mongoose.disconnect();
    process.exit(0);
  } catch (err) {
    console.error('[Seeder ERROR]', err);
    process.exit(1);
  }
}

seed();
