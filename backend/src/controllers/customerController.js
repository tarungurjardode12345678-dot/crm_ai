const Customer = require('../models/Customer');
const Opportunity = require('../models/Opportunity');
const Quotation = require('../models/Quotation');
const Invoice = require('../models/Invoice');
const Payment = require('../models/Payment');
const Project = require('../models/Project');
const SupportTicket = require('../models/SupportTicket');
const { Meeting, Task, Activity } = require('../models/CRMOperations');

/**
 * 1. Customer Profile Management & Duplicate Detection (Section 1 & 17.4)
 * Check for duplicate Mobile, Alternate Mobile, Email, GST, or Company Name
 */
exports.createCustomer = async (req, res) => {
  try {
    const tenantId = req.tenantId;
    const {
      name, firstName, lastName, mobile, alternateMobile, email, alternateEmail,
      companyName, gstNumber, panNumber, customerType, businessCategory,
      addresses, description, leadPriority
    } = req.body;

    // Duplicate Detection Logic (Section 17.4)
    const duplicateQuery = {
      tenantId,
      $or: [
        { mobile: mobile ? mobile.trim() : null },
        { email: email ? email.toLowerCase().trim() : null },
        ...(gstNumber ? [{ gstNumber: gstNumber.toUpperCase().trim() }] : []),
        ...(companyName ? [{ companyName: companyName.trim() }] : [])
      ].filter(Boolean)
    };

    const existing = await Customer.findOne(duplicateQuery);
    if (existing) {
      return res.status(409).json({
        success: false,
        isDuplicate: true,
        message: `A customer with this ${existing.mobile === mobile ? 'Mobile' : existing.email === email ? 'Email' : 'Company/GST'} already exists.`,
        existingCustomerId: existing._id,
        existingCustomerCode: existing.customerId,
        existingCustomerName: existing.name
      });
    }

    // Auto-generate customer ID: CUST-XXXXX
    const count = await Customer.countDocuments({ tenantId });
    const customerId = `CUST-${(count + 10001)}`;

    const newCustomer = await Customer.create({
      tenantId,
      customerId,
      name,
      firstName,
      lastName,
      mobile: mobile.trim(),
      alternateMobile,
      email: email.toLowerCase().trim(),
      alternateEmail,
      companyName,
      gstNumber,
      panNumber,
      customerType: customerType || 'Business',
      businessCategory,
      addresses: addresses,
      description,
      leadPriority: leadPriority || 'Medium',
      createdBy: req.user._id,
      assignedEmployee: req.body.assignedEmployee || req.user._id
    });

    // Record initial activity
    await Activity.create({
      tenantId,
      customer: newCustomer._id,
      type: 'StatusChange',
      title: 'Customer Created',
      description: `Customer ${newCustomer.name} (${newCustomer.customerId}) registered by ${req.user.name}.`,
      performedBy: req.user._id
    });

    res.status(201).json({ success: true, data: newCustomer });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

/**
 * Get Customers with Fast Pagination, Search & Multi-field Filtering (Section 1.4 & 17.1)
 * High-concurrency optimized using indexed lean queries
 */
exports.getCustomers = async (req, res) => {
  try {
    const tenantId = req.tenantId;
    const {
      page = 1,
      limit = 20,
      search = '',
      status,
      customerType,
      city,
      state,
      isArchived = 'false',
      sortBy = 'createdAt',
      order = 'desc'
    } = req.query;

    const query = { tenantId, isArchived: isArchived === 'true' };

    // Search by Name, Customer ID, Mobile, Email, Company, GST ab check kar rha hai ki user ne koi search term dala hai ya nahi
    if (search.trim()) {
      const regex = new RegExp(search.trim(), 'i');
      query.$or = [
        { name: regex },
        { customerId: regex },
        { mobile: regex },
        { email: regex },
        { companyName: regex },
        { gstNumber: regex }
      ];
    }

     // Filter by status, customerType, city, state
    if (status) query.status = status;
    if (customerType) query.customerType = customerType;
    if (city) query['addresses.city'] = new RegExp(city, 'i');
    if (state) query['addresses.state'] = new RegExp(state, 'i');

    // Pagination and Sorting sortBy and order are used to sort the results based on the specified field and order (ascending or descending)
   // ye skip aur limit ka use karke pagination kar raha hai, jisse ki user ko ek page me limited results mile
   // ye btata user ko ki kaunsa page dekh raha hai aur kitne total pages hai
   // ye page me kitne results show karne hai ye limit se pata chalta hai
   //ye is type ka result return karega ki user ko kitne results mile aur total kitne results hai aur current page kaunsa hai aur total pages kitne hai
    const skip = (parseInt(page, 10) - 1) * parseInt(limit, 10);
    const sortOrder = order === 'asc' ? 1 : -1;

    const [customers, total] = await Promise.all([
      Customer.find(query)
        .sort({ [sortBy]: sortOrder })
        .skip(skip)
        .limit(parseInt(limit, 10))
        .populate('assignedEmployee', 'name email mobile role')
        .lean(),
      Customer.countDocuments(query)
    ]);

    res.status(200).json({
      success: true,
      count: customers.length,
      total,
      currentPage: parseInt(page, 10),
      totalPages: Math.ceil(total / parseInt(limit, 10)),
      data: customers
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

/**
 * 2. Customer 360° Management (Section 2)
 * One unified aggregate payload representing the complete 360-degree customer view
 */
exports.getCustomer360 = async (req, res) => {
  try {
    const tenantId = req.tenantId;
    const customer = await Customer.findOne({ _id: req.params.id, tenantId })
      .populate('assignedEmployee', 'name email mobile role')
      .populate('createdBy', 'name email');

    if (!customer) {
      return res.status(404).json({ success: false, message: 'Customer not found' });
    }

    // Parallel fetch related data for high-speed response
    const [
      opportunities,
      quotations,
      invoices,
      payments,
      projects,
      tickets,
      meetings,
      tasks,
      activities
    ] = await Promise.all([
      Opportunity.find({ tenantId, customer: customer._id }).sort({ createdAt: -1 }),
      Quotation.find({ tenantId, customer: customer._id }).sort({ createdAt: -1 }),
      Invoice.find({ tenantId, customer: customer._id }).sort({ createdAt: -1 }),
      Payment.find({ tenantId, customer: customer._id }).sort({ createdAt: -1 }),
      Project.find({ tenantId, customer: customer._id }).sort({ createdAt: -1 }),
      SupportTicket.find({ tenantId, customer: customer._id }).sort({ createdAt: -1 }),
      Meeting.find({ tenantId, customer: customer._id }).sort({ date: -1 }),
      Task.find({ tenantId, customer: customer._id }).sort({ dueDate: 1 }),
      Activity.find({ tenantId, customer: customer._id }).sort({ createdAt: -1 }).limit(30)
    ]);

    // Compute 360 metrics
    const totalDeals = opportunities.length;
    const activeProjectsCount = projects.filter(p => p.status === 'In Progress').length;
    const completedProjectsCount = projects.filter(p => p.status === 'Completed').length;
    const totalDealValue = quotations.reduce((acc, q) => acc + (q.totalAmount || 0), 0);
    const acceptedQuotationsCount = quotations.filter(q => q.status === 'Accepted').length;
    const rejectedQuotationsCount = quotations.filter(q => q.status === 'Rejected').length;
    
    const totalCollected = payments.filter(p => p.status === 'Verified' || p.status === 'Paid').reduce((acc, p) => acc + p.amount, 0);
    const totalInvoiced = invoices.reduce((acc, inv) => acc + inv.totalAmount, 0);
    const pendingAmount = Math.max(0, totalInvoiced - totalCollected);
    const overdueInvoices = invoices.filter(inv => inv.status === 'Overdue');
    const overdueAmount = overdueInvoices.reduce((acc, inv) => acc + inv.balanceDue, 0);

    const openTicketsCount = tickets.filter(t => t.status !== 'Resolved' && t.status !== 'Closed').length;

    // Up-to-date calculation for customer document
    customer.totalDealValue = totalDealValue;
    customer.totalAmountCollected = totalCollected;
    customer.pendingAmount = pendingAmount;
    customer.overdueAmount = overdueAmount;
    await customer.save({ validateBeforeSave: false });

    res.status(200).json({
      success: true,
      data: {
        profile: customer,
        metrics360: {
          totalOpportunities: totalDeals,
          activeProjects: activeProjectsCount,
          completedProjects: completedProjectsCount,
          totalQuotations: quotations.length,
          acceptedQuotations: acceptedQuotationsCount,
          rejectedQuotations: rejectedQuotationsCount,
          totalDealValue,
          totalAmountCollected: totalCollected,
          pendingAmount,
          overdueAmount,
          totalMeetings: meetings.length,
          upcomingMeetings: meetings.filter(m => new Date(m.date) >= new Date()).length,
          totalSupportTickets: tickets.length,
          openSupportTickets: openTicketsCount,
          engagementScore: customer.engagementScore,
          healthStatus: customer.healthStatus,
          riskIndicator: customer.riskIndicator
        },
        opportunities,
        quotations,
        invoices,
        payments,
        projects,
        tickets,
        meetings,
        tasks,
        activities
      }
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

/**
 * Update Customer Profile
 * PUT /api/v1/customers/:id
 */
exports.updateCustomer = async (req, res) => {
  try {
    const tenantId = req.tenantId;
    const { tenantId: _ignoredTenant, _id: _ignoredId, createdBy: _ignoredCreator, ...safeBody } = req.body;
    const customer = await Customer.findOneAndUpdate(
      { _id: req.params.id, tenantId },
      { ...safeBody, updatedBy: req.user._id },
      { new: true, runValidators: true }
    );

    if (!customer) {
      return res.status(404).json({ success: false, message: 'Customer not found' });
    }

    res.status(200).json({ success: true, data: customer });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

/**
 * Archive / Restore Customer (Section 1.4)
 */
exports.archiveCustomer = async (req, res) => {
  try {
    const tenantId = req.tenantId;
    const { archive = true } = req.body;
    const customer = await Customer.findOneAndUpdate(
      { _id: req.params.id, tenantId },
      { isArchived: archive, status: archive ? 'Archived' : 'Active' },
      { new: true }
    );
    res.status(200).json({ success: true, message: `Customer ${archive ? 'archived' : 'restored'} successfully`, data: customer });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

/**
 * Add Note to Customer
 * POST /api/v1/customers/:id/notes
 */
exports.addCustomerNote = async (req, res) => {
  try {
    const tenantId = req.tenantId;
    const { text } = req.body;
    const customer = await Customer.findOne({ _id: req.params.id, tenantId });
    if (!customer) return res.status(404).json({ success: false, message: 'Customer not found' });

    customer.notes.push({ text, author: req.user._id });
    await customer.save();

    await Activity.create({
      tenantId,
      customer: customer._id,
      type: 'Note',
      title: 'Note Added',
      description: text,
      performedBy: req.user._id
    });

    res.status(200).json({ success: true, data: customer.notes });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};
