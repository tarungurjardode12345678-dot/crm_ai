const Opportunity = require('../models/Opportunity');
const Quotation = require('../models/Quotation');
const Invoice = require('../models/Invoice');
const Payment = require('../models/Payment');
const Project = require('../models/Project');
const SupportTicket = require('../models/SupportTicket');
const { Meeting, Task, Activity } = require('../models/CRMOperations');
const Customer = require('../models/Customer');
const SalesLead = require('../models/SalesLead');
const User = require('../models/User');
const { CustomerDocument, CustomerContract } = require('../models/CustomerAssets');
const { EmployeeNotification } = require('../models/SalesWorkspaceAssets');

/**
 * 3. Opportunity & Lead Operations (Section 3)
 * Opportunity ka matlab hai kisi customer se business deal milne ka chance (Sales Deal).  
   Yaani koi customer tumhari company ka product ya service kharidne mein interested hai, toh uske saath hone wali possible deal ko Opportunity kehte hain
 */

//Bas bhai, tumhare CRM example mein ?. ka matlab hai: pehle check karo req.user exist karta hai ya nahi; karta hai toh uski property nikalo, nahi karta toh error mat do.
exports.createOpportunity = async (req, res) => {
  try {
    const tenantId = req.tenantId;
    const { customerId, title, productInterestedIn, budget, priority, stage, expectedTimeline } = req.body;
    const count = await Opportunity.countDocuments({ tenantId });
    const opportunity = await Opportunity.create({
      tenantId,
      opportunityId: `OPP-${count + 2001}`,
      customer: customerId || undefined,
      title,
      productInterestedIn,
      budget: budget || 0,
      priority: priority || 'Medium',
      stage: stage || 'New Lead',
      expectedTimeline,
      assignedTo: req.user._id
    });
    await Activity.create({
      tenantId,
      customer: customerId || undefined,
      type: 'StatusChange',
      title: 'New Opportunity Created',
      description: `${title} (${productInterestedIn}) created by ${req.user.name}.`,
      performedBy: req.user._id
    });
    res.status(201).json({ success: true, data: opportunity });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// ab Opportunity ki stage update karna, yani deal abhi kis condition mein hai — New, Negotiation, Won ya Lost.
exports.updateOpportunityStage = async (req, res) => {
  try {
    const tenantId = req.tenantId;
    const { stage, dealValue, lostReason } = req.body;
    const updateData = { stage };

    if (stage === 'Won') {
      updateData.isWon = true;
      updateData.wonAt = new Date();
      if (dealValue) updateData.dealValue = dealValue;
    } else if (stage === 'Lost') {
      updateData.isLost = true;
      updateData.lostAt = new Date();
      if (lostReason) updateData.lostReason = lostReason;
    }

    const opportunity = await Opportunity.findOneAndUpdate(
      { _id: req.params.id, tenantId },
      updateData,
      { new: true }
    );

    if (!opportunity) return res.status(404).json({ success: false, message: 'Opportunity not found' });

    res.status(200).json({ success: true, data: opportunity });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

/**
 * 6. Quotation Operations (Section 6)
 * 
 */
exports.createQuotation = async (req, res) => {
  try {
    const tenantId = req.tenantId;
    const {
      customerId,
      opportunityId,
      title,
      preparedByName,
      validDays = 15,
      lineItems = [],
      paymentMilestones = [],
      termsAndConditions,
      status = 'Draft',
      submitForApproval = false
    } = req.body;

    let finalStatus = status;
    if (submitForApproval === true) {
      finalStatus = 'Pending Approval';
    }

    let targetCustomerId = customerId;

    if (!targetCustomerId || !require('mongoose').Types.ObjectId.isValid(targetCustomerId)) {
      const customerRecord = await Customer.findOne({
        tenantId,
        $or: [
          ...(req.user?.email ? [{ email: req.user.email.toLowerCase() }] : []),
          ...(targetCustomerId ? [{ customerId: targetCustomerId }] : [])
        ]
      }).lean();
      if (customerRecord) {
        targetCustomerId = customerRecord._id;
      }
    }

    if (!targetCustomerId) {
      return res.status(400).json({ success: false, message: 'Customer could not be resolved for quotation.' });
    }

    const count = await Quotation.countDocuments({ tenantId });
    const quotationNumber = `QTN-${count + 1001}`;

    const validUntil = new Date();
    validUntil.setDate(validUntil.getDate() + (Number(validDays) || 15));
    //Quotation ki pricing calculate karna
    let subtotal = 0;
    let discountTotal = 0;
    let taxTotal = 0;
    const processedItems = (lineItems || []).map((item) => {
      const qty = Number(item.quantity) || 1;
      const unitPrice = Number(item.unitPrice) || 0;
      const disc = Number(item.discount) || 0;
      const taxPct = item.taxPercent !== undefined ? Number(item.taxPercent) : 18;
      const lineSubtotal = Math.max(0, qty * unitPrice - disc);
      const tax = Math.round((lineSubtotal * taxPct) / 100);
      const total = lineSubtotal + tax;
      subtotal += lineSubtotal;
      discountTotal += disc;
      taxTotal += tax;
      return {
        product: item.product || 'Enterprise Software Deliverable',
        description: item.description || '',
        quantity: qty,
        unitPrice,
        discount: disc,
        taxPercent: taxPct,
        subtotal: lineSubtotal,
        taxAmount: tax,
        total
      };
    });

    // Quotation ki payment installments (Payment Milestones) banana 
    // Milestones ka matlab hai payment ke alag-alag stages

    const totalAmount = subtotal + taxTotal;
    // Check karta hai ki paymentMilestones ek array hai ya nahi.
    // Agar array hai to usme se paymentMilestones nikale jata hai
    const normalizedMilestones = Array.isArray(paymentMilestones) && paymentMilestones.length > 0
      ? paymentMilestones.map((m) => ({
        milestoneName: m.milestoneName || 'Sprint Milestone',
        percentage: Number(m.percentage) || 0,
        amount: m.amount !== undefined ? Number(m.amount) : Math.round((totalAmount * (Number(m.percentage) || 0)) / 100),
        ...(m.dueDate ? { dueDate: m.dueDate } : {}),
        status: 'Pending'
      }))
      : [
        { milestoneName: 'Kickoff & Architecture Advance (40%)', percentage: 40, amount: Math.round(totalAmount * 0.4), status: 'Pending' },
        { milestoneName: 'Staging & UAT Delivery (40%)', percentage: 40, amount: Math.round(totalAmount * 0.4), status: 'Pending' },
        { milestoneName: 'Production Go-Live Handover (20%)', percentage: 20, amount: totalAmount - Math.round(totalAmount * 0.4) * 2, status: 'Pending' }
      ];

    const quotation = await Quotation.create({
      tenantId,
      quotationNumber,
      title: (title || processedItems[0]?.product || 'Enterprise Commercial Proposal').trim(),
      preparedByName: preparedByName || 'Vikram Mehta (Commercial Director)',
      customer: targetCustomerId,
      opportunity: opportunityId,
      validUntil,
      lineItems: processedItems,
      subtotal,
      discountTotal,
      taxTotal,
      totalAmount,
      paymentMilestones: normalizedMilestones,
      status,
      termsAndConditions: termsAndConditions || 'Payment milestones as per schedule. GST 18% included. Proposal valid for 15 days.',
      createdBy: req.user._id
    });

    await Activity.create({
      tenantId,
      customer: targetCustomerId,
      type: 'Quotation',
      title: 'Quotation Created',
      description: `Quotation ${quotationNumber} (${quotation.title}) worth ₹${totalAmount.toLocaleString('en-IN')} prepared.`,
      performedBy: req.user._id
    });

    res.status(201).json({ success: true, data: quotation });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// updateQuotation status like reject 
exports.updateQuotationStatus = async (req, res) => {
  try {
    const tenantId = req.tenantId;
    const { status, rejectionReason } = req.body;
    const quotation = await Quotation.findOneAndUpdate(
      { _id: req.params.id, tenantId },
      { status, rejectionReason },
      { new: true }
    );
    res.status(200).json({ success: true, data: quotation });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

/**
 * 7. Payment Operations (Section 7)
 * Strictly authorized: Only Accounts User or Admin can verify payments
 */
exports.recordPayment = async (req, res) => {
  try {
    const tenantId = req.tenantId;
    const { customerId, invoiceId, amount, paymentMode, transactionId, referenceNumber, paymentProof } = req.body;

    const count = await Payment.countDocuments({ tenantId });
    const receiptNumber = `REC-${(count + 8001)}`;

    const payment = await Payment.create({
      tenantId,
      receiptNumber,
      customer: customerId,
      invoice: invoiceId,
      amount: parseFloat(amount),
      paymentMode: paymentMode || 'UPI',
      transactionId,
      referenceNumber,
      paymentProof,
      status: 'Pending',
      recordedBy: req.user._id
    });

    await Activity.create({
      tenantId,
      customer: customerId,
      type: 'Payment',
      title: 'Payment Recorded',
      description: `Payment of ₹${amount} received via ${paymentMode}. Awaiting verification.`,
      performedBy: req.user._id
    });

    res.status(201).json({ success: true, data: payment });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};
// isme change krna hai and jo reject hoga payment usme pending payment ko reduce nahi krna hai matalb pending amount me se minus nhi krna hai 

exports.verifyPayment = async (req, res) => {
  try {
    const tenantId = req.tenantId;
    // Section 7.3 Rule: Payment verification strictly only by Accounts User or Admin
    if (!['Admin', 'Accounts User'].includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        message: 'Security Restriction: Only Accounts User or Admin can verify payments.'
      });
    }
    // isme ye ho rha hai ki status ko finalStatus se change krne ke baad
    const { status = 'Verified', verificationNotes } = req.body;
    const payment = await Payment.findOneAndUpdate(
      { _id: req.params.id, tenantId },
      {
        status: finalStatus,
        isVerified: status === 'Verified',
        verifiedBy: req.user._id,
        verifiedAt: new Date(),
        verificationNotes
      },
      { new: true }
    );

    if (!payment) return res.status(404).json({ success: false, message: 'Payment record not found' });

    // Update corresponding Customer collected amount
    if (status === 'Verified') {
      await Customer.findByIdAndUpdate(payment.customer, {
        $inc: { totalAmountCollected: payment.amount, pendingAmount: -payment.amount }
      });
    }

    res.status(200).json({ success: true, message: 'Payment verified successfully', data: payment });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

/**
 * 8. Project & Deliverable Sprint Operations (Section 8)
 */
exports.createProject = async (req, res) => {
  try {
    const tenantId = req.tenantId;
    const {
      customerId,
      name,
      description,
      budget,
      expectedCompletionDate,
      priority,
      status,
      deliveryLeadName,
      currentSprint,
      stagingUrl,
      repositoryOrDocsUrl,
      milestones = []
    } = req.body;

    if (!name || !name.trim()) {
      return res.status(400).json({ success: false, message: 'Project / Deliverable name is required.' });
    }

    let targetCustomerId = customerId;

    if (!targetCustomerId || !require('mongoose').Types.ObjectId.isValid(targetCustomerId)) {
      const customerRecord = await Customer.findOne({
        tenantId,
        $or: [
          ...(req.user?.email ? [{ email: req.user.email.toLowerCase() }] : []),
          ...(targetCustomerId ? [{ customerId: targetCustomerId }] : [])
        ]
      }).lean();
      if (customerRecord) {
        targetCustomerId = customerRecord._id;
      }
    }

    if (!targetCustomerId) {
      return res.status(400).json({ success: false, message: 'Customer could not be resolved for this project.' });
    }

    const allowedMilestoneStatuses = ['Pending', 'In Progress', 'Ready for Review', 'Changes Requested', 'Completed'];
    const normalizedMilestones = Array.isArray(milestones)
      ? milestones.filter(m => m && (m.title || m.name)).map((m, idx) => ({
        title: (m.title || m.name).trim(),
        sprintTag: m.sprintTag || `Sprint ${idx + 1}`,
        description: m.description || '',
        deliverableUrl: m.deliverableUrl || '',
        releaseNotes: m.releaseNotes || '',
        ...(m.dueDate ? { dueDate: m.dueDate } : {}),
        status: allowedMilestoneStatuses.includes(m.status) ? m.status : 'Pending',
        ...(m.status === 'Completed' ? { completedAt: new Date() } : {})
      }))
      : [];

    const completedMs = normalizedMilestones.filter(m => m.status === 'Completed').length;
    const computedProgress = normalizedMilestones.length > 0
      ? Math.round((completedMs / normalizedMilestones.length) * 100)
      : (status === 'Completed' ? 100 : 15);

    const count = await Project.countDocuments({ tenantId });
    const projectId = `PRJ-${count + 3001}`;

    const project = await Project.create({
      tenantId,
      projectId,
      customer: targetCustomerId,
      name: name.trim(),
      description: description || '',
      deliveryLeadName: deliveryLeadName || 'Vikram Mehta (Delivery Lead)',
      currentSprint: currentSprint || 'Sprint 1 • Architecture & Setup',
      stagingUrl: stagingUrl || '',
      repositoryOrDocsUrl: repositoryOrDocsUrl || '',
      budget: Number(budget) || 0,
      projectValue: Number(budget) || 0,
      ...(expectedCompletionDate ? { expectedCompletionDate } : {}),
      priority: priority || 'Medium',
      status: status || 'In Progress',
      progress: computedProgress,
      milestones: normalizedMilestones,
      projectManager: req.user._id
    });

    await Activity.create({
      tenantId,
      customer: targetCustomerId,
      type: 'StatusChange',
      title: 'Deliverable Sprint Created',
      description: `Project ${projectId}: ${project.name} added with ${normalizedMilestones.length} milestone(s).`,
      performedBy: req.user._id
    });

    res.status(201).json({ success: true, data: project });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

exports.updateProject = async (req, res) => {
  try {
    const tenantId = req.tenantId;
    const idParam = req.params.id;
    const isObjectId = require('mongoose').Types.ObjectId.isValid(idParam);

    const query = {
      tenantId,
      $or: [
        ...(isObjectId ? [{ _id: idParam }] : []),
        { projectId: idParam }
      ]
    };

    const {
      name,
      description,
      budget,
      expectedCompletionDate,
      priority,
      status,
      progress,
      deliveryLeadName,
      currentSprint,
      stagingUrl,
      repositoryOrDocsUrl,
      milestones
    } = req.body;

    const updateFields = {};
    if (name !== undefined) updateFields.name = String(name).trim();
    if (description !== undefined) updateFields.description = description;
    if (deliveryLeadName !== undefined) updateFields.deliveryLeadName = deliveryLeadName;
    if (currentSprint !== undefined) updateFields.currentSprint = currentSprint;
    if (stagingUrl !== undefined) updateFields.stagingUrl = stagingUrl;
    if (repositoryOrDocsUrl !== undefined) updateFields.repositoryOrDocsUrl = repositoryOrDocsUrl;
    if (budget !== undefined) {
      updateFields.budget = Number(budget) || 0;
      updateFields.projectValue = Number(budget) || 0;
    }
    if (expectedCompletionDate !== undefined) {
      updateFields.expectedCompletionDate = expectedCompletionDate || null;
    }
    if (priority !== undefined) updateFields.priority = priority;
    if (status !== undefined) {
      updateFields.status = status;
      if (status === 'Completed') {
        updateFields.actualCompletionDate = new Date();
      }
    }

    if (Array.isArray(milestones)) {
      const allowedStatuses = ['Pending', 'In Progress', 'Ready for Review', 'Changes Requested', 'Completed'];
      const normalizedMilestones = milestones
        .filter(m => m && (m.title || m.name))
        .map((m, idx) => ({
          ...(m._id && require('mongoose').Types.ObjectId.isValid(m._id) ? { _id: m._id } : {}),
          title: (m.title || m.name).trim(),
          sprintTag: m.sprintTag || `Sprint ${idx + 1}`,
          description: m.description || '',
          deliverableUrl: m.deliverableUrl || '',
          releaseNotes: m.releaseNotes || '',
          ...(m.dueDate ? { dueDate: m.dueDate } : {}),
          status: allowedStatuses.includes(m.status) ? m.status : 'Pending',
          ...(m.clientReview ? { clientReview: m.clientReview } : {}),
          ...(m.status === 'Completed' ? { completedAt: m.completedAt || new Date() } : {})
        }));
      updateFields.milestones = normalizedMilestones;

      if (progress === undefined && normalizedMilestones.length > 0) {
        const doneCount = normalizedMilestones.filter(m => m.status === 'Completed').length;
        updateFields.progress = Math.round((doneCount / normalizedMilestones.length) * 100);
      }
    }

    if (progress !== undefined) {
      updateFields.progress = Math.max(0, Math.min(100, Number(progress) || 0));
    }

    const project = await Project.findOneAndUpdate(query, updateFields, { new: true, runValidators: true });
    if (!project) {
      return res.status(404).json({ success: false, message: 'Project / Deliverable not found.' });
    }

    res.status(200).json({ success: true, message: 'Project updated successfully', data: project });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

exports.approveProject = async (req, res) => {
  try {
    const tenantId = req.tenantId;
    const idParam = req.params.id;
    const isObjectId = require('mongoose').Types.ObjectId.isValid(idParam);

    const query = {
      tenantId,
      $or: [
        ...(isObjectId ? [{ _id: idParam }] : []),
        { projectId: idParam }
      ]
    };

    const { isApproved = true, feedback = '', approvedByName, approvedByMobile } = req.body;
    const signerName = (approvedByName || req.user?.name || 'Customer').trim();
    const signerMobile = (approvedByMobile || req.user?.mobile || '').trim();

    const project = await Project.findOneAndUpdate(
      query,
      {
        customerApproval: {
          isApproved: Boolean(isApproved),
          approvedByName: signerName,
          approvedByMobile: signerMobile,
          approvedAt: new Date(),
          feedback
        },
        ...(isApproved ? { status: 'Completed', progress: 100, actualCompletionDate: new Date() } : { status: 'Under Review' })
      },
      { new: true }
    );

    if (!project) {
      return res.status(404).json({ success: false, message: 'Project not found.' });
    }

    await Activity.create({
      tenantId,
      customer: project.customer,
      type: 'StatusChange',
      title: isApproved ? 'Deliverable Approved by Client' : 'Client Review Feedback Logged',
      description: `${project.projectId} (${project.name}) by ${signerName}${signerMobile ? ` (${signerMobile})` : ''}: ${feedback || (isApproved ? 'Approved & Signed Off' : 'Revision requested')}`,
      performedBy: req.user._id
    });

    res.status(200).json({ success: true, message: 'Client sign-off saved', data: project });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

/**
 * Client Per-Milestone UAT Review (Approve Milestone or Request Revision)
 * POST /api/v1/crm/projects/:id/milestones/:milestoneId/review
 */
exports.reviewProjectMilestone = async (req, res) => {
  try {
    const tenantId = req.tenantId;
    const { id, milestoneId } = req.params;
    const { decision = 'Approved', comment = '', reviewedByName, reviewedByMobile } = req.body;
    const isObjectId = require('mongoose').Types.ObjectId.isValid(id);

    const project = await Project.findOne({
      tenantId,
      $or: [
        ...(isObjectId ? [{ _id: id }] : []),
        { projectId: id }
      ]
    });

    if (!project) {
      return res.status(404).json({ success: false, message: 'Project not found.' });
    }

    const ms = project.milestones.id(milestoneId) || project.milestones[Number(milestoneId)];
    if (!ms) {
      return res.status(404).json({ success: false, message: 'Milestone not found.' });
    }

    const isApproved = decision === 'Approved';
    const reviewerName = (reviewedByName || req.user?.name || 'Customer').trim();
    const reviewerMobile = (reviewedByMobile || req.user?.mobile || '').trim();

    ms.status = isApproved ? 'Completed' : 'Changes Requested';
    if (isApproved) ms.completedAt = new Date();
    ms.clientReview = {
      decision: isApproved ? 'Approved' : 'Changes Requested',
      reviewedByName: reviewerName,
      reviewedByMobile: reviewerMobile,
      reviewedAt: new Date(),
      comment: comment.trim()
    };

    const doneCount = project.milestones.filter(m => m.status === 'Completed').length;
    if (project.milestones.length > 0) {
      project.progress = Math.round((doneCount / project.milestones.length) * 100);
    }
    if (!isApproved) {
      project.status = 'In Progress';
    } else if (project.progress === 100) {
      project.status = 'Under Review';
    }

    await project.save();

    await Activity.create({
      tenantId,
      customer: project.customer,
      type: 'StatusChange',
      title: isApproved ? 'Milestone Approved (UAT)' : 'Milestone Revision Requested',
      description: `${project.projectId} • ${ms.title}: ${decision} by ${reviewerName}${reviewerMobile ? ` (${reviewerMobile})` : ''}${comment ? ` — ${comment}` : ''}`,
      performedBy: req.user._id
    });

    res.status(200).json({ success: true, message: `Milestone ${decision}`, data: project });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

/**
 * Client Formal Scope Change Request on Active Project
 * POST /api/v1/crm/projects/:id/change-request
 */
exports.requestProjectChange = async (req, res) => {
  try {
    const tenantId = req.tenantId;
    const { id } = req.params;
    const { title, description, priority = 'Medium', requestedByName, requestedByMobile } = req.body;
    const isObjectId = require('mongoose').Types.ObjectId.isValid(id);

    if (!title || !description) {
      return res.status(400).json({ success: false, message: 'Change request title and description are required.' });
    }

    const project = await Project.findOne({
      tenantId,
      $or: [
        ...(isObjectId ? [{ _id: id }] : []),
        { projectId: id }
      ]
    });

    if (!project) {
      return res.status(404).json({ success: false, message: 'Project not found.' });
    }

    const requesterName = (requestedByName || req.user?.name || 'Customer').trim();
    const requesterMobile = (requestedByMobile || req.user?.mobile || '').trim();
    const requestId = `CR-${(project.changeRequests?.length || 0) + 101}`;

    project.changeRequests.push({
      requestId,
      title: title.trim(),
      description: description.trim(),
      priority,
      requestedBy: req.user._id,
      requestedByName: requesterName,
      requestedByMobile: requesterMobile,
      status: 'Submitted'
    });

    await project.save();

    await Activity.create({
      tenantId,
      customer: project.customer,
      type: 'Note',
      title: 'Scope Change Request Submitted',
      description: `${project.projectId} (${requestId}): ${title.trim()} by ${requesterName}${requesterMobile ? ` (${requesterMobile})` : ''}`,
      performedBy: req.user._id
    });

    res.status(201).json({ success: true, message: 'Change request logged', data: project });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

exports.deleteProject = async (req, res) => {
  try {
    const tenantId = req.tenantId;
    const idParam = req.params.id;
    const isObjectId = require('mongoose').Types.ObjectId.isValid(idParam);

    const query = {
      tenantId,
      $or: [
        ...(isObjectId ? [{ _id: idParam }] : []),
        { projectId: idParam }
      ]
    };

    const project = await Project.findOneAndDelete(query);
    if (!project) {
      return res.status(404).json({ success: false, message: 'Project not found.' });
    }

    res.status(200).json({ success: true, message: 'Project deleted successfully', data: project });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

/**
 * 10. Support Ticket Operations (Section 10)
 */
exports.createTicket = async (req, res) => {
  try {
    const tenantId = req.tenantId;
    let {
      customerId,
      title,
      subject,
      description,
      category,
      priority,
      contactName,
      contactMobile,
      projectId,
      projectCode,
      projectName,
      relatedEnquiryRef,
      relatedEnquiryTitle
    } = req.body;

    // Resolve customer ID: Portal users are strictly bound to their own customer profile
    let targetCustomerId = customerId;

    let customerRecord = null;
    if (!targetCustomerId || !require('mongoose').Types.ObjectId.isValid(targetCustomerId)) {
      customerRecord = await Customer.findOne({
        tenantId,
        $or: [
          ...(req.user?.email ? [{ email: req.user.email.toLowerCase() }] : []),
          ...(targetCustomerId ? [{ customerId: targetCustomerId }] : [])
        ]
      }).lean();

      if (customerRecord) {
        targetCustomerId = customerRecord._id;
      }
    } else {
      customerRecord = await Customer.findOne({ _id: targetCustomerId, tenantId }).lean();
    }

    if (!targetCustomerId) {
      return res.status(400).json({ success: false, message: 'Customer could not be resolved for this enquiry.' });
    }

    const count = await SupportTicket.countDocuments({ tenantId });
    const ticketId = `TCK-${count + 9001}`;
    const finalTitle = title || subject || 'General Project Enquiry';
    const finalCategory = category || 'General Enquiry';
    const finalName = (contactName || req.user?.name || customerRecord?.name || 'Customer').trim();
    const finalMobile = (contactMobile || req.user?.mobile || customerRecord?.mobile || '').trim();
    const finalEmail = (req.user?.email || customerRecord?.email || '').toLowerCase();

    const initialReplies = [];
    if (description && finalCategory !== 'General Enquiry') {
      initialReplies.push({
        sender: req.user._id,
        senderRole: 'Support Executive',
        senderName: finalName,
        senderMobile: finalMobile,
        senderEmail: finalEmail,
        message: description,
        isInternalNote: false
      });
    }

    const ticket = await SupportTicket.create({
      tenantId,
      ticketId,
      customer: targetCustomerId,
      raisedBy: req.user._id,
      raisedByName: finalName,
      raisedByMobile: finalMobile,
      raisedByEmail: finalEmail,
      ...(projectId && require('mongoose').Types.ObjectId.isValid(projectId) ? { project: projectId } : {}),
      ...(projectCode ? { projectCode } : {}),
      ...(projectName ? { projectName } : {}),
      ...(relatedEnquiryRef ? { relatedEnquiryRef } : {}),
      ...(relatedEnquiryTitle ? { relatedEnquiryTitle } : {}),
      title: finalTitle,
      description,
      category: finalCategory,
      priority: priority || 'Medium',
      assignedTo: req.user._id,
      replies: initialReplies
    });

    await Activity.create({
      tenantId,
      customer: targetCustomerId,
      type: 'Ticket',
      title: 'Ticket Raised',
      description: `Support Ticket ${ticketId}: ${finalTitle} (by ${finalName}${finalMobile ? ` • ${finalMobile}` : ''})`,
      performedBy: req.user._id
    });

    res.status(201).json({ success: true, data: ticket });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

exports.replyTicket = async (req, res) => {
  try {
    const tenantId = req.tenantId;
    const { message, isInternalNote = false, senderName, senderMobile } = req.body;

    if (!message || !String(message).trim()) {
      return res.status(400).json({ success: false, message: 'Message text is required.' });
    }

    const idParam = req.params.id;
    const isObjectId = require('mongoose').Types.ObjectId.isValid(idParam);
    const ticketQuery = {
      tenantId,
      $or: [
        ...(isObjectId ? [{ _id: idParam }] : []),
        { ticketId: idParam }
      ]
    };

    const ticket = await SupportTicket.findOne(ticketQuery);
    if (!ticket) return res.status(404).json({ success: false, message: 'Ticket not found' });

    let customerRecord = null;
    if (!senderMobile && !req.user?.mobile && ticket.customer) {
      customerRecord = await Customer.findById(ticket.customer).select('mobile name email').lean();
    }

    const resolvedName = (senderName || req.user?.name || customerRecord?.name || 'Customer').trim();
    const resolvedMobile = (senderMobile || req.user?.mobile || ticket.raisedByMobile || customerRecord?.mobile || '').trim();
    const resolvedEmail = (req.user?.email || customerRecord?.email || '').toLowerCase();
    const senderRole = ['Admin', 'Business Admin', 'Owner', 'Business Owner', 'Super Admin'].includes(req.user.role) ? 'Admin' : 'Support Executive';

    ticket.replies.push({
      sender: req.user._id,
      senderRole,
      senderName: resolvedName,
      senderMobile: resolvedMobile,
      senderEmail: resolvedEmail,
      message: String(message).trim(),
      isInternalNote
    });

    if (!ticket.firstResponseAt) {
      ticket.firstResponseAt = new Date();
    }

    await ticket.save();

    await Activity.create({
      tenantId,
      customer: ticket.customer,
      type: 'Ticket',
      title: 'Ticket Chat Message',
      description: `${ticket.ticketId} message by ${resolvedName}${resolvedMobile ? ` (${resolvedMobile})` : ''}: ${String(message).trim().slice(0, 80)}`,
      performedBy: req.user._id
    });

    res.status(200).json({ success: true, data: ticket });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

/**
 * Update / Edit Ticket or Enquiry (Multi-Tenant & Multi-User Safe)
 */
exports.updateTicket = async (req, res) => {
  try {
    const tenantId = req.tenantId;
    const {
      title,
      subject,
      description,
      category,
      priority,
      status,
      projectId,
      projectCode,
      projectName,
      relatedEnquiryRef,
      relatedEnquiryTitle
    } = req.body;
    const finalTitle = title || subject;

    const idParam = req.params.id;
    const isObjectId = require('mongoose').Types.ObjectId.isValid(idParam);

    const query = {
      tenantId,
      $or: [
        ...(isObjectId ? [{ _id: idParam }] : []),
        { ticketId: idParam }
      ]
    };

    const updateFields = {
      ...(finalTitle && { title: finalTitle }),
      ...(description && { description }),
      ...(category && { category }),
      ...(priority && { priority }),
      ...(status && { status }),
      ...(projectId !== undefined && (projectId && require('mongoose').Types.ObjectId.isValid(projectId) ? { project: projectId } : { project: null })),
      ...(projectCode !== undefined && { projectCode }),
      ...(projectName !== undefined && { projectName }),
      ...(relatedEnquiryRef !== undefined && { relatedEnquiryRef }),
      ...(relatedEnquiryTitle !== undefined && { relatedEnquiryTitle }),
    };

    const ticket = await SupportTicket.findOneAndUpdate(
      query,
      updateFields,
      { new: true }
    );

    if (!ticket) return res.status(404).json({ success: false, message: 'Ticket/Enquiry not found' });
    res.status(200).json({ success: true, message: 'Enquiry updated successfully', data: ticket });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

/**
 * Delete Ticket or Enquiry (Multi-Tenant & Multi-User Safe)
 */
exports.deleteTicket = async (req, res) => {
  try {
    const tenantId = req.tenantId;
    const idParam = req.params.id;
    const isObjectId = require('mongoose').Types.ObjectId.isValid(idParam);

    const query = {
      tenantId,
      $or: [
        ...(isObjectId ? [{ _id: idParam }] : []),
        { ticketId: idParam }
      ]
    };

    const ticket = await SupportTicket.findOneAndDelete(query);

    if (!ticket) return res.status(404).json({ success: false, message: 'Ticket/Enquiry not found' });
    res.status(200).json({ success: true, message: 'Enquiry deleted successfully', data: ticket });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

/**
 * 10. Enterprise Meetings, Sprint Syncs & Architecture Calls (Real-Industry Scheduling Lifecycle)
 */
exports.createMeeting = async (req, res) => {
  try {
    const mongoose = require('mongoose');
    const tenantId = req.tenantId;
    const {
      customerId,
      title,
      description,
      meetingType = 'Sprint Review',
      projectId,
      projectCode,
      projectName,
      hostName = 'Vikram Mehta (Account Director)',
      requestedByName,
      requestedByMobile,
      date,
      startTime = '11:00 AM',
      endTime = '11:45 AM',
      timezone = 'IST (Asia/Kolkata)',
      platform = 'Google Meet',
      location,
      onlineMeetingLink,
      agendaItems = [],
      notes,
      status = 'Scheduled'
    } = req.body;

    let targetCustomerId = customerId;

    if (!targetCustomerId || !mongoose.Types.ObjectId.isValid(targetCustomerId)) {
      const customerRecord = await Customer.findOne({
        tenantId,
        $or: [
          ...(req.user?.email ? [{ email: req.user.email.toLowerCase() }] : []),
          ...(targetCustomerId ? [{ customerId: targetCustomerId }] : [])
        ]
      }).lean();
      if (customerRecord) {
        targetCustomerId = customerRecord._id;
      }
    }

    if (!targetCustomerId) {
      return res.status(400).json({ success: false, message: 'Customer could not be resolved for meeting.' });
    }

    const count = await Meeting.countDocuments({ tenantId });
    const meetingId = `MTG-${count + 501}`;
    const validRoomSlug = `crm-sync-${meetingId.toLowerCase()}-${Date.now().toString(36).slice(-4)}`;
    const resolvedLink =
      onlineMeetingLink?.trim() ||
      (platform === 'Google Meet'
        ? `https://meet.google.com/${validRoomSlug.slice(0, 3)}-${validRoomSlug.slice(4, 8)}-${validRoomSlug.slice(9, 12)}`
        : platform === 'Zoom'
          ? `https://zoom.us/j/${Math.floor(1000000000 + Math.random() * 8999999999)}`
          : platform === 'Microsoft Teams'
            ? `https://teams.microsoft.com/l/meetup-join/${validRoomSlug}`
            : '');

    const meeting = await Meeting.create({
      tenantId,
      meetingId,
      title: title || `${meetingType} — Client Sync`,
      description,
      meetingType,
      customer: targetCustomerId,
      ...(projectId && mongoose.Types.ObjectId.isValid(projectId) ? { project: projectId } : {}),
      projectCode,
      projectName,
      assignedEmployee: req.user?._id,
      hostName,
      requestedByName: requestedByName || req.user?.name || 'Client Stakeholder',
      requestedByMobile: requestedByMobile || req.user?.mobile || '',
      date: date ? new Date(date) : new Date(Date.now() + 86400000),
      startTime,
      endTime,
      timezone,
      platform,
      location: location || platform,
      onlineMeetingLink: resolvedLink,
      agendaItems: Array.isArray(agendaItems)
        ? agendaItems.filter(a => a && a.topic).map(a => ({
          topic: a.topic,
          owner: a.owner || hostName,
          durationMins: Number(a.durationMins) || 15
        }))
        : [],
      notes,
      status
    });

    await Activity.create({
      tenantId,
      customer: targetCustomerId,
      type: 'Meeting',
      title: `Meeting Scheduled: ${meeting.meetingId}`,
      description: `${meeting.title} (${platform}) scheduled for ${startTime} on ${new Date(meeting.date).toDateString()}.`,
      performedBy: req.user?._id
    });

    res.status(201).json({ success: true, data: meeting });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

exports.respondMeeting = async (req, res) => {
  try {
    const mongoose = require('mongoose');
    const tenantId = req.tenantId;
    const idParam = req.params.id;
    const isObjectId = mongoose.Types.ObjectId.isValid(idParam);
    const {
      action,
      date,
      startTime,
      endTime,
      reason,
      momSummary,
      outcome,
      actionItems,
      actionItemIndex,
      actorName
    } = req.body;

    const meeting = await Meeting.findOne({
      tenantId,
      $or: [
        ...(isObjectId ? [{ _id: idParam }] : []),
        { meetingId: idParam }
      ]
    });

    if (!meeting) {
      return res.status(404).json({ success: false, message: 'Meeting not found' });
    }

    const actor = actorName || req.user?.name || 'Customer Stakeholder';

    if (action === 'confirm') {
      meeting.status = 'Confirmed';
      meeting.notes = reason ? `${meeting.notes ? `${meeting.notes}\n` : ''}[Confirmed by ${actor}]: ${reason}` : meeting.notes;
    } else if (action === 'reschedule') {
      meeting.rescheduleHistory = Array.isArray(meeting.rescheduleHistory) ? meeting.rescheduleHistory : [];
      meeting.rescheduleHistory.push({
        actor,
        previousDate: meeting.date ? new Date(meeting.date).toISOString().split('T')[0] : '',
        previousTime: `${meeting.startTime} - ${meeting.endTime}`,
        newDate: date || '',
        newTime: `${startTime || meeting.startTime} - ${endTime || meeting.endTime}`,
        reason: reason || 'Schedule adjusted by participant',
        timestamp: new Date()
      });
      if (date) meeting.date = new Date(date);
      if (startTime) meeting.startTime = startTime;
      if (endTime) meeting.endTime = endTime;
      meeting.status = 'Rescheduled';
    } else if (action === 'complete') {
      meeting.status = 'Completed';
      if (momSummary !== undefined) meeting.momSummary = momSummary;
      if (outcome !== undefined) meeting.outcome = outcome;
      if (Array.isArray(actionItems)) {
        meeting.actionItems = actionItems.filter(it => it && it.task).map(it => ({
          task: it.task,
          owner: it.owner || actor,
          dueDate: it.dueDate || '',
          completed: Boolean(it.completed)
        }));
      }
    } else if (action === 'cancel') {
      meeting.status = 'Cancelled';
      meeting.cancellationReason = reason || 'Cancelled by participant';
    } else if (action === 'toggle_action_item' && typeof actionItemIndex === 'number') {
      if (Array.isArray(meeting.actionItems) && meeting.actionItems[actionItemIndex]) {
        meeting.actionItems[actionItemIndex].completed = !meeting.actionItems[actionItemIndex].completed;
      }
    } else {
      return res.status(400).json({ success: false, message: 'Invalid meeting action' });
    }

    await meeting.save();

    await Activity.create({
      tenantId,
      customer: meeting.customer,
      type: 'Meeting',
      title: `Meeting ${meeting.status}: ${meeting.meetingId}`,
      description: `${meeting.title} updated (${action}) by ${actor}.`,
      performedBy: req.user?._id
    });

    res.status(200).json({ success: true, data: meeting });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

/**
 * 11. Enterprise Document Repository / DMS Vault Operations (Section 9)
 */
exports.createDocument = async (req, res) => {
  try {
    const mongoose = require('mongoose');
    const tenantId = req.tenantId;
    const {
      customerId,
      title,
      description,
      category = 'Project Documents',
      projectId,
      projectCode,
      projectName,
      fileName,
      fileUrl,
      fileSize = '1.0 MB',
      fileType = 'PDF',
      version = 'v1.0',
      isConfidential = true,
      uploadedByName,
      uploadedByMobile,
      expiryDate,
      status = 'Pending Verification'
    } = req.body;

    let targetCustomerId = customerId;

    if (!targetCustomerId || !mongoose.Types.ObjectId.isValid(targetCustomerId)) {
      const customerRecord = await Customer.findOne({
        tenantId,
        $or: [
          ...(req.user?.email ? [{ email: req.user.email.toLowerCase() }] : []),
          ...(targetCustomerId ? [{ customerId: targetCustomerId }] : [])
        ]
      }).lean();
      if (customerRecord) {
        targetCustomerId = customerRecord._id;
      }
    }

    if (!targetCustomerId) {
      return res.status(400).json({ success: false, message: 'Customer could not be resolved for document upload.' });
    }

    const visibility = await getDocumentVisibility(req);
    if (!visibility || !visibility.customerIds.includes(String(targetCustomerId))) {
      return res.status(403).json({ success: false, message: 'You do not have document access for this customer.' });
    }
    const safeFileUrl = String(fileUrl || '').trim();
    if (!safeFileUrl || safeFileUrl.startsWith('https://vault.crm-ai.enterprise/')) {
      return res.status(400).json({ success: false, message: 'Upload a file or provide a real secure cloud link.' });
    }
    if (!safeFileUrl.startsWith('data:') && !/^https:\/\//i.test(safeFileUrl)) {
      return res.status(400).json({ success: false, message: 'Document links must use HTTPS.' });
    }

    const count = await CustomerDocument.countDocuments({ tenantId });
    const documentId = `DOC-${count + 101}`;
    const resolvedFileUrl = safeFileUrl;

    const doc = await CustomerDocument.create({
      tenantId,
      customer: targetCustomerId,
      documentId,
      title: title || fileName || `${category} Asset`,
      description,
      category,
      ...(projectId && mongoose.Types.ObjectId.isValid(projectId) ? { project: projectId } : {}),
      projectCode,
      projectName,
      fileName: fileName || `${documentId}.${String(fileType || 'pdf').toLowerCase()}`,
      fileUrl: resolvedFileUrl,
      fileSize,
      fileType: String(fileType || 'PDF').toUpperCase(),
      version,
      isConfidential: Boolean(isConfidential),
      uploadedByName: uploadedByName || req.user?.name || 'Client Stakeholder',
      uploadedByMobile: uploadedByMobile || req.user?.mobile || '',
      expiryDate: expiryDate ? new Date(expiryDate) : undefined,
      status,
      uploadedBy: req.user?._id
    });

    await Activity.create({
      tenantId,
      customer: targetCustomerId,
      type: 'Note',
      title: `Document Uploaded: ${doc.documentId}`,
      description: `${doc.title} (${doc.category} • ${doc.version}) added to Document Repository.`,
      performedBy: req.user?._id
    });

    res.status(201).json({ success: true, data: doc });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// The same tenant and customer scope is used for repository listing and document operations.
async function getDocumentVisibility(req) {
  const tenantId = req.tenantId;
  const role = req.user?.role;
  if (!tenantId || !role) return null;
  let customerFilter = { tenantId, isArchived: { $ne: true } };
  if (['Admin', 'Business Admin', 'Owner', 'Business Owner'].includes(role)) {
    // Company administrators can review all customer documents within their tenant.
  } else if (role === 'Sales Manager') {
    const team = await User.find({ tenantId, role: 'Sales Executive', isActive: true, reportingManagerName: req.user.name }).select('_id').lean();
    const teamIds = team.map((member) => member._id);
    const handledCustomers = await SalesLead.find({ tenantId, assignedEmployee: { $in: teamIds }, customer: { $exists: true, $ne: null } }).distinct('customer');
    customerFilter.$or = [
      { assignedEmployee: { $in: [...teamIds, req.user._id] } },
      { _id: { $in: handledCustomers } }
    ];
  } else if (role === 'Sales Executive') {
    const assignedLeads = await SalesLead.find({ tenantId, assignedEmployee: req.user._id, customer: { $exists: true, $ne: null } }).distinct('customer');
    customerFilter.$or = [{ assignedEmployee: req.user._id }, { _id: { $in: assignedLeads } }];
  } else {
    return null;
  }
  const customers = await Customer.find(customerFilter).select('_id').lean();
  return { customerIds: customers.map((customer) => String(customer._id)) };
}

exports.listDocuments = async (req, res) => {
  try {
    const visibility = await getDocumentVisibility(req);
    if (!visibility) return res.status(403).json({ success: false, message: 'Document repository access is not permitted.' });
    const docs = await CustomerDocument.find({ tenantId: req.tenantId, customer: { $in: visibility.customerIds } })
      .select('-fileUrl -versionHistory.fileUrl')
      .populate('customer', 'name companyName customerId assignedEmployee')
      .populate('uploadedBy', 'name role email')
      .sort({ updatedAt: -1 }).limit(1000).lean();
    const assignedIds = [...new Set(docs.map((doc) => doc.customer?.assignedEmployee).filter(Boolean).map(String))];
    const employees = await User.find({ _id: { $in: assignedIds }, tenantId: req.tenantId }).select('name email role').lean();
    const employeeMap = new Map(employees.map((employee) => [String(employee._id), employee]));
    const data = docs.map((doc) => ({ ...doc, customer: doc.customer ? { ...doc.customer, assignedEmployee: employeeMap.get(String(doc.customer.assignedEmployee)) || null } : null }));
    return res.json({ success: true, data });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

exports.getDocument = async (req, res) => {
  try {
    const mongoose = require('mongoose');
    const visibility = await getDocumentVisibility(req);
    if (!visibility) return res.status(403).json({ success: false, message: 'Document repository access is not permitted.' });
    const id = req.params.id;
    const doc = await CustomerDocument.findOne({ tenantId: req.tenantId, customer: { $in: visibility.customerIds }, $or: [...(mongoose.Types.ObjectId.isValid(id) ? [{ _id: id }] : []), { documentId: id }] })
      .populate({ path: 'customer', select: 'name companyName customerId assignedEmployee', populate: { path: 'assignedEmployee', select: 'name email role' } }).populate('uploadedBy', 'name role email');
    if (!doc) return res.status(404).json({ success: false, message: 'Document not found.' });
    return res.json({ success: true, data: doc });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

exports.respondDocument = async (req, res) => {
  try {
    const mongoose = require('mongoose');
    const tenantId = req.tenantId;
    const idParam = req.params.id;
    const isObjectId = mongoose.Types.ObjectId.isValid(idParam);
    const { action, reason, fileUrl, fileSize, version, actorName } = req.body;

    const doc = await CustomerDocument.findOne({
      tenantId,
      $or: [
        ...(isObjectId ? [{ _id: idParam }] : []),
        { documentId: idParam }
      ]
    });

    if (!doc) {
      return res.status(404).json({ success: false, message: 'Document not found' });
    }

    const actor = actorName || req.user?.name || 'Reviewer';

    if (action === 'verify') {
      doc.status = 'Verified';
      doc.reviewedByName = actor;
      doc.reviewRemarks = reason || 'Verified for compliance & project execution.';
      doc.reviewedAt = new Date();
    } else if (action === 'reject') {
      doc.status = 'Rejected';
      doc.reviewedByName = actor;
      doc.rejectionReason = reason || 'Flagged for re-upload with clear readable scan.';
      doc.reviewedAt = new Date();
    } else if (action === 'new_version') {
      doc.versionHistory = Array.isArray(doc.versionHistory) ? doc.versionHistory : [];
      doc.versionHistory.push({
        version: doc.version || 'v1.0',
        fileUrl: doc.fileUrl,
        fileSize: doc.fileSize,
        updatedByName: actor,
        notes: reason || 'Superseded by newer revision',
        uploadedAt: new Date()
      });
      if (fileUrl) doc.fileUrl = fileUrl;
      if (fileSize) doc.fileSize = fileSize;
      doc.version = version || `v${doc.versionHistory.length + 1}.0`;
      doc.status = 'Pending Verification';
    } else if (action === 'archive') {
      doc.status = 'Archived';
      doc.reviewRemarks = reason || doc.reviewRemarks;
    } else {
      return res.status(400).json({ success: false, message: 'Invalid document action' });
    }

    await doc.save();

    await Activity.create({
      tenantId,
      customer: doc.customer,
      type: 'Note',
      title: `Document ${doc.status}: ${doc.documentId}`,
      description: `${doc.title} updated (${action}) by ${actor}.`,
      performedBy: req.user?._id
    });

    res.status(200).json({ success: true, data: doc });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

exports.deleteDocument = async (req, res) => {
  try {
    const mongoose = require('mongoose');
    const tenantId = req.tenantId;
    const idParam = req.params.id;
    const isObjectId = mongoose.Types.ObjectId.isValid(idParam);

    const doc = await CustomerDocument.findOneAndDelete({
      tenantId,
      $or: [
        ...(isObjectId ? [{ _id: idParam }] : []),
        { documentId: idParam }
      ]
    });

    if (!doc) {
      return res.status(404).json({ success: false, message: 'Document not found' });
    }

    res.status(200).json({ success: true, message: 'Document removed from vault', data: doc });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

/**
 * 12. Enterprise Legal Agreements, MSAs, NDAs & SLAs (Contract Lifecycle Management — Section 19)
 */
exports.createContract = async (req, res) => {
  try {
    const mongoose = require('mongoose');
    const tenantId = req.tenantId;
    const {
      customerId,
      contractType = 'MSA (Master Service Agreement)',
      title,
      description,
      projectId,
      projectCode,
      projectName,
      startDate,
      endDate,
      contractValue = 0,
      autoRenew = false,
      slaTerms,
      clauses = [],
      status = 'Sent for Signature'
    } = req.body;

    let targetCustomerId = customerId;

    if (!targetCustomerId || !mongoose.Types.ObjectId.isValid(targetCustomerId)) {
      const customerRecord = await Customer.findOne({
        tenantId,
        $or: [
          ...(req.user?.email ? [{ email: req.user.email.toLowerCase() }] : []),
          ...(targetCustomerId ? [{ customerId: targetCustomerId }] : [])
        ]
      }).lean();
      if (customerRecord) {
        targetCustomerId = customerRecord._id;
      }
    }

    if (!targetCustomerId) {
      return res.status(400).json({ success: false, message: 'Customer could not be resolved for legal contract.' });
    }

    const count = await CustomerContract.countDocuments({ tenantId });
    const year = new Date().getFullYear();
    const contractNumber = `CON-${year}-${count + 101}`;

    const defaultClauses = Array.isArray(clauses) && clauses.length > 0
      ? clauses.filter(c => c && c.heading)
      : [
        {
          heading: 'Confidentiality & Mutual NDA',
          summary: 'Both parties agree to strict ISO-27001 confidentiality regarding proprietary source code, data & commercial pricing.'
        },
        {
          heading: 'Intellectual Property & Code Ownership',
          summary: '100% custom software IP and deliverables transfer to Client upon milestone settlement.'
        },
        {
          heading: 'SLA & Critical Response Remedies',
          summary: '99.9% platform uptime guarantee with 15-minute P1 escalation response window.'
        }
      ];

    const contract = await CustomerContract.create({
      tenantId,
      customer: targetCustomerId,
      contractNumber,
      contractType,
      title: title || `${contractType} — Enterprise Engagement`,
      description,
      ...(projectId && mongoose.Types.ObjectId.isValid(projectId) ? { project: projectId } : {}),
      projectCode,
      projectName,
      startDate: startDate ? new Date(startDate) : new Date(),
      endDate: endDate ? new Date(endDate) : new Date(Date.now() + 365 * 86400000),
      contractValue: Number(contractValue) || 0,
      autoRenew: Boolean(autoRenew),
      slaTerms: slaTerms || {
        uptimeGuarantee: '99.9% Enterprise SLA',
        responseTimeP1: '15 Minutes Critical SLA',
        supportWindow: '24x7 Priority Desk',
        jurisdiction: 'Indore / Mumbai, India'
      },
      clauses: defaultClauses,
      status
    });

    await Activity.create({
      tenantId,
      customer: targetCustomerId,
      type: 'Note',
      title: `Legal Agreement Drafted: ${contract.contractNumber}`,
      description: `${contract.title} (${contract.contractType}) initiated for client review & e-signature.`,
      performedBy: req.user?._id
    });

    res.status(201).json({ success: true, data: contract });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

exports.respondContract = async (req, res) => {
  try {
    const mongoose = require('mongoose');
    const tenantId = req.tenantId;
    const idParam = req.params.id;
    const isObjectId = mongoose.Types.ObjectId.isValid(idParam);
    const {
      action,
      signedByName,
      signedByDesignation,
      signedByMobile,
      remarks,
      reason,
      newEndDate,
      renewedValue,
      autoRenew,
      actorName
    } = req.body;

    const contract = await CustomerContract.findOne({
      tenantId,
      $or: [
        ...(isObjectId ? [{ _id: idParam }] : []),
        { contractNumber: idParam }
      ]
    });

    if (!contract) {
      return res.status(404).json({ success: false, message: 'Legal contract not found' });
    }

    const actor = actorName || signedByName || req.user?.name || 'Authorized Signatory';

    if (action === 'sign') {
      contract.status = 'Active';
      contract.clientSignature = {
        signedByName: actor,
        signedByDesignation: signedByDesignation || 'Authorized Signatory',
        signedByMobile: signedByMobile || req.user?.mobile || '',
        signedAt: new Date(),
        remarks: remarks || 'Digitally e-signed by customer'
      };
      contract.amendmentHistory = Array.isArray(contract.amendmentHistory) ? contract.amendmentHistory : [];
      contract.amendmentHistory.push({
        actor,
        action: 'Digitally Executed',
        note: `E-signed by ${actor} (${signedByDesignation || 'Authorized Signatory'})`,
        timestamp: new Date()
      });
    } else if (action === 'request_amendment') {
      contract.status = 'Amendment Requested';
      contract.amendmentHistory = Array.isArray(contract.amendmentHistory) ? contract.amendmentHistory : [];
      contract.amendmentHistory.push({
        actor,
        action: 'Redline / Amendment Requested',
        note: reason || remarks || 'Clause adjustment requested by client legal team',
        timestamp: new Date()
      });
    } else if (action === 'renew') {
      const prevEnd = contract.endDate ? new Date(contract.endDate).toISOString().split('T')[0] : '';
      const nextEnd = newEndDate
        ? new Date(newEndDate)
        : new Date((contract.endDate ? new Date(contract.endDate).getTime() : Date.now()) + 365 * 86400000);
      contract.renewalHistory = Array.isArray(contract.renewalHistory) ? contract.renewalHistory : [];
      contract.renewalHistory.push({
        actor,
        previousEndDate: prevEnd,
        newEndDate: nextEnd.toISOString().split('T')[0],
        renewedValue: renewedValue !== undefined ? Number(renewedValue) : contract.contractValue,
        timestamp: new Date()
      });
      contract.endDate = nextEnd;
      if (renewedValue !== undefined) contract.contractValue = Number(renewedValue);
      if (autoRenew !== undefined) contract.autoRenew = Boolean(autoRenew);
      contract.status = 'Renewed';
    } else if (action === 'terminate') {
      contract.status = 'Cancelled';
      contract.amendmentHistory = Array.isArray(contract.amendmentHistory) ? contract.amendmentHistory : [];
      contract.amendmentHistory.push({
        actor,
        action: 'Termination / Voided',
        note: reason || 'Terminated by customer',
        timestamp: new Date()
      });
    } else {
      return res.status(400).json({ success: false, message: 'Invalid contract action' });
    }

    await contract.save();

    await Activity.create({
      tenantId,
      customer: contract.customer,
      type: 'Note',
      title: `Contract ${contract.status}: ${contract.contractNumber}`,
      description: `${contract.title} updated (${action}) by ${actor}.`,
      performedBy: req.user?._id
    });

    res.status(200).json({ success: true, data: contract });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

exports.deleteContract = async (req, res) => {
  try {
    const mongoose = require('mongoose');
    const tenantId = req.tenantId;
    const idParam = req.params.id;
    const isObjectId = mongoose.Types.ObjectId.isValid(idParam);

    const contract = await CustomerContract.findOneAndDelete({
      tenantId,
      $or: [
        ...(isObjectId ? [{ _id: idParam }] : []),
        { contractNumber: idParam }
      ]
    });

    if (!contract) {
      return res.status(404).json({ success: false, message: 'Legal contract not found' });
    }

    res.status(200).json({ success: true, message: 'Contract removed', data: contract });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

exports.getTargetCompanies = async (req, res) => {
  try {
    const Tenant = require('../models/Tenant');
    const companies = await Tenant.find({ status: 'active' }).select('_id name industry slug').sort({ name: 1 }).lean();
    return res.status(200).json({ success: true, data: companies });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

exports.aiSupportChat = async (req, res) => {
  try {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      return res.status(503).json({ success: false, message: 'AI Support is not configured on the server.' });
    }
    const { message, ticketTitle, ticketId, enquiriesCount, history, context } = req.body || {};
    const cleanMsg = String(message || '').trim();
    if (!cleanMsg) {
      return res.status(400).json({ success: false, message: 'Message is required.' });
    }
    if (cleanMsg.length > 4000) {
      return res.status(400).json({ success: false, message: 'Message is too long (max 4000 characters).' });
    }

    let dbContext = 'Reported CRM Count: ' + (enquiriesCount ?? 'N/A');
    if (req.user && req.user.tenantId) {
      try {
        const User = require('../models/User');
        const SalesLead = require('../models/SalesLead');
        const SalesDeal = require('../models/SalesDeal');
        const Quotation = require('../models/Quotation');
        const [uCount, lCount, dCount, qCount] = await Promise.all([
          User.countDocuments({ tenantId: req.user.tenantId }),
          SalesLead.countDocuments({ tenantId: req.user.tenantId }),
          SalesDeal.countDocuments({ tenantId: req.user.tenantId }),
          Quotation.countDocuments({ tenantId: req.user.tenantId }),
        ]);
        dbContext = 'Live DB Context -> Users: ' + uCount + ', Leads: ' + lCount + ', Deals: ' + dCount + ', Quotations: ' + qCount;
      } catch { }
    }
    if (context) {
      dbContext += '\nPlatform context supplied by the dashboard: ' + String(context).slice(0, 6000);
    }

    const historyText = Array.isArray(history) && history.length
      ? '\nRecent Conversation:\n' + history.slice(-8).map((h) => (h.role === 'user' ? 'User' : 'Assistant') + ': ' + String(h.text || '').slice(0, 600)).join('\n')
      : '';

    const prompt = 'You are a helpful, accurate AI Assistant for an Enterprise CRM platform.\n'
      + 'Answer the exact question asked. Handle general knowledge, calculations, and CRM/platform questions. For general knowledge, answer from your knowledge; for CRM/platform facts and numbers, use only the supplied context and state clearly when it does not contain the answer. Never invent live database values. If the user asks a follow-up, use the conversation history. Reply in the same language as the latest user question, with a direct answer followed by brief explanation when useful.\n\n'
      + 'Context: ' + dbContext + ' | User Role: ' + (req.user?.role || ticketTitle || 'CRM Support') + ' | Ticket: ' + (ticketId || 'General') + historyText + '\n\n'
      + 'User Question: ' + cleanMsg;

    const models = [...new Set([
      process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite',
      process.env.GEMINI_FALLBACK_MODEL || 'gemini-3.8-flash',
    ])];
    const configuredTimeout = Number.parseInt(process.env.GEMINI_REQUEST_TIMEOUT_MS || '', 10);
    const requestTimeoutMs = Number.isFinite(configuredTimeout) && configuredTimeout > 0
      ? Math.min(configuredTimeout, 180000)
      : 120000;
    const callGemini = async (model) => {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), requestTimeoutMs);
      try {
        return await fetch('https://generativelanguage.googleapis.com/v1beta/models/' + model + ':generateContent?key=' + encodeURIComponent(apiKey), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }] }),
          signal: controller.signal,
        });
      } catch (fetchErr) {
        const isTimeout = fetchErr && fetchErr.name === 'AbortError';
        return { ok: false, status: isTimeout ? 504 : 503, json: async () => ({ error: { message: isTimeout ? 'AI request timed out.' : (fetchErr?.message || 'AI network error.') } }) };
      } finally {
        clearTimeout(timer);
      }
    };
    let response = { ok: false, status: 503, json: async () => ({}) };
    for (const m of models) {
      response = await callGemini(m);
      if (response.ok) break;
    }
    const data = await response.json();
    if (!response.ok) {
      if (response.status === 429 || response.status === 503 || response.status >= 500) {
        const q = String(message).toLowerCase();
        const isSuperAdmin = String(ticketTitle || '').toLowerCase().includes('super admin');
        const isOwner = !isSuperAdmin && String(ticketTitle || '').toLowerCase().includes('owner');
        const isAdmin = !isSuperAdmin && !isOwner && String(ticketTitle || '').toLowerCase().includes('admin');
        const isManager = !isSuperAdmin && !isOwner && !isAdmin && String(ticketTitle || '').toLowerCase().includes('manager');
        const isSales = !isSuperAdmin && !isOwner && !isAdmin && !isManager && String(ticketTitle || '').toLowerCase().includes('sales');
        let fallback = isSuperAdmin
          ? `Hello Super Admin! Main aapka **Platform AI Assistant** hoon. Aap mujhse **Organizations (${enquiriesCount ?? 0}), Global Users, Business Owners, Plans & Billing, ya Support & Approvals** ke baare mein pooch sakte hain.`
          : isOwner
            ? `Hello Owner! Main aapka **Business Owner AI Assistant** hoon. Aap mujhse company ke **Won Revenue, Active Pipeline, Workforce (${enquiriesCount ?? 0} staff), Admins, Managers, ya Governance** ke baare mein pooch sakte hain.`
            : isAdmin
              ? `Hello Admin! Main aapka **Business Admin AI Assistant** hoon. Aap mujhse company ke **Sales Managers, Sales Executives, Leads (${enquiriesCount ?? 0}), Approvals, ya Departments** ke baare mein pooch sakte hain.`
              : isManager
                ? `Hello! Main aapka **Sales Manager AI Assistant** hoon. Aap mujhse apni **Team Size (${enquiriesCount ?? 0} executives), Lead Distribution, Quotation Approvals, ya Pipeline** ke baare mein pooch sakte hain.`
                : isSales
                  ? `Hello! Main aapka **Sales AI Assistant** hoon. Aap mujhse **Leads, Pipeline/Deals, Follow-ups, Quotations, ya Sales Pitch** ke baare mein pooch sakte hain.`
                  : 'Hello! Main aapka **CRM Support Assistant** hoon. Kripya apna sawal batayein.';

        if (isSuperAdmin) {
          if (q.includes('org') || q.includes('company') || q.includes('user') || q.includes('owner')) {
            fallback = `Platform par abhi **${enquiriesCount ?? 0} organizations** active hain. **Organizations**, **Global users**, aur **Business owners** tabs mein aap sabhi tenants aur accounts manage kar sakte hain.`;
          } else if (q.includes('approv') || q.includes('ticket') || q.includes('support')) {
            fallback = `**Operations → Support center** aur **Approval center** mein aap platform-wide support tickets aur pending account approvals manage kar sakte hain.`;
          } else if (q.includes('revenue') || q.includes('plan') || q.includes('billing')) {
            fallback = `**Revenue & plans** section mein aap **Plans & subscriptions** aur **Billing & payments** ke saare platform-wide records dekh sakte hain.`;
          } else if (q.includes('dashboard') || q.includes('overview') || q.includes('information')) {
            fallback = `**CRM Control (Super Admin)** mein aapke paas **Dashboard, Organizations, Global users, Business owners, Plans & Billing, Support & Approval center, aur Security & Audit logs** ka poora control hai.`;
          }
        } else if (isOwner) {
          if (q.includes('revenue') || q.includes('pipeline') || q.includes('won') || q.includes('deal') || q.includes('finance')) {
            fallback = `**Company Overview** aur **Reports & Analytics** mein aap live **Won Revenue, Active Pipeline, Collected Payments, aur Deals by Stage** track kar sakte hain.`;
          } else if (q.includes('user') || q.includes('staff') || q.includes('workforce') || q.includes('team') || q.includes('manager') || q.includes('admin')) {
            fallback = `Abhi aapki company mein total **${enquiriesCount ?? 0} staff members** hain. **People & Org / Ownership & Admins** mein jaakar aap **Business Admins, Sales Managers, aur Sales Executives** ko manage kar sakte hain.`;
          } else if (q.includes('approv') || q.includes('alert') || q.includes('pending')) {
            fallback = `**Business Alerts** aur **Account Approval** section mein aap pending staff approvals aur system alerts dekh aur approve kar sakte hain.`;
          } else if (q.includes('dashboard') || q.includes('overview') || q.includes('information')) {
            fallback = `**Business Owner Portal** mein aapke paas **Company Overview, Business Alerts, Reports & Analytics, Ownership & Admins, Sales & Customers, Finance & Targets, aur Governance** ka poora control hai.`;
          }
        } else if (isAdmin) {
          if (q.includes('user') || q.includes('account') || q.includes('directory') || q.includes('staff') || q.includes('dekhna')) {
            fallback = `All users ka account dekhne ke liye left sidebar mein **People & Org → User Directory** par jayein. Wahan aap sabhi **Sales Managers, Sales Executives, aur Customers** ke accounts dekh, edit, ya manage kar sakte hain.`;
          } else if (q.includes('lead') || q.includes('kitn') || q.includes('kiti')) {
            fallback = `Company mein abhi total **${enquiriesCount ?? 0} leads** registered hain. **CRM Operations** mein aap saari leads aur unka status track kar sakte hain.`;
          } else if (q.includes('manager') || q.includes('team') || q.includes('department')) {
            fallback = `**People & Org → Departments & Teams** aur **User Directory** mein aap sabhi **Sales Managers** aur unki teams ka status dekh aur assign kar sakte hain.`;
          } else if (q.includes('approv') || q.includes('request') || q.includes('pending')) {
            fallback = `Pending account approvals dekhne ke liye **People & Org → Account Requests** par jayein. Wahan se aap naye accounts ko approve ya reject kar sakte hain.`;
          } else if (q.includes('dashboard') || q.includes('overview') || q.includes('information')) {
            fallback = `**Business Admin Portal** mein aapke paas **Dashboard Overview, Action Center, Reports & Analytics, User Directory, Account Requests, Departments & Teams, aur CRM Operations** ka poora control hai.`;
          }
        } else if (isManager) {
          if (q.includes('team') || q.includes('executive') || q.includes('kitn') || q.includes('kiti')) {
            fallback = `Aapki isolated team mein abhi **${enquiriesCount ?? 0} Sales Executives** active hain. **Team & Targets** mein aap har executive ki performance aur target track kar sakte hain.`;
          } else if (q.includes('lead') || q.includes('distribut')) {
            fallback = `**Lead Distribution** mein aap company ki inbound leads ko apni team ke Sales Executives ko assign kar sakte hain.`;
          } else if (q.includes('quote') || q.includes('approv')) {
            fallback = `**Quotation Approvals** mein aap apni team ke Sales Executives ke banaye hue quotations ko approve ya reject kar sakte hain.`;
          } else if (q.includes('dashboard') || q.includes('overview') || q.includes('information')) {
            fallback = `**Sales Manager Executive Command** mein aapke paas **Manager Dashboard, Team Analytics, Lead Distribution, Team Pipeline & Deals, Quotation Approvals, aur Team & Targets** ka poora control hai.`;
          }
        } else if (isSales) {
          if (q.includes('kon') || q.includes('who') || q.includes('kaun') || q.includes('role')) {
            fallback = `Aap **Sales Executive** hain aur **Sales Desk Pro** workspace mein logged-in hain. Aapke paas abhi **${enquiriesCount ?? 0}** assigned leads hain.`;
          } else if (q.includes('application') || q.includes('information') || q.includes('about') || q.includes('dashboard') || q.includes('module')) {
            fallback = `**Sales Desk Pro** aapka complete Sales CRM workspace hai:\n• **My Dashboard & Performance**: Live targets, revenue, aur conversion tracking.\n• **My Leads & Pipeline**: Customer leads, stage updates, aur deals.\n• **Follow-ups, Tasks & Meetings**: Daily reminders aur call history.\n• **My Quotations**: GST proposals banakar WhatsApp/Email se bhejne ke liye.`;
          } else if (q.includes('lead') || q.includes('kitn') || q.includes('kiti') || q.includes('deal') || q.includes('pipeline')) {
            fallback = `Aapke paas abhi total **${enquiriesCount ?? 0}** assigned leads hain. **My Leads** mein jaakar aap 1-click **Call, WhatsApp, Email, Follow-up, ya Quote** bhej sakte hain.`;
          } else if (q.includes('quote') || q.includes('proposal') || q.includes('pitch')) {
            fallback = `**My Quotations** ya Lead ke **Quote** button se aap GST-compliant proposal bana kar Manager Approval ke liye bhej sakte hain ya seedha WhatsApp/Email par dispatch kar sakte hain.`;
          }
        }
        return res.json({ success: true, reply: fallback });
      }
      return res.status(502).json({ success: false, message: data?.error?.message || 'AI service error.' });
    }
    const reply = data?.candidates?.[0]?.content?.parts?.[0]?.text || 'Thank you for reaching out. Our support team will assist you shortly.';
    return res.json({ success: true, reply });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message || 'AI chat failed.' });
  }
};
