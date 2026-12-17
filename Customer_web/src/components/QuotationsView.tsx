import React, { useMemo, useState } from 'react';
import { RealIcon } from './RealIcon';

export interface QuotationLineItemInput {
  product: string;
  description: string;
  quantity: number;
  unitPrice: number;
  discount: number;
  taxPercent: number;
}

export interface CreateQuotationPayload {
  title: string;
  product: string;
  validDays: number;
  termsAndConditions: string;
  lineItems: QuotationLineItemInput[];
}

export interface RespondQuotationPayload {
  action: 'accept' | 'revise' | 'reject';
  reason?: string;
  targetBudget?: number;
  signedByName?: string;
  signedByMobile?: string;
}

interface QuotationsViewProps {
  quotations: any[];
  customer?: {
    name?: string;
    companyName?: string;
    email?: string;
    mobile?: string;
    gstNumber?: string;
  };
  onCreateQuotation?: (payload: CreateQuotationPayload) => Promise<void> | void;
  onRespondQuotation: (id: string, payload: RespondQuotationPayload) => Promise<void> | void;
  onNavigateToWorkspace?: (target: 'projects' | 'billing') => void;
}

const formatINR = (val: number) =>
  `₹${Math.round(Number(val) || 0).toLocaleString('en-IN')}`;

const formatDateShort = (val?: string) => {
  if (!val) return '30 Days Validity';
  const parsed = new Date(val);
  if (Number.isNaN(parsed.getTime())) return val;
  return parsed.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
};

const getStatusPalette = (status: string) => {
  switch (status) {
    case 'Accepted':
      return { bg: '#ECFDF5', text: '#059669', border: '#A7F3D0', dot: '#10B981', label: 'E-Signed & Accepted' };
    case 'Revised':
      return { bg: '#EFF6FF', text: '#1D4ED8', border: '#BFDBFE', dot: '#2563EB', label: 'Revision Requested' };
    case 'Rejected':
      return { bg: '#FFF1F2', text: '#BE123C', border: '#FECDD3', dot: '#E11D48', label: 'Declined' };
    case 'Draft':
      return { bg: '#F8FAFC', text: '#475569', border: '#CBD5E1', dot: '#64748B', label: 'Draft' };
    default:
      return { bg: '#FFFBEB', text: '#B45309', border: '#FDE68A', dot: '#D97706', label: 'Pending Review' };
  }
};

export const QuotationsView: React.FC<QuotationsViewProps> = ({
  quotations,
  customer,
  onCreateQuotation,
  onRespondQuotation,
  onNavigateToWorkspace,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [stageFilter, setStageFilter] = useState<string>('All');
  const [submitting, setSubmitting] = useState(false);
  const [selectedQuote, setSelectedQuote] = useState<any | null>(null);

  // Request New Quote Modal State
  const [createOpen, setCreateOpen] = useState(false);
  const [reqTitle, setReqTitle] = useState('');
  const [reqTerms, setReqTerms] = useState(
    '40% Advance upon Sign-off, 40% UAT Milestone Delivery, 20% Final Production Handover. Inclusive of 30 days post-launch warranty.'
  );
  const [reqValidDays, setReqValidDays] = useState(30);
  const [reqItems, setReqItems] = useState<QuotationLineItemInput[]>([
    {
      product: 'Enterprise SaaS Module & Architecture',
      description: 'Core system architecture, database modeling & REST APIs',
      quantity: 1,
      unitPrice: 85000,
      discount: 0,
      taxPercent: 18,
    },
  ]);

  // Action Modals State
  const [previewQuote, setPreviewQuote] = useState<any | null>(null);
  const [acceptQuote, setAcceptQuote] = useState<any | null>(null);
  const [signName, setSignName] = useState(customer?.name || '');
  const [signMobile, setSignMobile] = useState(customer?.mobile || '');
  const [signRemarks, setSignRemarks] = useState('Approved commercial scope, milestone split, and GST billing schedule.');

  const [reviseQuote, setReviseQuote] = useState<any | null>(null);
  const [reviseNote, setReviseNote] = useState('');
  const [reviseTargetBudget, setReviseTargetBudget] = useState('');

  const [rejectQuote, setRejectQuote] = useState<any | null>(null);
  const [rejectReason, setRejectReason] = useState('');

  const list = useMemo(() => (Array.isArray(quotations) ? quotations : []), [quotations]);

  const metrics = useMemo(() => {
    const pending = list.filter((q) => q.status === 'Sent' || q.status === 'Draft');
    const revised = list.filter((q) => q.status === 'Revised');
    const accepted = list.filter((q) => q.status === 'Accepted');
    const pendingValue = pending.reduce((sum, q) => sum + (Number(q.totalAmount) || 0), 0);
    const acceptedValue = accepted.reduce((sum, q) => sum + (Number(q.totalAmount) || 0), 0);
    return {
      totalCount: list.length,
      pendingCount: pending.length,
      pendingValue,
      revisedCount: revised.length,
      acceptedCount: accepted.length,
      acceptedValue,
    };
  }, [list]);

  const filteredQuotes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return list.filter((item) => {
      const matchesStage =
        stageFilter === 'All' ||
        (stageFilter === 'Pending' ? item.status === 'Sent' || item.status === 'Draft' : item.status === stageFilter);
      if (!matchesStage) return false;
      if (!q) return true;
      const hay = `${item.quotationNumber || ''} ${item.title || ''} ${item.product || ''} ${item.preparedByName || ''}`.toLowerCase();
      return hay.includes(q);
    });
  }, [list, searchQuery, stageFilter]);

  const liveTotals = useMemo(() => {
    let subtotal = 0;
    let discountTotal = 0;
    let taxTotal = 0;
    reqItems.forEach((it) => {
      const qty = Math.max(1, Number(it.quantity) || 1);
      const rate = Math.max(0, Number(it.unitPrice) || 0);
      const discPct = Math.min(100, Math.max(0, Number(it.discount) || 0));
      const gstPct = Math.max(0, Number(it.taxPercent) || 0);
      const base = qty * rate;
      const discAmt = (base * discPct) / 100;
      const taxable = base - discAmt;
      const taxAmt = (taxable * gstPct) / 100;
      subtotal += base;
      discountTotal += discAmt;
      taxTotal += taxAmt;
    });
    return {
      subtotal,
      discountTotal,
      taxTotal,
      grandTotal: subtotal - discountTotal + taxTotal,
    };
  }, [reqItems]);

  const handleAddLineItem = () => {
    setReqItems((prev) => [
      ...prev,
      {
        product: '',
        description: '',
        quantity: 1,
        unitPrice: 25000,
        discount: 0,
        taxPercent: 18,
      },
    ]);
  };

  const handleUpdateLineItem = (idx: number, field: keyof QuotationLineItemInput, value: string | number) => {
    setReqItems((prev) =>
      prev.map((row, i) => (i === idx ? { ...row, [field]: value } : row))
    );
  };

  const handleRemoveLineItem = (idx: number) => {
    if (reqItems.length <= 1) return;
    setReqItems((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleSubmitNewQuote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!onCreateQuotation) return;
    const validRows = reqItems.filter((r) => r.product.trim().length > 0);
    if (!reqTitle.trim() || validRows.length === 0) return;
    setSubmitting(true);
    try {
      await onCreateQuotation({
        title: reqTitle.trim(),
        product: validRows[0].product.trim(),
        validDays: Number(reqValidDays) || 30,
        termsAndConditions: reqTerms.trim(),
        lineItems: validRows,
      });
      setCreateOpen(false);
      setReqTitle('');
      setReqItems([
        {
          product: 'Enterprise SaaS Module & Architecture',
          description: 'Core system architecture, database modeling & REST APIs',
          quantity: 1,
          unitPrice: 85000,
          discount: 0,
          taxPercent: 18,
        },
      ]);
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmAccept = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!acceptQuote || !signName.trim()) return;
    setSubmitting(true);
    try {
      await onRespondQuotation(acceptQuote._id, {
        action: 'accept',
        signedByName: signName.trim(),
        signedByMobile: signMobile.trim(),
        reason: signRemarks.trim(),
      });
      setAcceptQuote(null);
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmRevise = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reviseQuote || !reviseNote.trim()) return;
    setSubmitting(true);
    try {
      await onRespondQuotation(reviseQuote._id, {
        action: 'revise',
        reason: reviseNote.trim(),
        targetBudget: reviseTargetBudget ? Number(reviseTargetBudget) : undefined,
        signedByName: customer?.name,
      });
      setReviseQuote(null);
      setReviseNote('');
      setReviseTargetBudget('');
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmReject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rejectQuote) return;
    setSubmitting(true);
    try {
      await onRespondQuotation(rejectQuote._id, {
        action: 'reject',
        reason: rejectReason.trim() || 'Declined by client procurement team',
        signedByName: customer?.name,
      });
      setRejectQuote(null);
      setRejectReason('');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      {/* 1. Executive Header Banner */}
      <div
        style={{
          background: 'linear-gradient(135deg, #3E103E 0%, #5F1D53 55%, #803160 100%)',
          borderRadius: '20px',
          padding: '24px 26px',
          color: '#FFFFFF',
          boxShadow: '0 14px 32px rgba(62, 16, 62, 0.22)',
          border: '1px solid rgba(226, 190, 118, 0.28)',
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: '16px',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
          <div
            style={{
              width: '52px',
              height: '52px',
              borderRadius: '14px',
              background: 'rgba(255,255,255,0.12)',
              border: '1px solid rgba(226, 190, 118, 0.45)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <RealIcon name="quotes" size={26} color="#E2BE76" />
          </div>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
              <h2 style={{ margin: 0, fontSize: '21px', fontWeight: 900, letterSpacing: '-0.3px' }}>
                Quotations & Commercial Estimates
              </h2>
              <span
                style={{
                  backgroundColor: 'rgba(226, 190, 118, 0.18)',
                  border: '1px solid rgba(226, 190, 118, 0.5)',
                  color: '#FDE68A',
                  fontSize: '11px',
                  fontWeight: 800,
                  padding: '3px 10px',
                  borderRadius: '999px',
                }}
              >
                CPQ E-Sign Workflow
              </span>
            </div>
            <p style={{ margin: '5px 0 0', fontSize: '13px', color: 'rgba(255,255,255,0.82)' }}>
              Review itemized GST proposals, negotiate commercial terms, e-sign approvals & auto-launch project delivery + invoicing
            </p>
          </div>
        </div>

        {onCreateQuotation && (
          <button
            type="button"
            onClick={() => setCreateOpen(true)}
            style={{
              background: 'linear-gradient(135deg, #E2BE76 0%, #B58A45 100%)',
              color: '#2B092B',
              border: 'none',
              padding: '11px 18px',
              borderRadius: '12px',
              fontSize: '13px',
              fontWeight: 900,
              cursor: 'pointer',
              boxShadow: '0 6px 16px rgba(0, 0, 0, 0.22)',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '8px',
            }}
          >
            <span>+ Request Commercial Quote</span>
          </button>
        )}
      </div>

      {/* 2. Industry Quote-to-Cash Flow Strip */}
      <div
        style={{
          backgroundColor: '#FFFFFF',
          borderRadius: '14px',
          padding: '12px 18px',
          border: '1px solid #EFE4EA',
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '10px',
          fontSize: '12px',
        }}
      >
        <span style={{ fontWeight: 800, color: '#3E103E', textTransform: 'uppercase', letterSpacing: '0.4px' }}>
          Enterprise Quote-to-Cash Pipeline:
        </span>
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '8px' }}>
          {[
            '1. Commercial RFQ',
            '2. GST Proposal Review',
            '3. Negotiate / Revise',
            '4. E-Sign Acceptance',
            '5. Auto-Project & Invoice',
          ].map((step, i) => (
            <React.Fragment key={step}>
              <span
                style={{
                  backgroundColor: '#FAF5F8',
                  border: '1px solid #EADCE4',
                  color: '#5B2149',
                  padding: '4px 10px',
                  borderRadius: '999px',
                  fontWeight: 700,
                }}
              >
                {step}
              </span>
              {i < 4 && <span style={{ color: '#B58A45', fontWeight: 900 }}>→</span>}
            </React.Fragment>
          ))}
        </div>
      </div>

      {/* 3. KPI Cards */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: '14px' }}>
        <div
          style={{
            backgroundColor: '#FFFFFF',
            borderRadius: '16px',
            padding: '18px',
            border: '1px solid #EFE4EA',
            borderTop: '4px solid #803160',
            boxShadow: '0 4px 14px rgba(128, 49, 96, 0.05)',
          }}
        >
          <div style={{ fontSize: '11px', fontWeight: 800, color: '#64748B', textTransform: 'uppercase' }}>
            Total Proposals
          </div>
          <div style={{ fontSize: '26px', fontWeight: 900, color: '#0E1828', marginTop: '6px' }}>
            {metrics.totalCount}
          </div>
          <div style={{ fontSize: '12px', color: '#803160', fontWeight: 700, marginTop: '4px' }}>
            Commercial Quotes Logged
          </div>
        </div>

        <div
          style={{
            backgroundColor: '#FFFFFF',
            borderRadius: '16px',
            padding: '18px',
            border: '1px solid #EFE4EA',
            borderTop: '4px solid #D97706',
            boxShadow: '0 4px 14px rgba(217, 119, 6, 0.05)',
          }}
        >
          <div style={{ fontSize: '11px', fontWeight: 800, color: '#64748B', textTransform: 'uppercase' }}>
            Awaiting Sign-Off
          </div>
          <div style={{ fontSize: '26px', fontWeight: 900, color: '#B45309', marginTop: '6px' }}>
            {metrics.pendingCount}
          </div>
          <div style={{ fontSize: '12px', color: '#64748B', fontWeight: 700, marginTop: '4px' }}>
            Pipeline Value: {formatINR(metrics.pendingValue)}
          </div>
        </div>

        <div
          style={{
            backgroundColor: '#FFFFFF',
            borderRadius: '16px',
            padding: '18px',
            border: '1px solid #EFE4EA',
            borderTop: '4px solid #2563EB',
            boxShadow: '0 4px 14px rgba(37, 99, 235, 0.05)',
          }}
        >
          <div style={{ fontSize: '11px', fontWeight: 800, color: '#64748B', textTransform: 'uppercase' }}>
            Under Negotiation
          </div>
          <div style={{ fontSize: '26px', fontWeight: 900, color: '#1D4ED8', marginTop: '6px' }}>
            {metrics.revisedCount}
          </div>
          <div style={{ fontSize: '12px', color: '#2563EB', fontWeight: 700, marginTop: '4px' }}>
            Revision / Counter-Offers
          </div>
        </div>

        <div
          style={{
            backgroundColor: '#FFFFFF',
            borderRadius: '16px',
            padding: '18px',
            border: '1px solid #EFE4EA',
            borderTop: '4px solid #16A36A',
            boxShadow: '0 4px 14px rgba(22, 163, 106, 0.05)',
          }}
        >
          <div style={{ fontSize: '11px', fontWeight: 800, color: '#64748B', textTransform: 'uppercase' }}>
            E-Signed Contract Value
          </div>
          <div style={{ fontSize: '24px', fontWeight: 900, color: '#059669', marginTop: '6px' }}>
            {formatINR(metrics.acceptedValue)}
          </div>
          <div style={{ fontSize: '12px', color: '#059669', fontWeight: 700, marginTop: '4px' }}>
            {metrics.acceptedCount} Approved & Converted
          </div>
        </div>
      </div>

      {/* 4. Search & Stage Filter Toolbar */}
      <div
        style={{
          backgroundColor: '#FFFFFF',
          borderRadius: '16px',
          padding: '14px 18px',
          border: '1px solid #EFE4EA',
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: '12px',
        }}
      >
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Search QTN number, proposal title, solution, or account director..."
          style={{
            flex: '1 1 280px',
            padding: '10px 14px',
            borderRadius: '10px',
            border: '1px solid #E2D5DD',
            backgroundColor: '#FAF7F9',
            fontSize: '13px',
            color: '#0E1828',
            outline: 'none',
          }}
        />
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
          {['All', 'Pending', 'Revised', 'Accepted', 'Rejected'].map((stage) => {
            const active = stageFilter === stage;
            return (
              <button
                key={stage}
                type="button"
                onClick={() => setStageFilter(stage)}
                style={{
                  padding: '7px 14px',
                  borderRadius: '999px',
                  border: active ? 'none' : '1px solid #E5D7E0',
                  backgroundColor: active ? '#803160' : '#FFFFFF',
                  color: active ? '#FFFFFF' : '#475569',
                  fontSize: '12px',
                  fontWeight: 800,
                  cursor: 'pointer',
                }}
              >
                {stage}
              </button>
            );
          })}
        </div>
      </div>

      {/* 5. Quotations List or Empty State */}
      {filteredQuotes.length === 0 ? (
        <div
          style={{
            backgroundColor: '#FFFFFF',
            borderRadius: '18px',
            padding: '44px 24px',
            border: '1px dashed #DFC9D6',
            textAlign: 'center',
            boxShadow: '0 4px 14px rgba(128,49,96,0.04)',
          }}
        >
          <div
            style={{
              width: '60px',
              height: '60px',
              borderRadius: '16px',
              backgroundColor: '#FAF3F7',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              marginBottom: '14px',
            }}
          >
            <RealIcon name="quotes" size={28} color="#803160" />
          </div>
          <h3 style={{ margin: 0, fontSize: '18px', fontWeight: 900, color: '#0E1828' }}>
            {list.length === 0 ? 'No Commercial Quotations Issued Yet' : 'No Quotations Match Your Filter'}
          </h3>
          <p style={{ margin: '8px auto 18px', maxWidth: '520px', fontSize: '13px', color: '#64748B', lineHeight: 1.6 }}>
            {list.length === 0
              ? 'Request a custom commercial GST estimate for your project scope or wait for your Account Director to publish a proposal here for e-signature approval.'
              : 'Try clearing the search keyword or switching the proposal stage filter above.'}
          </p>
          {onCreateQuotation && list.length === 0 && (
            <button
              type="button"
              onClick={() => setCreateOpen(true)}
              style={{
                backgroundColor: '#803160',
                color: '#FFFFFF',
                border: 'none',
                padding: '11px 22px',
                borderRadius: '10px',
                fontSize: '13px',
                fontWeight: 800,
                cursor: 'pointer',
              }}
            >
              + Request Commercial Quote Now
            </button>
          )}
        </div>
      ) : (
        <div style={{ overflowX: 'auto', background: '#FFFFFF', border: '1px solid #EFE4EA', borderRadius: '16px', boxShadow: '0 8px 24px rgba(62,16,62,.05)' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', minWidth: '760px', fontSize: '13px' }}>
            <thead>
              <tr style={{ textAlign: 'left', color: '#5B2149', background: '#FAF5F8', textTransform: 'uppercase', fontSize: '11px' }}>
                <th style={{ padding: '14px 18px' }}>Quote / Proposal</th>
                <th style={{ padding: '14px 12px' }}>Issued</th>
                <th style={{ padding: '14px 12px' }}>Valid until</th>
                <th style={{ padding: '14px 12px' }}>Status</th>
                <th style={{ padding: '14px 12px', textAlign: 'right' }}>Total</th>
                <th style={{ padding: '14px 18px', textAlign: 'right' }}>Details</th>
              </tr>
            </thead>
            <tbody>
              {filteredQuotes.map((qtn) => {
                const palette = getStatusPalette(qtn.status);
                return (
                  <tr key={qtn._id || qtn.quotationNumber} onClick={() => setSelectedQuote(qtn)} onKeyDown={(event) => { if (event.key === 'Enter') setSelectedQuote(qtn); }} tabIndex={0} role="button" style={{ cursor: 'pointer', borderTop: '1px solid #F1E6ED' }}>
                    <td style={{ padding: '15px 18px' }}>
                      <strong style={{ color: '#3E103E', display: 'block' }}>{qtn.quotationNumber || 'Quotation'}</strong>
                      <span style={{ color: '#334155' }}>{qtn.title || qtn.product || 'Commercial proposal'}</span>
                      {qtn.tenantName && <span style={{ display: 'block', width: 'fit-content', marginTop: '5px', padding: '3px 8px', borderRadius: '999px', color: '#5B2149', background: '#F8EEF4', fontSize: '11px', fontWeight: 700 }}>{qtn.tenantName}</span>}
                    </td>
                    <td style={{ padding: '15px 12px', color: '#64748B' }}>{formatDateShort(qtn.quotationDate)}</td>
                    <td style={{ padding: '15px 12px', color: '#64748B' }}>{formatDateShort(qtn.validUntil)}</td>
                    <td style={{ padding: '15px 12px' }}><span style={{ background: palette.bg, color: palette.text, border: `1px solid ${palette.border}`, borderRadius: '999px', padding: '5px 10px', fontWeight: 800, whiteSpace: 'nowrap' }}>{palette.label}</span></td>
                    <td style={{ padding: '15px 12px', textAlign: 'right', fontWeight: 900, color: '#3E103E' }}>{formatINR(qtn.totalAmount)}</td>
                    <td style={{ padding: '15px 18px', textAlign: 'right' }}><button type="button" onClick={(event) => { event.stopPropagation(); setSelectedQuote(qtn); }} style={{ border: '1px solid #DECBD7', borderRadius: '9px', padding: '8px 12px', color: '#5B2149', background: '#FFF', fontWeight: 800, cursor: 'pointer' }}>View details</button></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {selectedQuote && (() => {
        const qtn = selectedQuote;
        const palette = getStatusPalette(qtn.status);
        const items = Array.isArray(qtn.lineItems) && qtn.lineItems.length ? qtn.lineItems : [{ product: qtn.product || qtn.title || 'Commercial proposal', quantity: 1, unitPrice: Number(qtn.subtotal) || Number(qtn.totalAmount) || 0, discount: 0, taxPercent: qtn.taxTotal ? 18 : 0, total: Number(qtn.totalAmount) || 0 }];
        const canAct = qtn.status === 'Sent' || qtn.status === 'Viewed' || qtn.status === 'Revised';
        return <div onClick={() => setSelectedQuote(null)} style={{ position: 'fixed', inset: 0, zIndex: 1400, background: 'rgba(14,24,40,.55)', display: 'flex', justifyContent: 'center', alignItems: 'center', padding: '20px', backdropFilter: 'blur(3px)' }}>
          <section role="dialog" aria-modal="true" aria-label={`Quotation ${qtn.quotationNumber} details`} onClick={(event) => event.stopPropagation()} style={{ width: 'min(920px, 100%)', maxHeight: '90vh', overflowY: 'auto', background: '#FFF', borderRadius: '18px', boxShadow: '0 24px 70px rgba(14,24,40,.25)' }}>
            <header style={{ padding: '22px 24px', background: 'linear-gradient(120deg,#3E103E,#803160)', color: '#FFF', display: 'flex', justifyContent: 'space-between', gap: '18px', alignItems: 'flex-start' }}>
              <div><div style={{ display: 'flex', gap: '10px', alignItems: 'center', flexWrap: 'wrap' }}><strong style={{ color: '#FDE68A' }}>{qtn.quotationNumber}</strong><span style={{ background: palette.bg, color: palette.text, borderRadius: '999px', padding: '5px 10px', fontSize: '12px', fontWeight: 800 }}>{palette.label}</span>{qtn.tenantName && <span style={{ background: 'rgba(255,255,255,.14)', color: '#FFF', borderRadius: '999px', padding: '5px 10px', fontSize: '12px', fontWeight: 800 }}>{qtn.tenantName}</span>}</div><h2 style={{ margin: '10px 0 6px', fontSize: '21px' }}>{qtn.title || qtn.product || 'Commercial proposal'}</h2><div style={{ opacity: .85, fontSize: '13px' }}>Prepared by {qtn.preparedByName || 'Sales team'} ? Issued {formatDateShort(qtn.quotationDate)} ? Valid until {formatDateShort(qtn.validUntil)}</div></div>
              <button type="button" onClick={() => setSelectedQuote(null)} aria-label="Close details" style={{ border: '1px solid rgba(255,255,255,.35)', color: '#FFF', background: 'rgba(255,255,255,.12)', borderRadius: '9px', padding: '8px 12px', cursor: 'pointer', fontWeight: 800 }}>Close</button>
            </header>
            <div style={{ padding: '22px 24px', display: 'grid', gap: '18px' }}>
              <div style={{ overflowX: 'auto', border: '1px solid #EFE4EA', borderRadius: '12px' }}><table style={{ width: '100%', borderCollapse: 'collapse', minWidth: '600px', fontSize: '13px' }}><thead><tr style={{ textAlign: 'left', background: '#FAF5F8', color: '#5B2149', textTransform: 'uppercase', fontSize: '11px' }}><th style={{ padding: '12px' }}>Deliverable</th><th style={{ padding: '12px', textAlign: 'center' }}>Qty</th><th style={{ padding: '12px', textAlign: 'right' }}>Unit rate</th><th style={{ padding: '12px', textAlign: 'center' }}>Discount</th><th style={{ padding: '12px', textAlign: 'center' }}>GST</th><th style={{ padding: '12px', textAlign: 'right' }}>Line total</th></tr></thead><tbody>{items.map((item: any, index: number) => <tr key={`${qtn._id}-detail-${index}`} style={{ borderTop: '1px solid #F1E6ED' }}><td style={{ padding: '12px' }}><strong>{item.product || item.title || 'Item'}</strong>{item.description && <div style={{ color: '#64748B', marginTop: '3px' }}>{item.description}</div>}</td><td style={{ padding: '12px', textAlign: 'center' }}>{item.quantity || 1}</td><td style={{ padding: '12px', textAlign: 'right' }}>{formatINR(item.unitPrice)}</td><td style={{ padding: '12px', textAlign: 'center' }}>{item.discount || 0}%</td><td style={{ padding: '12px', textAlign: 'center' }}>{item.taxPercent ?? 18}%</td><td style={{ padding: '12px', textAlign: 'right', fontWeight: 800 }}>{formatINR(item.total)}</td></tr>)}</tbody></table></div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(220px,1fr))', gap: '14px' }}><div style={{ padding: '16px', background: '#FAF8FA', border: '1px solid #EFE4EA', borderRadius: '12px', lineHeight: 1.9 }}><div style={{ display: 'flex', justifyContent: 'space-between' }}><span>Subtotal</span><strong>{formatINR(qtn.subtotal ?? qtn.totalAmount)}</strong></div><div style={{ display: 'flex', justifyContent: 'space-between' }}><span>Discount</span><strong>{formatINR(qtn.discountTotal || 0)}</strong></div><div style={{ display: 'flex', justifyContent: 'space-between' }}><span>GST</span><strong>{formatINR(qtn.taxTotal || 0)}</strong></div><div style={{ display: 'flex', justifyContent: 'space-between', borderTop: '1px solid #E4D5DF', marginTop: '8px', paddingTop: '8px', color: '#3E103E', fontSize: '16px' }}><strong>Total</strong><strong>{formatINR(qtn.totalAmount)}</strong></div></div>{qtn.termsAndConditions && <div style={{ padding: '16px', background: '#FAF8FA', border: '1px solid #EFE4EA', borderRadius: '12px' }}><strong style={{ color: '#3E103E' }}>Terms & conditions</strong><p style={{ margin: '8px 0 0', color: '#475569', lineHeight: 1.6 }}>{qtn.termsAndConditions}</p></div>}</div>
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: '12px', flexWrap: 'wrap', borderTop: '1px solid #F1E6ED', paddingTop: '16px' }}><div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}><button type="button" onClick={() => setPreviewQuote(qtn)} style={{ border: '1px solid #DECBD7', borderRadius: '9px', padding: '10px 14px', color: '#5B2149', background: '#FFF', fontWeight: 800, cursor: 'pointer' }}>Preview / Print</button>{qtn.status === 'Accepted' && onNavigateToWorkspace && <><button type="button" onClick={() => onNavigateToWorkspace('projects')} style={{ border: '1px solid #A7F3D0', borderRadius: '9px', padding: '10px 14px', color: '#047857', background: '#ECFDF5', fontWeight: 800, cursor: 'pointer' }}>View project</button><button type="button" onClick={() => onNavigateToWorkspace('billing')} style={{ border: '1px solid #A7F3D0', borderRadius: '9px', padding: '10px 14px', color: '#047857', background: '#FFF', fontWeight: 800, cursor: 'pointer' }}>View invoice</button></>}</div>{canAct && <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}><button type="button" onClick={() => { setSignName(customer?.name || ''); setSignMobile(customer?.mobile || ''); setAcceptQuote(qtn); }} style={{ border: 0, borderRadius: '9px', padding: '10px 14px', color: '#FFF', background: '#059669', fontWeight: 800, cursor: 'pointer' }}>Accept & e-sign</button><button type="button" onClick={() => { setReviseNote(''); setReviseTargetBudget(String(Math.round((Number(qtn.totalAmount) || 0) * .9))); setReviseQuote(qtn); }} style={{ border: '1px solid #BFDBFE', borderRadius: '9px', padding: '10px 14px', color: '#1D4ED8', background: '#EFF6FF', fontWeight: 800, cursor: 'pointer' }}>Request revision</button><button type="button" onClick={() => { setRejectReason(''); setRejectQuote(qtn); }} style={{ border: '1px solid #FECDD3', borderRadius: '9px', padding: '10px 14px', color: '#BE123C', background: '#FFF1F2', fontWeight: 800, cursor: 'pointer' }}>Decline</button></div>}</div>
            </div>
          </section>
        </div>;
      })()}
      {/* MODAL 1: Request New Commercial Quote */}
      {createOpen && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(14, 24, 40, 0.6)',
            backdropFilter: 'blur(4px)',
            zIndex: 1200,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '18px',
          }}
        >
          <form
            onSubmit={handleSubmitNewQuote}
            style={{
              backgroundColor: '#FFFFFF',
              borderRadius: '20px',
              width: '100%',
              maxWidth: '720px',
              maxHeight: '90vh',
              overflowY: 'auto',
              boxShadow: '0 24px 60px rgba(0, 0, 0, 0.25)',
              border: '1px solid #EADCE4',
            }}
          >
            <div
              style={{
                background: 'linear-gradient(135deg, #3E103E 0%, #803160 100%)',
                color: '#FFFFFF',
                padding: '18px 24px',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
              }}
            >
              <div>
                <h3 style={{ margin: 0, fontSize: '17px', fontWeight: 900 }}>Request Commercial GST Estimate</h3>
                <p style={{ margin: '3px 0 0', fontSize: '12px', color: 'rgba(255,255,255,0.8)' }}>
                  Specify required software deliverables & budget expectations to generate a formal quotation
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                style={{
                  background: 'rgba(255,255,255,0.16)',
                  border: 'none',
                  color: '#FFFFFF',
                  width: '32px',
                  height: '32px',
                  borderRadius: '8px',
                  fontWeight: 900,
                  cursor: 'pointer',
                }}
              >
                ✕
              </button>
            </div>

            <div style={{ padding: '22px 24px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
              <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: '12px' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '12px', fontWeight: 800, color: '#334155', marginBottom: '6px' }}>
                    Proposal / Project Title *
                  </label>
                  <input
                    type="text"
                    required
                    value={reqTitle}
                    onChange={(e) => setReqTitle(e.target.value)}
                    placeholder="e.g. Multi-Vendor E-Commerce & Mobile Portal"
                    style={{
                      width: '100%',
                      padding: '10px 12px',
                      borderRadius: '10px',
                      border: '1px solid #CBD5E1',
                      fontSize: '13px',
                      boxSizing: 'border-box',
                    }}
                  />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '12px', fontWeight: 800, color: '#334155', marginBottom: '6px' }}>
                    Validity Window
                  </label>
                  <select
                    value={reqValidDays}
                    onChange={(e) => setReqValidDays(Number(e.target.value))}
                    style={{
                      width: '100%',
                      padding: '10px 12px',
                      borderRadius: '10px',
                      border: '1px solid #CBD5E1',
                      fontSize: '13px',
                      backgroundColor: '#FFFFFF',
                    }}
                  >
                    <option value={15}>15 Days</option>
                    <option value={30}>30 Days (Standard)</option>
                    <option value={45}>45 Days</option>
                  </select>
                </div>
              </div>

              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                  <label style={{ fontSize: '12px', fontWeight: 800, color: '#334155' }}>
                    Line Items / Requested Deliverables *
                  </label>
                  <button
                    type="button"
                    onClick={handleAddLineItem}
                    style={{
                      backgroundColor: '#FAF3F7',
                      color: '#803160',
                      border: '1px solid #DFC9D6',
                      padding: '5px 10px',
                      borderRadius: '8px',
                      fontSize: '11.5px',
                      fontWeight: 800,
                      cursor: 'pointer',
                    }}
                  >
                    + Add Line Item
                  </button>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                  {reqItems.map((row, idx) => (
                    <div
                      key={`req_row_${idx}`}
                      style={{
                        backgroundColor: '#FAF8FA',
                        border: '1px solid #EFE4EA',
                        borderRadius: '12px',
                        padding: '12px',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '8px',
                      }}
                    >
                      <div style={{ display: 'grid', gridTemplateColumns: '2fr 2fr auto', gap: '8px', alignItems: 'center' }}>
                        <input
                          type="text"
                          required
                          value={row.product}
                          onChange={(e) => handleUpdateLineItem(idx, 'product', e.target.value)}
                          placeholder="Deliverable name"
                          style={{ padding: '8px 10px', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '12.5px' }}
                        />
                        <input
                          type="text"
                          value={row.description}
                          onChange={(e) => handleUpdateLineItem(idx, 'description', e.target.value)}
                          placeholder="Technical scope summary"
                          style={{ padding: '8px 10px', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '12.5px' }}
                        />
                        {reqItems.length > 1 && (
                          <button
                            type="button"
                            onClick={() => handleRemoveLineItem(idx)}
                            style={{
                              backgroundColor: '#FFF1F2',
                              color: '#E11D48',
                              border: '1px solid #FECDD3',
                              padding: '7px 10px',
                              borderRadius: '8px',
                              fontSize: '11px',
                              fontWeight: 800,
                              cursor: 'pointer',
                            }}
                          >
                            Remove
                          </button>
                        )}
                      </div>
                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '8px' }}>
                        <div>
                          <span style={{ fontSize: '10.5px', color: '#64748B', fontWeight: 700 }}>Qty</span>
                          <input
                            type="number"
                            min={1}
                            value={row.quantity}
                            onChange={(e) => handleUpdateLineItem(idx, 'quantity', Number(e.target.value))}
                            style={{ width: '100%', padding: '7px 9px', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '12.5px', boxSizing: 'border-box' }}
                          />
                        </div>
                        <div>
                          <span style={{ fontSize: '10.5px', color: '#64748B', fontWeight: 700 }}>Est. Rate (₹)</span>
                          <input
                            type="number"
                            min={0}
                            value={row.unitPrice}
                            onChange={(e) => handleUpdateLineItem(idx, 'unitPrice', Number(e.target.value))}
                            style={{ width: '100%', padding: '7px 9px', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '12.5px', boxSizing: 'border-box' }}
                          />
                        </div>
                        <div>
                          <span style={{ fontSize: '10.5px', color: '#64748B', fontWeight: 700 }}>Disc %</span>
                          <input
                            type="number"
                            min={0}
                            max={100}
                            value={row.discount}
                            onChange={(e) => handleUpdateLineItem(idx, 'discount', Number(e.target.value))}
                            style={{ width: '100%', padding: '7px 9px', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '12.5px', boxSizing: 'border-box' }}
                          />
                        </div>
                        <div>
                          <span style={{ fontSize: '10.5px', color: '#64748B', fontWeight: 700 }}>GST %</span>
                          <input
                            type="number"
                            min={0}
                            max={28}
                            value={row.taxPercent}
                            onChange={(e) => handleUpdateLineItem(idx, 'taxPercent', Number(e.target.value))}
                            style={{ width: '100%', padding: '7px 9px', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '12.5px', boxSizing: 'border-box' }}
                          />
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '12px', fontWeight: 800, color: '#334155', marginBottom: '6px' }}>
                  Payment Terms & SLA Expectations
                </label>
                <textarea
                  rows={2}
                  value={reqTerms}
                  onChange={(e) => setReqTerms(e.target.value)}
                  style={{
                    width: '100%',
                    padding: '10px 12px',
                    borderRadius: '10px',
                    border: '1px solid #CBD5E1',
                    fontSize: '13px',
                    boxSizing: 'border-box',
                  }}
                />
              </div>

              {/* Live Calculation Footer */}
              <div
                style={{
                  backgroundColor: '#FAF5F8',
                  border: '1px solid #EADCE4',
                  borderRadius: '12px',
                  padding: '12px 16px',
                  display: 'flex',
                  flexWrap: 'wrap',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: '12px',
                }}
              >
                <div style={{ fontSize: '12px', color: '#475569' }}>
                  Subtotal: <strong>{formatINR(liveTotals.subtotal)}</strong> • Discount:{' '}
                  <strong>{formatINR(liveTotals.discountTotal)}</strong> • GST:{' '}
                  <strong>{formatINR(liveTotals.taxTotal)}</strong>
                </div>
                <div style={{ fontSize: '16px', fontWeight: 900, color: '#3E103E' }}>
                  Estimated Total: {formatINR(liveTotals.grandTotal)}
                </div>
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
                <button
                  type="button"
                  onClick={() => setCreateOpen(false)}
                  style={{
                    backgroundColor: '#F1F5F9',
                    color: '#475569',
                    border: 'none',
                    padding: '10px 16px',
                    borderRadius: '10px',
                    fontWeight: 700,
                    cursor: 'pointer',
                  }}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  style={{
                    backgroundColor: '#803160',
                    color: '#FFFFFF',
                    border: 'none',
                    padding: '10px 20px',
                    borderRadius: '10px',
                    fontWeight: 800,
                    cursor: 'pointer',
                  }}
                >
                  {submitting ? 'Generating...' : 'Generate Commercial Estimate'}
                </button>
              </div>
            </div>
          </form>
        </div>
      )}

      {/* MODAL 2: E-Sign & Accept Proposal */}
      {acceptQuote && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(14, 24, 40, 0.6)',
            backdropFilter: 'blur(4px)',
            zIndex: 1200,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '18px',
          }}
        >
          <form
            onSubmit={handleConfirmAccept}
            style={{
              backgroundColor: '#FFFFFF',
              borderRadius: '20px',
              width: '100%',
              maxWidth: '500px',
              overflow: 'hidden',
              boxShadow: '0 24px 60px rgba(0,0,0,0.25)',
            }}
          >
            <div style={{ background: 'linear-gradient(135deg, #065F46 0%, #16A36A 100%)', color: '#FFFFFF', padding: '18px 22px' }}>
              <h3 style={{ margin: 0, fontSize: '17px', fontWeight: 900 }}>Digital E-Signature & Acceptance</h3>
              <p style={{ margin: '4px 0 0', fontSize: '12px', color: 'rgba(255,255,255,0.88)' }}>
                {acceptQuote.quotationNumber} • {formatINR(acceptQuote.totalAmount)} (Auto-creates Delivery Project & 40% Kickoff Invoice)
              </p>
            </div>
            <div style={{ padding: '20px 22px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <div>
                <label style={{ display: 'block', fontSize: '12px', fontWeight: 800, color: '#334155', marginBottom: '5px' }}>
                  Authorized Signatory Full Name *
                </label>
                <input
                  type="text"
                  required
                  value={signName}
                  onChange={(e) => setSignName(e.target.value)}
                  style={{ width: '100%', padding: '10px 12px', borderRadius: '10px', border: '1px solid #CBD5E1', boxSizing: 'border-box' }}
                />
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '12px', fontWeight: 800, color: '#334155', marginBottom: '5px' }}>
                  Registered Mobile Number
                </label>
                <input
                  type="text"
                  value={signMobile}
                  onChange={(e) => setSignMobile(e.target.value)}
                  placeholder="+91 ..."
                  style={{ width: '100%', padding: '10px 12px', borderRadius: '10px', border: '1px solid #CBD5E1', boxSizing: 'border-box' }}
                />
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '12px', fontWeight: 800, color: '#334155', marginBottom: '5px' }}>
                  Sign-off Remarks
                </label>
                <textarea
                  rows={2}
                  value={signRemarks}
                  onChange={(e) => setSignRemarks(e.target.value)}
                  style={{ width: '100%', padding: '10px 12px', borderRadius: '10px', border: '1px solid #CBD5E1', boxSizing: 'border-box' }}
                />
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '6px' }}>
                <button
                  type="button"
                  onClick={() => setAcceptQuote(null)}
                  style={{ backgroundColor: '#F1F5F9', color: '#475569', border: 'none', padding: '10px 16px', borderRadius: '10px', fontWeight: 700, cursor: 'pointer' }}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  style={{ backgroundColor: '#16A36A', color: '#FFFFFF', border: 'none', padding: '10px 18px', borderRadius: '10px', fontWeight: 900, cursor: 'pointer' }}
                >
                  {submitting ? 'Confirming...' : 'Confirm E-Sign & Launch Project'}
                </button>
              </div>
            </div>
          </form>
        </div>
      )}

      {/* MODAL 3: Request Revision / Negotiate */}
      {reviseQuote && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(14, 24, 40, 0.6)',
            backdropFilter: 'blur(4px)',
            zIndex: 1200,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '18px',
          }}
        >
          <form
            onSubmit={handleConfirmRevise}
            style={{
              backgroundColor: '#FFFFFF',
              borderRadius: '20px',
              width: '100%',
              maxWidth: '480px',
              overflow: 'hidden',
              boxShadow: '0 24px 60px rgba(0,0,0,0.25)',
            }}
          >
            <div style={{ background: 'linear-gradient(135deg, #1E3A8A 0%, #2563EB 100%)', color: '#FFFFFF', padding: '18px 22px' }}>
              <h3 style={{ margin: 0, fontSize: '17px', fontWeight: 900 }}>Request Quote Revision / Negotiate</h3>
              <p style={{ margin: '4px 0 0', fontSize: '12px', color: 'rgba(255,255,255,0.88)' }}>
                {reviseQuote.quotationNumber} • Current Total: {formatINR(reviseQuote.totalAmount)}
              </p>
            </div>
            <div style={{ padding: '20px 22px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <div>
                <label style={{ display: 'block', fontSize: '12px', fontWeight: 800, color: '#334155', marginBottom: '5px' }}>
                  Target Budget (Optional INR)
                </label>
                <input
                  type="number"
                  value={reviseTargetBudget}
                  onChange={(e) => setReviseTargetBudget(e.target.value)}
                  placeholder="Enter counter-offer budget"
                  style={{ width: '100%', padding: '10px 12px', borderRadius: '10px', border: '1px solid #CBD5E1', boxSizing: 'border-box' }}
                />
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '12px', fontWeight: 800, color: '#334155', marginBottom: '5px' }}>
                  Revision Instructions / Scope Adjustment *
                </label>
                <textarea
                  rows={3}
                  required
                  value={reviseNote}
                  onChange={(e) => setReviseNote(e.target.value)}
                  placeholder="Specify module adjustments, discount expectation, or milestone split change..."
                  style={{ width: '100%', padding: '10px 12px', borderRadius: '10px', border: '1px solid #CBD5E1', boxSizing: 'border-box' }}
                />
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '6px' }}>
                <button
                  type="button"
                  onClick={() => setReviseQuote(null)}
                  style={{ backgroundColor: '#F1F5F9', color: '#475569', border: 'none', padding: '10px 16px', borderRadius: '10px', fontWeight: 700, cursor: 'pointer' }}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  style={{ backgroundColor: '#2563EB', color: '#FFFFFF', border: 'none', padding: '10px 18px', borderRadius: '10px', fontWeight: 800, cursor: 'pointer' }}
                >
                  {submitting ? 'Submitting...' : 'Send Revision Request'}
                </button>
              </div>
            </div>
          </form>
        </div>
      )}

      {/* MODAL 4: Decline Proposal */}
      {rejectQuote && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(14, 24, 40, 0.6)',
            backdropFilter: 'blur(4px)',
            zIndex: 1200,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '18px',
          }}
        >
          <form
            onSubmit={handleConfirmReject}
            style={{
              backgroundColor: '#FFFFFF',
              borderRadius: '20px',
              width: '100%',
              maxWidth: '460px',
              overflow: 'hidden',
              boxShadow: '0 24px 60px rgba(0,0,0,0.25)',
            }}
          >
            <div style={{ background: 'linear-gradient(135deg, #881337 0%, #E11D48 100%)', color: '#FFFFFF', padding: '18px 22px' }}>
              <h3 style={{ margin: 0, fontSize: '17px', fontWeight: 900 }}>Decline Commercial Proposal</h3>
              <p style={{ margin: '4px 0 0', fontSize: '12px', color: 'rgba(255,255,255,0.88)' }}>
                {rejectQuote.quotationNumber} • Let your account team know why this estimate was declined
              </p>
            </div>
            <div style={{ padding: '20px 22px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <div>
                <label style={{ display: 'block', fontSize: '12px', fontWeight: 800, color: '#334155', marginBottom: '5px' }}>
                  Decline Reason / Feedback
                </label>
                <textarea
                  rows={3}
                  value={rejectReason}
                  onChange={(e) => setRejectReason(e.target.value)}
                  placeholder="e.g. Timeline deferred to next quarter or scope moved internally..."
                  style={{ width: '100%', padding: '10px 12px', borderRadius: '10px', border: '1px solid #CBD5E1', boxSizing: 'border-box' }}
                />
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
                <button
                  type="button"
                  onClick={() => setRejectQuote(null)}
                  style={{ backgroundColor: '#F1F5F9', color: '#475569', border: 'none', padding: '10px 16px', borderRadius: '10px', fontWeight: 700, cursor: 'pointer' }}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  style={{ backgroundColor: '#E11D48', color: '#FFFFFF', border: 'none', padding: '10px 18px', borderRadius: '10px', fontWeight: 800, cursor: 'pointer' }}
                >
                  {submitting ? 'Updating...' : 'Confirm Decline'}
                </button>
              </div>
            </div>
          </form>
        </div>
      )}

      {/* MODAL 5: Formal Printable Quotation Preview */}
      {previewQuote && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(14, 24, 40, 0.72)',
            zIndex: 1300,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '18px',
          }}
        >
          <div
            style={{
              backgroundColor: '#FFFFFF',
              borderRadius: '16px',
              width: '100%',
              maxWidth: '760px',
              maxHeight: '90vh',
              overflowY: 'auto',
              padding: '28px',
              boxShadow: '0 24px 60px rgba(0,0,0,0.35)',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', borderBottom: '2px solid #3E103E', paddingBottom: '16px', marginBottom: '18px' }}>
              <div>
                <div style={{ fontSize: '11px', fontWeight: 800, color: '#803160', textTransform: 'uppercase', letterSpacing: '0.8px' }}>
                  Official Commercial Quotation
                </div>
                <h2 style={{ margin: '4px 0 0', fontSize: '22px', fontWeight: 900, color: '#0E1828' }}>
                  {previewQuote.quotationNumber} — {previewQuote.title || previewQuote.product}
                </h2>
                <div style={{ fontSize: '12px', color: '#64748B', marginTop: '4px' }}>
                  Issued Date: {formatDateShort(previewQuote.quotationDate)} • Valid Until: {formatDateShort(previewQuote.validUntil)}
                </div>
              </div>
              <div style={{ textAlign: 'right' }}>
                <div style={{ fontSize: '12px', fontWeight: 800, color: '#0E1828' }}>
                  Client: {customer?.companyName || customer?.name || 'Enterprise Client'}
                </div>
                <div style={{ fontSize: '12px', color: '#64748B' }}>{customer?.email}</div>
                <div style={{ fontSize: '12px', color: '#64748B' }}>{customer?.mobile}</div>
              </div>
            </div>

            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px', marginBottom: '18px' }}>
              <thead>
                <tr style={{ backgroundColor: '#3E103E', color: '#FFFFFF', textAlign: 'left' }}>
                  <th style={{ padding: '10px 12px' }}>Item / Deliverable</th>
                  <th style={{ padding: '10px 12px', textAlign: 'center' }}>Qty</th>
                  <th style={{ padding: '10px 12px', textAlign: 'right' }}>Unit Price</th>
                  <th style={{ padding: '10px 12px', textAlign: 'center' }}>GST</th>
                  <th style={{ padding: '10px 12px', textAlign: 'right' }}>Amount</th>
                </tr>
              </thead>
              <tbody>
                {(Array.isArray(previewQuote.lineItems) && previewQuote.lineItems.length > 0
                  ? previewQuote.lineItems
                  : [{ product: previewQuote.product, quantity: 1, unitPrice: previewQuote.totalAmount, taxPercent: 18, total: previewQuote.totalAmount }]
                ).map((li: any, idx: number) => (
                  <tr key={`pr_${idx}`} style={{ borderBottom: '1px solid #E2E8F0' }}>
                    <td style={{ padding: '10px 12px', fontWeight: 700 }}>{li.product}</td>
                    <td style={{ padding: '10px 12px', textAlign: 'center' }}>{li.quantity || 1}</td>
                    <td style={{ padding: '10px 12px', textAlign: 'right' }}>{formatINR(li.unitPrice)}</td>
                    <td style={{ padding: '10px 12px', textAlign: 'center' }}>{li.taxPercent ?? 18}%</td>
                    <td style={{ padding: '10px 12px', textAlign: 'right', fontWeight: 800 }}>{formatINR(li.total)}</td>
                  </tr>
                ))}
              </tbody>
            </table>

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', backgroundColor: '#FAF5F8', padding: '14px 16px', borderRadius: '10px', marginBottom: '16px' }}>
              <span style={{ fontWeight: 800, color: '#3E103E' }}>Total Proposal Value (Incl. GST)</span>
              <span style={{ fontSize: '20px', fontWeight: 900, color: '#3E103E' }}>{formatINR(previewQuote.totalAmount)}</span>
            </div>

            {previewQuote.termsAndConditions && (
              <div style={{ fontSize: '12px', color: '#475569', marginBottom: '18px' }}>
                <strong>Terms & Conditions:</strong> {previewQuote.termsAndConditions}
              </div>
            )}

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
              <button
                type="button"
                onClick={() => window.print()}
                style={{ backgroundColor: '#803160', color: '#FFFFFF', border: 'none', padding: '10px 18px', borderRadius: '10px', fontWeight: 800, cursor: 'pointer' }}
              >
                Print / Save PDF
              </button>
              <button
                type="button"
                onClick={() => setPreviewQuote(null)}
                style={{ backgroundColor: '#F1F5F9', color: '#334155', border: 'none', padding: '10px 16px', borderRadius: '10px', fontWeight: 700, cursor: 'pointer' }}
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
