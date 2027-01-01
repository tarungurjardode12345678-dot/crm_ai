import React, { useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  CheckCircle2,
  Copy,
  Edit3,
  FilePlus2,
  FileText,
  IndianRupee,
  LayoutGrid,
  Mail,
  MessageCircle,
  Plus,
  Printer,
  Search,
  Send,
  ShieldAlert,
  Table2,
  Trash2,
  X,
} from 'lucide-react';

interface QuotationsViewProps {
  quotations: any[];
  products: any[];
  customers: any[];
  leads: any[];
  deals: any[];
  onCreateQuotation: (payload: any) => Promise<void>;
  onQuotationAction: (
    id: string,
    action: 'submit_approval' | 'send_customer' | 'request_revision' | 'duplicate' | 'edit' | 'delete',
    notes?: any
  ) => Promise<void>;
  prefillContext?: { lead?: any; deal?: any } | null;
  onClearPrefill?: () => void;
}

const fmtINR = (v: number) => `₹${Math.round(Number(v || 0)).toLocaleString('en-IN')}`;

const downloadQuotationPdf = (q: any) => {
  const safe = (s: string) =>
    String(s || '')
      .replace(/[^\x20-\x7E]/g, ' ')
      .replace(/\\/g, '\\\\')
      .replace(/\(/g, '\\(')
      .replace(/\)/g, '\\)');

  const lines: string[] = [
    'BALAJI ENTERPRISE CRM - COMMERCIAL QUOTATION',
    `Quotation #: ${q.quotationNumber || 'DRAFT'}    Status: ${q.status || 'Draft'}`,
    `Title: ${q.title || 'Commercial Proposal'}`,
    `Prepared For: ${q.customerName || 'Valued Client'}`,
    `Date: ${new Date(q.createdAt || Date.now()).toLocaleDateString('en-IN')}`,
    '----------------------------------------------------------------',
    'LINE ITEMS:',
  ];

  const items = Array.isArray(q.items) && q.items.length > 0
    ? q.items
    : [{ product: q.title || 'Enterprise Solution', quantity: 1, unitPrice: q.subtotal || q.totalAmount || 0, discount: 0, taxPercent: 18 }];

  items.forEach((it: any, idx: number) => {
    const base = Number(it.quantity || 1) * Number(it.unitPrice || 0);
    const net = base - (base * Number(it.discount || 0)) / 100;
    const total = Math.round(net + (net * Number(it.taxPercent ?? 18)) / 100);
    lines.push(`${idx + 1}. ${it.product} | Qty: ${it.quantity || 1} | Rate: INR ${Math.round(Number(it.unitPrice || 0))} | GST: ${it.taxPercent ?? 18}% | Total: INR ${total}`);
  });

  lines.push('----------------------------------------------------------------');
  lines.push(`Subtotal: INR ${Math.round(Number(q.subtotal || q.totalAmount || 0))}`);
  lines.push(`Discount: -INR ${Math.round(Number(q.discountAmount || 0))}`);
  lines.push(`GST Tax: INR ${Math.round(Number(q.taxAmount || 0))}`);
  lines.push(`GRAND TOTAL (incl. GST): INR ${Math.round(Number(q.totalAmount || 0))}`);
  lines.push('----------------------------------------------------------------');
  lines.push(`Delivery SLA: ${q.deliveryDetails || 'Cloud SaaS provisioning within 5 business days of PO'}`);
  lines.push(`Terms: ${q.termsAndConditions || '50% advance with PO, 50% on UAT sign-off. GST 18% applicable.'}`);

  let y = 760;
  const streamOps = ['BT', '/F1 11 Tf'];
  lines.forEach((line, i) => {
    if (i === 0) streamOps.push('/F1 14 Tf');
    else if (i === 1) streamOps.push('/F1 11 Tf');
    streamOps.push(`1 0 0 1 45 ${y} Tm (${safe(line)}) Tj`);
    y -= i === 0 ? 24 : 18;
  });
  streamOps.push('ET');
  const stream = streamOps.join('\n');

  const objects = [
    '1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj',
    '2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj',
    '3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >> endobj',
    `4 0 obj << /Length ${stream.length} >> stream\n${stream}\nendstream endobj`,
    '5 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica >> endobj',
  ];

  let pdf = '%PDF-1.4\n';
  const offsets: number[] = [];
  objects.forEach((obj) => {
    offsets.push(pdf.length);
    pdf += `${obj}\n`;
  });
  const xrefPos = pdf.length;
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  offsets.forEach((off) => {
    pdf += `${String(off).padStart(10, '0')} 00000 n \n`;
  });
  pdf += `trailer << /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefPos}\n%%EOF`;

  const blob = new Blob([pdf], { type: 'application/pdf' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${q.quotationNumber || 'Quotation'}.pdf`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
};

const STATUS_BADGES: Record<string, { bg: string; color: string; border: string }> = {
  Draft: { bg: '#F4F6F8', color: '#475569', border: '#CBD5E1' },
  'Pending Approval': { bg: '#FDF8EE', color: '#9A6715', border: '#F2DFB6' },
  Approved: { bg: '#ECFDF5', color: '#047857', border: '#A7F3D0' },
  Sent: { bg: '#EFF6FF', color: '#1D4ED8', border: '#BFDBFE' },
  'Revision Requested': { bg: '#FFF1F2', color: '#BE123C', border: '#FECDD3' },
  Rejected: { bg: '#FEF2F2', color: '#991B1B', border: '#FECACA' },
};

export const QuotationsView: React.FC<QuotationsViewProps> = ({
  quotations,
  products,
  customers,
  leads,
  deals,
  onCreateQuotation,
  onQuotationAction,
  prefillContext,
  onClearPrefill,
}) => {
  const [viewMode, setViewMode] = useState<'table' | 'cards'>('table');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [submitSuccess, setSubmitSuccess] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [showBuilder, setShowBuilder] = useState(Boolean(prefillContext));
  const [editingQuoteId, setEditingQuoteId] = useState<string | null>(null);
  const [previewQuote, setPreviewQuote] = useState<any | null>(null);
  const [title, setTitle] = useState(
    prefillContext?.deal?.dealName || prefillContext?.lead?.productInterestedIn || 'Enterprise CRM Deployment Proposal'
  );
  const [customerName, setCustomerName] = useState(
    prefillContext?.deal?.customerName || prefillContext?.lead?.customerName || ''
  );
  const [customerId, setCustomerId] = useState(() => {
    const linkedId = String(prefillContext?.lead?.customer?._id || prefillContext?.lead?.customer || prefillContext?.deal?.customer?._id || prefillContext?.deal?.customer || '');
    const linkedCustomer = customers.find((c) => String(c._id) === linkedId)
      || customers.find((c) => (prefillContext?.lead?.email || prefillContext?.deal?.email) && String(c.email || '').toLowerCase() === String(prefillContext?.lead?.email || prefillContext?.deal?.email).toLowerCase());
    return String(linkedCustomer?._id || linkedId);
  });
  const [customerPhone, setCustomerPhone] = useState(
    prefillContext?.lead?.phone || ''
  );
  const [customerEmail, setCustomerEmail] = useState(
    prefillContext?.lead?.email || ''
  );
  const [leadId, setLeadId] = useState(prefillContext?.lead?._id || '');
  const [dealId, setDealId] = useState(prefillContext?.deal?._id || '');
  const [validDays, setValidDays] = useState('15');
  const [deliveryDetails, setDeliveryDetails] = useState('Cloud SaaS provisioning within 5 business days of PO');
  const [terms, setTerms] = useState('50% advance with Purchase Order, 50% on UAT sign-off. GST 18% applicable.');
  const [lineItems, setLineItems] = useState<Array<{ product: string; quantity: number; unitPrice: number; discount: number; taxPercent: number }>>([
    { product: 'Enterprise CRM Core Suite (Annual)', quantity: 1, unitPrice: 120000, discount: 5, taxPercent: 18 },
  ]);

  const kpis = useMemo(() => {
    const totalVal = quotations.reduce((s, q) => s + Number(q.totalAmount || 0), 0);
    const pending = quotations.filter((q) => q.status === 'Pending Approval').length;
    const approvedOrSent = quotations.filter((q) => q.status === 'Approved' || q.status === 'Sent').length;
    const drafts = quotations.filter((q) => q.status === 'Draft').length;
    return { total: quotations.length, totalVal, pending, approvedOrSent, drafts };
  }, [quotations]);

  const totals = useMemo(() => {
    let subtotal = 0;
    let discountAmount = 0;
    let taxAmount = 0;
    lineItems.forEach((it) => {
      const base = Number(it.quantity || 0) * Number(it.unitPrice || 0);
      const disc = (base * Number(it.discount || 0)) / 100;
      const net = base - disc;
      const tax = (net * Number(it.taxPercent || 0)) / 100;
      subtotal += base;
      discountAmount += disc;
      taxAmount += tax;
    });
    return {
      subtotal: Math.round(subtotal),
      discountAmount: Math.round(discountAmount),
      taxAmount: Math.round(taxAmount),
      totalAmount: Math.round(subtotal - discountAmount + taxAmount),
    };
  }, [lineItems]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return quotations.filter((qt) => {
      if (statusFilter !== 'All' && qt.status !== statusFilter) return false;
      if (!q) return true;
      return `${qt.quotationNumber || ''} ${qt.title || ''} ${qt.customerName || ''}`.toLowerCase().includes(q);
    });
  }, [quotations, statusFilter, search]);

  const openCreateNew = () => {
    setEditingQuoteId(null);
    setTitle('Enterprise CRM Deployment Proposal');
    setCustomerName('');
    setCustomerId('');
    setLeadId('');
    setDealId('');
    setLineItems([{ product: 'Enterprise CRM Core Suite (Annual)', quantity: 1, unitPrice: 120000, discount: 5, taxPercent: 18 }]);
    setShowBuilder(true);
  };

  const openEditQuote = (q: any) => {
    setEditingQuoteId(q._id);
    setTitle(q.title || 'Enterprise CRM Deployment Proposal');
    setCustomerName(q.customerName || '');
    setCustomerId(String(q.customer?._id || q.customer || ''));
    setDeliveryDetails(q.deliveryDetails || 'Cloud SaaS provisioning within 5 business days of PO');
    setTerms(q.termsAndConditions || '50% advance with Purchase Order, 50% on UAT sign-off. GST 18% applicable.');
    setLineItems(
      Array.isArray(q.items) && q.items.length > 0
        ? q.items.map((it: any) => ({
            product: it.product || 'Enterprise Solution',
            quantity: Number(it.quantity || 1),
            unitPrice: Number(it.unitPrice || 0),
            discount: Number(it.discount || 0),
            taxPercent: Number(it.taxPercent ?? 18),
          }))
        : [{ product: 'Enterprise CRM Core Suite (Annual)', quantity: 1, unitPrice: 120000, discount: 5, taxPercent: 18 }]
    );
    setShowBuilder(true);
  };

  const handleSaveQuotation = async (submitForApproval: boolean): Promise<any | null> => {
    if (!customerName.trim() || (!customerId && !leadId && !customerEmail.trim())) {
      window.alert('Select a customer account or link a lead with the customer’s email before saving this quotation.');
      return null;
    }
    if (editingQuoteId) {
      const out: any = await onQuotationAction(editingQuoteId, 'edit', {
        title,
        customerId,
        customerName: customerName.trim(),
        customerPhone,
        customerEmail,
        items: lineItems,
        ...totals,
        deliveryDetails,
        termsAndConditions: terms,
      });
      if (submitForApproval) {
        await onQuotationAction(editingQuoteId, 'submit_approval');
      }
      setEditingQuoteId(null);
      setShowBuilder(false);
      if (submitForApproval) {
        setSubmitSuccess(true);
        window.setTimeout(() => setSubmitSuccess(false), 3000);
      } else {
        setSaveSuccess(true);
        window.setTimeout(() => setSaveSuccess(false), 3000);
      }
      return out?.data || null;
    }

    const out: any = await onCreateQuotation({
      title,
      customerName: customerName.trim(),
      customerId: customerId || undefined,
      customerPhone,
      customerEmail,
      leadId: leadId || undefined,
      dealId: dealId || undefined,
      items: lineItems,
      ...totals,
      validDays: Number(validDays) || 15,
      deliveryDetails,
      termsAndConditions: terms,
      submitForApproval,
    });
    setShowBuilder(false);
    if (onClearPrefill) onClearPrefill();
    if (submitForApproval) {
      setSubmitSuccess(true);
      window.setTimeout(() => setSubmitSuccess(false), 3000);
    } else {
      setSaveSuccess(true);
      window.setTimeout(() => setSaveSuccess(false), 3000);
    }
    return (out as any)?.data || null;
  };

  const handleDeleteQuote = async (q: any) => {
    if (!window.confirm(`Delete quotation ${q.quotationNumber} (${q.customerName})?`)) return;
    await onQuotationAction(q._id, 'delete');
  };

  const getQuoteContact = (q: any) => {
    const linkedCustomerId = String(q.customer?._id || q.customer || q.customerId || '');
    const linkedCustomer = customers.find((c) => String(c._id) === linkedCustomerId);
    const linkedLeadId = String(q.salesLead?._id || q.salesLead || q.lead?._id || q.lead || '');
    const linkedLead = leads.find((l) => String(l._id) === linkedLeadId);
    return {
      phone: q.customerPhone || linkedCustomer?.mobile || linkedCustomer?.phone || linkedLead?.phone || '',
      email: q.customerEmail || linkedCustomer?.email || linkedLead?.email || '',
    };
  };

  const shareViaWhatsApp = async (q: any, alreadyMarkedSent = false, deliveryWindow?: Window | null) => {
    const contact = getQuoteContact(q);
    const rawPhone = String(contact.phone || '').replace(/\D/g, '');
    if (!rawPhone) { window.alert('This customer account does not have a phone number saved.'); return; }
    if (!alreadyMarkedSent) {
      const out: any = await onQuotationAction(q._id, 'send_customer', { deliveryChannel: 'whatsapp' });
      if (out?.success === false) return;
    }
    downloadQuotationPdf(q);
    const waNum = rawPhone.length === 10 ? `91${rawPhone}` : rawPhone;
    const text = encodeURIComponent(
      `Hello ${q.customerName},\n\nSharing your Commercial Quotation *${q.quotationNumber}* (${q.title}).\nGrand Total (incl. GST): *${fmtINR(q.totalAmount)}*\n\nDelivery: ${q.deliveryDetails || 'Standard SLA'}\nTerms: ${q.termsAndConditions || 'Standard terms'}\n\n(PDF ${q.quotationNumber || 'Quotation'}.pdf downloaded — please attach it here.)\n\nRegards,\nBalaji Enterprise CRM`
    );
    const url = `https://wa.me/${waNum}?text=${text}`;
    if (deliveryWindow) deliveryWindow.location.href = url;
    else window.open(url, '_blank', 'noopener,noreferrer');
  };

  const shareViaEmail = async (q: any, alreadyMarkedSent = false, deliveryWindow?: Window | null) => {
    const contact = getQuoteContact(q);
    const toEmail = contact.email;
    if (!toEmail) { window.alert('This customer account does not have an email address saved.'); return; }
    if (!alreadyMarkedSent) {
      const out: any = await onQuotationAction(q._id, 'send_customer', { deliveryChannel: 'email' });
      if (!out?.data) return;
    }
    downloadQuotationPdf(q);
    const subject = encodeURIComponent(`Commercial Quotation ${q.quotationNumber} — ${q.title}`);
    const body = encodeURIComponent(
      `Dear ${q.customerName},\n\nPlease find the summary of your Commercial Quotation ${q.quotationNumber} (${q.title}):\n\nGrand Total (incl. GST): ${fmtINR(q.totalAmount)}\nDelivery: ${q.deliveryDetails || 'Standard SLA'}\nTerms: ${q.termsAndConditions || 'Standard terms'}\n\n(PDF ${q.quotationNumber || 'Quotation'}.pdf has been downloaded to your device for attachment.)\n\nBest regards,\nBalaji Enterprise CRM`
    );
    const url = `mailto:${toEmail}?subject=${subject}&body=${body}`;
    if (deliveryWindow) deliveryWindow.location.href = url;
    else window.location.href = url;
  };

  const handleSaveAndSendToClient = async (channel: 'whatsapp' | 'email') => {
    if (!customerName.trim() || (!customerId && !leadId && !customerEmail.trim())) {
      window.alert('Select the intended customer account before sending this quotation.');
      return;
    }
    const currentContact = getQuoteContact({ customerId, customer: customerId, customerPhone, customerEmail });
    if (channel === 'whatsapp' && !String(currentContact.phone || '').replace(/\D/g, '')) {
      window.alert('This customer account does not have a phone number saved.');
      return;
    }
    if (channel === 'email' && !currentContact.email) {
      window.alert('This customer account does not have an email address saved.');
      return;
    }
    const deliveryWindow = window.open('about:blank', '_blank');
    const saved = await handleSaveQuotation(false);
    if (!saved) { deliveryWindow?.close(); return; }
    const sent: any = await onQuotationAction(saved._id, 'send_customer', { deliveryChannel: channel });
    if (!sent?.data) { deliveryWindow?.close(); return; }
    const q = {
      ...saved,
      ...sent.data,
      quotationNumber: saved?.quotationNumber || 'DRAFT',
      title,
      customerName: customerName.trim(),
      customerId: customerId || undefined,
      customerPhone,
      customerEmail,
      totalAmount: totals.totalAmount,
      deliveryDetails,
      termsAndConditions: terms,
    };
    if (channel === 'whatsapp') await shareViaWhatsApp(q, true, deliveryWindow);
    else await shareViaEmail(q, true, deliveryWindow);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', width: '100%', minWidth: 0, boxSizing: 'border-box' }}>
      {submitSuccess && (
        <div style={{ backgroundColor: '#ECFDF5', border: '1px solid #A7F3D0', color: '#065F46', padding: '10px 16px', borderRadius: '12px', fontSize: '12.5px', fontWeight: 800, display: 'flex', alignItems: 'center', gap: '8px', animation: 'fadeInDown 0.3s ease forwards' }}>
          <CheckCircle2 size={16} color="#047857" />
          <span>Quotation successfully submitted for manager approval!</span>
        </div>
      )}
      {saveSuccess && (
        <div style={{ backgroundColor: '#EFF6FF', border: '1px solid #BFDBFE', color: '#1E3A8A', padding: '10px 16px', borderRadius: '12px', fontSize: '12.5px', fontWeight: 800, display: 'flex', alignItems: 'center', gap: '8px', animation: 'fadeInDown 0.3s ease forwards' }}>
          <FileText size={16} color="#2563EB" />
          <span>Quotation saved as draft successfully!</span>
        </div>
      )}
      {/* Executive Header & View Switcher */}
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
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
            <h2 style={{ margin: 0, fontSize: '20px', fontWeight: 900, color: '#0E1828', letterSpacing: '-0.02em' }}>
              Quotations & Proposals ({filtered.length})
            </h2>
            <span
              className="sales-live-chip"
              style={{
                backgroundColor: '#ECFDF5',
                color: '#047857',
                border: '1px solid #A7F3D0',
                fontSize: '11px',
                fontWeight: 800,
                padding: '3px 10px',
                borderRadius: '999px',
              }}
            >
              Live Database Sync
            </span>
          </div>
          <p style={{ margin: '4px 0 0', fontSize: '12.5px', color: '#64748B', fontWeight: 500 }}>
            Create, save, edit, delete, and submit GST-compliant commercial proposals for manager approval
          </p>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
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
              }}
            >
              <Table2 size={14} /> Table Analysis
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
              }}
            >
              <LayoutGrid size={14} /> Cards View
            </button>
          </div>

          <button type="button" onClick={openCreateNew} className="sales-btn-primary">
            <FilePlus2 size={15} /> Prepare Quotation
          </button>
        </div>
      </div>

      {/* 4 Colorful Analytical KPI Cards */}
      <div className="sales-hero-4 sales-stagger">
        <div className="sales-kpi-card sales-sheen-card" style={{ background: 'linear-gradient(135deg, #FDF6FA 0%, #FFFFFF 100%)', border: '1px solid #EAD5E2', borderLeft: '4px solid #803160', borderRadius: '16px', padding: '15px 17px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div>
              <div style={{ fontSize: '10.5px', fontWeight: 800, color: '#803160', textTransform: 'uppercase' }}>TOTAL QUOTATIONS</div>
              <div style={{ fontSize: '23px', fontWeight: 900, color: '#0E1828', marginTop: '4px' }}>{kpis.total}</div>
              <div style={{ fontSize: '11.5px', color: '#64748B', fontWeight: 600 }}>{kpis.drafts} saved drafts</div>
            </div>
            <div style={{ width: '40px', height: '40px', borderRadius: '12px', backgroundColor: '#F6E8F0', color: '#803160', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <FileText size={19} />
            </div>
          </div>
        </div>

        <div className="sales-kpi-card sales-sheen-card" style={{ background: 'linear-gradient(135deg, #EFF6FF 0%, #FFFFFF 100%)', border: '1px solid #CFE2FF', borderLeft: '4px solid #2563EB', borderRadius: '16px', padding: '15px 17px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div>
              <div style={{ fontSize: '10.5px', fontWeight: 800, color: '#1D4ED8', textTransform: 'uppercase' }}>QUOTED VALUE</div>
              <div style={{ fontSize: '23px', fontWeight: 900, color: '#0E1828', marginTop: '4px' }}>{fmtINR(kpis.totalVal)}</div>
              <div style={{ fontSize: '11.5px', color: '#64748B', fontWeight: 600 }}>GST-inclusive total</div>
            </div>
            <div style={{ width: '40px', height: '40px', borderRadius: '12px', backgroundColor: '#DBEAFE', color: '#1D4ED8', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <IndianRupee size={19} />
            </div>
          </div>
        </div>

        <div className="sales-kpi-card sales-sheen-card" style={{ background: 'linear-gradient(135deg, #FDF8EE 0%, #FFFFFF 100%)', border: '1px solid #F2DFB6', borderLeft: '4px solid #B58A45', borderRadius: '16px', padding: '15px 17px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div>
              <div style={{ fontSize: '10.5px', fontWeight: 800, color: '#9A6715', textTransform: 'uppercase' }}>PENDING APPROVAL</div>
              <div style={{ fontSize: '23px', fontWeight: 900, color: '#9A6715', marginTop: '4px' }}>{kpis.pending}</div>
              <div style={{ fontSize: '11.5px', color: '#64748B', fontWeight: 600 }}>Awaiting manager sign-off</div>
            </div>
            <div style={{ width: '40px', height: '40px', borderRadius: '12px', backgroundColor: '#FEF3C7', color: '#9A6715', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <ShieldAlert size={19} />
            </div>
          </div>
        </div>

        <div className="sales-kpi-card sales-sheen-card" style={{ background: 'linear-gradient(135deg, #ECFDF5 0%, #FFFFFF 100%)', border: '1px solid #BBF7D0', borderLeft: '4px solid #059669', borderRadius: '16px', padding: '15px 17px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div>
              <div style={{ fontSize: '10.5px', fontWeight: 800, color: '#047857', textTransform: 'uppercase' }}>APPROVED & SENT</div>
              <div style={{ fontSize: '23px', fontWeight: 900, color: '#059669', marginTop: '4px' }}>{kpis.approvedOrSent}</div>
              <div style={{ fontSize: '11.5px', color: '#64748B', fontWeight: 600 }}>Ready / dispatched to client</div>
            </div>
            <div style={{ width: '40px', height: '40px', borderRadius: '12px', backgroundColor: '#D1FAE5', color: '#047857', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <CheckCircle2 size={19} />
            </div>
          </div>
        </div>
      </div>

      {/* Search & Status Filter Bar */}
      <div className="sales-surface sales-card-anim" style={{ padding: '12px 16px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '9px', backgroundColor: '#FAF7FA', border: '1.5px solid #E6D8E1', borderRadius: '12px', padding: '9px 13px' }}>
          <Search size={15} color="#803160" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search quotation #, proposal title, or customer name..."
            style={{ border: 'none', background: 'transparent', outline: 'none', width: '100%', fontSize: '12.5px', fontWeight: 600, color: '#0E1828' }}
          />
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '7px' }}>
          {['All', 'Draft', 'Pending Approval', 'Approved', 'Sent', 'Revision Requested'].map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              style={{
                padding: '6px 12px',
                borderRadius: '999px',
                border: statusFilter === st ? '1px solid #3E103E' : '1px solid #E5D7E0',
                backgroundColor: statusFilter === st ? '#3E103E' : '#FFFFFF',
                color: statusFilter === st ? '#FFFFFF' : '#475569',
                fontSize: '11.5px',
                fontWeight: 800,
                cursor: 'pointer',
              }}
            >
              {st}
            </button>
          ))}
        </div>
      </div>

      {/* Empty State */}
      {filtered.length === 0 ? (
        <div className="sales-surface sales-card-anim" style={{ padding: '42px 24px', textAlign: 'center', border: '1.5px dashed #DFC9D6', color: '#64748B' }}>
          <div style={{ fontSize: '15px', fontWeight: 900, color: '#0E1828' }}>No quotations found</div>
          <p style={{ margin: '4px 0 0', fontSize: '12.5px' }}>
            Click <strong>Prepare Quotation</strong> to create and save a commercial proposal.
          </p>
        </div>
      ) : viewMode === 'table' ? (
        /* DEFAULT EXECUTIVE TABLE VIEW */
        <div className="sales-table-wrap sales-card-anim">
          <table className="sales-table">
            <thead>
              <tr>
                <th>Quotation & Customer</th>
                <th>Status</th>
                <th>Items</th>
                <th>Total Amount</th>
                <th>Manage & Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((q) => {
                const badge = STATUS_BADGES[q.status] || STATUS_BADGES.Draft;
                return (
                  <tr key={q._id}>
                    <td>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                        <span style={{ backgroundColor: '#3E103E', color: '#FDE68A', fontSize: '10px', fontWeight: 900, padding: '2px 7px', borderRadius: '6px' }}>
                          {q.quotationNumber}
                        </span>
                      </div>
                      <div style={{ fontSize: '14px', fontWeight: 900, color: '#0E1828', marginTop: '3px' }}>{q.title}</div>
                      <div style={{ fontSize: '11.5px', color: '#803160', fontWeight: 700 }}>{q.customerName}</div>
                    </td>
                    <td>
                      <span style={{ backgroundColor: badge.bg, color: badge.color, border: `1px solid ${badge.border}`, fontSize: '11px', fontWeight: 800, padding: '3px 9px', borderRadius: '999px' }}>
                        {q.status}
                        {q.status === 'Rejected' && q.rejectionReason && (
                          <div style={{ fontSize: '10px', fontWeight: 700, marginTop: '2px', maxWidth: '220px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', color: '#991B1B' }}>
                            Rejected: {q.rejectionReason}
                          </div>
                        )}
                      </span>
                    </td>
                    <td>
                      <span style={{ fontSize: '12px', fontWeight: 700, color: '#475569' }}>{(q.items || []).length} line item(s)</span>
                    </td>
                    <td>
                      <strong style={{ fontSize: '14.5px', color: '#059669' }}>{fmtINR(q.totalAmount)}</strong>
                    </td>
                    <td>
                      <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                        <button type="button" onClick={() => openEditQuote(q)} className="sales-action-pill" style={{ background: 'linear-gradient(135deg, #1E3A8A 0%, #2563EB 100%)', padding: '6px 10px' }}>
                          <Edit3 size={12} /> Edit
                        </button>
                        <button type="button" onClick={() => handleDeleteQuote(q)} className="sales-action-pill" style={{ background: 'linear-gradient(135deg, #BE123C 0%, #E11D48 100%)', padding: '6px 10px' }}>
                          <Trash2 size={12} /> Delete
                        </button>
                        {(q.status === 'Draft' || q.status === 'Rejected') && (
                          <button type="button" onClick={() => onQuotationAction(q._id, 'submit_approval')} className="sales-action-pill" style={{ background: 'linear-gradient(135deg, #9A6715 0%, #B58A45 100%)', padding: '6px 10px' }}>
                            <Send size={12} /> {q.status === 'Rejected' ? 'Resubmit' : 'Submit'}
                          </button>
                        )}
                        <button type="button" onClick={() => shareViaWhatsApp(q)} title="Share on WhatsApp" className="sales-action-pill" style={{ background: 'linear-gradient(135deg, #0F766E 0%, #0D9488 100%)', padding: '6px 9px' }}>
                          <MessageCircle size={12} /> WhatsApp
                        </button>
                        <button type="button" onClick={() => shareViaEmail(q)} title="Share via Email" className="sales-action-pill" style={{ background: 'linear-gradient(135deg, #1E3A8A 0%, #2563EB 100%)', padding: '6px 9px' }}>
                          <Mail size={12} /> Email
                        </button>
                        <button type="button" onClick={() => setPreviewQuote(q)} className="sales-action-pill" style={{ background: 'linear-gradient(135deg, #3E103E 0%, #803160 100%)', color: '#FDE68A', padding: '6px 10px' }}>
                          <Printer size={12} /> Preview
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        /* EXECUTIVE CARDS VIEW */
        <div className="sales-customer-grid sales-stagger">
          {filtered.map((q, idx) => {
            const badge = STATUS_BADGES[q.status] || STATUS_BADGES.Draft;
            return (
              <div
                key={q._id}
                className="sales-card-anim sales-sheen-card"
                style={{
                  backgroundColor: '#FFFFFF',
                  borderRadius: '16px',
                  padding: '15px 16px',
                  border: '1px solid #E8DCE4',
                  borderTop: '4px solid #803160',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '10px',
                  width: '100%',
                  minWidth: 0,
                  boxSizing: 'border-box',
                  boxShadow: '0 6px 20px rgba(62, 16, 62, 0.06)',
                  animationDelay: `${idx * 55}ms`,
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
                  <span style={{ backgroundColor: '#3E103E', color: '#FDE68A', fontSize: '10.5px', fontWeight: 900, padding: '2.5px 8px', borderRadius: '6px' }}>{q.quotationNumber}</span>
                  <span style={{ backgroundColor: badge.bg, color: badge.color, border: `1px solid ${badge.border}`, fontSize: '10.5px', fontWeight: 800, padding: '2.5px 9px', borderRadius: '999px' }}>{q.status}</span>
                  {q.status === 'Rejected' && q.rejectionReason && (
                    <div style={{ fontSize: '9.5px', fontWeight: 700, color: '#991B1B', maxWidth: '140px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>Rejected: {q.rejectionReason}</div>
                  )}
                </div>
                <div>
                  <h3 style={{ margin: 0, fontSize: '15.5px', fontWeight: 900, color: '#0E1828' }}>{q.title}</h3>
                  <div style={{ fontSize: '12px', color: '#803160', fontWeight: 700, marginTop: '2px' }}>{q.customerName}</div>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', backgroundColor: '#FAF7FA', padding: '9px 11px', borderRadius: '10px', border: '1px solid #F1E8EE' }}>
                  <span style={{ fontSize: '11.5px', color: '#64748B', fontWeight: 700 }}>{(q.items || []).length} items</span>
                  <strong style={{ fontSize: '15px', color: '#059669' }}>{fmtINR(q.totalAmount)}</strong>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '6px' }}>
                  <button type="button" onClick={() => openEditQuote(q)} className="sales-action-pill" style={{ background: 'linear-gradient(135deg, #1E3A8A 0%, #2563EB 100%)', width: '100%' }}>
                    <Edit3 size={12} /> Edit
                  </button>
                  <button type="button" onClick={() => handleDeleteQuote(q)} className="sales-action-pill" style={{ background: 'linear-gradient(135deg, #BE123C 0%, #E11D48 100%)', width: '100%' }}>
                    <Trash2 size={12} /> Delete
                  </button>
                  <button type="button" onClick={() => onQuotationAction(q._id, 'duplicate')} className="sales-action-pill" style={{ background: 'linear-gradient(135deg, #047857 0%, #059669 100%)', width: '100%' }}>
                    <Copy size={12} /> Duplicate
                  </button>
                  {(q.status === 'Draft' || q.status === 'Rejected') && (
                    <button type="button" onClick={() => onQuotationAction(q._id, 'submit_approval')} className="sales-action-pill" style={{ background: 'linear-gradient(135deg, #9A6715 0%, #B58A45 100%)', width: '100%' }}>
                      <Send size={12} /> {q.status === 'Rejected' ? 'Resubmit' : 'Submit'}
                    </button>
                  )}
                  <button type="button" onClick={() => setPreviewQuote(q)} className="sales-action-pill" style={{ background: 'linear-gradient(135deg, #3E103E 0%, #803160 100%)', color: '#FDE68A', width: '100%' }}>
                    <Printer size={12} /> Preview
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Create / Edit Quotation Builder Modal */}
      {showBuilder && createPortal(
        <div className="sales-modal-backdrop" style={{ position: 'fixed', inset: 0, zIndex: 99999, padding: '20px 16px' }}>
          <div className="sales-modal-card" style={{ maxWidth: '840px', maxHeight: '90vh', padding: 0, overflow: 'hidden', display: 'flex', flexDirection: 'column' }}>
            <div style={{ background: 'linear-gradient(135deg, #2B072B 0%, #803160 100%)', color: '#FFFFFF', padding: '16px 22px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexShrink: 0 }}>
              <div>
                <div style={{ fontSize: '11px', fontWeight: 800, color: '#FDE68A' }}>
                  {editingQuoteId ? 'EDIT SAVED QUOTATION' : 'GST QUOTATION & PROPOSAL BUILDER'}
                </div>
                <h3 style={{ margin: '2px 0 0', fontSize: '18px', fontWeight: 900 }}>
                  {editingQuoteId ? 'Update Commercial Quotation' : 'Prepare Customer Quotation'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => {
                  setShowBuilder(false);
                  setEditingQuoteId(null);
                  if (onClearPrefill) onClearPrefill();
                }}
                style={{ background: 'rgba(255,255,255,0.14)', border: '1px solid rgba(255,255,255,0.22)', borderRadius: '8px', width: '32px', height: '32px', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#FFFFFF', cursor: 'pointer' }}
              >
                <X size={16} />
              </button>
            </div>

            <div style={{ padding: '18px 22px', display: 'flex', flexDirection: 'column', gap: '14px', overflowY: 'auto', flex: 1 }}>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: '10px' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '11px', fontWeight: 800, color: '#64748B', marginBottom: '4px' }}>Proposal Title *</label>
                  <input type="text" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Proposal Title" className="sales-input" />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '11px', fontWeight: 800, color: '#64748B', marginBottom: '4px' }}>Customer / Account Name *</label>
                  <select value={customerId} onChange={(e) => {
                    const selected = customers.find((c) => String(c._id) === e.target.value);
                    setCustomerId(e.target.value);
                    if (selected) {
                      setCustomerName(selected.companyName || selected.name || '');
                      setCustomerPhone(selected.mobile || selected.phone || '');
                      setCustomerEmail(selected.email || '');
                    }
                  }} className="sales-input" required>
                    <option value="">Select the customer account that should receive this quote</option>
                    {customerId && !customers.some((c) => String(c._id) === customerId) && <option value={customerId}>{customerName || 'Linked customer account'}</option>}
                    {customers.map((c) => <option key={c._id} value={c._id}>{c.companyName || c.name || 'Customer'}{c.email ? ` · ${c.email}` : ''}</option>)}
                  </select>
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '11px', fontWeight: 800, color: '#64748B', marginBottom: '4px' }}>Client WhatsApp / Phone</label>
                  <input type="text" value={customerPhone} onChange={(e) => setCustomerPhone(e.target.value)} placeholder="+91 98XXXXXXXX" className="sales-input" />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '11px', fontWeight: 800, color: '#64748B', marginBottom: '4px' }}>Client Email</label>
                  <input type="email" value={customerEmail} onChange={(e) => setCustomerEmail(e.target.value)} placeholder="client@company.com" className="sales-input" />
                </div>
                {!editingQuoteId && (
                  <div>
                    <label style={{ display: 'block', fontSize: '11px', fontWeight: 800, color: '#64748B', marginBottom: '4px' }}>Linked Lead</label>
                    <select
                      value={leadId}
                      onChange={(e) => {
                        const l = leads.find((x) => x._id === e.target.value);
                        setLeadId(e.target.value);
                        if (l) {
                          const linkedId = String(l.customer?._id || l.customer || '');
                          const linkedCustomer = customers.find((c) => String(c._id) === linkedId)
                            || customers.find((c) => l.email && String(c.email || '').toLowerCase() === String(l.email).toLowerCase());
                          if (linkedCustomer) {
                            setCustomerId(String(linkedCustomer._id));
                            setCustomerName(linkedCustomer.companyName || linkedCustomer.name || l.customerName || '');
                            setCustomerPhone(linkedCustomer.mobile || l.phone || '');
                            setCustomerEmail(linkedCustomer.email || l.email || '');
                          } else if (!customerName) {
                            setCustomerName(l.customerName || '');
                          }
                          if (!linkedCustomer) {
                            setCustomerPhone(l.phone || '');
                            setCustomerEmail(l.email || '');
                          }
                        }
                      }}
                      className="sales-input"
                    >
                      <option value="">-- Optional Lead --</option>
                      {leads.map((l) => <option key={l._id} value={l._id}>{l.leadId} — {l.customerName}</option>)}
                    </select>
                  </div>
                )}
                {!editingQuoteId && (
                  <div>
                    <label style={{ display: 'block', fontSize: '11px', fontWeight: 800, color: '#64748B', marginBottom: '4px' }}>Linked Deal</label>
                    <select
                      value={dealId}
                      onChange={(e) => {
                        const d = deals.find((x) => x._id === e.target.value);
                        setDealId(e.target.value);
                        if (d) {
                          const linkedId = String(d.customer?._id || d.customer || '');
                          const linkedCustomer = customers.find((c) => String(c._id) === linkedId);
                          if (linkedCustomer) {
                            setCustomerId(String(linkedCustomer._id));
                            setCustomerName(linkedCustomer.companyName || linkedCustomer.name || d.customerName || '');
                            setCustomerPhone(linkedCustomer.mobile || linkedCustomer.phone || '');
                            setCustomerEmail(linkedCustomer.email || '');
                          } else if (!customerName) setCustomerName(d.customerName || '');
                        }
                      }}
                      className="sales-input"
                    >
                      <option value="">-- Optional Deal --</option>
                      {deals.map((d) => <option key={d._id} value={d._id}>{d.dealId} — {d.dealName}</option>)}
                    </select>
                  </div>
                )}
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                <strong style={{ fontSize: '12.5px' }}>Quick Add from Product Catalogue:</strong>
                <select
                  defaultValue=""
                  onChange={(e) => {
                    const p = products.find((x) => x._id === e.target.value);
                    if (!p) return;
                    setLineItems((prev) => [...prev, { product: p.name, quantity: 1, unitPrice: p.price || 50000, discount: 0, taxPercent: p.taxRate || 18 }]);
                    e.target.value = '';
                  }}
                  className="sales-input"
                  style={{ width: 'auto', minWidth: '200px' }}
                >
                  <option value="">+ Select SKU...</option>
                  {products.map((p) => <option key={p._id} value={p._id}>{p.name} (₹{Number(p.price || 0).toLocaleString('en-IN')})</option>)}
                </select>
                <button
                  type="button"
                  onClick={() => setLineItems((prev) => [...prev, { product: 'Custom Implementation Service', quantity: 1, unitPrice: 25000, discount: 0, taxPercent: 18 }])}
                  className="sales-btn-secondary"
                >
                  <Plus size={13} /> Custom Row
                </button>
              </div>

              <div className="sales-table-wrap">
                <table className="sales-table">
                  <thead>
                    <tr>
                      <th>Product / Service</th>
                      <th>Qty</th>
                      <th>Unit Price</th>
                      <th>Disc %</th>
                      <th>GST %</th>
                      <th></th>
                    </tr>
                  </thead>
                  <tbody>
                    {lineItems.map((it, idx) => (
                      <tr key={idx}>
                        <td><input type="text" className="sales-input" value={it.product} onChange={(e) => setLineItems((p) => p.map((r, i) => i === idx ? { ...r, product: e.target.value } : r))} /></td>
                        <td><input type="number" className="sales-input" style={{ width: '64px' }} value={it.quantity} onChange={(e) => setLineItems((p) => p.map((r, i) => i === idx ? { ...r, quantity: Number(e.target.value) } : r))} /></td>
                        <td><input type="number" className="sales-input" style={{ width: '100px' }} value={it.unitPrice} onChange={(e) => setLineItems((p) => p.map((r, i) => i === idx ? { ...r, unitPrice: Number(e.target.value) } : r))} /></td>
                        <td><input type="number" className="sales-input" style={{ width: '64px' }} value={it.discount} onChange={(e) => setLineItems((p) => p.map((r, i) => i === idx ? { ...r, discount: Number(e.target.value) } : r))} /></td>
                        <td><input type="number" className="sales-input" style={{ width: '64px' }} value={it.taxPercent} onChange={(e) => setLineItems((p) => p.map((r, i) => i === idx ? { ...r, taxPercent: Number(e.target.value) } : r))} /></td>
                        <td>
                          {lineItems.length > 1 && (
                            <button type="button" onClick={() => setLineItems((p) => p.filter((_, i) => i !== idx))} style={{ background: 'none', border: 'none', color: '#E11D48', cursor: 'pointer' }}>
                              <Trash2 size={14} />
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '10px' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '11px', fontWeight: 800, color: '#64748B', marginBottom: '4px' }}>Delivery SLA</label>
                  <input type="text" className="sales-input" value={deliveryDetails} onChange={(e) => setDeliveryDetails(e.target.value)} placeholder="Delivery SLA" />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '11px', fontWeight: 800, color: '#64748B', marginBottom: '4px' }}>Payment & GST Terms</label>
                  <input type="text" className="sales-input" value={terms} onChange={(e) => setTerms(e.target.value)} placeholder="Payment & GST Terms" />
                </div>
                {!editingQuoteId && (
                  <div>
                    <label style={{ display: 'block', fontSize: '11px', fontWeight: 800, color: '#64748B', marginBottom: '4px' }}>Validity (Days)</label>
                    <input type="number" className="sales-input" value={validDays} onChange={(e) => setValidDays(e.target.value)} placeholder="Validity (Days)" />
                  </div>
                )}
              </div>

              <div style={{ backgroundColor: '#FAF3F8', padding: '14px 16px', borderRadius: '14px', display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: '10px' }}>
                <div style={{ fontSize: '12.5px' }}>
                  <span>Subtotal: <strong>{fmtINR(totals.subtotal)}</strong></span> •{' '}
                  <span>Disc: <strong>-{fmtINR(totals.discountAmount)}</strong></span> •{' '}
                  <span>GST: <strong>{fmtINR(totals.taxAmount)}</strong></span>
                  <div style={{ fontSize: '17px', fontWeight: 900, color: '#3E103E', marginTop: '3px' }}>
                    Grand Total: {fmtINR(totals.totalAmount)}
                  </div>
                </div>
                <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    onClick={() => {
                      setShowBuilder(false);
                      setEditingQuoteId(null);
                      if (onClearPrefill) onClearPrefill();
                    }}
                    className="sales-btn-secondary"
                  >
                    Close
                  </button>
                  <button type="button" onClick={() => handleSaveQuotation(false)} className="sales-btn-secondary">
                    {editingQuoteId ? 'Save Changes' : 'Save Draft'}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSaveAndSendToClient('whatsapp')}
                    className="sales-action-pill"
                    style={{ background: 'linear-gradient(135deg, #0F766E 0%, #0D9488 100%)', padding: '9px 13px', fontSize: '12px' }}
                  >
                    <MessageCircle size={13} /> Save & Send WhatsApp
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSaveAndSendToClient('email')}
                    className="sales-action-pill"
                    style={{ background: 'linear-gradient(135deg, #1E3A8A 0%, #2563EB 100%)', padding: '9px 13px', fontSize: '12px' }}
                  >
                    <Mail size={13} /> Save & Send Email
                  </button>
                  <button type="button" onClick={() => handleSaveQuotation(true)} className="sales-btn-primary">
                    {editingQuoteId ? 'Save & Submit for Approval' : 'Submit for Manager Approval'}
                  </button>
                </div>
              </div>

              <div style={{ fontSize: '11.5px', color: '#64748B', display: 'flex', alignItems: 'center', gap: '6px' }}>
                <ShieldAlert size={14} /> WhatsApp and email open your configured app with the quote details; confirm Send there to deliver it.
              </div>
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* Printable Real Commercial Quotation Preview Modal */}
      {previewQuote && (
        <div className="sales-modal-backdrop" style={{ zIndex: 9999, padding: '20px 16px' }}>
          <div className="sales-modal-card" style={{ maxWidth: '780px', maxHeight: '92vh', padding: 0, overflow: 'hidden', display: 'flex', flexDirection: 'column' }}>
            {/* Top Branded Quotation Header */}
            <div style={{ background: 'linear-gradient(135deg, #2B072B 0%, #5B194D 55%, #803160 100%)', color: '#FFFFFF', padding: '18px 24px', display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '12px', flexShrink: 0 }}>
              <div>
                <div style={{ fontSize: '10.5px', fontWeight: 900, letterSpacing: '0.08em', color: '#FDE68A' }}>
                  BALAJI ENTERPRISE CRM • COMMERCIAL QUOTATION
                </div>
                <h3 style={{ margin: '4px 0 2px', fontSize: '20px', fontWeight: 900 }}>
                  {previewQuote.quotationNumber} — {previewQuote.title}
                </h3>
                <div style={{ fontSize: '11.5px', opacity: 0.85 }}>
                  GSTIN: 27AABCB1234F1Z5 • Corporate Sales & Solutions Desk
                </div>
              </div>
              <button
                type="button"
                onClick={() => setPreviewQuote(null)}
                style={{ background: 'rgba(255,255,255,0.14)', border: '1px solid rgba(255,255,255,0.22)', borderRadius: '8px', width: '32px', height: '32px', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#FFFFFF', cursor: 'pointer', flexShrink: 0 }}
              >
                <X size={16} />
              </button>
            </div>

            {/* Scrollable Document Body */}
            <div style={{ padding: '20px 24px', overflowY: 'auto', flex: 1, display: 'flex', flexDirection: 'column', gap: '16px', backgroundColor: '#FFFFFF' }}>
              {/* Prepared For & Quote Meta */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '12px', backgroundColor: '#FAF7FA', border: '1px solid #EFE4EA', borderRadius: '12px', padding: '14px 16px' }}>
                <div>
                  <div style={{ fontSize: '10px', fontWeight: 800, color: '#803160', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Prepared For</div>
                  <div style={{ fontSize: '15px', fontWeight: 900, color: '#0E1828', marginTop: '3px' }}>
                    {previewQuote.customerName || 'Valued Enterprise Client'}
                  </div>
                  <div style={{ fontSize: '11.5px', color: '#64748B', marginTop: '2px' }}>
                    Status: <strong style={{ color: '#047857' }}>{previewQuote.status}</strong>
                  </div>
                </div>
                <div style={{ textAlign: 'right' }}>
                  <div style={{ fontSize: '10px', fontWeight: 800, color: '#803160', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Quotation Details</div>
                  <div style={{ fontSize: '12px', color: '#0E1828', fontWeight: 700, marginTop: '3px' }}>
                    Issue Date: {new Date(previewQuote.createdAt || Date.now()).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}
                  </div>
                  <div style={{ fontSize: '11.5px', color: '#64748B', marginTop: '2px' }}>
                    Valid Until: {previewQuote.validUntil ? new Date(previewQuote.validUntil).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : '15 Days from Issue'}
                  </div>
                </div>
              </div>

              {/* Line Items Table */}
              <div style={{ border: '1px solid #E8DCE4', borderRadius: '12px', overflow: 'hidden' }}>
                <table className="sales-table" style={{ margin: 0 }}>
                  <thead>
                    <tr>
                      <th>#</th>
                      <th>Product / Service</th>
                      <th>Qty</th>
                      <th>Unit Price</th>
                      <th>Disc %</th>
                      <th>GST %</th>
                      <th style={{ textAlign: 'right' }}>Amount</th>
                    </tr>
                  </thead>
                  <tbody>
                    {Array.isArray(previewQuote.items) && previewQuote.items.length > 0 ? (
                      previewQuote.items.map((it: any, idx: number) => {
                        const base = Number(it.quantity || 1) * Number(it.unitPrice || 0);
                        const net = base - (base * Number(it.discount || 0)) / 100;
                        const lineTotal = net + (net * Number(it.taxPercent ?? 18)) / 100;
                        return (
                          <tr key={idx}>
                            <td>{idx + 1}</td>
                            <td><strong>{it.product}</strong></td>
                            <td>{it.quantity || 1}</td>
                            <td>{fmtINR(it.unitPrice)}</td>
                            <td>{it.discount || 0}%</td>
                            <td>{it.taxPercent ?? 18}%</td>
                            <td style={{ textAlign: 'right', fontWeight: 800 }}>{fmtINR(lineTotal)}</td>
                          </tr>
                        );
                      })
                    ) : (
                      <tr>
                        <td>1</td>
                        <td><strong>{previewQuote.title}</strong></td>
                        <td>1</td>
                        <td>{fmtINR(previewQuote.subtotal || previewQuote.totalAmount)}</td>
                        <td>0%</td>
                        <td>18%</td>
                        <td style={{ textAlign: 'right', fontWeight: 800 }}>{fmtINR(previewQuote.totalAmount)}</td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>

              {/* Totals Breakdown */}
              <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                <div style={{ minWidth: '260px', backgroundColor: '#FAF3F8', border: '1px solid #E8CEE0', borderRadius: '12px', padding: '12px 16px', display: 'flex', flexDirection: 'column', gap: '5px', fontSize: '12.5px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', color: '#475569' }}>
                    <span>Subtotal:</span>
                    <strong>{fmtINR(previewQuote.subtotal || previewQuote.totalAmount)}</strong>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', color: '#475569' }}>
                    <span>Discount:</span>
                    <strong>-{fmtINR(previewQuote.discountAmount || 0)}</strong>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', color: '#475569' }}>
                    <span>GST Tax:</span>
                    <strong>{fmtINR(previewQuote.taxAmount || 0)}</strong>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', borderTop: '1px solid #DEC6D6', paddingTop: '6px', marginTop: '3px', fontSize: '16px', fontWeight: 900, color: '#3E103E' }}>
                    <span>Grand Total:</span>
                    <span style={{ color: '#059669' }}>{fmtINR(previewQuote.totalAmount)}</span>
                  </div>
                </div>
              </div>

              {/* Delivery & Terms */}
              <div style={{ borderTop: '1px solid #F1E8EE', paddingTop: '12px', fontSize: '12px', color: '#475569', display: 'flex', flexDirection: 'column', gap: '4px' }}>
                <div><strong style={{ color: '#0E1828' }}>Delivery SLA:</strong> {previewQuote.deliveryDetails || 'Cloud SaaS provisioning within 5 business days of PO'}</div>
                <div><strong style={{ color: '#0E1828' }}>Terms & Conditions:</strong> {previewQuote.termsAndConditions || '50% advance with Purchase Order, 50% on UAT sign-off. GST 18% applicable.'}</div>
              </div>

              {/* Footer Actions */}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px', borderTop: '1px solid #F1E8EE', paddingTop: '12px' }}>
                <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                  <button type="button" onClick={() => shareViaWhatsApp(previewQuote)} className="sales-action-pill" style={{ background: 'linear-gradient(135deg, #0F766E 0%, #0D9488 100%)', padding: '8px 13px', fontSize: '12px' }}>
                    <MessageCircle size={13} /> Send WhatsApp
                  </button>
                  <button type="button" onClick={() => shareViaEmail(previewQuote)} className="sales-action-pill" style={{ background: 'linear-gradient(135deg, #1E3A8A 0%, #2563EB 100%)', padding: '8px 13px', fontSize: '12px' }}>
                    <Mail size={13} /> Send Email
                  </button>
                </div>
                <div style={{ display: 'flex', gap: '8px' }}>
                  <button type="button" onClick={() => setPreviewQuote(null)} className="sales-btn-secondary">Close</button>
                  <button type="button" onClick={() => window.print()} className="sales-btn-primary"><Printer size={14} /> Print / Save PDF</button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
