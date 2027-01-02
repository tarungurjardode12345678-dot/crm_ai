import React, { useEffect, useMemo, useState } from 'react';
import {
  Briefcase,
  Building2,
  CalendarClock,
  CheckCircle2,
  Clock3,
  Crown,
  FileText,
  IndianRupee,
  LayoutGrid,
  Mail,
  MapPin,
  MessageCircle,
  MessageSquare,
  PhoneCall,
  Search,
  ShieldCheck,
  Sparkles,
  Star,
  Table2,
  TrendingUp,
  Users,
  X,
} from 'lucide-react';

interface CustomersViewProps {
  customers: any[];
  deals: any[];
  quotations: any[];
  leads?: any[];
  calls?: any[];
  followUps?: any[];
  meetings?: any[];
  tasks?: any[];
  conversations?: any[];
  customerActivities?: any[];
  onUpdateCustomer: (id: string, payload: any) => Promise<void>;
  onLogCustomerAction?: (id: string, payload: any) => Promise<void>;
  onQuickCall: (c: any) => void;
  onQuickFollowUp: (c: any) => void;
}

const SEGMENTS = ['New', 'Existing', 'Returning', 'VIP', 'High-Value', 'Inactive'] as const;

const SEGMENT_THEMES: Record<string, { bg: string; color: string; border: string; accent: string }> = {
  New: { bg: '#FDF8EE', color: '#9A6715', border: '#F2DFB6', accent: '#B58A45' },
  Existing: { bg: '#F4F7FB', color: '#1E40AF', border: '#D7E3F4', accent: '#2563EB' },
  Returning: { bg: '#F4F8FA', color: '#0F766E', border: '#CBE7E3', accent: '#0D9488' },
  VIP: { bg: '#FAF3F8', color: '#6B2152', border: '#E8CEE0', accent: '#803160' },
  'High-Value': { bg: '#F2FAF6', color: '#065F46', border: '#C6EBDD', accent: '#059669' },
  Inactive: { bg: '#F4F6F8', color: '#475569', border: '#CBD5E1', accent: '#64748B' },
};

const getRefId = (ref: any): string => {
  if (!ref) return '';
  if (typeof ref === 'object') return String(ref._id || ref.id || '');
  return String(ref);
};

const formatINR = (val: number) => `₹${Math.round(Number(val) || 0).toLocaleString('en-IN')}`;

const formatWhatsAppNumber = (phone?: string) => {
  const digits = String(phone || '').replace(/\D/g, '');
  if (digits.length === 10) return `91${digits}`;
  return digits;
};

const formatShortDate = (iso?: string) => {
  if (!iso) return 'Today';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return 'Recently';
  return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
};

const getInitials = (name?: string) =>
  String(name || 'CU')
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('') || 'CU';

export const CustomersView: React.FC<CustomersViewProps> = ({
  customers,
  deals,
  quotations,
  leads = [],
  calls = [],
  followUps = [],
  meetings = [],
  tasks = [],
  conversations = [],
  customerActivities = [],
  onUpdateCustomer,
  onLogCustomerAction,
  onQuickCall,
  onQuickFollowUp,
}) => {
  const [viewMode, setViewMode] = useState<'table' | 'cards'>('table');
  const [search, setSearch] = useState('');
  const [segmentFilter, setSegmentFilter] = useState('All');
  const [sortBy, setSortBy] = useState<'recent' | 'revenue' | 'deals' | 'name'>('recent');
  const [activeCustomerId, setActiveCustomerId] = useState<string | null>(null);
  const [noteText, setNoteText] = useState('');
  const [savingField, setSavingField] = useState<string | null>(null);
  const [saveBanner, setSaveBanner] = useState<string | null>(null);

  // Editable business profile form inside Customer 360 modal
  const [editCompany, setEditCompany] = useState('');
  const [editGst, setEditGst] = useState('');
  const [editCity, setEditCity] = useState('');
  const [editAddress, setEditAddress] = useState('');

  // Always derive activeCustomer from latest API-synced customers prop
  const activeCustomer = useMemo(
    () => customers.find((c) => String(c._id) === String(activeCustomerId)) || null,
    [customers, activeCustomerId]
  );

  useEffect(() => {
    if (!activeCustomer) return;
    setEditCompany(activeCustomer.companyName || '');
    setEditGst(activeCustomer.gstNumber || '');
    setEditCity(activeCustomer.addresses?.[0]?.city || '');
    setEditAddress(activeCustomer.addresses?.[0]?.completeAddress || '');
  }, [activeCustomer]);

  // Enrich each customer with real Deals + Quotations DB analytics
  const enrichedCustomers = useMemo(() => {
    return customers.map((c) => {
      const custId = String(c._id);
      const custDeals = deals.filter((d) => getRefId(d.customer) === custId);
      const custQuotes = quotations.filter((q) => getRefId(q.customer) === custId);
      const openDeals = custDeals.filter((d) => d.stage !== 'Won' && d.stage !== 'Lost');
      const wonDeals = custDeals.filter((d) => d.stage === 'Won');

      const openPipelineVal = openDeals.reduce((s, d) => s + (Number(d.dealValue) || 0), 0);
      const wonRev = wonDeals.reduce((s, d) => s + (Number(d.dealValue) || 0), 0);
      const quotedVal = custQuotes.reduce((s, q) => s + (Number(q.totalAmount) || 0), 0);
      const lastTouch = c.lastInteraction || c.updatedAt || c.createdAt;
      const segment = c.segment || c.status || 'Existing';

      return {
        customer: c,
        custDeals,
        custQuotes,
        openDeals,
        wonDeals,
        openPipelineVal,
        wonRev,
        quotedVal,
        totalEconomicValue: wonRev + openPipelineVal,
        lastTouch,
        segment,
      };
    });
  }, [customers, deals, quotations]);

  // Real-time workspace KPIs from live database records
  const kpis = useMemo(() => {
    const total = enrichedCustomers.length;
    const vipCount = enrichedCustomers.filter(
      (x) => x.segment === 'VIP' || x.segment === 'High-Value'
    ).length;
    const openPipeline = enrichedCustomers.reduce((s, x) => s + x.openPipelineVal, 0);
    const totalOpenDeals = enrichedCustomers.reduce((s, x) => s + x.openDeals.length, 0);
    const totalQuoted = enrichedCustomers.reduce((s, x) => s + x.quotedVal, 0);
    const totalQuoteCount = enrichedCustomers.reduce((s, x) => s + x.custQuotes.length, 0);
    const wonRevenue = enrichedCustomers.reduce((s, x) => s + x.wonRev, 0);
    const wonDealsCount = enrichedCustomers.reduce((s, x) => s + x.wonDeals.length, 0);
    const gstCount = enrichedCustomers.filter((x) => Boolean(x.customer.gstNumber)).length;

    return {
      total,
      vipCount,
      openPipeline,
      totalOpenDeals,
      totalQuoted,
      totalQuoteCount,
      wonRevenue,
      wonDealsCount,
      gstCount,
    };
  }, [enrichedCustomers]);

  const segmentCounts = useMemo(() => {
    const counts: Record<string, number> = { All: enrichedCustomers.length };
    SEGMENTS.forEach((s) => {
      counts[s] = enrichedCustomers.filter((x) => x.segment === s).length;
    });
    return counts;
  }, [enrichedCustomers]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = enrichedCustomers.filter((item) => {
      const c = item.customer;
      if (segmentFilter !== 'All' && item.segment !== segmentFilter) return false;
      if (!q) return true;
      const city = c.addresses?.[0]?.city || '';
      const addr = c.addresses?.[0]?.completeAddress || '';
      return `${c.customerId || ''} ${c.name || ''} ${c.companyName || ''} ${c.email || ''} ${c.mobile || ''} ${c.gstNumber || ''} ${city} ${addr}`
        .toLowerCase()
        .includes(q);
    });

    return [...list].sort((a, b) => {
      if (sortBy === 'revenue') return b.totalEconomicValue - a.totalEconomicValue;
      if (sortBy === 'deals') return b.custDeals.length - a.custDeals.length;
      if (sortBy === 'name') return String(a.customer.name || '').localeCompare(String(b.customer.name || ''));
      return new Date(b.lastTouch || 0).getTime() - new Date(a.lastTouch || 0).getTime();
    });
  }, [enrichedCustomers, search, segmentFilter, sortBy]);

  const openWhatsAppChat = (c: any) => {
    const wa = formatWhatsAppNumber(c.mobile);
    if (!wa) return;
    if (onLogCustomerAction) void onLogCustomerAction(c._id, { actionType: 'WhatsApp', description: 'Employee opened the WhatsApp customer handoff.' });
    const msg = encodeURIComponent(
      `Hello ${c.name}, reaching out from Balaji Enterprise CRM regarding your ${c.companyName || 'account'} requirements.`
    );
    window.open(`https://wa.me/${wa}?text=${msg}`, '_blank', 'noopener,noreferrer');
  };

  const openDirectEmail = (c: any) => {
    if (!c.email) return;
    if (onLogCustomerAction) void onLogCustomerAction(c._id, { actionType: 'Email', description: 'Employee opened the customer email handoff.' });
    const subject = encodeURIComponent(`Account Update — ${c.companyName || c.name} (${c.customerId})`);
    const body = encodeURIComponent(
      `Hi ${c.name},\n\nHope you are doing well! Sharing an update regarding your account with Balaji Enterprise CRM.\n\nBest regards,`
    );
    window.location.href = `mailto:${c.email}?subject=${subject}&body=${body}`;
  };

  const handleSegmentChange = async (custId: string, seg: string) => {
    setSavingField(`seg-${custId}`);
    try {
      await onUpdateCustomer(custId, { segment: seg });
      setSaveBanner(`Segment updated to ${seg} & synced with database.`);
      window.setTimeout(() => setSaveBanner(null), 2600);
    } finally {
      setSavingField(null);
    }
  };

  const handleSaveBusinessDetails = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeCustomer) return;
    setSavingField('profile');
    try {
      await onUpdateCustomer(activeCustomer._id, {
        companyName: editCompany.trim(),
        gstNumber: editGst.trim().toUpperCase(),
        city: editCity.trim(),
        completeAddress: editAddress.trim(),
      });
      setSaveBanner('Customer 360° profile saved to database.');
      window.setTimeout(() => setSaveBanner(null), 2600);
    } finally {
      setSavingField(null);
    }
  };

  const handleSaveNote = async () => {
    if (!activeCustomer || !noteText.trim()) return;
    setSavingField('note');
    try {
      await onUpdateCustomer(activeCustomer._id, { note: noteText.trim() });
      setNoteText('');
      setSaveBanner('Relationship note saved & timestamped.');
      window.setTimeout(() => setSaveBanner(null), 2600);
    } finally {
      setSavingField(null);
    }
  };

  const renderActionButtons = (c: any, compact = false, includeProfile = true, cardLayout = false) => (
    <div
      style={
        cardLayout
          ? {
            display: 'grid',
            gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
            gap: '6px',
            width: '100%',
          }
          : { display: 'flex', flexWrap: 'wrap', gap: compact ? '5px' : '6px', alignItems: 'center' }
      }
    >
      <button
        type="button"
        onClick={() => onQuickCall(c)}
        title="Direct Call & Audio Recording"
        className="sales-action-pill"
        style={{
          background: 'linear-gradient(135deg, #047857 0%, #059669 100%)',
          boxShadow: '0 3px 10px rgba(4, 120, 87, 0.22)',
          padding: compact ? '7px 9px' : '7px 11px',
          width: cardLayout ? '100%' : undefined,
        }}
      >
        <PhoneCall size={12} />
        <span>Call</span>
      </button>
      <button
        type="button"
        onClick={() => openWhatsAppChat(c)}
        title={`WhatsApp Chat (${c.mobile || 'No Phone'})`}
        className="sales-action-pill"
        style={{
          background: 'linear-gradient(135deg, #0F766E 0%, #0D9488 100%)',
          boxShadow: '0 3px 10px rgba(15, 118, 110, 0.22)',
          padding: compact ? '7px 9px' : '7px 11px',
          width: cardLayout ? '100%' : undefined,
        }}
      >
        <MessageCircle size={12} />
        <span>Chat</span>
      </button>
      <button
        type="button"
        onClick={() => openDirectEmail(c)}
        title={`Direct Email (${c.email || 'No Email'})`}
        className="sales-action-pill"
        style={{
          background: 'linear-gradient(135deg, #1E3A8A 0%, #2563EB 100%)',
          boxShadow: '0 3px 10px rgba(30, 58, 138, 0.22)',
          padding: compact ? '7px 9px' : '7px 11px',
          width: cardLayout ? '100%' : undefined,
        }}
      >
        <Mail size={12} />
        <span>Email</span>
      </button>
      <button
        type="button"
        onClick={() => onQuickFollowUp(c)}
        title="Schedule Follow-up Reminder"
        className="sales-action-pill"
        style={{
          background: 'linear-gradient(135deg, #9A6715 0%, #B58A45 100%)',
          boxShadow: '0 3px 10px rgba(154, 103, 21, 0.22)',
          padding: compact ? '7px 9px' : '7px 11px',
          width: cardLayout ? '100%' : undefined,
        }}
      >
        <CalendarClock size={12} />
        <span>Follow-up</span>
      </button>
      {includeProfile && (
        <button
          type="button"
          onClick={() => setActiveCustomerId(c._id)}
          title="Open Account 360° Profile"
          className="sales-action-pill"
          style={{
            background: 'linear-gradient(135deg, #3E103E 0%, #803160 100%)',
            color: '#FDE68A',
            boxShadow: '0 4px 12px rgba(62, 16, 62, 0.28)',
            padding: cardLayout ? '8px 12px' : compact ? '6px 10px' : '7px 12px',
            gridColumn: cardLayout ? '1 / -1' : undefined,
            width: cardLayout ? '100%' : undefined,
          }}
        >
          <Sparkles size={12} />
          <span>Open 360° Account Profile</span>
        </button>
      )}
    </div>
  );

  const activeEnriched = useMemo(
    () =>
      activeCustomer
        ? enrichedCustomers.find((x) => String(x.customer._id) === String(activeCustomer._id)) || null
        : null,
    [activeCustomer, enrichedCustomers]
  );

  const customerTimeline = useMemo(() => {
    if (!activeCustomer || !activeEnriched) return [];
    const customerId = String(activeCustomer._id);
    const relatedLeads = leads.filter((lead) => getRefId(lead.customer) === customerId);
    const relatedLeadIds = new Set(relatedLeads.map((lead) => String(lead._id)));
    const customerPhone = String(activeCustomer.mobile || '').replace(/\D/g, '');
    const customerEmail = String(activeCustomer.email || '').trim().toLowerCase();
    const events: any[] = [];
    const add = (event: any) => {
      if (!event.at || Number.isNaN(new Date(event.at).getTime())) return;
      events.push({ ...event, at: new Date(event.at) });
    };

    add({ id: `customer-created-${customerId}`, type: 'Account', title: 'Customer account created', description: `${activeCustomer.customerId || ''} ${activeCustomer.companyName || activeCustomer.name || ''}`.trim(), actorName: activeCustomer.createdBy?.name || activeCustomer.createdByName || '', at: activeCustomer.createdAt });
    (activeCustomer.notes || []).forEach((note: any, index: number) => add({ id: `note-${note._id || index}`, type: 'Note', title: 'Relationship note added', description: note.text, actorName: note.author?.name || note.authorName || '', at: note.createdAt }));
    (activeCustomer.attachments || []).forEach((file: any, index: number) => add({ id: `customer-file-${file._id || index}`, type: 'Document', title: `Customer document added · ${file.fileName || 'Attachment'}`, description: file.fileType || '', actorName: file.uploadedBy?.name || file.uploadedByName || '', at: file.uploadedAt, attachment: file.fileUrl, attachmentName: file.fileName || 'customer-attachment' }));
    relatedLeads.forEach((lead) => (lead.timeline || []).forEach((item: any, index: number) => add({ id: `lead-${lead._id}-${item._id || index}`, type: item.type || 'Lead', title: item.title || 'Lead updated', description: `${lead.leadId || ''}${item.description ? ` · ${item.description}` : ''}`, actorName: item.actorName, at: item.timestamp || item.createdAt || lead.createdAt })));

    customerActivities.filter((item) => getRefId(item.customer) === customerId).forEach((item) => add({ id: `activity-${item._id}`, type: item.type || 'Activity', title: item.title || 'Customer activity', description: item.description || '', actorName: item.performedBy?.name || item.performedByName || item.actorName || '', at: item.createdAt }));
    conversations.filter((conversation) => {
      const conversationPhone = String(conversation.phone || '').replace(/\D/g, '');
      return getRefId(conversation.customer) === customerId
        || relatedLeadIds.has(getRefId(conversation.lead))
        || Boolean(customerPhone && conversationPhone && customerPhone.slice(-10) === conversationPhone.slice(-10))
        || Boolean(customerEmail && String(conversation.email || '').trim().toLowerCase() === customerEmail);
    }).forEach((conversation) => (conversation.messages || []).forEach((message: any, index: number) => {
      if (!['Employee', 'InternalNote'].includes(message.senderType)) return;
      const isInternal = message.senderType === 'InternalNote';
      add({
        id: `conversation-${conversation._id}-${message._id || index}`,
        type: isInternal ? 'Note' : 'Communication',
        title: isInternal ? 'Internal customer note added' : `Customer message sent · ${conversation.platform || 'Inbox'}`,
        description: [message.text, message.templateUsed ? `Template: ${message.templateUsed}` : ''].filter(Boolean).join(' · '),
        actorName: message.senderName || conversation.employeeName || '',
        at: message.timestamp || conversation.lastMessageAt || conversation.createdAt,
      });
    }));
    tasks.filter((task) => getRefId(task.customer) === customerId || relatedLeadIds.has(getRefId(task.lead))).forEach((task) => {
      add({ id: `task-created-${task._id}`, type: 'Task', title: `Task created · ${task.title || task.taskType || 'Sales task'}`, description: [task.taskType, task.priority ? `${task.priority} priority` : '', task.status || 'Pending', task.dueDate ? `Due ${formatShortDate(task.dueDate)}` : ''].filter(Boolean).join(' · '), actorName: task.createdByName || task.assignedToName || '', at: task.createdAt });
      if (task.completedAt || task.status === 'Completed') add({ id: `task-completed-${task._id}`, type: 'Task', title: `Task completed · ${task.title || task.taskType || 'Sales task'}`, description: task.completionNotes || task.description || '', actorName: task.completedByName || task.assignedToName || task.createdByName || '', at: task.completedAt || task.updatedAt });
    });
    calls.filter((call) => getRefId(call.customer) === customerId || relatedLeadIds.has(getRefId(call.lead))).forEach((call) => add({ id: `call-${call._id}`, type: 'Call', title: `${call.direction || 'Outgoing'} call · ${call.callStatus || call.outcome || 'Recorded'}`, description: [call.outcome, call.notes].filter(Boolean).join(' · '), actorName: call.employeeName, at: call.calledAt || call.createdAt }));
    followUps.filter((item) => getRefId(item.customer) === customerId || relatedLeadIds.has(getRefId(item.lead))).forEach((item) => {
      add({ id: `followup-created-${item._id}`, type: 'Follow-up', title: `${item.followUpType || 'Follow-up'} scheduled`, description: [item.note, item.expectedOutcome].filter(Boolean).join(' · '), actorName: item.employeeName, at: item.createdAt });
      if (item.completionDetails?.completedAt || item.status === 'Completed') add({ id: `followup-done-${item._id}`, type: 'Follow-up', title: 'Follow-up completed', description: [item.completionDetails?.summary, item.completionDetails?.customerResponse, item.completionDetails?.nextAction].filter(Boolean).join(' · '), actorName: item.employeeName, at: item.completionDetails?.completedAt || item.updatedAt });
    });
    meetings.filter((item) => getRefId(item.customer) === customerId || relatedLeadIds.has(getRefId(item.lead))).forEach((item) => add({ id: `meeting-${item._id}`, type: 'Meeting', title: item.title || item.meetingType || 'Meeting scheduled', description: [item.status, item.notes, item.date ? `Meeting date ${formatShortDate(item.date)}` : ''].filter(Boolean).join(' · '), actorName: item.employeeName, at: item.createdAt || item.date }));

    activeEnriched.custDeals.forEach((deal: any) => {
      add({ id: `deal-created-${deal._id}`, type: 'Deal', title: `Deal created · ${deal.dealId || ''}`, description: `${deal.dealName || ''} · ${formatINR(Number(deal.dealValue || 0))} · ${deal.stage || ''}`, actorName: deal.ownerName, at: deal.createdAt });
      (deal.stageHistory || []).forEach((item: any, index: number) => add({ id: `deal-stage-${deal._id}-${index}`, type: 'Deal', title: `Deal stage: ${item.fromStage || 'Lead'} → ${item.toStage}`, description: item.note || deal.dealName, actorName: item.actorName, at: item.timestamp }));
      (deal.paymentHistory || []).forEach((item: any, index: number) => add({ id: `deal-payment-${deal._id}-${item._id || index}`, type: 'Payment', title: `Payment recorded · ${formatINR(Number(item.amount || 0))}`, description: [item.paymentMode, item.transactionId ? `Reference ${item.transactionId}` : '', item.status || 'Completed'].filter(Boolean).join(' · '), actorName: item.recordedByName, at: item.recordedAt, attachment: item.paymentProof, attachmentName: `payment-proof-${deal.dealId || 'deal'}-${index + 1}` }));
    });
    activeEnriched.custQuotes.forEach((quote: any) => {
      add({ id: `quote-created-${quote._id}`, type: 'Quotation', title: `Quotation created · ${quote.quotationNumber || ''}`, description: `${quote.title || ''} · ${formatINR(Number(quote.totalAmount || 0))} · ${quote.status || ''}`, actorName: quote.preparedByName, at: quote.createdAt || quote.quotationDate });
      if (quote.deliveryPreparedAt) add({ id: `quote-prepared-${quote._id}`, type: 'Quotation', title: `Quotation share prepared · ${quote.deliveryChannel || 'external'}`, description: `${quote.quotationNumber || ''} · Downloaded PDF and opened the share handoff`, actorName: quote.deliveryPreparedBy?.name || quote.preparedByName || '', at: quote.deliveryPreparedAt });
      if (quote.sentToClientAt) add({ id: `quote-sent-${quote._id}`, type: 'Quotation', title: `Quotation marked sent · ${quote.deliveryChannel || 'manual'}`, description: `${quote.quotationNumber || ''} · ${quote.status || ''}`, actorName: quote.sentToClientBy?.name || quote.preparedByName || '', at: quote.sentToClientAt });
    });

    return events.sort((a, b) => b.at.getTime() - a.at.getTime());
  }, [activeCustomer, activeEnriched, leads, calls, followUps, meetings, tasks, conversations, customerActivities]);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', width: '100%', minWidth: 0, boxSizing: 'border-box' }}>
      {/* Executive Page Header + Table / Cards Switcher */}
      <div
        className="sales-surface sales-card-anim"
        style={{
          padding: '14px 18px',
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: '12px',
          boxSizing: 'border-box',
        }}
      >
        <div />

        {/* Clean Table / Cards View Switcher */}
        <div
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '4px',
            backgroundColor: '#F5EEF2',
            padding: '4px',
            borderRadius: '12px',
            border: '1px solid #E7D6E0',
          }}
        >
          <button
            type="button"
            onClick={() => setViewMode('table')}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              padding: '7px 14px',
              borderRadius: '9px',
              border: 'none',
              backgroundColor: viewMode === 'table' ? '#FFFFFF' : 'transparent',
              color: viewMode === 'table' ? '#3E103E' : '#64748B',
              fontSize: '12px',
              fontWeight: 800,
              cursor: 'pointer',
              boxShadow: viewMode === 'table' ? '0 2px 8px rgba(62, 16, 62, 0.12)' : 'none',
              transition: 'all 0.16s ease',
            }}
          >
            <Table2 size={14} />
            Table Analysis
          </button>
          <button
            type="button"
            onClick={() => setViewMode('cards')}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              padding: '7px 14px',
              borderRadius: '9px',
              border: 'none',
              backgroundColor: viewMode === 'cards' ? '#FFFFFF' : 'transparent',
              color: viewMode === 'cards' ? '#3E103E' : '#64748B',
              fontSize: '12px',
              fontWeight: 800,
              cursor: 'pointer',
              boxShadow: viewMode === 'cards' ? '0 2px 8px rgba(62, 16, 62, 0.12)' : 'none',
              transition: 'all 0.16s ease',
            }}
          >
            <LayoutGrid size={14} />
            Cards View
          </button>
        </div>
      </div>

      {/* Live Toast Feedback */}
      {saveBanner && (
        <div
          className="sales-card-anim"
          style={{
            backgroundColor: '#ECFDF5',
            border: '1px solid #A7F3D0',
            color: '#065F46',
            padding: '10px 16px',
            borderRadius: '12px',
            fontSize: '12.5px',
            fontWeight: 800,
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
          }}
        >
          <CheckCircle2 size={16} color="#059669" />
          {saveBanner}
        </div>
      )}

      {/* 4 Colorful Analytical KPI Summary Cards */}
      <div className="sales-hero-4 sales-stagger">
        <div
          className="sales-kpi-card sales-sheen-card"
          style={{
            background: 'linear-gradient(135deg, #FDF6FA 0%, #FFFFFF 100%)',
            border: '1px solid #EAD5E2',
            borderLeft: '4px solid #803160',
            borderRadius: '16px',
            padding: '16px 18px',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div>
              <div style={{ fontSize: '10.5px', fontWeight: 800, color: '#803160', letterSpacing: '0.05em', textTransform: 'uppercase' }}>
                TOTAL ACCOUNTS
              </div>
              <div style={{ fontSize: '24px', fontWeight: 900, color: '#0E1828', marginTop: '4px' }}>
                {kpis.total}
              </div>
              <div style={{ fontSize: '11.5px', color: '#64748B', fontWeight: 600, marginTop: '2px' }}>
                {kpis.vipCount} VIP / High-Value tier
              </div>
            </div>
            <div style={{ width: '40px', height: '40px', borderRadius: '12px', backgroundColor: '#F6E8F0', color: '#803160', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <Users size={19} />
            </div>
          </div>
        </div>

        <div
          className="sales-kpi-card sales-sheen-card"
          style={{
            background: 'linear-gradient(135deg, #EFF6FF 0%, #FFFFFF 100%)',
            border: '1px solid #CFE2FF',
            borderLeft: '4px solid #2563EB',
            borderRadius: '16px',
            padding: '16px 18px',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div>
              <div style={{ fontSize: '10.5px', fontWeight: 800, color: '#1D4ED8', letterSpacing: '0.05em', textTransform: 'uppercase' }}>
                OPEN PIPELINE VALUE
              </div>
              <div style={{ fontSize: '24px', fontWeight: 900, color: '#0E1828', marginTop: '4px' }}>
                {formatINR(kpis.openPipeline)}
              </div>
              <div style={{ fontSize: '11.5px', color: '#64748B', fontWeight: 600, marginTop: '2px' }}>
                {kpis.totalOpenDeals} active customer deal{kpis.totalOpenDeals === 1 ? '' : 's'}
              </div>
            </div>
            <div style={{ width: '40px', height: '40px', borderRadius: '12px', backgroundColor: '#DBEAFE', color: '#1D4ED8', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <TrendingUp size={19} />
            </div>
          </div>
        </div>

        <div
          className="sales-kpi-card sales-sheen-card"
          style={{
            background: 'linear-gradient(135deg, #FFFBEB 0%, #FFFFFF 100%)',
            border: '1px solid #FDE68A',
            borderLeft: '4px solid #D97706',
            borderRadius: '16px',
            padding: '16px 18px',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div>
              <div style={{ fontSize: '10.5px', fontWeight: 800, color: '#B45309', letterSpacing: '0.05em', textTransform: 'uppercase' }}>
                QUOTED COMMERCIALS
              </div>
              <div style={{ fontSize: '24px', fontWeight: 900, color: '#0E1828', marginTop: '4px' }}>
                {formatINR(kpis.totalQuoted)}
              </div>
              <div style={{ fontSize: '11.5px', color: '#64748B', fontWeight: 600, marginTop: '2px' }}>
                {kpis.totalQuoteCount} quotation{kpis.totalQuoteCount === 1 ? '' : 's'} issued
              </div>
            </div>
            <div style={{ width: '40px', height: '40px', borderRadius: '12px', backgroundColor: '#FEF3C7', color: '#B45309', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <FileText size={19} />
            </div>
          </div>
        </div>

        <div
          className="sales-kpi-card sales-sheen-card"
          style={{
            background: 'linear-gradient(135deg, #ECFDF5 0%, #FFFFFF 100%)',
            border: '1px solid #BBF7D0',
            borderLeft: '4px solid #059669',
            borderRadius: '16px',
            padding: '16px 18px',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div>
              <div style={{ fontSize: '10.5px', fontWeight: 800, color: '#047857', letterSpacing: '0.05em', textTransform: 'uppercase' }}>
                CONVERTED / WON REV
              </div>
              <div style={{ fontSize: '24px', fontWeight: 900, color: '#059669', marginTop: '4px' }}>
                {formatINR(kpis.wonRevenue)}
              </div>
              <div style={{ fontSize: '11.5px', color: '#64748B', fontWeight: 600, marginTop: '2px' }}>
                {kpis.wonDealsCount} won deal{kpis.wonDealsCount === 1 ? '' : 's'} • {kpis.gstCount} GSTIN verified
              </div>
            </div>
            <div style={{ width: '40px', height: '40px', borderRadius: '12px', backgroundColor: '#D1FAE5', color: '#047857', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <IndianRupee size={19} />
            </div>
          </div>
        </div>
      </div>

      {/* Filter, Search, Sort & Segment Analysis Bar */}
      <div className="sales-surface sales-card-anim" style={{ padding: '14px 18px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px', alignItems: 'center', justifyContent: 'space-between' }}>
          <div
            style={{
              flex: '1 1 280px',
              display: 'flex',
              alignItems: 'center',
              gap: '9px',
              backgroundColor: '#FAF7FA',
              border: '1.5px solid #E6D8E1',
              borderRadius: '12px',
              padding: '9px 13px',
            }}
          >
            <Search size={15} color="#803160" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search customer ID, name, company, GSTIN, city, phone, email..."
              style={{ border: 'none', background: 'transparent', outline: 'none', width: '100%', fontSize: '12.5px', fontWeight: 600, color: '#0E1828' }}
            />
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
            <span style={{ fontSize: '11.5px', fontWeight: 800, color: '#64748B' }}>Sort Analysis:</span>
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as any)}
              className="sales-input"
              style={{ width: 'auto', padding: '8px 12px', fontSize: '12px', fontWeight: 800 }}
            >
              <option value="recent">Recently Updated</option>
              <option value="revenue">Highest Total Value</option>
              <option value="deals">Most Active Deals</option>
              <option value="name">Customer Name (A-Z)</option>
            </select>
          </div>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '7px', alignItems: 'center' }}>
          {['All', ...SEGMENTS].map((seg) => {
            const active = segmentFilter === seg;
            const theme = SEGMENT_THEMES[seg];
            const cnt = segmentCounts[seg] ?? 0;
            return (
              <button
                key={seg}
                type="button"
                onClick={() => setSegmentFilter(seg)}
                style={{
                  padding: '6px 13px',
                  borderRadius: '999px',
                  border: active ? `1px solid ${theme ? theme.accent : '#3E103E'}` : '1px solid #E5D7E0',
                  backgroundColor: active ? (theme ? theme.accent : '#3E103E') : '#FFFFFF',
                  color: active ? '#FFFFFF' : '#475569',
                  fontSize: '11.5px',
                  fontWeight: 800,
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                  transition: 'all 0.16s ease',
                  boxShadow: active ? '0 4px 12px rgba(62, 16, 62, 0.16)' : 'none',
                }}
              >
                {seg === 'VIP' && <Crown size={12} />}
                <span>{seg}</span>
                <span
                  style={{
                    fontSize: '10.5px',
                    padding: '1px 6px',
                    borderRadius: '999px',
                    backgroundColor: active ? 'rgba(255,255,255,0.22)' : '#F4EDF2',
                    color: active ? '#FFFFFF' : '#64748B',
                    fontWeight: 900,
                  }}
                >
                  {cnt}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Empty Database / Filter State */}
      {filtered.length === 0 ? (
        <div
          className="sales-surface sales-card-anim"
          style={{
            padding: '44px 24px',
            textAlign: 'center',
            border: '1.5px dashed #DFC9D6',
            color: '#64748B',
          }}
        >
          <div style={{ width: '48px', height: '48px', borderRadius: '14px', backgroundColor: '#FAF2F7', color: '#803160', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', marginBottom: '10px' }}>
            <Users size={22} />
          </div>
          <div style={{ fontSize: '15px', fontWeight: 900, color: '#0E1828' }}>
            No matching customers in this view
          </div>
          <p style={{ margin: '4px 0 0', fontSize: '12.5px' }}>
            Clear your search/segment filter or convert a Lead to Deal to auto-provision the Customer 360° account in the database.
          </p>
        </div>
      ) : viewMode === 'table' ? (
        /* DEFAULT EXECUTIVE TABLE VIEW FOR CLEAN ANALYSIS & 1-CLICK OUTREACH */
        <div className="sales-table-wrap sales-card-anim">
          <table className="sales-table">
            <thead>
              <tr>
                <th>Customer & Organization</th>
                <th>Contact & GSTIN</th>
                <th>Segment (Live)</th>
                <th>Deals & Quotes Analysis</th>
                <th>Pipeline & Won Revenue</th>
                <th>Last Activity</th>
                <th>Direct Client Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((item) => {
                const { customer: c, custDeals, custQuotes, openDeals, openPipelineVal, wonRev, quotedVal, lastTouch, segment } = item;
                const segTheme = SEGMENT_THEMES[segment] || SEGMENT_THEMES.Existing;
                const city = c.addresses?.[0]?.city || 'India';
                const notesCount = Array.isArray(c.notes) ? c.notes.length : 0;

                return (
                  <tr key={c._id}>
                    <td>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '11px' }}>
                        <div
                          onClick={() => setActiveCustomerId(c._id)}
                          style={{
                            width: '38px',
                            height: '38px',
                            borderRadius: '11px',
                            background: 'linear-gradient(135deg, #3E103E 0%, #803160 100%)',
                            color: '#FDE68A',
                            fontWeight: 900,
                            fontSize: '13px',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            flexShrink: 0,
                            cursor: 'pointer',
                            boxShadow: '0 4px 10px rgba(62, 16, 62, 0.2)',
                          }}
                        >
                          {getInitials(c.name)}
                        </div>
                        <div style={{ minWidth: 0 }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                            <span
                              style={{
                                backgroundColor: '#3E103E',
                                color: '#FDE68A',
                                fontSize: '10px',
                                fontWeight: 900,
                                padding: '2px 7px',
                                borderRadius: '6px',
                              }}
                            >
                              {c.customerId}
                            </span>
                            {c.healthStatus && (
                              <span
                                style={{
                                  fontSize: '10px',
                                  fontWeight: 800,
                                  backgroundColor: '#F0FDF4',
                                  color: '#15803D',
                                  border: '1px solid #BBF7D0',
                                  padding: '1.5px 7px',
                                  borderRadius: '999px',
                                }}
                              >
                                {c.healthStatus}
                              </span>
                            )}
                          </div>
                          <div
                            onClick={() => setActiveCustomerId(c._id)}
                            style={{ fontSize: '14px', fontWeight: 900, color: '#0E1828', marginTop: '3px', cursor: 'pointer' }}
                          >
                            {c.name}
                          </div>
                          <div style={{ fontSize: '11.5px', color: '#803160', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '5px', marginTop: '1px' }}>
                            <Building2 size={12} />
                            <span>{c.companyName || 'Organization'}</span>
                            <span style={{ color: '#94A3B8', fontWeight: 600 }}>• {city}</span>
                          </div>
                        </div>
                      </div>
                    </td>

                    <td>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                        <span style={{ fontSize: '12.5px', fontWeight: 800, color: '#0E1828' }}>
                          {c.mobile || '—'}
                        </span>
                        <span style={{ fontSize: '11.5px', color: '#475569', fontWeight: 600 }}>
                          {c.email || '—'}
                        </span>
                        {c.gstNumber ? (
                          <span
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '4px',
                              width: 'fit-content',
                              backgroundColor: '#ECFDF5',
                              color: '#047857',
                              border: '1px solid #A7F3D0',
                              fontSize: '10.5px',
                              fontWeight: 800,
                              padding: '2px 7px',
                              borderRadius: '6px',
                            }}
                          >
                            <ShieldCheck size={11} />
                            {c.gstNumber}
                          </span>
                        ) : (
                          <span style={{ fontSize: '10.5px', color: '#B45309', fontWeight: 700 }}>
                            GSTIN Pending (Click 360° to add)
                          </span>
                        )}
                      </div>
                    </td>

                    <td>
                      <select
                        value={segment}
                        disabled={savingField === `seg-${c._id}`}
                        onChange={(e) => handleSegmentChange(c._id, e.target.value)}
                        style={{
                          backgroundColor: segTheme.bg,
                          color: segTheme.color,
                          border: `1.5px solid ${segTheme.border}`,
                          borderRadius: '10px',
                          padding: '6px 10px',
                          fontSize: '11.5px',
                          fontWeight: 900,
                          cursor: 'pointer',
                          outline: 'none',
                        }}
                      >
                        {SEGMENTS.map((s) => (
                          <option key={s} value={s}>
                            {s}
                          </option>
                        ))}
                      </select>
                    </td>

                    <td>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '5px' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                          <span
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '4px',
                              backgroundColor: '#EFF6FF',
                              color: '#1D4ED8',
                              border: '1px solid #BFDBFE',
                              padding: '2px 8px',
                              borderRadius: '7px',
                              fontSize: '11px',
                              fontWeight: 800,
                            }}
                          >
                            <Briefcase size={11} />
                            {custDeals.length} Deal{custDeals.length === 1 ? '' : 's'} ({openDeals.length} Open)
                          </span>
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                          <span
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '4px',
                              backgroundColor: '#FFFBEB',
                              color: '#B45309',
                              border: '1px solid #FDE68A',
                              padding: '2px 8px',
                              borderRadius: '7px',
                              fontSize: '11px',
                              fontWeight: 800,
                            }}
                          >
                            <FileText size={11} />
                            {custQuotes.length} Quote{custQuotes.length === 1 ? '' : 's'} ({formatINR(quotedVal)})
                          </span>
                        </div>
                      </div>
                    </td>

                    <td>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '3px' }}>
                        <div style={{ fontSize: '12px', fontWeight: 700, color: '#2563EB' }}>
                          Open: <strong>{formatINR(openPipelineVal)}</strong>
                        </div>
                        <div style={{ fontSize: '14px', fontWeight: 900, color: '#059669' }}>
                          Won: {formatINR(wonRev)}
                        </div>
                      </div>
                    </td>

                    <td>
                      <div style={{ fontSize: '12px', fontWeight: 700, color: '#0E1828' }}>
                        {formatShortDate(lastTouch)}
                      </div>
                      <div style={{ fontSize: '11px', color: '#64748B', fontWeight: 600, marginTop: '2px' }}>
                        {notesCount} relationship note{notesCount === 1 ? '' : 's'}
                      </div>
                    </td>

                    <td>{renderActionButtons(c, true)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        /* EXECUTIVE CARDS VIEW (RESPONSIVE COLOR-ACCENTED ACCOUNT CARDS) */
        <div className="sales-customer-grid sales-stagger">
          {filtered.map((item, idx) => {
            const { customer: c, custDeals, custQuotes, openPipelineVal, wonRev, quotedVal, lastTouch, segment } = item;
            const segTheme = SEGMENT_THEMES[segment] || SEGMENT_THEMES.Existing;
            const city = c.addresses?.[0]?.city || 'India';
            return (
              <div
                key={c._id}
                className="sales-card-anim sales-sheen-card"
                style={{
                  backgroundColor: '#FFFFFF',
                  borderRadius: '16px',
                  padding: '14px 15px',
                  border: `1px solid ${segTheme.border}`,
                  borderTop: `4px solid ${segTheme.accent}`,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '9px',
                  width: '100%',
                  minWidth: 0,
                  boxSizing: 'border-box',
                  boxShadow: '0 6px 20px rgba(62, 16, 62, 0.06)',
                  animationDelay: `${idx * 55}ms`,
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
                  <span style={{ backgroundColor: '#3E103E', color: '#FDE68A', fontSize: '11px', fontWeight: 900, padding: '3px 9px', borderRadius: '7px' }}>
                    {c.customerId}
                  </span>
                  <span
                    style={{
                      backgroundColor: segTheme.bg,
                      color: segTheme.color,
                      border: `1px solid ${segTheme.border}`,
                      fontSize: '11px',
                      fontWeight: 800,
                      padding: '3px 10px',
                      borderRadius: '999px',
                    }}
                  >
                    {segment}
                  </span>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: '11px', cursor: 'pointer' }} onClick={() => setActiveCustomerId(c._id)}>
                  <div
                    style={{
                      width: '42px',
                      height: '42px',
                      borderRadius: '12px',
                      background: 'linear-gradient(135deg, #3E103E 0%, #803160 100%)',
                      color: '#FDE68A',
                      fontWeight: 900,
                      fontSize: '14px',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      flexShrink: 0,
                    }}
                  >
                    {getInitials(c.name)}
                  </div>
                  <div style={{ minWidth: 0 }}>
                    <h3 style={{ margin: 0, fontSize: '16px', fontWeight: 900, color: '#0E1828', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {c.name}
                    </h3>
                    <div style={{ fontSize: '12px', color: '#803160', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '5px', marginTop: '2px' }}>
                      <Building2 size={13} />
                      <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {c.companyName || 'Organization'} • {city}
                      </span>
                    </div>
                  </div>
                </div>

                <div style={{ backgroundColor: '#FAF7FA', borderRadius: '12px', padding: '10px 12px', fontSize: '12px', color: '#475569', display: 'flex', flexDirection: 'column', gap: '4px', border: '1px solid #F1E8EE' }}>
                  <div style={{ fontWeight: 700, color: '#0E1828' }}>📞 {c.mobile || '—'}</div>
                  <div style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>✉ {c.email || '—'}</div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '6px', flexWrap: 'wrap', marginTop: '2px' }}>
                    <span>🧾 GSTIN: <strong>{c.gstNumber || 'Pending'}</strong></span>
                    <span style={{ fontSize: '10.5px', color: '#64748B', fontWeight: 700 }}>Updated {formatShortDate(lastTouch)}</span>
                  </div>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: '8px', backgroundColor: '#FFFFFF', padding: '8px 0', borderTop: '1px solid #F3EAEF', borderBottom: '1px solid #F3EAEF' }}>
                  <div>
                    <div style={{ fontSize: '10px', fontWeight: 800, color: '#64748B', textTransform: 'uppercase' }}>Pipeline</div>
                    <div style={{ fontSize: '13px', fontWeight: 900, color: '#2563EB' }}>{formatINR(openPipelineVal)}</div>
                    <div style={{ fontSize: '10px', color: '#64748B' }}>{custDeals.length} deal{custDeals.length === 1 ? '' : 's'}</div>
                  </div>
                  <div>
                    <div style={{ fontSize: '10px', fontWeight: 800, color: '#64748B', textTransform: 'uppercase' }}>Quoted</div>
                    <div style={{ fontSize: '13px', fontWeight: 900, color: '#B45309' }}>{formatINR(quotedVal)}</div>
                    <div style={{ fontSize: '10px', color: '#64748B' }}>{custQuotes.length} quote{custQuotes.length === 1 ? '' : 's'}</div>
                  </div>
                  <div>
                    <div style={{ fontSize: '10px', fontWeight: 800, color: '#64748B', textTransform: 'uppercase' }}>Won Rev</div>
                    <div style={{ fontSize: '13px', fontWeight: 900, color: '#059669' }}>{formatINR(wonRev)}</div>
                    <div style={{ fontSize: '10px', color: '#64748B' }}>{c.healthStatus || 'Good'}</div>
                  </div>
                </div>

                {renderActionButtons(c, true, true, true)}
              </div>
            );
          })}
        </div>
      )}

      {/* Enhanced Live-Synced Customer 360° Modal */}
      {activeCustomer && activeEnriched && (
        <div className="sales-modal-backdrop" style={{ zIndex: 2000, padding: '20px 16px' }} onClick={() => setActiveCustomerId(null)}>
          <div className="sales-modal-card" style={{ maxWidth: '780px', padding: 0, overflow: 'hidden', display: 'flex', flexDirection: 'column', maxHeight: '88vh' }} onClick={(e) => e.stopPropagation()}>
            <div
              style={{
                background: 'linear-gradient(135deg, #2B072B 0%, #5B194D 55%, #803160 100%)',
                color: '#FFFFFF',
                padding: '18px 22px',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: '12px',
                flexShrink: 0,
              }}
            >
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                  <span style={{ fontSize: '11px', fontWeight: 900, backgroundColor: 'rgba(253, 230, 138, 0.18)', color: '#FDE68A', padding: '2px 8px', borderRadius: '6px' }}>
                    {activeCustomer.customerId}
                  </span>
                  <span style={{ fontSize: '11px', fontWeight: 800, backgroundColor: '#16A36A', color: '#FFFFFF', padding: '2px 8px', borderRadius: '999px' }}>
                    {activeEnriched.segment}
                  </span>
                  <span style={{ fontSize: '11px', fontWeight: 700, opacity: 0.85 }}>
                    Health: {activeCustomer.healthStatus || 'Good'}
                  </span>
                </div>
                <h3 style={{ margin: '5px 0 0', fontSize: '19px', fontWeight: 900 }}>
                  {activeCustomer.name} — {activeCustomer.companyName || 'Corporate Account'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setActiveCustomerId(null)}
                style={{
                  background: 'rgba(255,255,255,0.14)',
                  border: '1px solid rgba(255,255,255,0.22)',
                  color: '#FFFFFF',
                  width: '34px',
                  height: '34px',
                  borderRadius: '10px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  cursor: 'pointer',
                  flexShrink: 0,
                }}
              >
                <X size={16} />
              </button>
            </div>

            <div style={{ padding: '20px 22px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '16px', fontSize: '13px' }}>
              {/* 4 Account Metrics */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(145px, 1fr))', gap: '10px' }}>
                <div style={{ backgroundColor: '#EFF6FF', border: '1px solid #BFDBFE', borderRadius: '12px', padding: '10px 12px' }}>
                  <div style={{ fontSize: '10px', fontWeight: 800, color: '#1D4ED8', textTransform: 'uppercase' }}>Open Pipeline</div>
                  <div style={{ fontSize: '17px', fontWeight: 900, color: '#0E1828', marginTop: '2px' }}>{formatINR(activeEnriched.openPipelineVal)}</div>
                </div>
                <div style={{ backgroundColor: '#ECFDF5', border: '1px solid #A7F3D0', borderRadius: '12px', padding: '10px 12px' }}>
                  <div style={{ fontSize: '10px', fontWeight: 800, color: '#047857', textTransform: 'uppercase' }}>Won Revenue</div>
                  <div style={{ fontSize: '17px', fontWeight: 900, color: '#059669', marginTop: '2px' }}>{formatINR(activeEnriched.wonRev)}</div>
                </div>
                <div style={{ backgroundColor: '#FFFBEB', border: '1px solid #FDE68A', borderRadius: '12px', padding: '10px 12px' }}>
                  <div style={{ fontSize: '10px', fontWeight: 800, color: '#B45309', textTransform: 'uppercase' }}>Quoted Value</div>
                  <div style={{ fontSize: '17px', fontWeight: 900, color: '#0E1828', marginTop: '2px' }}>{formatINR(activeEnriched.quotedVal)}</div>
                </div>
                <div style={{ backgroundColor: '#FAF5FF', border: '1px solid #E9D5FF', borderRadius: '12px', padding: '10px 12px' }}>
                  <div style={{ fontSize: '10px', fontWeight: 800, color: '#7E22CE', textTransform: 'uppercase' }}>Deals & Quotes</div>
                  <div style={{ fontSize: '17px', fontWeight: 900, color: '#0E1828', marginTop: '2px' }}>
                    {activeEnriched.custDeals.length}D / {activeEnriched.custQuotes.length}Q
                  </div>
                </div>
              </div>

              {/* Quick Contact Strip */}
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '14px', backgroundColor: '#FAF7FA', padding: '11px 14px', borderRadius: '12px', border: '1px solid #EFE4EA' }}>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontWeight: 700 }}><PhoneCall size={13} color="#059669" /> {activeCustomer.mobile || 'N/A'}</span>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontWeight: 700 }}><Mail size={13} color="#2563EB" /> {activeCustomer.email || 'N/A'}</span>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontWeight: 700 }}><ShieldCheck size={13} color="#047857" /> GSTIN: {activeCustomer.gstNumber || 'Not Registered'}</span>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontWeight: 700 }}><MapPin size={13} color="#803160" /> {activeCustomer.addresses?.[0]?.completeAddress || 'Corporate HQ'}</span>
              </div>

              <section style={{ border: '1px solid #E5E7EB', borderRadius: '12px', padding: '12px', background: '#FFFFFF' }}>
                <strong style={{ display: 'block', marginBottom: '9px', color: '#172554', fontSize: '12px' }}>Recorded customer information</strong>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(145px,1fr))', gap: '8px' }}>
                  {[
                    ['Customer type', activeCustomer.customerType], ['Source', activeCustomer.source], ['Industry', activeCustomer.industryType || activeCustomer.businessCategory],
                    ['Company size', activeCustomer.companySize], ['PAN', activeCustomer.panNumber], ['Registration no.', activeCustomer.companyRegistrationNumber],
                    ['Website', activeCustomer.websiteUrl], ['City / state', [activeCustomer.addresses?.[0]?.city, activeCustomer.addresses?.[0]?.state].filter(Boolean).join(', ')],
                    ['Pincode', activeCustomer.addresses?.[0]?.pincode], ['KYC status', activeCustomer.kycStatus], ['Created', activeCustomer.createdAt ? new Date(activeCustomer.createdAt).toLocaleString('en-IN') : ''],
                    ['Last updated', activeCustomer.updatedAt ? new Date(activeCustomer.updatedAt).toLocaleString('en-IN') : ''],
                  ].filter(([, value]) => Boolean(value)).map(([label, value]) => (
                    <div key={String(label)} style={{ padding: '8px 9px', border: '1px solid #EEF1F6', borderRadius: '8px', background: '#F8FAFC' }}>
                      <div style={{ color: '#94A3B8', fontSize: '8px', fontWeight: 900, textTransform: 'uppercase' }}>{label}</div>
                      <div style={{ marginTop: '3px', color: '#334155', fontSize: '10px', fontWeight: 750, overflowWrap: 'anywhere' }}>{String(value)}</div>
                    </div>
                  ))}
                </div>
                {(activeCustomer.description || activeCustomer.businessRequirements) && <div style={{ marginTop: '9px', display: 'grid', gap: '7px', color: '#475569', fontSize: '10px' }}>{activeCustomer.description && <div><b>Description:</b> {activeCustomer.description}</div>}{activeCustomer.businessRequirements && <div><b>Business requirements:</b> {activeCustomer.businessRequirements}</div>}</div>}
                {activeCustomer.decisionMakerInfo?.name && <div style={{ marginTop: '9px', color: '#475569', fontSize: '10px' }}><b>Decision maker:</b> {activeCustomer.decisionMakerInfo.name}{activeCustomer.decisionMakerInfo.designation ? ` · ${activeCustomer.decisionMakerInfo.designation}` : ''}{activeCustomer.decisionMakerInfo.mobile ? ` · ${activeCustomer.decisionMakerInfo.mobile}` : ''}{activeCustomer.decisionMakerInfo.email ? ` · ${activeCustomer.decisionMakerInfo.email}` : ''}</div>}
                {(activeCustomer.tags || []).length > 0 && <div style={{ display: 'flex', flexWrap: 'wrap', gap: '5px', marginTop: '9px' }}>{activeCustomer.tags.map((tag: string) => <span key={tag} style={{ padding: '4px 7px', borderRadius: 99, color: '#4338CA', background: '#EEF2FF', fontSize: '9px', fontWeight: 800 }}>{tag}</span>)}</div>}
                {(activeCustomer.attachments || []).length > 0 && <div style={{ marginTop: '9px', display: 'grid', gap: '5px' }}>{activeCustomer.attachments.map((file: any, index: number) => <a key={file._id || index} href={file.fileUrl} target="_blank" rel="noreferrer" style={{ color: '#1D4ED8', fontSize: '10px', fontWeight: 800 }}>{file.fileName || 'Customer attachment'} · {file.uploadedAt ? new Date(file.uploadedAt).toLocaleString('en-IN') : 'time not recorded'} · {file.uploadedBy?.name || file.uploadedByName || 'Uploaded file'}</a>)}</div>}
              </section>

              {/* Editable Business & GST Details Form (Persisted to MongoDB) */}
              <form onSubmit={handleSaveBusinessDetails} style={{ border: '1px solid #E9DCE4', borderRadius: '14px', padding: '14px', backgroundColor: '#FFFFFF', display: 'flex', flexDirection: 'column', gap: '10px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
                  <strong style={{ fontSize: '13px', color: '#3E103E' }}>Business, GSTIN & Segment Details</strong>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <span style={{ fontSize: '11px', fontWeight: 800, color: '#64748B' }}>Segment:</span>
                    <select
                      value={activeCustomer.segment || 'Existing'}
                      onChange={(e) => handleSegmentChange(activeCustomer._id, e.target.value)}
                      className="sales-input"
                      style={{ width: 'auto', padding: '5px 10px', fontSize: '11.5px', fontWeight: 800 }}
                    >
                      {SEGMENTS.map((s) => (
                        <option key={s} value={s}>{s}</option>
                      ))}
                    </select>
                  </div>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '10px' }}>
                  <div>
                    <label style={{ display: 'block', fontSize: '11px', fontWeight: 800, color: '#64748B', marginBottom: '4px' }}>Company Name</label>
                    <input type="text" className="sales-input" value={editCompany} onChange={(e) => setEditCompany(e.target.value)} placeholder="Company name" />
                  </div>
                  <div>
                    <label style={{ display: 'block', fontSize: '11px', fontWeight: 800, color: '#64748B', marginBottom: '4px' }}>GSTIN Number</label>
                    <input type="text" className="sales-input" value={editGst} onChange={(e) => setEditGst(e.target.value.toUpperCase())} placeholder="27XXXXX1234Z5" />
                  </div>
                  <div>
                    <label style={{ display: 'block', fontSize: '11px', fontWeight: 800, color: '#64748B', marginBottom: '4px' }}>City</label>
                    <input type="text" className="sales-input" value={editCity} onChange={(e) => setEditCity(e.target.value)} placeholder="City" />
                  </div>
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '11px', fontWeight: 800, color: '#64748B', marginBottom: '4px' }}>Billing Address</label>
                  <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                    <input type="text" className="sales-input" style={{ flex: 1, minWidth: '220px' }} value={editAddress} onChange={(e) => setEditAddress(e.target.value)} placeholder="Full corporate billing address" />
                    <button
                      type="submit"
                      disabled={savingField === 'profile'}
                      className="sales-btn-primary"
                      style={{ padding: '9px 16px', fontSize: '12px' }}
                    >
                      {savingField === 'profile' ? 'Saving...' : 'Save Details to DB'}
                    </button>
                  </div>
                </div>
              </form>

              {/* Deals & Quotations Linked History */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '12px' }}>
                <div style={{ border: '1px solid #E5E7EB', borderRadius: '14px', padding: '12px', backgroundColor: '#F8FAFC' }}>
                  <strong style={{ display: 'block', fontSize: '12.5px', color: '#0E1828', marginBottom: '8px' }}>
                    Linked Deals ({activeEnriched.custDeals.length})
                  </strong>
                  {activeEnriched.custDeals.length === 0 ? (
                    <div style={{ fontSize: '11.5px', color: '#94A3B8' }}>No deals linked yet.</div>
                  ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                      {activeEnriched.custDeals.map((d) => (
                        <div key={d._id} style={{ backgroundColor: '#FFFFFF', border: '1px solid #E2E8F0', borderRadius: '9px', padding: '9px 10px' }}>
                          <div style={{ minWidth: 0 }}>
                            <div style={{ fontSize: '12px', fontWeight: 800, color: '#0E1828', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{d.dealName || d.dealId}</div>
                            <div style={{ fontSize: '10.5px', color: '#64748B', fontWeight: 700 }}>{d.stage} · {d.probability || 50}% Prob</div>
                            <div style={{ fontSize: '10px', color: '#64748B' }}>{d.dealId} · Owner: {d.ownerName || 'Not recorded'} · Created {d.createdAt ? new Date(d.createdAt).toLocaleString('en-IN') : 'time not recorded'}{d.wonAt ? ` · Won ${new Date(d.wonAt).toLocaleString('en-IN')}` : ''}</div>
                          </div>
                          <div style={{ marginTop: '7px', fontSize: '10px' }}>Deal value <b style={{ color: '#059669' }}>{formatINR(d.dealValue)}</b> · Paid <b style={{ color: '#047857' }}>{formatINR(d.paidAmount || 0)}</b> · Remaining <b style={{ color: '#B45309' }}>{formatINR(Math.max(0, Number(d.dealValue || 0) - Number(d.paidAmount || 0)))}</b></div>
                          {(d.paymentHistory || []).map((payment: any, index: number) => (
                            <div key={payment._id || index} style={{ marginTop: '7px', paddingTop: '7px', borderTop: '1px solid #EEF1F6', fontSize: '10px', color: '#475569' }}>
                              <b>{formatINR(payment.amount)} payment · {payment.status || 'Completed'}</b> · {payment.recordedAt ? new Date(payment.recordedAt).toLocaleString('en-IN') : 'time not recorded'} · {payment.recordedByName || 'User not recorded'}
                              {(payment.paymentMode || payment.transactionId) && <div>{[payment.paymentMode, payment.transactionId ? `Reference ${payment.transactionId}` : ''].filter(Boolean).join(' · ')}</div>}
                              {payment.paymentProof && <a href={payment.paymentProof} download={`payment-proof-${d.dealId || 'deal'}-${index + 1}`} style={{ display: 'inline-block', marginTop: '3px', color: '#1D4ED8', fontWeight: 800 }}>Open payment proof</a>}
                            </div>
                          ))}
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div style={{ border: '1px solid #FDE68A', borderRadius: '14px', padding: '12px', backgroundColor: '#FFFDF4' }}>
                  <strong style={{ display: 'block', fontSize: '12.5px', color: '#0E1828', marginBottom: '8px' }}>
                    Customer Quotations ({activeEnriched.custQuotes.length})
                  </strong>
                  {activeEnriched.custQuotes.length === 0 ? (
                    <div style={{ fontSize: '11.5px', color: '#94A3B8' }}>No quotations issued yet.</div>
                  ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                      {activeEnriched.custQuotes.map((q) => (
                        <div key={q._id} style={{ backgroundColor: '#FFFFFF', border: '1px solid #FDE68A', borderRadius: '9px', padding: '9px 10px' }}>
                          <div>
                            <div style={{ fontSize: '12px', fontWeight: 800, color: '#0E1828' }}>{q.quotationNumber} · {q.title || 'Quotation'}</div>
                            <div style={{ fontSize: '10.5px', color: '#B45309', fontWeight: 700 }}>{q.status} · {q.createdAt || q.quotationDate ? new Date(q.createdAt || q.quotationDate).toLocaleString('en-IN') : 'time not recorded'}</div>
                          </div>
                          <div style={{ marginTop: '5px', fontSize: '10px' }}><b>Total: {formatINR(q.totalAmount)}</b>{q.preparedByName ? ` · Prepared by ${q.preparedByName}` : ''}</div>
                          {(q.lineItems || []).map((line: any, index: number) => <div key={line._id || index} style={{ marginTop: '6px', fontSize: '10px', color: '#475569' }}><b>{line.product}</b> · Qty {line.quantity} · {formatINR(line.total || line.unitPrice)}{line.description ? <div>{line.description}</div> : null}</div>)}
                          {q.termsAndConditions && <div style={{ marginTop: '5px', fontSize: '10px', color: '#475569' }}><b>Terms:</b> {q.termsAndConditions}</div>}
                          {q.agreementDetails && <div style={{ marginTop: '5px', fontSize: '10px', color: '#475569' }}><b>Agreement:</b> {q.agreementDetails}</div>}
                          {q.agreementDocument && <a href={q.agreementDocument} download={`${q.quotationNumber || 'quotation'}-agreement`} style={{ display: 'inline-block', marginTop: '5px', color: '#1D4ED8', fontSize: '10px', fontWeight: 800 }}>Open agreement document</a>}
                          {q.deliveryPreparedAt && <div style={{ marginTop: '5px', fontSize: '10px', color: '#475569' }}>Share prepared via {q.deliveryChannel || 'external'} · {new Date(q.deliveryPreparedAt).toLocaleString('en-IN')}</div>}
                          {q.sentToClientAt && <div style={{ marginTop: '5px', fontSize: '10px', color: '#047857' }}>Marked sent · {new Date(q.sentToClientAt).toLocaleString('en-IN')}</div>}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* Relationship Notes History + Composer */}
              <div style={{ border: '1px solid #EADCE4', borderRadius: '14px', padding: '14px', backgroundColor: '#FFFFFF' }}>
                <strong style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '8px', fontSize: '13px', color: '#0E1828' }}>
                  <Star size={14} color="#B58A45" />
                  Relationship Notes & Interaction History ({(activeCustomer.notes || []).length})
                </strong>
                <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginBottom: '10px' }}>
                  <input
                    type="text"
                    className="sales-input"
                    value={noteText}
                    onChange={(e) => setNoteText(e.target.value)}
                    placeholder="Log customer feedback, commercial requirement, or renewal note..."
                    style={{ flex: '1 1 200px', minWidth: 0 }}
                  />
                  <button
                    type="button"
                    disabled={savingField === 'note' || !noteText.trim()}
                    onClick={handleSaveNote}
                    className="sales-btn-primary"
                    style={{ padding: '9px 14px', fontSize: '12px' }}
                  >
                    <MessageSquare size={13} />
                    {savingField === 'note' ? 'Saving...' : 'Save Note'}
                  </button>
                </div>

                {Array.isArray(activeCustomer.notes) && activeCustomer.notes.length > 0 ? (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', maxHeight: '145px', overflowY: 'auto' }}>
                    {activeCustomer.notes.map((n: any, idx: number) => (
                      <div key={n._id || idx} style={{ backgroundColor: '#FAF7FA', border: '1px solid #F1E8EE', borderRadius: '9px', padding: '8px 11px', display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '10px' }}>
                        <span style={{ fontSize: '12px', fontWeight: 600, color: '#0E1828' }}>{n.text}</span>
                        <span style={{ fontSize: '10.5px', color: '#64748B', fontWeight: 700, flexShrink: 0 }}>
                          {formatShortDate(n.createdAt)}
                        </span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div style={{ fontSize: '11.5px', color: '#94A3B8' }}>
                    No relationship notes logged yet. Add a note above to track client context in MongoDB.
                  </div>
                )}
              </div>

              {/* Unified Customer Action Timeline */}
              <section style={{ border: '1px solid #DCE4EF', borderRadius: '14px', padding: '14px', background: 'linear-gradient(145deg,#FFFFFF,#F8FAFC)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: '10px', marginBottom: '10px', flexWrap: 'wrap' }}>
                  <strong style={{ display: 'flex', alignItems: 'center', gap: '7px', color: '#172554', fontSize: '13px' }}><Clock3 size={15} /> Sales activity history</strong>
                  <span style={{ color: '#64748B', fontSize: '10px' }}>{customerTimeline.length} recorded actions · newest first</span>
                </div>
                {customerTimeline.length ? (
                  <div style={{ display: 'flex', flexDirection: 'column', maxHeight: '340px', overflowY: 'auto' }}>
                    {customerTimeline.map((event: any, index: number) => (
                      <article key={event.id} style={{ display: 'grid', gridTemplateColumns: '16px minmax(0,1fr) auto', gap: '9px', padding: '10px 2px', borderTop: index ? '1px solid #EEF1F6' : 'none', alignItems: 'start' }}>
                        <span style={{ display: 'block', width: '9px', height: '9px', marginTop: '4px', borderRadius: '50%', background: event.type === 'Payment' ? '#059669' : event.type === 'Quotation' ? '#B58A45' : event.type === 'Call' ? '#0D9488' : event.type === 'Task' ? '#2563EB' : '#4F46E5', boxShadow: '0 0 0 3px #EEF2FF' }} />
                        <div style={{ minWidth: 0 }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 7, flexWrap: 'wrap' }}><span style={{ color: '#1E293B', fontSize: '11px', fontWeight: 850 }}>{event.title}</span><span style={{ padding: '2px 6px', borderRadius: 99, color: event.type === 'Payment' ? '#047857' : event.type === 'Quotation' ? '#9A6715' : event.type === 'Call' ? '#0F766E' : event.type === 'Task' ? '#1D4ED8' : '#4338CA', background: event.type === 'Payment' ? '#ECFDF5' : event.type === 'Quotation' ? '#FDF8EE' : event.type === 'Call' ? '#F0FDFA' : event.type === 'Task' ? '#EFF6FF' : '#EEF2FF', fontSize: 8, fontWeight: 900 }}>{event.type}</span></div>
                          {event.description && <div style={{ marginTop: '3px', color: '#64748B', fontSize: '10px', lineHeight: 1.5, overflowWrap: 'anywhere' }}>{event.description}</div>}
                          {event.attachment && <a href={event.attachment} download={event.attachmentName || 'customer-record-attachment'} style={{ display: 'inline-block', marginTop: '4px', color: '#1D4ED8', fontSize: '10px', fontWeight: 800 }}>Open attached proof</a>}
                          <div style={{ marginTop: '4px', color: '#94A3B8', fontSize: '9px' }}>By {event.actorName || 'CRM record'}</div>
                        </div>
                        <time style={{ color: '#475569', fontSize: '9px', fontWeight: 750, textAlign: 'right', whiteSpace: 'nowrap' }}>{event.at.toLocaleString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })}</time>
                      </article>
                    ))}
                  </div>
                ) : <div style={{ padding: '16px', border: '1px dashed #CBD5E1', borderRadius: '10px', color: '#64748B', fontSize: '11px', textAlign: 'center' }}>No customer actions have been recorded yet.</div>}
              </section>

              {/* Footer Direct Communication Row */}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px', borderTop: '1px solid #F1E8EE', paddingTop: '12px' }}>
                <span style={{ fontSize: '11.5px', color: '#64748B', fontWeight: 700 }}>
                  Quick Outreach:
                </span>
                {renderActionButtons(activeCustomer, false, false)}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
