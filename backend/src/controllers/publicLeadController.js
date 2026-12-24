const crypto = require('crypto');
const Tenant = require('../models/Tenant');
const SalesLead = require('../models/SalesLead');

exports.submitProjectEnquiry = async (req, res) => {
  try {
    const name = String(req.body?.name || '').trim();
    const phone = String(req.body?.mobile || '').trim();
    const digits = phone.replace(/\D/g, '');
    const projectType = String(req.body?.projectType || '').trim();
    const details = String(req.body?.details || '').trim();
    const tenantSlug = String(req.body?.tenantSlug || process.env.PUBLIC_LEAD_TENANT_SLUG || '').trim().toLowerCase();

    if (name.length < 2 || name.length > 100) return res.status(400).json({ success: false, message: 'Enter a name between 2 and 100 characters.' });
    if (digits.length < 10 || digits.length > 15) return res.status(400).json({ success: false, message: 'Enter a valid mobile number.' });
    if (!projectType || projectType.length > 120) return res.status(400).json({ success: false, message: 'Choose a project type.' });
    if (details.length > 500) return res.status(400).json({ success: false, message: 'Project details must be 500 characters or fewer.' });
    if (!tenantSlug) return res.status(400).json({ success: false, message: 'This project form is not connected to a company. Set its public tenant slug and try again.' });

    const tenant = await Tenant.findOne({ slug: tenantSlug, status: 'active' }).select('_id').lean();
    if (!tenant) return res.status(404).json({ success: false, message: 'The project form is not connected to an active company.' });

    const duplicate = await SalesLead.findOne({ tenantId: tenant._id, phone: { $in: [phone, digits, `+${digits}`] }, isArchived: { $ne: true } }).select('leadId').lean();
    let lead;
    for (let attempt = 0; attempt < 3 && !lead; attempt += 1) {
      const stamp = new Date().toISOString().slice(0, 10).replace(/-/g, '');
      const leadId = `LD-WEB-${stamp}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
      try {
        lead = await SalesLead.create({
          tenantId: tenant._id,
          leadId,
          customerName: name,
          phone,
          source: 'Website',
          sourcePlatform: 'Website',
          projectName: projectType,
          projectType,
          productInterestedIn: projectType,
          originalInquiryMessage: details || `${name} submitted a project enquiry from the website.`,
          businessRequirements: details || undefined,
          lifecycleStage: 'New',
          assignedAdminId: null,
          assignedAdminName: undefined,
          assignedManagerId: null,
          assignedManagerName: undefined,
          assignedTo: null,
          assignedToName: 'Unassigned',
          priority: 'Medium',
          leadScore: 58,
          slaDeadlineAt: new Date(Date.now() + 30 * 60 * 1000),
          isDuplicateFlagged: Boolean(duplicate),
          duplicateOfLeadId: duplicate?.leadId,
          duplicateReason: duplicate ? `Website enquiry phone matches ${duplicate.leadId}.` : undefined,
          timeline: [{ type: 'Created', title: 'Website project enquiry received', description: `Enquiry received for ${projectType}.`, actorName: 'Website enquiry form' }],
        });
      } catch (error) {
        if (error?.code !== 11000 || attempt === 2) throw error;
      }
    }

    return res.status(201).json({ success: true, message: 'Your project enquiry was sent successfully.', data: { leadId: lead.leadId } });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'We could not save your enquiry right now. Please try again.' });
  }
};
