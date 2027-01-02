import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  BellRing,
  Briefcase,
  Calendar,
  Clock,
  Download,
  ExternalLink,
  FileText,
  Flame,
  IndianRupee,
  LayoutGrid,
  Mail,
  MessageSquare,
  Paperclip,
  PhoneCall,
  Pin,
  Plus,
  Search,
  Sparkles,
  Table2,
  Target,
  Trash2,
  X,
} from 'lucide-react';

interface LeadsViewProps {
  leads: any[];
  initialFilter?: string;
  onCreateLead: (payload: any) => Promise<any>;
  onUpdateLead: (id: string, payload: any) => Promise<void>;
  onManageNote: (id: string, payload: any) => Promise<void>;
  onConvertDeal: (id: string, payload: any) => Promise<any>;
  onRecordQuotationDelivery: (id: string, channel: 'email' | 'whatsapp') => Promise<any>;
  onFlagLead: (id: string, payload: any) => Promise<void>;
  onBulkUpdate: (payload: any) => Promise<void>;
  onQuickLogCall: (lead: any) => void;
  onQuickFollowUp: (lead: any) => void;
  onQuickQuote: (lead: any) => void;
  onCreateMeeting?: (payload: any) => Promise<void>;
  onSendDirectMessage?: (lead: any, platform: string, text: string) => Promise<void>;
  onAiAssist: (leadId: string) => Promise<{ summary: string; draft: string; nextBestAction: string } | null>;
}

const LIFECYCLE_STAGES = [
  'New',
  'Assigned',
  'Contacted',
  'Interested',
  'Qualified',
  'Proposal Sent',
  'Negotiation',
  'Won',
  'Lost',
];

const OUTCOME_LABELS = [
  'None',
  'Follow-up Pending',
  'Not Reachable',
  'No Response',
  'Call Back Requested',
  'Not Interested',
  'Invalid Contact',
];

const SOURCES = [
  'All Sources',
  'WhatsApp',
  'Instagram',
  'Facebook',
  'LinkedIn',
  'Website',
  'Phone Call',
  'Referral',
  'Manual Entry',
  'Campaign',
];

const SOURCE_STYLES: Record<string, { bg: string; color: string; border: string }> = {
  WhatsApp: { bg: '#ECFDF5', color: '#047857', border: '#A7F3D0' },
  Instagram: { bg: '#FFF1F2', color: '#BE123C', border: '#FECDD3' },
  LinkedIn: { bg: '#EFF6FF', color: '#1D4ED8', border: '#BFDBFE' },
  Facebook: { bg: '#EEF2FF', color: '#4338CA', border: '#C7D2FE' },
  Website: { bg: '#FAF2F7', color: '#803160', border: '#E4C5D7' },
  'Phone Call': { bg: '#FFFBEB', color: '#B45309', border: '#FDE68A' },
  Referral: { bg: '#F0FDFA', color: '#0F766E', border: '#99F6E4' },
  Campaign: { bg: '#F5F3FF', color: '#6D28D9', border: '#DDD6FE' },
  'Manual Entry': { bg: '#F8FAFC', color: '#475569', border: '#CBD5E1' },
};

const STAGE_STYLES: Record<string, { bg: string; color: string }> = {
  New: { bg: '#EFF6FF', color: '#1D4ED8' },
  Assigned: { bg: '#F3E8FF', color: '#7E22CE' },
  Contacted: { bg: '#E0F2FE', color: '#0369A1' },
  Interested: { bg: '#ECFDF5', color: '#047857' },
  Qualified: { bg: '#EEF2FF', color: '#4338CA' },
  'Proposal Sent': { bg: '#FEF3C7', color: '#B45309' },
  Negotiation: { bg: '#FFEDD5', color: '#C2410C' },
  Won: { bg: '#DCFCE7', color: '#15803D' },
  Lost: { bg: '#FFE4E6', color: '#BE123C' },
};

const formatINR = (v: number) => `₹${Math.round(Number(v) || 0).toLocaleString('en-IN')}`;

const downloadConfirmedQuotationPdf = (quotation: any) => {
  const safe = (value: unknown) => String(value || '').replace(/[^\x20-\x7E]/g, ' ').replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)');
  const lines = [
    'COMMERCIAL QUOTATION',
    `Quotation: ${quotation.quotationNumber || ''}`,
    `Title: ${quotation.title || ''}`,
    `Customer: ${quotation.customerName || ''}`,
    `Final deal amount (INR): ${Number(quotation.totalAmount || 0).toLocaleString('en-IN')}`,
    `Product / service: ${quotation.lineItems?.[0]?.product || ''}`,
    `Scope: ${quotation.lineItems?.[0]?.description || ''}`,
    `Terms: ${quotation.termsAndConditions || ''}`,
    `Agreement: ${quotation.agreementDetails || ''}`,
  ];
  const ops = ['BT', '/F1 12 Tf'];
  let y = 748;
  lines.forEach((line, index) => {
    if (index === 0) ops.push('/F1 18 Tf');
    const chunks = safe(line).match(/.{1,82}/g) || [''];
    chunks.forEach((chunk) => { ops.push(`1 0 0 1 48 ${y} Tm (${chunk}) Tj`); y -= index === 0 ? 30 : 23; });
  });
  ops.push('ET');
  const stream = ops.join('\n');
  const objects = [
    '1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj',
    '2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj',
    '3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >> endobj',
    `4 0 obj << /Length ${stream.length} >> stream\n${stream}\nendstream endobj`,
    '5 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica >> endobj',
  ];
  let pdf = '%PDF-1.4\n';
  const offsets: number[] = [];
  objects.forEach((object) => { offsets.push(pdf.length); pdf += `${object}\n`; });
  const xref = pdf.length;
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n${offsets.map((offset) => `${String(offset).padStart(10, '0')} 00000 n \n`).join('')}trailer << /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`;
  const url = URL.createObjectURL(new Blob([pdf], { type: 'application/pdf' }));
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = `${quotation.quotationNumber || 'Quotation'}.pdf`;
  anchor.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
};

const formatWhatsAppNumber = (rawPhone?: string) => {
  const digits = String(rawPhone || '').replace(/\D/g, '');
  if (!digits) return '';
  if (digits.length === 10) return `91${digits}`;
  if (digits.length === 11 && digits.startsWith('0')) return `91${digits.slice(1)}`;
  return digits;
};

const formatAge = (iso?: string) => {
  if (!iso) return 'New';
  const days = Math.floor((Date.now() - new Date(iso).getTime()) / 86400000);
  if (days <= 0) return 'Today';
  return `${days}d`;
};

export const LeadsView: React.FC<LeadsViewProps> = ({
  leads,
  initialFilter = 'All',
  onCreateLead,
  onUpdateLead,
  onManageNote,
  onConvertDeal,
  onRecordQuotationDelivery,
  onFlagLead,
  onBulkUpdate,
  onQuickLogCall,
  onQuickFollowUp,
  onQuickQuote,
  onCreateMeeting,
  onSendDirectMessage,
  onAiAssist,
}) => {
  const [search, setSearch] = useState('');
  const [stageFilter, setStageFilter] = useState(initialFilter);
  const [sourceFilter, setSourceFilter] = useState('All Sources');
  const [priorityFilter, setPriorityFilter] = useState('All Priorities');
  const [viewMode, setViewMode] = useState<'table' | 'cards'>('table');
  const [sortBy, setSortBy] = useState<'updated' | 'budget' | 'score'>('updated');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [activeLeadId, setActiveLeadId] = useState<string | null>(null);

  // Direct Client Chat / Email Modal state
  const [commModal, setCommModal] = useState<{
    lead: any;
    channel: 'chat' | 'email';
    subject: string;
    message: string;
    sending: boolean;
    sentSuccess: string | null;
  } | null>(null);
  const [meetingModal, setMeetingModal] = useState<{
    lead: any;
    title: string;
    scheduledAt: string;
    mode: string;
    location: string;
    notes: string;
  } | null>(null);
  const [savingMeeting, setSavingMeeting] = useState(false);
  const [dealConfirmModal, setDealConfirmModal] = useState<{
    lead: any;
    dealName: string;
    dealValue: string;
    productService: string;
    quotationTitle: string;
    quotationDescription: string;
    termsAndConditions: string;
    agreementDetails: string;
    agreementDocument: string;
    paymentAmount: string;
    paymentMode: string;
    transactionId: string;
    error: string;
    savedQuotation?: any;
    savedDeal?: any;
  } | null>(null);
  const [savingDealConfirmation, setSavingDealConfirmation] = useState(false);

  const openDealConfirmation = (lead: any) => {
    const productService = lead.productInterestedIn || lead.projectType || '';
    setDealConfirmModal({
      lead,
      dealName: `${lead.companyName || lead.customerName} - ${productService}`,
      dealValue: Number(lead.estimatedBudget ?? lead.estimatedValue) > 0 ? String(Number(lead.estimatedBudget ?? lead.estimatedValue)) : '',
      productService,
      quotationTitle: `Final quotation - ${lead.companyName || lead.customerName}`,
      quotationDescription: lead.businessRequirements || lead.originalInquiryMessage || '',
      termsAndConditions: '',
      agreementDetails: '',
      agreementDocument: '',
      paymentAmount: '',
      paymentMode: '',
      transactionId: '',
      error: '',
    });
  };

  const submitDealConfirmation = async () => {
    if (!dealConfirmModal || savingDealConfirmation) return;
    const dealValue = Number(dealConfirmModal.dealValue);
    if (!Number.isFinite(dealValue) || dealValue <= 0) {
      setDealConfirmModal({ ...dealConfirmModal, error: 'Enter the final agreed deal amount.' });
      return;
    }
    if (!dealConfirmModal.dealName.trim() || !dealConfirmModal.productService.trim() || !dealConfirmModal.quotationTitle.trim() || !dealConfirmModal.quotationDescription.trim()) {
      setDealConfirmModal({ ...dealConfirmModal, error: 'Complete the deal name, product or service, quotation title, and quotation scope.' });
      return;
    }

    setSavingDealConfirmation(true);
    try {
      const result = await onConvertDeal(dealConfirmModal.lead._id, {
        dealName: dealConfirmModal.dealName.trim(),
        dealValue,
        productService: dealConfirmModal.productService.trim(),
        stage: 'Won',
        quotation: {
          title: dealConfirmModal.quotationTitle.trim(),
          description: dealConfirmModal.quotationDescription.trim(),
          termsAndConditions: dealConfirmModal.termsAndConditions.trim(),
          agreementDetails: dealConfirmModal.agreementDetails.trim(),
          agreementDocument: dealConfirmModal.agreementDocument,
        },
        paymentReceived: {
          amount: dealConfirmModal.paymentAmount ? Number(dealConfirmModal.paymentAmount) : 0,
          paymentMode: dealConfirmModal.paymentMode,
          transactionId: dealConfirmModal.transactionId.trim(),
        },
      });
      setActiveLeadId(null);
      if (!result?.data?.quotation) throw new Error('Deal saved, but the quotation response was missing. Refresh the page to review the saved record.');
      setDealConfirmModal({ ...dealConfirmModal, savedQuotation: result.data.quotation, savedDeal: result.data.deal, error: '' });
    } catch (err: any) {
      setDealConfirmModal({ ...dealConfirmModal, error: err?.message || 'Could not confirm this deal. Please try again.' });
    } finally {
      setSavingDealConfirmation(false);
    }
  };

  const shareConfirmedQuotation = async (channel: 'email' | 'whatsapp') => {
    if (!dealConfirmModal?.savedQuotation) return;
    const quote = dealConfirmModal.savedQuotation;
    const phone = String(quote.customerPhone || dealConfirmModal.lead.phone || '').replace(/\D/g, '');
    const email = String(quote.customerEmail || dealConfirmModal.lead.email || '').trim();
    if (channel === 'whatsapp' && !phone) {
      setDealConfirmModal({ ...dealConfirmModal, error: 'This customer has no saved phone number for WhatsApp.' });
      return;
    }
    if (channel === 'email' && !email) {
      setDealConfirmModal({ ...dealConfirmModal, error: 'This customer has no saved email address.' });
      return;
    }
    const deliveryWindow = window.open('about:blank', '_blank');
    try {
      await onRecordQuotationDelivery(quote._id, channel);
      downloadConfirmedQuotationPdf(quote);
      const body = `Hello ${quote.customerName || dealConfirmModal.lead.customerName},\n\nPlease find quotation ${quote.quotationNumber} (${quote.title}) for ${formatINR(Number(quote.totalAmount || 0))}. The PDF has been downloaded; attach it to this message before sending.\n\nRegards`;
      const url = channel === 'whatsapp'
        ? `https://wa.me/${phone.length === 10 ? `91${phone}` : phone}?text=${encodeURIComponent(body)}`
        : `mailto:${encodeURIComponent(email)}?subject=${encodeURIComponent(`Quotation ${quote.quotationNumber} - ${quote.title}`)}&body=${encodeURIComponent(body)}`;
      if (deliveryWindow) deliveryWindow.location.href = url;
      else window.open(url, '_blank', 'noopener,noreferrer');
    } catch (err: any) {
      deliveryWindow?.close();
      setDealConfirmModal({ ...dealConfirmModal, error: err?.message || 'Could not prepare the quotation share.' });
    }
  };

  const readOptionalAttachment = (file: File | undefined, field: 'agreementDocument') => {
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      setDealConfirmModal((current) => current ? { ...current, error: 'Each PDF or image attachment must be 2 MB or smaller.' } : current);
      return;
    }
    if (!(file.type === 'application/pdf' || ['image/png', 'image/jpeg'].includes(file.type))) {
      setDealConfirmModal((current) => current ? { ...current, error: 'Choose a PDF, PNG, or JPG file.' } : current);
      return;
    }
    const reader = new FileReader();
    reader.onload = () => setDealConfirmModal((current) => current ? { ...current, [field]: String(reader.result || ''), error: '' } : current);
    reader.readAsDataURL(file);
  };

  const [createOpen, setCreateOpen] = useState(false);
  const [newLead, setNewLead] = useState({
    customerName: '',
    companyName: '',
    phone: '',
    email: '',
    location: '',
    source: 'WhatsApp',
    productInterestedIn: 'Enterprise CRM Suite',
    estimatedBudget: '150000',
    expectedTimeline: '30 Days',
    priority: 'High',
    originalInquiryMessage: '',
    businessRequirements: '',
  });

  const [noteInput, setNoteInput] = useState('');
  const [noteInternal, setNoteInternal] = useState(true);
  const [aiResult, setAiResult] = useState<{ summary: string; draft: string; nextBestAction: string } | null>(null);
  const [aiLoading, setAiLoading] = useState(false);

  const activeLead = useMemo(
    () => leads.find((l) => l._id === activeLeadId) || null,
    [leads, activeLeadId]
  );

  const summaryStats = useMemo(() => {
    const totalValue = leads.reduce((s, l) => s + (Number(l.estimatedBudget ?? l.estimatedValue) || 0), 0);
    const hotCount = leads.filter((l) => l.priority === 'Urgent' || l.priority === 'High').length;
    const overdueCount = leads.filter(
      (l) => l.nextFollowUpAt && new Date(l.nextFollowUpAt) < new Date() && l.lifecycleStage !== 'Won' && l.lifecycleStage !== 'Lost'
    ).length;
    const wonCount = leads.filter((l) => l.lifecycleStage === 'Won').length;
    return { totalValue, hotCount, overdueCount, wonCount };
  }, [leads]);

  const filteredLeads = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = leads.filter((l) => {
      if (stageFilter === 'Uncontacted' && l.lastContactedAt) return false;
      else if (stageFilter === 'Overdue' && !(l.nextFollowUpAt && new Date(l.nextFollowUpAt) < new Date())) return false;
      else if (stageFilter === 'Reminded' && !(l.nextFollowUpAt && l.lifecycleStage !== 'Won' && l.lifecycleStage !== 'Lost')) return false;
      else if (stageFilter === 'High Priority' && l.priority !== 'High' && l.priority !== 'Urgent') return false;
      else if (
        stageFilter !== 'All' &&
        stageFilter !== 'Uncontacted' &&
        stageFilter !== 'Overdue' &&
        stageFilter !== 'Reminded' &&
        stageFilter !== 'High Priority' &&
        l.lifecycleStage !== stageFilter
      ) {
        return false;
      }

      const src = l.source || l.leadSource || 'Manual Entry';
      if (sourceFilter !== 'All Sources' && src !== sourceFilter) return false;
      if (priorityFilter !== 'All Priorities' && l.priority !== priorityFilter) return false;
      if (!q) return true;
      const hay = `${l.leadId} ${l.customerName} ${l.companyName || ''} ${l.phone} ${l.email || ''} ${l.location || ''} ${l.productInterestedIn || ''}`.toLowerCase();
      return hay.includes(q);
    });

    return [...list].sort((a, b) => {
      if (sortBy === 'budget') return (Number(b.estimatedBudget ?? b.estimatedValue) || 0) - (Number(a.estimatedBudget ?? a.estimatedValue) || 0);
      if (sortBy === 'score') return (Number(b.leadScore) || 0) - (Number(a.leadScore) || 0);
      return new Date(b.updatedAt || b.createdAt).getTime() - new Date(a.updatedAt || a.createdAt).getTime();
    });
  }, [leads, search, stageFilter, sourceFilter, priorityFilter, sortBy]);

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await onCreateLead({
      ...newLead,
      estimatedBudget: Number(newLead.estimatedBudget) || 0,
    });
    setCreateOpen(false);
    setNewLead({
      customerName: '',
      companyName: '',
      phone: '',
      email: '',
      location: '',
      source: 'WhatsApp',
      productInterestedIn: 'Enterprise CRM Suite',
      estimatedBudget: '150000',
      expectedTimeline: '30 Days',
      priority: 'High',
      originalInquiryMessage: '',
      businessRequirements: '',
    });
  };

  const handleRunAi = async (leadId: string) => {
    setAiLoading(true);
    try {
      const res = await onAiAssist(leadId);
      setAiResult(res);
    } finally {
      setAiLoading(false);
    }
  };

  const toggleAllFiltered = (checked: boolean) => {
    if (checked) {
      setSelectedIds(filteredLeads.map((l) => l._id));
    } else {
      setSelectedIds([]);
    }
  };

  const handleStageUpdate = (lead: any, nextStage: string) => {
    if (nextStage === 'Lost') {
      const reason = window.prompt('Enter mandatory Lost reason:');
      if (reason && reason.trim()) {
        onUpdateLead(lead._id, { lifecycleStage: 'Lost', lostReason: reason.trim() });
      }
    } else {
      onUpdateLead(lead._id, { lifecycleStage: nextStage });
    }
  };

  const openDirectComm = (lead: any, channel: 'chat' | 'email') => {
    setCommModal({
      lead,
      channel,
      subject: `${lead.productInterestedIn || 'CRM Proposal'} â€” Follow-up for ${lead.companyName || lead.customerName}`,
      message:
        channel === 'chat'
          ? `Namaste ${lead.customerName}, checking in regarding ${lead.productInterestedIn || 'our CRM solution'}. Would you be free for a quick 10-min call today?`
          : `Dear ${lead.customerName},\n\nThank you for your interest in ${lead.productInterestedIn || 'our Enterprise CRM Suite'}. Please find our discussion summary below and let us know a convenient slot to review the commercial quotation.\n\nWarm regards,\nSales Team`,
      sending: false,
      sentSuccess: null,
    });
  };

  const submitDirectComm = async (e: React.FormEvent, launchExternal = true) => {
    e.preventDefault();
    if (!commModal || !commModal.message.trim()) return;
    setCommModal((prev) => (prev ? { ...prev, sending: true } : null));
    try {
      const platform = commModal.channel === 'email' ? 'Email' : 'WhatsApp Business';
      const formattedText =
        commModal.channel === 'email'
          ? `[Subject: ${commModal.subject}]\n${commModal.message}`
          : commModal.message;

      if (launchExternal) {
        if (commModal.channel === 'chat') {
          const waNum = formatWhatsAppNumber(commModal.lead.phone);
          if (waNum) {
            window.open(
              `https://wa.me/${waNum}?text=${encodeURIComponent(commModal.message)}`,
              '_blank',
              'noopener,noreferrer'
            );
          }
        } else if (commModal.lead.email) {
          window.location.href = `mailto:${commModal.lead.email}?subject=${encodeURIComponent(commModal.subject)}&body=${encodeURIComponent(commModal.message)}`;
        }
      }

      if (onSendDirectMessage) {
        await onSendDirectMessage(commModal.lead, platform, formattedText);
      }
      setCommModal((prev) =>
        prev
          ? {
              ...prev,
              sending: false,
              sentSuccess: `${commModal.channel === 'email' ? 'Email' : 'WhatsApp message'} sent & logged directly for ${commModal.lead.customerName}.`,
            }
          : null
      );
    } catch {
      setCommModal((prev) => (prev ? { ...prev, sending: false } : null));
    }
  };

  const handleDirectEmail = (lead: any) => {
    const subject = `${lead.productInterestedIn || 'CRM Proposal'} â€” Follow-up for ${lead.companyName || lead.customerName}`;
    const body = `Dear ${lead.customerName},\n\nThank you for your interest in ${lead.productInterestedIn || 'our Enterprise CRM Suite'}. Please let us know a convenient time to discuss requirements & commercial proposal.\n\nWarm regards,\nSales Team`;
    if (lead.email) {
      window.location.href = `mailto:${lead.email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
      if (onSendDirectMessage) {
        void onSendDirectMessage(lead, 'Email', `[Subject: ${subject}]\n${body}`);
      }
      return;
    }
    openDirectComm(lead, 'email');
  };

  const renderDirectActions = (lead: any, layout: 'grid3' | 'row' = 'grid3', include360 = true) => {
    const pills = [
      {
        key: 'call',
        label: 'Call',
        icon: PhoneCall,
        bg: 'linear-gradient(135deg, #10B981 0%, #059669 100%)',
        shadow: '0 3px 9px rgba(5, 150, 105, 0.28)',
        color: '#FFFFFF',
        title: `Call ${lead.customerName} (${lead.phone})`,
        onClick: () => onQuickLogCall(lead),
      },
      {
        key: 'chat',
        label: 'Chat',
        icon: MessageSquare,
        bg: 'linear-gradient(135deg, #14B8A6 0%, #0F766E 100%)',
        shadow: '0 3px 9px rgba(15, 118, 110, 0.28)',
        color: '#FFFFFF',
        title: `Chat / WhatsApp ${lead.customerName}`,
        onClick: () => openDirectComm(lead, 'chat'),
      },
      {
        key: 'email',
        label: 'Email',
        icon: Mail,
        bg: 'linear-gradient(135deg, #3B82F6 0%, #1D4ED8 100%)',
        shadow: '0 3px 9px rgba(29, 78, 216, 0.28)',
        color: '#FFFFFF',
        title: lead.email ? `Direct Email ${lead.email}` : `Compose Email for ${lead.customerName}`,
        onClick: () => handleDirectEmail(lead),
      },
      {
        key: 'remind',
        label: 'Remind',
        icon: BellRing,
        bg: 'linear-gradient(135deg, #F59E0B 0%, #D97706 100%)',
        shadow: '0 3px 9px rgba(217, 119, 6, 0.28)',
        color: '#FFFFFF',
        title: `Set Reminder / Follow-up for ${lead.customerName}`,
        onClick: () => onQuickFollowUp(lead),
      },
      {
        key: 'quote',
        label: 'Quote',
        icon: FileText,
        bg: 'linear-gradient(135deg, #8B5CF6 0%, #6D28D9 100%)',
        shadow: '0 3px 9px rgba(109, 40, 217, 0.28)',
        color: '#FFFFFF',
        title: `Send Quotation to ${lead.customerName}`,
        onClick: () => onQuickQuote(lead),
      },
      {
        key: 'meeting',
        label: 'Meeting',
        icon: Calendar,
        bg: 'linear-gradient(135deg, #0EA5E9 0%, #0284C7 100%)',
        shadow: '0 3px 9px rgba(2, 132, 199, 0.28)',
        color: '#FFFFFF',
        title: `Arrange Meeting with ${lead.customerName}`,
        onClick: () => {
          const dt = new Date(Date.now() + 24 * 60 * 60 * 1000);
          dt.setMinutes(0, 0, 0);
          const localIso = new Date(dt.getTime() - dt.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
          setMeetingModal({
            lead,
            title: `Product Demo — ${lead.customerName}`,
            scheduledAt: localIso,
            mode: 'Video Call',
            location: '',
            notes: '',
          });
        },
      },
      ...(!lead.convertedDealId
        ? [
            {
              key: 'confirm-deal',
              label: 'Confirm Deal',
              icon: Briefcase,
              bg: 'linear-gradient(135deg, #1D4ED8 0%, #1E3A8A 100%)',
              shadow: '0 3px 9px rgba(30, 58, 138, 0.25)',
              color: '#FFFFFF',
              title: `Confirm the final deal and quotation for ${lead.customerName}`,
              onClick: () => openDealConfirmation(lead),
            },
          ]
        : []),
      ...(include360
        ? [
            {
              key: '360',
              label: '360°',
              icon: Sparkles,
              bg: 'linear-gradient(135deg, #803160 0%, #3E103E 100%)',
              shadow: '0 3px 10px rgba(62, 16, 62, 0.3)',
              color: '#FDE68A',
              title: `Open 360° Lead Details for ${lead.customerName}`,
              onClick: () => {
                setActiveLeadId(lead._id);
                setAiResult(null);
              },
            },
          ]
        : []),
    ];

    return (
      <div
        style={
          layout === 'grid3'
            ? {
                display: 'grid',
                gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
                gap: '5px',
                width: '100%',
                boxSizing: 'border-box',
              }
            : {
                display: 'flex',
                flexWrap: 'wrap',
                alignItems: 'center',
                gap: '6px',
              }
        }
      >
        {pills.map((p) => {
          const Icon = p.icon;
          return (
            <button
              key={p.key}
              type="button"
              onClick={p.onClick}
              title={p.title}
              className="sales-action-pill"
              style={{
                background: p.bg,
                color: p.color,
                boxShadow: p.shadow,
                padding: layout === 'grid3' ? '6px 4px' : '7px 11px',
                width: layout === 'grid3' ? '100%' : undefined,
                minWidth: 0,
                overflow: 'hidden',
                textOverflow: 'ellipsis',
              }}
            >
              <Icon size={12} style={{ flexShrink: 0 }} />
              <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>{p.label}</span>
            </button>
          );
        })}
      </div>
    );
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      {/* Premium Header Banner & View Switcher (Table / Cards / Kanban) */}
      <div className="sales-header-card" style={{ background: 'linear-gradient(135deg, #FFFFFF 0%, #FDF8FB 100%)' }}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
            <h2 style={{ margin: 0, fontSize: '20px', fontWeight: 900, color: '#3E103E' }}>
              My Assigned Leads ({filteredLeads.length})
            </h2>
            <span style={{ fontSize: '10.5px', fontWeight: 800, padding: '3px 9px', borderRadius: '999px', backgroundColor: '#ECFDF5', color: '#047857', border: '1px solid #A7F3D0', display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
              <span className="sales-pulse-dot" style={{ backgroundColor: '#10B981', width: '6px', height: '6px' }} />
              Live Database Sync
            </span>
          </div>
          <p style={{ margin: '3px 0 0', fontSize: '12px', color: '#64748B' }}>
            Direct 1-click Call, WhatsApp Chat, Email, Follow-up Reminder & Quotation per prospect
          </p>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px', alignItems: 'center' }}>
          <div className="sales-pill-tabs">
            <button
              type="button"
              onClick={() => setViewMode('table')}
              className={`sales-pill-tab ${viewMode === 'table' ? 'active' : ''}`}
              style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}
            >
              <Table2 size={14} /> Table
            </button>
            <button
              type="button"
              onClick={() => setViewMode('cards')}
              className={`sales-pill-tab ${viewMode === 'cards' ? 'active' : ''}`}
              style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}
            >
              <LayoutGrid size={14} /> Cards
            </button>
          </div>

          <button type="button" onClick={() => setCreateOpen(true)} className="sales-btn-primary">
            <Plus size={15} /> Log New Lead
          </button>
        </div>
      </div>

      {/* Colorful Mini KPI Strip */}
      <div className="sales-hero-4">
        {[
          {
            label: 'TOTAL PIPELINE VALUE',
            value: formatINR(summaryStats.totalValue),
            sub: `${leads.length} assigned prospects`,
            color: '#803160',
            bg: 'linear-gradient(145deg, #FFFFFF 0%, #FAF0F6 100%)',
            border: '#EBD3E2',
            icon: IndianRupee,
            filter: 'All',
          },
          {
            label: 'HIGH / URGENT LEADS',
            value: summaryStats.hotCount,
            sub: 'High-conversion priority',
            color: '#2563EB',
            bg: 'linear-gradient(145deg, #FFFFFF 0%, #EFF6FF 100%)',
            border: '#BFDBFE',
            icon: Flame,
            filter: 'High Priority',
          },
          {
            label: 'SLA / OVERDUE ALERTS',
            value: summaryStats.overdueCount,
            sub: 'Requires immediate action',
            color: '#E11D48',
            bg: 'linear-gradient(145deg, #FFFFFF 0%, #FFF1F2 100%)',
            border: '#FECDD3',
            icon: Clock,
            filter: 'Overdue',
          },
          {
            label: 'CONVERTED / WON',
            value: summaryStats.wonCount,
            sub: `${leads.length > 0 ? Math.round((summaryStats.wonCount / leads.length) * 100) : 0}% Lead-to-Win`,
            color: '#059669',
            bg: 'linear-gradient(145deg, #FFFFFF 0%, #ECFDF5 100%)',
            border: '#A7F3D0',
            icon: Target,
            filter: 'Won',
          },
        ].map((tile, idx) => {
          const Icon = tile.icon;
          return (
            <button
              key={tile.label}
              type="button"
              onClick={() => setStageFilter(tile.filter)}
              className="sales-card-anim sales-sheen-card"
              style={{
                textAlign: 'left',
                background: tile.bg,
                border: `1px solid ${tile.border}`,
                borderLeft: `4px solid ${tile.color}`,
                borderRadius: '16px',
                padding: '13px 15px',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '10px',
                animationDelay: `${idx * 55}ms`,
              }}
            >
              <div>
                <div style={{ fontSize: '10px', fontWeight: 900, color: '#475569' }}>{tile.label}</div>
                <div style={{ fontSize: '21px', fontWeight: 900, color: tile.color, marginTop: '2px' }}>{tile.value}</div>
                <div style={{ fontSize: '11px', color: '#64748B', fontWeight: 600 }}>{tile.sub}</div>
              </div>
              <div style={{ width: '34px', height: '34px', borderRadius: '10px', backgroundColor: '#FFFFFF', border: `1px solid ${tile.border}`, color: tile.color, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                <Icon size={16} />
              </div>
            </button>
          );
        })}
      </div>

      {/* Search, Filters & Bulk Toolbar */}
      <div className="sales-card" style={{ padding: '14px 16px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', alignItems: 'center' }}>
          <div style={{ flex: '1 1 230px', display: 'flex', alignItems: 'center', gap: '8px', backgroundColor: '#FAF7F9', border: '1px solid #E2D5DD', borderRadius: '11px', padding: '8px 12px' }}>
            <Search size={14} color="#803160" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search Lead ID, Customer, Company, Phone, Email..."
              style={{ border: 'none', background: 'transparent', outline: 'none', width: '100%', fontSize: '12.5px' }}
            />
          </div>
          <select value={sourceFilter} onChange={(e) => setSourceFilter(e.target.value)} className="sales-input" style={{ width: 'auto', minWidth: '130px', fontWeight: 700 }}>
            {SOURCES.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
          <select value={priorityFilter} onChange={(e) => setPriorityFilter(e.target.value)} className="sales-input" style={{ width: 'auto', minWidth: '125px', fontWeight: 700 }}>
            {['All Priorities', 'Urgent', 'High', 'Medium', 'Low'].map((p) => <option key={p} value={p}>{p}</option>)}
          </select>
          <select value={sortBy} onChange={(e) => setSortBy(e.target.value as any)} className="sales-input" style={{ width: 'auto', minWidth: '155px', fontWeight: 700 }}>
            <option value="updated">Sort: Recently Updated</option>
            <option value="budget">Sort: Highest Value</option>
            <option value="score">Sort: AI Lead Score</option>
          </select>
        </div>

        <div style={{ display: 'flex', gap: '6px', overflowX: 'auto', paddingBottom: '2px' }}>
          {['All', 'Reminded', 'New', 'Uncontacted', 'Assigned', 'Contacted', 'Interested', 'Qualified', 'Proposal Sent', 'Negotiation', 'Won', 'Lost', 'Overdue', 'High Priority'].map((pill) => (
            <button
              key={pill}
              type="button"
              onClick={() => setStageFilter(pill)}
              className={`sales-chip ${stageFilter === pill ? 'active' : ''}`}
              style={{ padding: '5px 12px', fontSize: '11.5px' }}
            >
              {pill}
            </button>
          ))}
        </div>

        {selectedIds.length > 0 && (
          <div style={{ backgroundColor: '#FAF0F6', border: '1px solid #DFC9D6', borderRadius: '11px', padding: '9px 13px', display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
            <span style={{ fontSize: '12px', fontWeight: 900, color: '#3E103E' }}>
              {selectedIds.length} Lead(s) Selected
            </span>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
              <button
                type="button"
                onClick={() => {
                  onBulkUpdate({ leadIds: selectedIds, lifecycleStage: 'Contacted' });
                  setSelectedIds([]);
                }}
                className="sales-btn-primary"
                style={{ padding: '6px 11px', fontSize: '11px' }}
              >
                Mark Contacted
              </button>
              <button
                type="button"
                onClick={() => {
                  onBulkUpdate({ leadIds: selectedIds, priority: 'High' });
                  setSelectedIds([]);
                }}
                className="sales-btn-amber"
                style={{ padding: '6px 11px', fontSize: '11px' }}
              >
                Set High Priority
              </button>
              <button type="button" onClick={() => setSelectedIds([])} className="sales-btn-secondary" style={{ padding: '6px 11px', fontSize: '11px' }}>
                Clear
              </button>
            </div>
          </div>
        )}
      </div>

      {/* VIEW 1: CLEAN COLORFUL ENTERPRISE TABLE (DEFAULT) */}
      {viewMode === 'table' && (
        <div className="sales-card" style={{ overflowX: 'auto' }}>
          <table className="sales-table">
            <thead>
              <tr>
                <th style={{ width: '34px' }}>
                  <input
                    type="checkbox"
                    checked={filteredLeads.length > 0 && selectedIds.length === filteredLeads.length}
                    onChange={(e) => toggleAllFiltered(e.target.checked)}
                    aria-label="Select all leads"
                  />
                </th>
                <th>Lead & Account</th>
                <th>Contact & Product</th>
                <th>Source</th>
                <th>Stage (Quick Edit)</th>
                <th>Priority & Score</th>
                <th>Est. Value</th>
                <th style={{ textAlign: 'right' }}>Direct Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredLeads.map((l) => {
                const src = l.source || l.leadSource || 'Manual Entry';
                const srcStyle = SOURCE_STYLES[src] || SOURCE_STYLES['Manual Entry'];
                const stageStyle = STAGE_STYLES[l.lifecycleStage] || STAGE_STYLES.Assigned;
                const val = Number(l.estimatedBudget ?? l.estimatedValue) || 0;
                const score = Number(l.leadScore) || 65;
                const isOverdue =
                  l.nextFollowUpAt &&
                  new Date(l.nextFollowUpAt) < new Date() &&
                  l.lifecycleStage !== 'Won' &&
                  l.lifecycleStage !== 'Lost';
                const slaBreach = !l.firstContactedAt && l.slaDeadlineAt && new Date(l.slaDeadlineAt) < new Date();
                const initials = (l.customerName || 'LD').slice(0, 2).toUpperCase();

                return (
                  <tr key={l._id}>
                    <td>
                      <input
                        type="checkbox"
                        checked={selectedIds.includes(l._id)}
                        onChange={(e) =>
                          setSelectedIds((prev) =>
                            e.target.checked ? [...prev, l._id] : prev.filter((x) => x !== l._id)
                          )
                        }
                      />
                    </td>
                    <td>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                        <div
                          style={{
                            width: '34px',
                            height: '34px',
                            borderRadius: '10px',
                            background: 'linear-gradient(135deg, #3E103E, #803160)',
                            color: '#FDE68A',
                            fontWeight: 900,
                            fontSize: '12px',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            flexShrink: 0,
                          }}
                        >
                          {initials}
                        </div>
                        <div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '5px', flexWrap: 'wrap' }}>
                            <span style={{ fontSize: '10.5px', fontWeight: 900, color: '#803160' }}>{l.leadId}</span>
                            {l.isPinned && <Pin size={12} color="#B58A45" />}
                            {l.unreadMessagesCount > 0 && (
                              <span style={{ fontSize: '9.5px', fontWeight: 900, backgroundColor: '#16A36A', color: '#FFFFFF', padding: '1px 6px', borderRadius: '999px' }}>
                                {l.unreadMessagesCount} Msg
                              </span>
                            )}
                            {isOverdue && (
                              <span style={{ fontSize: '9.5px', fontWeight: 900, backgroundColor: '#FFF1F2', color: '#BE123C', border: '1px solid #FECDD3', padding: '1px 6px', borderRadius: '999px' }}>
                                Overdue
                              </span>
                            )}
                            {slaBreach && (
                              <span style={{ fontSize: '9.5px', fontWeight: 900, backgroundColor: '#FEF3C7', color: '#B45309', padding: '1px 6px', borderRadius: '999px' }}>
                                SLA Due
                              </span>
                            )}
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              setActiveLeadId(l._id);
                              setAiResult(null);
                            }}
                            style={{ border: 'none', background: 'none', padding: 0, fontWeight: 900, fontSize: '13px', color: '#0E1828', cursor: 'pointer', textAlign: 'left' }}
                          >
                            {l.customerName}
                          </button>
                          <div style={{ fontSize: '11px', color: '#64748B' }}>
                            {l.companyName || 'Direct Prospect'} • {formatAge(l.createdAt)}
                          </div>
                        </div>
                      </div>
                    </td>

                    <td>
                      <div style={{ fontWeight: 700, color: '#1E293B' }}>{l.phone}</div>
                      {l.email && <div style={{ fontSize: '11px', color: '#64748B' }}>{l.email}</div>}
                      <div style={{ fontSize: '11px', color: '#803160', fontWeight: 700, marginTop: '2px' }}>
                        {l.productInterestedIn || 'CRM Suite'}
                      </div>
                    </td>

                    <td>
                      <span
                        style={{
                          backgroundColor: srcStyle.bg,
                          color: srcStyle.color,
                          border: `1px solid ${srcStyle.border}`,
                          fontSize: '11px',
                          fontWeight: 800,
                          padding: '3px 9px',
                          borderRadius: '999px',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        {src}
                      </span>
                    </td>

                    <td>
                      <select
                        value={l.lifecycleStage}
                        onChange={(e) => handleStageUpdate(l, e.target.value)}
                        style={{
                          backgroundColor: stageStyle.bg,
                          color: stageStyle.color,
                          border: '1px solid rgba(0,0,0,0.08)',
                          borderRadius: '9px',
                          padding: '5px 8px',
                          fontSize: '11.5px',
                          fontWeight: 800,
                          cursor: 'pointer',
                        }}
                      >
                        {LIFECYCLE_STAGES.map((st) => (
                          <option key={st} value={st}>{st}</option>
                        ))}
                      </select>
                    </td>

                    <td>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', minWidth: '105px' }}>
                        <span
                          style={{
                            alignSelf: 'flex-start',
                            fontSize: '10.5px',
                            fontWeight: 800,
                            padding: '2px 7px',
                            borderRadius: '999px',
                            backgroundColor: l.priority === 'Urgent' || l.priority === 'High' ? '#FFF1F2' : '#F1F5F9',
                            color: l.priority === 'Urgent' || l.priority === 'High' ? '#E11D48' : '#475569',
                          }}
                        >
                          {l.priority} • {score}/100
                        </span>
                        <div style={{ width: '100%', height: '5px', backgroundColor: '#F1E8EE', borderRadius: '999px', overflow: 'hidden' }}>
                          <div
                            style={{
                              width: `${Math.min(100, Math.max(10, score))}%`,
                              height: '100%',
                              background: score >= 80 ? '#16A36A' : score >= 55 ? '#D97706' : '#803160',
                              borderRadius: '999px',
                            }}
                          />
                        </div>
                      </div>
                    </td>

                    <td>
                      <span style={{ fontSize: '14px', fontWeight: 900, color: '#059669' }}>
                        {formatINR(val)}
                      </span>
                    </td>

                    <td>
                      <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                        {renderDirectActions(l, 'grid3', true)}
                      </div>
                    </td>
                  </tr>
                );
              })}

              {filteredLeads.length === 0 && (
                <tr>
                  <td colSpan={8} style={{ padding: '38px', textAlign: 'center', color: '#64748B' }}>
                    No assigned leads match this filter. Click <strong>"+ Log New Lead"</strong> to capture a lead.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* VIEW 2: ANIMATED EXECUTIVE CLIENT CARDS GRID (WITH DIRECT CALL, CHAT, EMAIL, REMIND & QUOTE) */}
      {viewMode === 'cards' && (
        <div className="sales-customer-grid">
          {filteredLeads.length === 0 ? (
            <div className="sales-card" style={{ gridColumn: '1 / -1', padding: '36px', textAlign: 'center', color: '#64748B' }}>
              No assigned leads match this filter. Click "+ Log New Lead" to capture a lead.
            </div>
          ) : (
            filteredLeads.map((l, idx) => {
              const src = l.source || l.leadSource || 'Manual Entry';
              const srcStyle = SOURCE_STYLES[src] || SOURCE_STYLES['Manual Entry'];
              const stageStyle = STAGE_STYLES[l.lifecycleStage] || STAGE_STYLES.Assigned;
              const val = Number(l.estimatedBudget ?? l.estimatedValue) || 0;
              const score = Number(l.leadScore) || 65;
              const isOverdue =
                l.nextFollowUpAt &&
                new Date(l.nextFollowUpAt) < new Date() &&
                l.lifecycleStage !== 'Won' &&
                l.lifecycleStage !== 'Lost';
              const initials = (l.customerName || 'LD').slice(0, 2).toUpperCase();

              return (
                <div
                  key={l._id}
                  className="sales-card-anim sales-sheen-card"
                  style={{
                    backgroundColor: '#FFFFFF',
                    borderRadius: '18px',
                    padding: '16px',
                    border: '1px solid #E8DCE4',
                    borderTop: '4px solid #803160',
                    boxShadow: '0 6px 20px rgba(62, 16, 62, 0.05)',
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'space-between',
                    gap: '12px',
                    animationDelay: `${Math.min(idx * 55, 320)}ms`,
                  }}
                >
                  {/* Card Top Identity */}
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                        <input
                          type="checkbox"
                          checked={selectedIds.includes(l._id)}
                          onChange={(e) =>
                            setSelectedIds((prev) =>
                              e.target.checked ? [...prev, l._id] : prev.filter((x) => x !== l._id)
                            )
                          }
                        />
                        <span style={{ backgroundColor: '#3E103E', color: '#FDE68A', fontSize: '10.5px', fontWeight: 900, padding: '2px 8px', borderRadius: '6px' }}>
                          {l.leadId}
                        </span>
                        {l.unreadMessagesCount > 0 && (
                          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', backgroundColor: '#ECFDF5', color: '#047857', border: '1px solid #A7F3D0', fontSize: '10px', fontWeight: 800, padding: '2px 7px', borderRadius: '999px' }}>
                            <span className="sales-pulse-dot" style={{ backgroundColor: '#10B981', width: '5px', height: '5px' }} />
                            {l.unreadMessagesCount} Unread
                          </span>
                        )}
                      </div>
                      <span style={{ backgroundColor: srcStyle.bg, color: srcStyle.color, border: `1px solid ${srcStyle.border}`, fontSize: '10.5px', fontWeight: 800, padding: '2px 9px', borderRadius: '999px' }}>
                        {src}
                      </span>
                    </div>

                    {/* Client Avatar + Name + Est Value */}
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '10px' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0 }}>
                        <div
                          style={{
                            width: '40px',
                            height: '40px',
                            borderRadius: '12px',
                            background: 'linear-gradient(135deg, #3E103E, #803160)',
                            color: '#FDE68A',
                            fontWeight: 900,
                            fontSize: '14px',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            flexShrink: 0,
                            boxShadow: '0 4px 10px rgba(62, 16, 62, 0.2)',
                          }}
                        >
                          {initials}
                        </div>
                        <div style={{ minWidth: 0 }}>
                          <h3
                            onClick={() => {
                              setActiveLeadId(l._id);
                              setAiResult(null);
                            }}
                            style={{ margin: 0, fontSize: '15.5px', fontWeight: 900, color: '#0E1828', cursor: 'pointer', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}
                          >
                            {l.customerName}
                          </h3>
                          <div style={{ fontSize: '11.5px', color: '#64748B', fontWeight: 600, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                            {l.companyName || 'Direct Prospect'} • {formatAge(l.createdAt)}
                          </div>
                        </div>
                      </div>

                      <div style={{ textAlign: 'right', flexShrink: 0 }}>
                        <div style={{ fontSize: '9.5px', fontWeight: 800, color: '#64748B', textTransform: 'uppercase' }}>Value</div>
                        <div style={{ fontSize: '16px', fontWeight: 900, color: '#059669' }}>{formatINR(val)}</div>
                      </div>
                    </div>

                    {/* Stage Selector + Priority + AI Score Bar */}
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', flexWrap: 'wrap' }}>
                      <select
                        value={l.lifecycleStage}
                        onChange={(e) => handleStageUpdate(l, e.target.value)}
                        style={{
                          backgroundColor: stageStyle.bg,
                          color: stageStyle.color,
                          border: '1px solid rgba(0,0,0,0.08)',
                          borderRadius: '999px',
                          padding: '3px 9px',
                          fontSize: '10.5px',
                          fontWeight: 800,
                          cursor: 'pointer',
                        }}
                      >
                        {LIFECYCLE_STAGES.map((st) => (
                          <option key={st} value={st}>{st}</option>
                        ))}
                      </select>

                      <span style={{ backgroundColor: l.priority === 'Urgent' || l.priority === 'High' ? '#FFF1F2' : '#FAF5EA', color: l.priority === 'Urgent' || l.priority === 'High' ? '#E11D48' : '#803160', fontSize: '10.5px', fontWeight: 800, padding: '2px 8px', borderRadius: '999px' }}>
                        {l.priority} • Score {score}
                      </span>

                      {isOverdue && (
                        <span style={{ backgroundColor: '#FFF1F2', color: '#BE123C', border: '1px solid #FECDD3', fontSize: '10px', fontWeight: 800, padding: '2px 7px', borderRadius: '999px' }}>
                          Overdue
                        </span>
                      )}
                    </div>

                    {/* Score Progress */}
                    <div style={{ width: '100%', height: '5px', backgroundColor: '#F1E8EE', borderRadius: '999px', overflow: 'hidden' }}>
                      <div
                        style={{
                          width: `${Math.min(100, Math.max(12, score))}%`,
                          height: '100%',
                          background: score >= 80 ? 'linear-gradient(90deg, #10B981, #059669)' : score >= 55 ? 'linear-gradient(90deg, #FBBF24, #D97706)' : 'linear-gradient(90deg, #803160, #3E103E)',
                          borderRadius: '999px',
                          transition: 'width 0.7s ease',
                        }}
                      />
                    </div>

                    {/* Contact Info */}
                    <div style={{ fontSize: '12px', color: '#475569', backgroundColor: '#FAF7F9', padding: '9px 11px', borderRadius: '11px', border: '1px solid #F1E5EC', display: 'flex', flexDirection: 'column', gap: '3px' }}>
                      <div>ðŸ“ž <strong>{l.phone}</strong></div>
                      {l.email && <div style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>âœ‰ {l.email}</div>}
                      <div style={{ color: '#803160', fontWeight: 700 }}>ðŸŽ¯ {l.productInterestedIn || 'CRM Suite'}</div>
                    </div>
                  </div>

                  {/* Direct Client Actions Bar: 3x2 Vibrant Matrix */}
                  <div style={{ borderTop: '1px solid #F1E8EE', paddingTop: '10px' }}>
                    {renderDirectActions(l, 'grid3', true)}
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {/* DIRECT CLIENT WHATSAPP CHAT / EMAIL COMPOSER MODAL */}
      {commModal && (
        <div className="sales-modal-backdrop">
          <form onSubmit={(e) => submitDirectComm(e, true)} className="sales-modal-card" style={{ maxWidth: '510px', padding: 0, overflow: 'hidden' }}>
            <div style={{ background: commModal.channel === 'email' ? 'linear-gradient(135deg, #1E3A8A 0%, #2563EB 100%)' : 'linear-gradient(135deg, #064E3B 0%, #059669 100%)', color: '#FFFFFF', padding: '15px 20px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div>
                <div style={{ fontSize: '10.5px', fontWeight: 800, opacity: 0.9 }}>
                  {commModal.lead.leadId} • DIRECT {commModal.channel === 'email' ? 'EMAIL COMPOSER' : 'WHATSAPP CHAT'}
                </div>
                <h3 style={{ margin: '2px 0 0', fontSize: '16px', fontWeight: 900 }}>
                  {commModal.lead.customerName} ({commModal.channel === 'email' ? (commModal.lead.email || 'No Email') : `+${formatWhatsAppNumber(commModal.lead.phone)}`})
                </h3>
              </div>
              <button type="button" onClick={() => setCommModal(null)} style={{ background: 'rgba(255,255,255,0.2)', border: 'none', color: '#FFFFFF', width: '30px', height: '30px', borderRadius: '8px', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <X size={15} />
              </button>
            </div>

            <div style={{ padding: '18px 20px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
              {commModal.sentSuccess && (
                <div style={{ padding: '10px 12px', borderRadius: '10px', backgroundColor: '#ECFDF5', border: '1px solid #A7F3D0', color: '#047857', fontSize: '12px', fontWeight: 800 }}>
                  {commModal.sentSuccess}
                </div>
              )}

              {commModal.channel === 'email' && (
                <div>
                  <label className="sales-field-label" style={{ color: '#1D4ED8' }}>Email Subject</label>
                  <input
                    required
                    value={commModal.subject}
                    onChange={(e) => setCommModal((p) => (p ? { ...p, subject: e.target.value } : null))}
                    className="sales-input"
                  />
                </div>
              )}

              {commModal.channel === 'chat' && (
                <div>
                  <label className="sales-field-label" style={{ color: '#047857' }}>Quick WhatsApp Templates</label>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                    {[
                      {
                        label: '+ Intro & Call Slot',
                        txt: `Namaste ${commModal.lead.customerName}, reaching out regarding ${commModal.lead.productInterestedIn || 'CRM Suite'}. Can we connect for 10 mins today?`,
                      },
                      {
                        label: '+ Share Proposal',
                        txt: `Hi ${commModal.lead.customerName}, sharing the commercial proposal & pricing details for ${commModal.lead.companyName || 'your team'}. Let me know once reviewed!`,
                      },
                      {
                        label: '+ Follow-up Ping',
                        txt: `Hi ${commModal.lead.customerName}, gentle follow-up on our recent discussion. Happy to schedule a quick demo whenever convenient.`,
                      },
                    ].map((tpl) => (
                      <button
                        key={tpl.label}
                        type="button"
                        onClick={() => setCommModal((p) => (p ? { ...p, message: tpl.txt } : null))}
                        style={{
                          fontSize: '11px',
                          fontWeight: 700,
                          padding: '4px 10px',
                          borderRadius: '999px',
                          border: '1px solid #A7F3D0',
                          backgroundColor: '#ECFDF5',
                          color: '#047857',
                          cursor: 'pointer',
                        }}
                      >
                        {tpl.label}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div>
                <label className="sales-field-label" style={{ color: commModal.channel === 'email' ? '#1D4ED8' : '#047857' }}>
                  Message to {commModal.lead.customerName}
                </label>
                <textarea
                  required
                  rows={4}
                  value={commModal.message}
                  onChange={(e) => setCommModal((p) => (p ? { ...p, message: e.target.value } : null))}
                  className="sales-input"
                />
              </div>

              <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: '8px', paddingTop: '6px', borderTop: '1px solid #F1E8EE' }}>
                <button
                  type="button"
                  disabled={commModal.sending}
                  onClick={(e) => submitDirectComm(e, false)}
                  className="sales-btn-secondary"
                >
                  Save to CRM Only
                </button>

                <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                  <button type="button" onClick={() => setCommModal(null)} className="sales-btn-secondary">Close</button>
                  <button
                    type="submit"
                    disabled={commModal.sending}
                    className="sales-action-pill"
                    style={{
                      background: commModal.channel === 'email'
                        ? 'linear-gradient(135deg, #2563EB 0%, #1D4ED8 100%)'
                        : 'linear-gradient(135deg, #10B981 0%, #047857 100%)',
                      padding: '9px 15px',
                      fontSize: '12px',
                      borderRadius: '11px',
                      boxShadow: '0 4px 12px rgba(4, 120, 87, 0.3)',
                    }}
                  >
                    <ExternalLink size={13} />
                    {commModal.sending
                      ? 'Sending...'
                      : commModal.channel === 'email'
                        ? 'Send Email & Log'
                        : 'Send on WhatsApp & Log'}
                  </button>
                </div>
              </div>
            </div>
          </form>
        </div>
      )}

      {/* Arrange Meeting Modal */}
      {meetingModal && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(15, 23, 42, 0.55)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 1250,
            padding: '16px',
          }}
          onClick={() => setMeetingModal(null)}
        >
          <div
            className="sales-card"
            style={{ width: '100%', maxWidth: '500px', padding: '20px', display: 'flex', flexDirection: 'column', gap: '12px' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div>
                <h3 style={{ margin: 0, fontSize: '16px', fontWeight: 900, color: '#0F172A' }}>
                  Arrange Meeting
                </h3>
                <div style={{ fontSize: '11.5px', color: '#64748B', marginTop: '2px' }}>
                  Client: <strong>{meetingModal.lead.customerName}</strong> ({meetingModal.lead.phone || 'No phone'})
                </div>
              </div>
              <button type="button" onClick={() => setMeetingModal(null)} style={{ border: 'none', background: 'transparent', cursor: 'pointer' }}>
                <X size={18} />
              </button>
            </div>

            <div>
              <label className="sales-field-label">Meeting Title *</label>
              <input
                type="text"
                value={meetingModal.title}
                onChange={(e) => setMeetingModal({ ...meetingModal, title: e.target.value })}
                className="sales-input"
              />
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
              <div>
                <label className="sales-field-label">Date & Time *</label>
                <input
                  type="datetime-local"
                  value={meetingModal.scheduledAt}
                  onChange={(e) => setMeetingModal({ ...meetingModal, scheduledAt: e.target.value })}
                  className="sales-input"
                />
              </div>
              <div>
                <label className="sales-field-label">Meeting Mode</label>
                <select
                  value={meetingModal.mode}
                  onChange={(e) => setMeetingModal({ ...meetingModal, mode: e.target.value })}
                  className="sales-input"
                >
                  <option value="Video Call">Video Call</option>
                  <option value="In-Person">In-Person</option>
                  <option value="Phone Call">Phone Call</option>
                </select>
              </div>
            </div>

            <div>
              <label className="sales-field-label">Location / Meeting Link</label>
              <input
                type="text"
                placeholder="e.g. Google Meet link or Office address"
                value={meetingModal.location}
                onChange={(e) => setMeetingModal({ ...meetingModal, location: e.target.value })}
                className="sales-input"
              />
            </div>

            <div>
              <label className="sales-field-label">Agenda / Notes</label>
              <textarea
                rows={2}
                placeholder="Discussion points..."
                value={meetingModal.notes}
                onChange={(e) => setMeetingModal({ ...meetingModal, notes: e.target.value })}
                className="sales-input"
              />
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', flexWrap: 'wrap', marginTop: '4px' }}>
              <button type="button" onClick={() => setMeetingModal(null)} className="sales-btn-soft">
                Cancel
              </button>
              <button
                type="button"
                disabled={savingMeeting || !meetingModal.title.trim() || !meetingModal.scheduledAt}
                onClick={async () => {
                  if (!onCreateMeeting) return;
                  setSavingMeeting(true);
                  try {
                    await onCreateMeeting({
                      title: meetingModal.title.trim(),
                      scheduledAt: new Date(meetingModal.scheduledAt).toISOString(),
                      mode: meetingModal.mode,
                      location: meetingModal.location.trim(),
                      notes: meetingModal.notes.trim(),
                      leadId: meetingModal.lead._id,
                      customerName: meetingModal.lead.customerName,
                    });
                    setMeetingModal(null);
                  } finally {
                    setSavingMeeting(false);
                  }
                }}
                className="sales-btn-soft"
              >
                {savingMeeting ? 'Saving...' : 'Save Meeting'}
              </button>
              <button
                type="button"
                disabled={savingMeeting || !meetingModal.title.trim() || !meetingModal.scheduledAt}
                onClick={async () => {
                  if (!onCreateMeeting) return;
                  setSavingMeeting(true);
                  try {
                    await onCreateMeeting({
                      title: meetingModal.title.trim(),
                      scheduledAt: new Date(meetingModal.scheduledAt).toISOString(),
                      mode: meetingModal.mode,
                      location: meetingModal.location.trim(),
                      notes: meetingModal.notes.trim(),
                      leadId: meetingModal.lead._id,
                      customerName: meetingModal.lead.customerName,
                    });
                    const digits = String(meetingModal.lead.phone || '').replace(/\D/g, '');
                    if (digits) {
                      const waNum = digits.length === 10 ? `91${digits}` : digits;
                      const when = new Date(meetingModal.scheduledAt).toLocaleString('en-IN', {
                        dateStyle: 'medium',
                        timeStyle: 'short',
                      });
                      const msg = `Hello ${meetingModal.lead.customerName},\n\nYour meeting has been scheduled:\n*${meetingModal.title}*\nDate & Time: ${when}\nMode: ${meetingModal.mode}${meetingModal.location ? `\nLink/Location: ${meetingModal.location}` : ''}${meetingModal.notes ? `\nNotes: ${meetingModal.notes}` : ''}\n\nLooking forward to speaking with you!`;
                      window.open(`https://wa.me/${waNum}?text=${encodeURIComponent(msg)}`, '_blank', 'noopener,noreferrer');
                    }
                    setMeetingModal(null);
                  } finally {
                    setSavingMeeting(false);
                  }
                }}
                className="sales-btn-primary"
                style={{ background: 'linear-gradient(135deg, #16A34A 0%, #15803D 100%)', border: 'none' }}
              >
                <MessageSquare size={14} /> {savingMeeting ? 'Saving...' : 'Save & Send on WhatsApp'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* LEAD 360° DETAIL MODAL */}
      {dealConfirmModal && (
        <div className="sales-modal-backdrop" onMouseDown={(e) => { if (e.target === e.currentTarget && !savingDealConfirmation) setDealConfirmModal(null); }}>
          <form onSubmit={(e) => { e.preventDefault(); void submitDealConfirmation(); }} className="sales-modal-card" style={{ maxWidth: '760px', width: 'min(760px, calc(100vw - 32px))', maxHeight: '90dvh', padding: 0, overflow: 'hidden', display: 'flex', flexDirection: 'column' }}>
            <div style={{ background: 'linear-gradient(120deg, #3E103E 0%, #5B194D 62%, #803160 100%)', borderBottom: '3px solid #E2BE76', color: '#FFFFFF', padding: '15px 22px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px', flexShrink: 0 }}>
              <div>
                <div style={{ color: '#FDE68A', fontSize: '10px', fontWeight: 900, letterSpacing: '.08em' }}>DEAL CONFIRMATION</div>
                <h3 style={{ margin: '3px 0 0', fontSize: '17px', fontWeight: 900 }}>Confirm deal &amp; save quotation</h3>
              </div>
              <button type="button" disabled={savingDealConfirmation} onClick={() => setDealConfirmModal(null)} aria-label="Close deal confirmation" style={{ width: '32px', height: '32px', border: '1px solid rgba(255,255,255,.3)', borderRadius: '8px', color: '#FFFFFF', background: 'rgba(255,255,255,.12)', cursor: 'pointer', fontSize: '18px' }}>×</button>
            </div>
            {dealConfirmModal.savedQuotation ? (
              <div style={{ padding: '20px 22px', display: 'grid', gap: '14px' }}>
                <div style={{ padding: '14px 16px', border: '1px solid #A7F3D0', borderRadius: '12px', background: '#ECFDF5', color: '#065F46' }}>
                  <strong>Deal confirmed and saved</strong>
                  <div style={{ marginTop: '4px', fontSize: '12px' }}>{dealConfirmModal.savedQuotation.quotationNumber} · {formatINR(Number(dealConfirmModal.savedQuotation.totalAmount || 0))} · {dealConfirmModal.savedQuotation.status}</div>
                  <div style={{ marginTop: '4px', fontSize: '11px' }}>Payment recorded: {formatINR(Number(dealConfirmModal.savedDeal?.paidAmount || 0))} · Balance: {formatINR(Math.max(0, Number(dealConfirmModal.savedDeal?.dealValue || dealConfirmModal.savedQuotation.totalAmount || 0) - Number(dealConfirmModal.savedDeal?.paidAmount || 0)))}</div>
                  <div style={{ marginTop: '4px', fontSize: '11px' }}>The quotation PDF is generated when you download or prepare a share.</div>
                </div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '9px' }}>
                  <button type="button" onClick={() => downloadConfirmedQuotationPdf(dealConfirmModal.savedQuotation)} className="sales-btn-primary"><Download size={14} /> Download quotation PDF</button>
                  <button type="button" onClick={() => void shareConfirmedQuotation('whatsapp')} className="sales-btn-secondary"><MessageSquare size={14} /> Prepare WhatsApp share</button>
                  <button type="button" onClick={() => void shareConfirmedQuotation('email')} className="sales-btn-secondary"><Mail size={14} /> Prepare email</button>
                </div>
                <div style={{ color: '#64748B', fontSize: '11px' }}>The PDF downloads to your device and the selected app opens with a message. Attach the downloaded PDF before sending.</div>
                {dealConfirmModal.error && <div role="alert" style={{ padding: '10px 12px', borderRadius: '9px', border: '1px solid #FDA4AF', background: '#FFF1F2', color: '#BE123C', fontSize: '12px', fontWeight: 700 }}>{dealConfirmModal.error}</div>}
                <div style={{ display: 'flex', justifyContent: 'flex-end', paddingTop: '8px', borderTop: '1px solid #E2E8F0' }}>
                  <button type="button" onClick={() => setDealConfirmModal(null)} className="sales-btn-primary">Done</button>
                </div>
              </div>
            ) : (
            <div style={{ padding: '16px 22px', display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '11px', minHeight: 0, maxHeight: 'calc(90dvh - 75px)', overflowY: 'auto', overscrollBehavior: 'contain' }}>
              <div style={{ gridColumn: '1 / -1', padding: '11px 13px', background: '#F8FAFC', border: '1px solid #E2E8F0', borderRadius: '10px', color: '#475569', fontSize: '12px' }}>
                Confirming this deal creates a real deal and an accepted quotation for <strong style={{ color: '#1E293B' }}>{dealConfirmModal.lead.customerName}</strong>. The final amount you enter is saved as the deal value.
              </div>
              <div>
                <label className="sales-field-label">Deal name *</label>
                <input required value={dealConfirmModal.dealName} onChange={(e) => setDealConfirmModal({ ...dealConfirmModal, dealName: e.target.value, error: '' })} className="sales-input" placeholder="Customer - project" />
              </div>
              <div>
                <label className="sales-field-label">Product / service *</label>
                <input required value={dealConfirmModal.productService} onChange={(e) => setDealConfirmModal({ ...dealConfirmModal, productService: e.target.value, error: '' })} className="sales-input" placeholder="Agreed product or service" />
              </div>
              <div>
                <label className="sales-field-label">Final agreed amount (INR) *</label>
                <input required type="number" min="0.01" step="0.01" value={dealConfirmModal.dealValue} onChange={(e) => setDealConfirmModal({ ...dealConfirmModal, dealValue: e.target.value, error: '' })} className="sales-input" placeholder="Enter confirmed amount" />
              </div>
              <div>
                <label className="sales-field-label">Quotation title *</label>
                <input required value={dealConfirmModal.quotationTitle} onChange={(e) => setDealConfirmModal({ ...dealConfirmModal, quotationTitle: e.target.value, error: '' })} className="sales-input" placeholder="Final quotation title" />
              </div>
              <div style={{ gridColumn: '1 / -1' }}>
                <label className="sales-field-label">Quotation scope / details *</label>
                <textarea required rows={3} value={dealConfirmModal.quotationDescription} onChange={(e) => setDealConfirmModal({ ...dealConfirmModal, quotationDescription: e.target.value, error: '' })} className="sales-input" placeholder="What is included in the confirmed work?" />
              </div>
              <details style={{ gridColumn: '1 / -1', border: '1px solid #E8CEE0', borderRadius: '10px', background: '#FFFCFE', padding: '10px 12px' }}>
                <summary style={{ color: '#5B194D', fontSize: '11px', fontWeight: 900, cursor: 'pointer' }}>Agreement &amp; quotation terms (optional)</summary>
                <div style={{ display: 'grid', gap: '9px', marginTop: '10px' }}>
                  <div>
                    <label className="sales-field-label">Quotation terms</label>
                    <textarea rows={2} value={dealConfirmModal.termsAndConditions} onChange={(e) => setDealConfirmModal({ ...dealConfirmModal, termsAndConditions: e.target.value, error: '' })} className="sales-input" placeholder="Agreed payment or delivery terms" />
                  </div>
                  <div>
                    <label className="sales-field-label">Agreement details</label>
                    <textarea rows={2} value={dealConfirmModal.agreementDetails} onChange={(e) => setDealConfirmModal({ ...dealConfirmModal, agreementDetails: e.target.value, error: '' })} className="sales-input" placeholder="Agreement reference, acceptance date, or agreed notes" />
                  </div>
                  <div>
                    <label className="sales-field-label"><Paperclip size={12} style={{ verticalAlign: 'middle' }} /> Agreement proof / document</label>
                    <input type="file" accept="application/pdf,image/png,image/jpeg" onChange={(e) => readOptionalAttachment(e.target.files?.[0], 'agreementDocument')} className="sales-input" />
                    <small style={{ color: '#64748B' }}>{dealConfirmModal.agreementDocument ? 'Agreement proof ready to save' : 'Optional PDF, PNG, or JPG · up to 2 MB'}</small>
                  </div>
                </div>
              </details>
              <details style={{ gridColumn: '1 / -1', padding: '11px 12px', border: '1px solid #DCE4EF', borderRadius: '10px', background: '#F8FAFC' }}>
                <summary style={{ color: '#334155', fontSize: '11px', fontWeight: 900, cursor: 'pointer' }}>Payment received (optional)</summary>
                <div style={{ margin: '5px 0 10px', fontSize: '10px', color: '#64748B' }}>Record a completed payment now. Leave the amount blank if no payment has been received.</div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '10px' }}>
                <div>
                  <label className="sales-field-label">Amount received (INR)</label>
                  <input type="number" min="0" step="0.01" max={dealConfirmModal.dealValue || undefined} value={dealConfirmModal.paymentAmount} onChange={(e) => setDealConfirmModal({ ...dealConfirmModal, paymentAmount: e.target.value, error: '' })} className="sales-input" placeholder="Optional" />
                </div>
                <div>
                  <label className="sales-field-label">Payment method</label>
                  <select value={dealConfirmModal.paymentMode} onChange={(e) => setDealConfirmModal({ ...dealConfirmModal, paymentMode: e.target.value })} className="sales-input">
                    <option value="">Select if recording payment</option><option>UPI</option><option>Bank Transfer</option><option>Credit Card</option><option>Debit Card</option><option>Cheque</option><option>Cash</option><option>Gateway</option>
                  </select>
                </div>
                <div>
                  <label className="sales-field-label">Transaction reference</label>
                  <input value={dealConfirmModal.transactionId} onChange={(e) => setDealConfirmModal({ ...dealConfirmModal, transactionId: e.target.value })} className="sales-input" placeholder="Optional reference / UTR" />
                </div>
                </div>
              </details>
              <div style={{ gridColumn: '1 / -1', padding: '11px 13px', background: '#FAF3F8', border: '1px solid #E8CEE0', borderRadius: '10px', color: '#5B194D', fontSize: '12px', fontWeight: 700 }}>
                The deal and lead will be marked <strong>Won</strong>. Quotation number is generated and saved automatically{dealConfirmModal.dealValue && Number(dealConfirmModal.dealValue) > 0 ? ` - Quotation total: ${formatINR(Number(dealConfirmModal.dealValue))}` : ''}.
              </div>
              {dealConfirmModal.error && <div role="alert" style={{ gridColumn: '1 / -1', padding: '10px 12px', borderRadius: '9px', border: '1px solid #FDA4AF', background: '#FFF1F2', color: '#BE123C', fontSize: '12px', fontWeight: 700 }}>{dealConfirmModal.error}</div>}
              <div style={{ gridColumn: '1 / -1', display: 'flex', justifyContent: 'flex-end', gap: '9px', flexWrap: 'wrap', paddingTop: '5px', borderTop: '1px solid #E2E8F0' }}>
                <button type="button" disabled={savingDealConfirmation} onClick={() => setDealConfirmModal(null)} className="sales-btn-secondary">Cancel</button>
                <button type="submit" disabled={savingDealConfirmation} className="sales-btn-primary">{savingDealConfirmation ? 'Saving deal...' : 'Confirm deal & save quotation'}</button>
              </div>
            </div>
            )}
          </form>
        </div>
      )}

      {activeLead && (
        <div className="sales-modal-backdrop">
          <div className="sales-modal-card" style={{ maxWidth: '880px', padding: 0, overflow: 'hidden', display: 'flex', flexDirection: 'column' }}>
            <div style={{ background: 'linear-gradient(135deg, #3E103E 0%, #803160 100%)', color: '#FFFFFF', padding: '16px 22px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div>
                <div style={{ fontSize: '11px', fontWeight: 800, color: '#FDE68A' }}>
                  {activeLead.leadId} • {activeLead.source || activeLead.leadSource || 'CRM'} • Score {activeLead.leadScore || 65}/100
                </div>
                <h3 style={{ margin: '2px 0 0', fontSize: '17px', fontWeight: 900 }}>
                  {activeLead.customerName} {activeLead.companyName ? `(${activeLead.companyName})` : ''}
                </h3>
              </div>
              <div style={{ display: 'flex', gap: '8px' }}>
                <button
                  type="button"
                  onClick={() => onUpdateLead(activeLead._id, { isPinned: !activeLead.isPinned })}
                  style={{ backgroundColor: activeLead.isPinned ? '#E2BE76' : 'rgba(255,255,255,0.16)', color: activeLead.isPinned ? '#3E103E' : '#FFFFFF', border: 'none', padding: '7px 11px', borderRadius: '8px', fontSize: '11.5px', fontWeight: 800, cursor: 'pointer' }}
                >
                  {activeLead.isPinned ? 'Pinned â˜…' : 'Pin Lead'}
                </button>
                <button type="button" onClick={() => setActiveLeadId(null)} style={{ backgroundColor: 'rgba(255,255,255,0.2)', border: 'none', color: '#FFFFFF', width: '32px', height: '32px', borderRadius: '8px', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <X size={16} />
                </button>
              </div>
            </div>

            <div style={{ padding: '18px 22px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '15px' }}>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                {renderDirectActions(activeLead, 'row', false)}
                <button
                  type="button"
                  onClick={() => handleRunAi(activeLead._id)}
                  style={{ background: 'linear-gradient(135deg, #FEF3C7 0%, #E2BE76 100%)', color: '#3E103E', border: 'none', padding: '7px 13px', borderRadius: '10px', fontSize: '12px', fontWeight: 900, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '5px' }}
                >
                  <Sparkles size={13} /> {aiLoading ? 'Analyzing...' : 'AI Sales Summary & NBA'}
                </button>
              </div>

              {aiResult && (
                <div style={{ backgroundColor: '#FEFCE8', border: '1px solid #FDE047', borderRadius: '12px', padding: '12px 14px', fontSize: '12px', display: 'flex', flexDirection: 'column', gap: '6px' }}>
                  <strong style={{ color: '#854D0E' }}>AI Sales Copilot Insights:</strong>
                  <div><strong>Summary:</strong> {aiResult.summary}</div>
                  <div><strong>Next Best Action:</strong> {aiResult.nextBestAction}</div>
                  <div style={{ backgroundColor: '#FFFFFF', padding: '8px 10px', borderRadius: '8px', border: '1px solid #FEF08A' }}>
                    <strong>Suggested Reply:</strong> {aiResult.draft}
                  </div>
                </div>
              )}

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(175px, 1fr))', gap: '10px', backgroundColor: '#FAF8FA', padding: '12px', borderRadius: '12px', border: '1px solid #EFE4EA' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '11px', fontWeight: 800, color: '#3E103E', marginBottom: '4px' }}>Lifecycle Stage</label>
                  <select value={activeLead.lifecycleStage} onChange={(e) => handleStageUpdate(activeLead, e.target.value)} className="sales-input" style={{ fontWeight: 700 }}>
                    {LIFECYCLE_STAGES.map((st) => <option key={st} value={st}>{st}</option>)}
                  </select>
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '11px', fontWeight: 800, color: '#3E103E', marginBottom: '4px' }}>Contact Outcome</label>
                  <select value={activeLead.activityOutcome || 'None'} onChange={(e) => onUpdateLead(activeLead._id, { activityOutcome: e.target.value })} className="sales-input" style={{ fontWeight: 700 }}>
                    {OUTCOME_LABELS.map((o) => <option key={o} value={o}>{o}</option>)}
                  </select>
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '11px', fontWeight: 800, color: '#3E103E', marginBottom: '4px' }}>Priority Level</label>
                  <select value={activeLead.priority} onChange={(e) => onUpdateLead(activeLead._id, { priority: e.target.value })} className="sales-input" style={{ fontWeight: 700 }}>
                    {['Urgent', 'High', 'Medium', 'Low'].map((p) => <option key={p} value={p}>{p}</option>)}
                  </select>
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '12px', fontSize: '12.5px' }}>
                <div style={{ border: '1px solid #EFE4EA', borderRadius: '12px', padding: '12px' }}>
                  <strong style={{ color: '#803160', display: 'block', marginBottom: '6px' }}>Basic & Contact Info</strong>
                  <div>Phone: <strong>{activeLead.phone}</strong></div>
                  <div>Email: <strong>{activeLead.email || 'N/A'}</strong></div>
                  <div>Location: <strong>{activeLead.location || 'India'}</strong></div>
                  <div>Company: <strong>{activeLead.companyName || 'Independent'}</strong></div>
                </div>
                <div style={{ border: '1px solid #EFE4EA', borderRadius: '12px', padding: '12px' }}>
                  <strong style={{ color: '#803160', display: 'block', marginBottom: '6px' }}>Assignment Governance (Locked)</strong>
                  <div>Owner: <strong>{activeLead.assignedToName}</strong></div>
                  <div>Assigned By: <strong>{activeLead.assignedByName || 'Admin / Manager'}</strong></div>
                  <div>Inquiry: <em>"{activeLead.originalInquiryMessage || 'Submitted via Lead Capture'}"</em></div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', marginTop: '8px' }}>
                    <button type="button" onClick={() => onFlagLead(activeLead._id, { action: 'reassign', reason: 'Territory request' })} className="sales-btn-secondary" style={{ padding: '4px 8px', fontSize: '11px' }}>
                      Request Reassignment
                    </button>
                    <button type="button" onClick={() => onFlagLead(activeLead._id, { action: 'duplicate', reason: 'Duplicate reported' })} className="sales-btn-amber" style={{ padding: '4px 8px', fontSize: '11px' }}>
                      <AlertTriangle size={11} /> Report Duplicate
                    </button>
                  </div>
                </div>
              </div>

              <div className="sales-grid-2">
                <div style={{ border: '1px solid #EFE4EA', borderRadius: '12px', padding: '12px' }}>
                  <strong style={{ color: '#0E1828', display: 'block', marginBottom: '8px', fontSize: '13.5px' }}>Lead Notes & Pins</strong>
                  <div style={{ display: 'flex', gap: '6px', marginBottom: '8px' }}>
                    <input
                      type="text"
                      value={noteInput}
                      onChange={(e) => setNoteInput(e.target.value)}
                      placeholder="Add note..."
                      className="sales-input"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        if (!noteInput.trim()) return;
                        onManageNote(activeLead._id, { action: 'add', content: noteInput.trim(), isInternal: noteInternal });
                        setNoteInput('');
                      }}
                      className="sales-btn-primary"
                      style={{ padding: '8px 12px' }}
                    >
                      Save
                    </button>
                  </div>
                  <label style={{ fontSize: '11px', color: '#475569', display: 'flex', alignItems: 'center', gap: '5px', marginBottom: '8px' }}>
                    <input type="checkbox" checked={noteInternal} onChange={(e) => setNoteInternal(e.target.checked)} /> Internal Note Only
                  </label>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', maxHeight: '160px', overflowY: 'auto' }}>
                    {(activeLead.notes || []).map((n: any) => (
                      <div key={n._id} style={{ backgroundColor: n.isPinned ? '#FEFCE8' : '#FAF8FA', padding: '8px 10px', borderRadius: '8px', fontSize: '12px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <div>
                          <div>{n.content}</div>
                          <div style={{ fontSize: '10px', color: '#64748B' }}>{n.authorName} • {n.isInternal ? 'Internal' : 'Shared'}</div>
                        </div>
                        <div style={{ display: 'flex', gap: '4px' }}>
                          <button type="button" onClick={() => onManageNote(activeLead._id, { action: 'toggle_pin', noteId: n._id })} style={{ border: 'none', background: 'none', cursor: 'pointer' }}>
                            <Pin size={12} color={n.isPinned ? '#B58A45' : '#94A3B8'} />
                          </button>
                          <button type="button" onClick={() => onManageNote(activeLead._id, { action: 'delete', noteId: n._id })} style={{ border: 'none', background: 'none', cursor: 'pointer' }}>
                            <Trash2 size={12} color="#E11D48" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div style={{ border: '1px solid #EFE4EA', borderRadius: '12px', padding: '12px' }}>
                  <strong style={{ color: '#0E1828', display: 'block', marginBottom: '8px', fontSize: '13.5px' }}>Chronological Timeline</strong>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '7px', maxHeight: '210px', overflowY: 'auto' }}>
                    {(activeLead.timeline || []).map((t: any, idx: number) => (
                      <div key={idx} style={{ paddingLeft: '10px', borderLeft: '2px solid #803160', fontSize: '11.5px' }}>
                        <strong>{t.title}</strong> <span style={{ color: '#64748B' }}>({t.actorName})</span>
                        <div style={{ color: '#475569' }}>{t.description}</div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* CREATE MANUAL LEAD MODAL */}
      {createOpen && (
        <div className="sales-modal-backdrop">
          <form onSubmit={handleCreateSubmit} className="sales-modal-card" style={{ maxWidth: '580px', padding: 0, overflow: 'hidden' }}>
            <div style={{ background: 'linear-gradient(135deg, #3E103E 0%, #803160 100%)', color: '#FFFFFF', padding: '16px 22px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h3 style={{ margin: 0, fontSize: '16px', fontWeight: 900 }}>Log New Assigned Sales Lead</h3>
              <button type="button" onClick={() => setCreateOpen(false)} style={{ background: 'none', border: 'none', color: '#FFFFFF', cursor: 'pointer' }}>
                <X size={18} />
              </button>
            </div>
            <div style={{ padding: '18px 20px', display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '12px' }}>
              <div>
                <label className="sales-field-label">Customer Name *</label>
                <input type="text" required value={newLead.customerName} onChange={(e) => setNewLead({ ...newLead, customerName: e.target.value })} placeholder="Customer Name *" className="sales-input" />
              </div>
              <div>
                <label className="sales-field-label">Company Name</label>
                <input type="text" value={newLead.companyName} onChange={(e) => setNewLead({ ...newLead, companyName: e.target.value })} placeholder="Company Name" className="sales-input" />
              </div>
              <div>
                <label className="sales-field-label">Phone Number *</label>
                <input type="text" required value={newLead.phone} onChange={(e) => setNewLead({ ...newLead, phone: e.target.value })} placeholder="+91 98XXXXXXXX" className="sales-input" />
              </div>
              <div>
                <label className="sales-field-label">Email Address</label>
                <input type="email" value={newLead.email} onChange={(e) => setNewLead({ ...newLead, email: e.target.value })} placeholder="client@company.com" className="sales-input" />
              </div>
              <div>
                <label className="sales-field-label">Channel Source</label>
                <select value={newLead.source} onChange={(e) => setNewLead({ ...newLead, source: e.target.value })} className="sales-input">
                  {SOURCES.filter((s) => s !== 'All Sources').map((s) => <option key={s} value={s}>{s}</option>)}
                </select>
              </div>
              <div>
                <label className="sales-field-label">Priority</label>
                <select value={newLead.priority} onChange={(e) => setNewLead({ ...newLead, priority: e.target.value })} className="sales-input">
                  {['Urgent', 'High', 'Medium', 'Low'].map((p) => <option key={p} value={p}>{p} Priority</option>)}
                </select>
              </div>
              <div>
                <label className="sales-field-label">Product / Service</label>
                <input type="text" value={newLead.productInterestedIn} onChange={(e) => setNewLead({ ...newLead, productInterestedIn: e.target.value })} placeholder="Enterprise CRM Suite" className="sales-input" />
              </div>
              <div>
                <label className="sales-field-label">Est. Budget (₹)</label>
                <input type="number" value={newLead.estimatedBudget} onChange={(e) => setNewLead({ ...newLead, estimatedBudget: e.target.value })} placeholder="150000" className="sales-input" />
              </div>
              <div style={{ gridColumn: '1 / -1' }}>
                <label className="sales-field-label">Inquiry Brief & Requirements</label>
                <textarea rows={2} value={newLead.originalInquiryMessage} onChange={(e) => setNewLead({ ...newLead, originalInquiryMessage: e.target.value })} placeholder="Customer inquiry brief & requirement..." className="sales-input" />
              </div>
              <div style={{ gridColumn: '1 / -1', display: 'flex', justifyContent: 'flex-end', gap: '8px', marginTop: '4px', paddingTop: '10px', borderTop: '1px solid #F1E8EE' }}>
                <button type="button" onClick={() => setCreateOpen(false)} className="sales-btn-secondary">Cancel</button>
                <button type="submit" className="sales-btn-primary">Save Lead (Auto Duplicate Check)</button>
              </div>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
