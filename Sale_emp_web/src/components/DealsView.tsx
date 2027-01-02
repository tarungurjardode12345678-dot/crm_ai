import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Award,
  Briefcase,
  Building2,
  CalendarClock,
  CheckCircle2,
  FileText,
  History,
  IndianRupee,
  LayoutGrid,
  Plus,
  Search,
  Table2,
  TrendingUp,
  Upload,
  X,
} from 'lucide-react';

interface DealsViewProps {
  deals: any[];
  leads: any[];
  onCreateDeal: (payload: any) => Promise<void>;
  onUpdateDealStage: (dealId: string, payload: any) => Promise<void>;
  onRecordDealPayment: (dealId: string, payload: any) => Promise<any>;
  onQuickCreateQuote: (deal: any) => void;
}

const STAGES = [
  'New Opportunity',
  'Qualification',
  'Requirement Analysis',
  'Proposal',
  'Negotiation',
  'Verbal Confirmation',
  'Won',
  'Lost',
] as const;

const STAGE_BADGES: Record<string, { bg: string; color: string; border: string }> = {
  'New Opportunity': { bg: '#FAF3F8', color: '#803160', border: '#E8CEE0' },
  Qualification: { bg: '#F4F7FB', color: '#1E40AF', border: '#D7E3F4' },
  'Requirement Analysis': { bg: '#F4F8FA', color: '#0F766E', border: '#CBE7E3' },
  Proposal: { bg: '#FDF8EE', color: '#9A6715', border: '#F2DFB6' },
  Negotiation: { bg: '#FAF3F8', color: '#6B2152', border: '#E8CEE0' },
  'Verbal Confirmation': { bg: '#F2FAF6', color: '#047857', border: '#C6EBDD' },
  Won: { bg: '#ECFDF5', color: '#065F46', border: '#A7F3D0' },
  Lost: { bg: '#FFF1F2', color: '#BE123C', border: '#FECDD3' },
};

const fmtINR = (v: number) => `₹${Math.round(Number(v || 0)).toLocaleString('en-IN')}`;

const fmtDate = (iso?: string) => {
  if (!iso) return 'TBD';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return 'TBD';
  return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
};

export const DealsView: React.FC<DealsViewProps> = ({
  deals,
  leads,
  onCreateDeal,
  onUpdateDealStage,
  onRecordDealPayment,
  onQuickCreateQuote,
}) => {
  const [viewMode, setViewMode] = useState<'table' | 'cards'>('table');
  const [search, setSearch] = useState('');
  const [stageFilter, setStageFilter] = useState('All');
  const [sortBy, setSortBy] = useState<'recent' | 'value' | 'probability' | 'closing'>('recent');
  const [selectedDeal, setSelectedDeal] = useState<any | null>(null);
  const [paymentOnly, setPaymentOnly] = useState(false);
  const [lostPrompt, setLostPrompt] = useState<{ deal: any; reason: string } | null>(null);
  const [showCreate, setShowCreate] = useState(false);
  const [editValue, setEditValue] = useState('');
  const [editNextAction, setEditNextAction] = useState('');
  const [stageNote, setStageNote] = useState('');
  const [paymentAmount, setPaymentAmount] = useState('');
  const [paymentMode, setPaymentMode] = useState('');
  const [transactionId, setTransactionId] = useState('');
  const [paymentProof, setPaymentProof] = useState('');
  const [paymentProofName, setPaymentProofName] = useState('');
  const [paymentError, setPaymentError] = useState('');
  const [savingPayment, setSavingPayment] = useState(false);
  const [createForm, setCreateForm] = useState({
    dealName: '',
    customerName: '',
    companyName: '',
    productService: 'Enterprise SaaS License',
    dealValue: '150000',
    stage: 'Qualification',
    expectedClosingDate: new Date(Date.now() + 14 * 86400000).toISOString().split('T')[0],
    nextAction: 'Schedule discovery & pricing demo',
    leadId: '',
  });

  const totals = useMemo(() => {
    const open = deals.filter((d) => d.stage !== 'Won' && d.stage !== 'Lost');
    const won = deals.filter((d) => d.stage === 'Won');
    const avgProb =
      open.length > 0
        ? Math.round(open.reduce((s, d) => s + Number(d.probability || 0), 0) / open.length)
        : 0;
    return {
      openCount: open.length,
      wonCount: won.length,
      pipelineValue: open.reduce((s, d) => s + Number(d.dealValue || 0), 0),
      weightedForecast: open.reduce((s, d) => s + (Number(d.dealValue || 0) * Number(d.probability || 0)) / 100, 0),
      wonValue: won.reduce((s, d) => s + Number(d.dealValue || 0), 0),
      avgProb,
    };
  }, [deals]);

  const stageCounts = useMemo(() => {
    const map: Record<string, number> = { All: deals.length };
    STAGES.forEach((st) => {
      map[st] = deals.filter((d) => d.stage === st).length;
    });
    return map;
  }, [deals]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = deals.filter((d) => {
      if (stageFilter !== 'All' && d.stage !== stageFilter) return false;
      if (!q) return true;
      return `${d.dealId || ''} ${d.dealName || ''} ${d.customerName || ''} ${d.companyName || ''} ${d.productService || ''}`
        .toLowerCase()
        .includes(q);
    });
    return [...list].sort((a, b) => {
      if (sortBy === 'value') return Number(b.dealValue || 0) - Number(a.dealValue || 0);
      if (sortBy === 'probability') return Number(b.probability || 0) - Number(a.probability || 0);
      if (sortBy === 'closing') {
        return new Date(a.expectedClosingDate || 0).getTime() - new Date(b.expectedClosingDate || 0).getTime();
      }
      return new Date(b.updatedAt || b.createdAt || 0).getTime() - new Date(a.updatedAt || a.createdAt || 0).getTime();
    });
  }, [deals, search, stageFilter, sortBy]);

  const handleStageChange = async (deal: any, nextStage: string) => {
    if (nextStage === 'Lost') {
      setLostPrompt({ deal, reason: '' });
      return;
    }
    await onUpdateDealStage(deal._id, { stage: nextStage });
  };

  const confirmLost = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!lostPrompt || !lostPrompt.reason.trim()) return;
    await onUpdateDealStage(lostPrompt.deal._id, { stage: 'Lost', lostReason: lostPrompt.reason.trim() });
    setLostPrompt(null);
    setSelectedDeal(null);
  };

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await onCreateDeal({
      ...createForm,
      dealValue: Number(createForm.dealValue) || 0,
    });
    setShowCreate(false);
  };

  const openDetail = (deal: any) => {
    setPaymentOnly(false);
    setSelectedDeal(deal);
    setEditValue(String(deal.dealValue || 0));
    setEditNextAction(deal.nextAction || '');
    setStageNote('');
    setPaymentAmount('');
    setPaymentMode('');
    setTransactionId('');
    setPaymentProof('');
    setPaymentProofName('');
    setPaymentError('');
  };

  const openPayment = (deal: any) => {
    openDetail(deal);
    setPaymentOnly(true);
  };

  const selectPaymentProof = (file?: File) => {
    setPaymentError('');
    if (!file) {
      setPaymentProof('');
      setPaymentProofName('');
      return;
    }
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
      setPaymentError('Choose a PNG, JPEG, or WebP image.');
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      setPaymentError('Payment proof image must be 2 MB or smaller.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setPaymentProof(String(reader.result || ''));
      setPaymentProofName(file.name);
    };
    reader.onerror = () => setPaymentError('Could not read this image. Please choose it again.');
    reader.readAsDataURL(file);
  };

  const recordPayment = async () => {
    if (!selectedDeal) return;
    const amount = Number(paymentAmount);
    const paidAmount = Math.max(Number(selectedDeal.paidAmount) || 0, Array.isArray(selectedDeal.paymentHistory)
      ? selectedDeal.paymentHistory.reduce((sum: number, item: any) => sum + (Number(item.amount) || 0), 0)
      : 0);
    const remaining = Math.max(0, (Number(editValue) || 0) - paidAmount);
    if (!Number.isFinite(amount) || amount <= 0) {
      setPaymentError('Enter an amount greater than zero.');
      return;
    }
    if (amount > remaining) {
      setPaymentError(`Amount is higher than the remaining balance of ${fmtINR(remaining)}.`);
      return;
    }
    setSavingPayment(true);
    setPaymentError('');
    try {
      if ((Number(editValue) || 0) !== Number(selectedDeal.dealValue || 0) || editNextAction !== (selectedDeal.nextAction || '') || stageNote.trim()) {
        await onUpdateDealStage(selectedDeal._id, {
          dealValue: Number(editValue) || 0,
          nextAction: editNextAction,
          note: stageNote.trim() || undefined,
        });
      }
      const result = await onRecordDealPayment(selectedDeal._id, {
        amount,
        paymentMode,
        transactionId: transactionId.trim(),
        paymentProof,
      });
      if (!result?.success) {
        setPaymentError('Payment could not be saved. Check the dashboard message and try again.');
        return;
      }
      setSelectedDeal(null);
    } finally {
      setSavingPayment(false);
    }
  };

  const saveDetail = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedDeal) return;
    await onUpdateDealStage(selectedDeal._id, {
      dealValue: Number(editValue) || 0,
      nextAction: editNextAction,
      note: stageNote.trim() || undefined,
    });
    setSelectedDeal(null);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', width: '100%', minWidth: 0, boxSizing: 'border-box' }}>
      {/* Executive Header & Table / Cards Switcher */}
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
              My Pipeline / Deals ({filtered.length})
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
            Real-time deal pipeline, weighted revenue forecast, stage progression, and 1-click quotation generation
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
              }}
            >
              <LayoutGrid size={14} />
              Cards View
            </button>
          </div>

          <button type="button" onClick={() => setShowCreate(true)} className="sales-btn-primary">
            <Plus size={15} /> New Deal
          </button>
        </div>
      </div>

      {/* 4 Colorful Analytical KPI Cards */}
      <div className="sales-hero-4 sales-stagger">
        <div
          className="sales-kpi-card sales-sheen-card"
          style={{
            background: 'linear-gradient(135deg, #FDF6FA 0%, #FFFFFF 100%)',
            border: '1px solid #EAD5E2',
            borderLeft: '4px solid #803160',
            borderRadius: '16px',
            padding: '15px 17px',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div>
              <div style={{ fontSize: '10.5px', fontWeight: 800, color: '#803160', letterSpacing: '0.05em', textTransform: 'uppercase' }}>
                OPEN PIPELINE
              </div>
              <div style={{ fontSize: '23px', fontWeight: 900, color: '#0E1828', marginTop: '4px' }}>
                {fmtINR(totals.pipelineValue)}
              </div>
              <div style={{ fontSize: '11.5px', color: '#64748B', fontWeight: 600, marginTop: '2px' }}>
                {totals.openCount} active deal{totals.openCount === 1 ? '' : 's'}
              </div>
            </div>
            <div style={{ width: '40px', height: '40px', borderRadius: '12px', backgroundColor: '#F6E8F0', color: '#803160', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <Briefcase size={19} />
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
            padding: '15px 17px',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div>
              <div style={{ fontSize: '10.5px', fontWeight: 800, color: '#1D4ED8', letterSpacing: '0.05em', textTransform: 'uppercase' }}>
                WEIGHTED FORECAST
              </div>
              <div style={{ fontSize: '23px', fontWeight: 900, color: '#0E1828', marginTop: '4px' }}>
                {fmtINR(totals.weightedForecast)}
              </div>
              <div style={{ fontSize: '11.5px', color: '#64748B', fontWeight: 600, marginTop: '2px' }}>
                Probability-adjusted value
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
            background: 'linear-gradient(135deg, #ECFDF5 0%, #FFFFFF 100%)',
            border: '1px solid #BBF7D0',
            borderLeft: '4px solid #059669',
            borderRadius: '16px',
            padding: '15px 17px',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div>
              <div style={{ fontSize: '10.5px', fontWeight: 800, color: '#047857', letterSpacing: '0.05em', textTransform: 'uppercase' }}>
                CLOSED WON
              </div>
              <div style={{ fontSize: '23px', fontWeight: 900, color: '#059669', marginTop: '4px' }}>
                {fmtINR(totals.wonValue)}
              </div>
              <div style={{ fontSize: '11.5px', color: '#64748B', fontWeight: 600, marginTop: '2px' }}>
                {totals.wonCount} won deal{totals.wonCount === 1 ? '' : 's'}
              </div>
            </div>
            <div style={{ width: '40px', height: '40px', borderRadius: '12px', backgroundColor: '#D1FAE5', color: '#047857', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <IndianRupee size={19} />
            </div>
          </div>
        </div>

        <div
          className="sales-kpi-card sales-sheen-card"
          style={{
            background: 'linear-gradient(135deg, #FDF8EE 0%, #FFFFFF 100%)',
            border: '1px solid #F2DFB6',
            borderLeft: '4px solid #B58A45',
            borderRadius: '16px',
            padding: '15px 17px',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div>
              <div style={{ fontSize: '10.5px', fontWeight: 800, color: '#9A6715', letterSpacing: '0.05em', textTransform: 'uppercase' }}>
                AVG WIN PROBABILITY
              </div>
              <div style={{ fontSize: '23px', fontWeight: 900, color: '#0E1828', marginTop: '4px' }}>
                {totals.avgProb}%
              </div>
              <div style={{ fontSize: '11.5px', color: '#64748B', fontWeight: 600, marginTop: '2px' }}>
                {deals.length} total deals in DB
              </div>
            </div>
            <div style={{ width: '40px', height: '40px', borderRadius: '12px', backgroundColor: '#FEF3C7', color: '#9A6715', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <Award size={19} />
            </div>
          </div>
        </div>
      </div>

      {/* Search, Sort & Stage Filter Bar */}
      <div className="sales-surface sales-card-anim" style={{ padding: '12px 16px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px', alignItems: 'center', justifyContent: 'space-between' }}>
          <div
            style={{
              flex: '1 1 260px',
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
              placeholder="Search deal ID, title, customer, company, or product..."
              style={{ border: 'none', background: 'transparent', outline: 'none', width: '100%', fontSize: '12.5px', fontWeight: 600, color: '#0E1828' }}
            />
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
            <span style={{ fontSize: '11.5px', fontWeight: 800, color: '#64748B' }}>Sort Deals:</span>
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as any)}
              className="sales-input"
              style={{ width: 'auto', padding: '8px 12px', fontSize: '12px', fontWeight: 800 }}
            >
              <option value="recent">Recently Updated</option>
              <option value="value">Highest Deal Value</option>
              <option value="probability">Highest Probability</option>
              <option value="closing">Closing Soonest</option>
            </select>
          </div>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '7px', alignItems: 'center' }}>
          {['All', ...STAGES].map((st) => {
            const active = stageFilter === st;
            const cnt = stageCounts[st] ?? 0;
            return (
              <button
                key={st}
                type="button"
                onClick={() => setStageFilter(st)}
                style={{
                  padding: '6px 12px',
                  borderRadius: '999px',
                  border: active ? '1px solid #3E103E' : '1px solid #E5D7E0',
                  backgroundColor: active ? '#3E103E' : '#FFFFFF',
                  color: active ? '#FFFFFF' : '#475569',
                  fontSize: '11.5px',
                  fontWeight: 800,
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                  boxShadow: active ? '0 4px 12px rgba(62, 16, 62, 0.16)' : 'none',
                }}
              >
                <span>{st}</span>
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

      {/* Empty State */}
      {filtered.length === 0 ? (
        <div
          className="sales-surface sales-card-anim"
          style={{ padding: '42px 24px', textAlign: 'center', border: '1.5px dashed #DFC9D6', color: '#64748B' }}
        >
          <div style={{ fontSize: '15px', fontWeight: 900, color: '#0E1828' }}>No matching deals found</div>
          <p style={{ margin: '4px 0 0', fontSize: '12.5px' }}>
            Clear your search/stage filter or click <strong>+ New Deal</strong> to log a fresh opportunity.
          </p>
        </div>
      ) : viewMode === 'table' ? (
        /* DEFAULT EXECUTIVE TABLE VIEW */
        <div className="sales-table-wrap sales-card-anim">
          <table className="sales-table">
            <thead>
              <tr>
                <th>Deal & Account</th>
                <th>Stage (Live Sync)</th>
                <th>Deal Value</th>
                <th>Win Probability</th>
                <th>Expected Close & Next Step</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((d) => {
                const badge = STAGE_BADGES[d.stage] || STAGE_BADGES['New Opportunity'];
                const prob = Number(d.probability || 0);
                return (
                  <tr key={d._id}>
                    <td>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '3px' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                          <span style={{ backgroundColor: '#3E103E', color: '#FDE68A', fontSize: '10px', fontWeight: 900, padding: '2px 7px', borderRadius: '6px' }}>
                            {d.dealId}
                          </span>
                          <span style={{ fontSize: '11px', fontWeight: 700, color: '#803160' }}>
                            {d.productService || 'Enterprise Solution'}
                          </span>
                        </div>
                        <div
                          onClick={() => openDetail(d)}
                          style={{ fontSize: '14px', fontWeight: 900, color: '#0E1828', cursor: 'pointer' }}
                        >
                          {d.dealName}
                        </div>
                        <div style={{ fontSize: '11.5px', color: '#64748B', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '4px' }}>
                          <Building2 size={12} color="#803160" />
                          {d.customerName} {d.companyName ? `• ${d.companyName}` : ''}
                        </div>
                      </div>
                    </td>

                    <td>
                      <select
                        value={d.stage}
                        onChange={(e) => handleStageChange(d, e.target.value)}
                        style={{
                          backgroundColor: badge.bg,
                          color: badge.color,
                          border: `1.5px solid ${badge.border}`,
                          borderRadius: '9px',
                          padding: '6px 10px',
                          fontSize: '11.5px',
                          fontWeight: 900,
                          cursor: 'pointer',
                          outline: 'none',
                        }}
                      >
                        {STAGES.map((st) => {
                          const probMap: Record<string, string> = {
                            'New Opportunity': '10%',
                            Qualification: '30%',
                            'Requirement Analysis': '40%',
                            Proposal: '55%',
                            Negotiation: '75%',
                            'Verbal Confirmation': '90%',
                            Won: '100% Closed',
                            Lost: '0% Closed',
                          };
                          return (
                            <option key={st} value={st}>
                              {st} ({probMap[st] || '50%'})
                            </option>
                          );
                        })}
                      </select>
                    </td>

                    <td>
                      <strong style={{ fontSize: '14.5px', fontWeight: 900, color: d.stage === 'Won' ? '#059669' : '#0E1828' }}>
                        {fmtINR(d.dealValue)}
                      </strong>
                    </td>

                    <td>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', minWidth: '105px' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '11.5px', fontWeight: 800 }}>
                          <span style={{ color: prob >= 75 ? '#059669' : prob >= 45 ? '#9A6715' : '#2563EB' }}>{prob}%</span>
                        </div>
                        <div style={{ width: '100%', height: '6px', backgroundColor: '#F1E8EE', borderRadius: '999px', overflow: 'hidden' }}>
                          <div
                            style={{
                              width: `${Math.min(100, Math.max(8, prob))}%`,
                              height: '100%',
                              background: prob >= 75 ? '#059669' : prob >= 45 ? '#B58A45' : '#2563EB',
                              borderRadius: '999px',
                            }}
                          />
                        </div>
                      </div>
                    </td>

                    <td>
                      <div style={{ fontSize: '12px', fontWeight: 700, color: '#0E1828', display: 'flex', alignItems: 'center', gap: '5px' }}>
                        <CalendarClock size={12} color="#803160" />
                        {fmtDate(d.expectedClosingDate)}
                      </div>
                      <div style={{ fontSize: '11px', color: '#64748B', fontWeight: 600, marginTop: '2px' }}>
                        {d.nextAction || 'Follow up on proposal'}
                      </div>
                    </td>

                    <td>
                      <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                        <button
                          type="button"
                          onClick={() => openPayment(d)}
                          className="sales-action-pill"
                          aria-label={`Update payment for ${d.dealName || d.dealId}`}
                          title="View amount received, remaining balance, and add a payment"
                          style={{
                            background: 'linear-gradient(135deg, #047857 0%, #10A57D 100%)',
                            padding: '6px 10px',
                          }}
                        >
                          <IndianRupee size={12} /> Payment
                        </button>
                        <button
                          type="button"
                          onClick={() => onQuickCreateQuote(d)}
                          className="sales-action-pill"
                          style={{
                            background: 'linear-gradient(135deg, #1E3A8A 0%, #2563EB 100%)',
                            padding: '6px 10px',
                          }}
                        >
                          <FileText size={12} /> Quote
                        </button>
                        <button
                          type="button"
                          onClick={() => openDetail(d)}
                          className="sales-action-pill"
                          style={{
                            background: 'linear-gradient(135deg, #3E103E 0%, #803160 100%)',
                            color: '#FDE68A',
                            padding: '6px 10px',
                          }}
                        >
                          <CheckCircle2 size={12} /> Manage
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
          {filtered.map((d, idx) => {
            const badge = STAGE_BADGES[d.stage] || STAGE_BADGES['New Opportunity'];
            const prob = Number(d.probability || 0);
            return (
              <div
                key={d._id}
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
                  <span style={{ backgroundColor: '#3E103E', color: '#FDE68A', fontSize: '10.5px', fontWeight: 900, padding: '2.5px 8px', borderRadius: '6px' }}>
                    {d.dealId}
                  </span>
                  <span style={{ backgroundColor: badge.bg, color: badge.color, border: `1px solid ${badge.border}`, fontSize: '10.5px', fontWeight: 800, padding: '2.5px 9px', borderRadius: '999px' }}>
                    {d.stage}
                  </span>
                </div>

                <div style={{ cursor: 'pointer' }} onClick={() => openDetail(d)}>
                  <h3 style={{ margin: 0, fontSize: '15.5px', fontWeight: 900, color: '#0E1828' }}>{d.dealName}</h3>
                  <div style={{ fontSize: '12px', color: '#803160', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '4px', marginTop: '2px' }}>
                    <Building2 size={12} /> {d.customerName} {d.companyName ? `• ${d.companyName}` : ''}
                  </div>
                </div>

                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', backgroundColor: '#FAF7FA', padding: '9px 11px', borderRadius: '10px', border: '1px solid #F1E8EE' }}>
                  <div>
                    <div style={{ fontSize: '10px', fontWeight: 800, color: '#64748B', textTransform: 'uppercase' }}>Deal Value</div>
                    <strong style={{ fontSize: '15px', color: '#059669' }}>{fmtINR(d.dealValue)}</strong>
                  </div>
                  <div style={{ textAlign: 'right' }}>
                    <div style={{ fontSize: '10px', fontWeight: 800, color: '#64748B', textTransform: 'uppercase' }}>Probability</div>
                    <strong style={{ fontSize: '14px', color: '#0E1828' }}>{prob}%</strong>
                  </div>
                </div>

                <select
                  value={d.stage}
                  onChange={(e) => handleStageChange(d, e.target.value)}
                  className="sales-input"
                  style={{ fontSize: '11.5px', fontWeight: 800, padding: '7px 10px' }}
                >
                  {STAGES.map((st) => (
                    <option key={st} value={st}>Stage: {st}</option>
                  ))}
                </select>

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '6px' }}>
                  <button
                    type="button"
                    onClick={() => openPayment(d)}
                    className="sales-action-pill"
                    aria-label={`Update payment for ${d.dealName || d.dealId}`}
                    style={{ background: 'linear-gradient(135deg, #047857 0%, #10A57D 100%)', width: '100%' }}
                  >
                    <IndianRupee size={12} /> Payment
                  </button>
                  <button
                    type="button"
                    onClick={() => onQuickCreateQuote(d)}
                    className="sales-action-pill"
                    style={{ background: 'linear-gradient(135deg, #1E3A8A 0%, #2563EB 100%)', width: '100%' }}
                  >
                    <FileText size={12} /> Quote
                  </button>
                  <button
                    type="button"
                    onClick={() => openDetail(d)}
                    className="sales-action-pill"
                    style={{ background: 'linear-gradient(135deg, #3E103E 0%, #803160 100%)', color: '#FDE68A', width: '100%' }}
                  >
                    <CheckCircle2 size={12} /> Manage
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Deal Detail & Stage History Modal */}
      {selectedDeal && (
        <div className="sales-modal-backdrop">
          <form onSubmit={saveDetail} className="sales-modal-card" style={{ maxWidth: paymentOnly ? '540px' : '680px', width: paymentOnly ? 'min(540px, calc(100vw - 28px))' : 'min(680px, calc(100vw - 28px))', padding: 0, overflow: 'hidden', maxHeight: '90vh', display: 'flex', flexDirection: 'column' }}>
            <div style={{ background: 'linear-gradient(135deg, #2B072B 0%, #803160 100%)', color: '#FFFFFF', padding: '16px 20px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div>
                <div style={{ fontSize: '11px', fontWeight: 800, color: '#FDE68A' }}>{selectedDeal.dealId} • {selectedDeal.stage}</div>
                <h3 style={{ margin: '2px 0 0', fontSize: '17px', fontWeight: 900 }}>{selectedDeal.dealName}</h3>
              </div>
              <button type="button" onClick={() => setSelectedDeal(null)} style={{ background: 'none', border: 'none', color: '#FFFFFF', cursor: 'pointer' }}>
                <X size={18} />
              </button>
            </div>
            <div style={{ padding: '18px 20px', display: 'flex', flexDirection: 'column', gap: '12px', overflowY: 'auto' }}>
              {(() => {
                const agreed = Math.max(0, Number(editValue) || 0);
                const paid = Math.max(Number(selectedDeal.paidAmount) || 0, Array.isArray(selectedDeal.paymentHistory)
                  ? selectedDeal.paymentHistory.reduce((sum: number, item: any) => sum + (Number(item.amount) || 0), 0)
                  : 0);
                const remaining = Math.max(0, agreed - paid);
                return <section aria-label="Deal payment summary" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(145px, 1fr))', gap: 9 }}>
                  {[
                    ['AGREED DEAL', agreed, '#304A91', '#EEF2FF'],
                    ['RECEIVED', paid, '#07866B', '#ECFDF5'],
                    ['BALANCE DUE', remaining, '#A86413', '#FFFBEB'],
                  ].map(([label, value, color, background]) => <div key={String(label)} style={{ padding: '12px 13px', border: `1px solid ${color}2E`, borderRadius: 12, color: String(color), background: String(background) }}><div style={{ fontSize: 9, fontWeight: 900, letterSpacing: '.06em' }}>{label}</div><strong style={{ display: 'block', marginTop: 4, fontSize: 19 }}>{fmtINR(Number(value))}</strong></div>)}
                </section>;
              })()}
              {!paymentOnly && <>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '11px', fontWeight: 800, color: '#64748B', marginBottom: '4px' }}>Deal Value (₹)</label>
                  <input type="number" className="sales-input" value={editValue} onChange={(e) => setEditValue(e.target.value)} />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '11px', fontWeight: 800, color: '#64748B', marginBottom: '4px' }}>Next Action</label>
                  <input type="text" className="sales-input" value={editNextAction} onChange={(e) => setEditNextAction(e.target.value)} />
                </div>
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '11px', fontWeight: 800, color: '#64748B', marginBottom: '4px' }}>Stage / Update Note</label>
                <input type="text" className="sales-input" value={stageNote} onChange={(e) => setStageNote(e.target.value)} placeholder="Add deal milestone or commercial update..." />
              </div>
              </>}

              <section style={{ padding: 14, border: '1px solid #E8DCE4', borderRadius: 13, background: 'linear-gradient(145deg,#FFF,#FCF8FB)' }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap' }}><div><h4 style={{ margin: 0, color: '#3E103E', fontSize: 13 }}>Record a payment</h4><p style={{ margin: '3px 0 0', color: '#64748B', fontSize: 11 }}>Saved to this deal and deducted from the balance due.</p></div><strong style={{ color: '#A86413', fontSize: 12 }}>Balance: {fmtINR(Math.max(0, (Number(editValue) || 0) - Math.max(Number(selectedDeal.paidAmount) || 0, Array.isArray(selectedDeal.paymentHistory) ? selectedDeal.paymentHistory.reduce((sum: number, item: any) => sum + (Number(item.amount) || 0), 0) : 0)))}</strong></div>
                <div style={{ display: 'grid', gridTemplateColumns: paymentOnly ? '1fr' : 'repeat(auto-fit,minmax(145px,1fr))', gap: 10, marginTop: 13 }}>
                  <label style={{ display: 'grid', gap: 4, color: '#64748B', fontSize: 10, fontWeight: 850 }}>AMOUNT RECEIVED (INR)<input type="number" min="0.01" step="0.01" max={Math.max(0, (Number(editValue) || 0) - (Number(selectedDeal.paidAmount) || 0))} className="sales-input" value={paymentAmount} onChange={(e) => setPaymentAmount(e.target.value)} placeholder="Enter installment" /></label>
                  {!paymentOnly && <>
                    <label style={{ display: 'grid', gap: 4, color: '#64748B', fontSize: 10, fontWeight: 850 }}>PAYMENT METHOD<select className="sales-input" value={paymentMode} onChange={(e) => setPaymentMode(e.target.value)}><option value="">Select method (optional)</option><option>Bank transfer</option><option>UPI</option><option>Cash</option><option>Cheque</option><option>Card</option><option>Other</option></select></label>
                    <label style={{ display: 'grid', gap: 4, color: '#64748B', fontSize: 10, fontWeight: 850 }}>TRANSACTION / REFERENCE ID<input className="sales-input" value={transactionId} onChange={(e) => setTransactionId(e.target.value)} placeholder="Optional reference" /></label>
                  </>}
                  <label style={{ position: 'relative', display: 'flex', alignItems: 'center', gap: 9, minHeight: 42, boxSizing: 'border-box', padding: '9px 11px', border: '1px dashed #D5C3D0', borderRadius: 10, color: '#5B3150', background: '#FFF', fontSize: 11, fontWeight: 800, cursor: 'pointer' }}><Upload size={15} /><span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{paymentProofName || 'Choose payment proof image'}</span><input type="file" accept="image/png,image/jpeg,image/webp" onChange={(e) => selectPaymentProof(e.target.files?.[0])} aria-label="Choose payment proof image" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', opacity: 0, cursor: 'pointer' }} /></label>
                </div>
                {paymentProof && <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginTop: 10, padding: 8, border: '1px solid #DCE4F3', borderRadius: 10, background: '#FFF' }}><img src={paymentProof} alt="Selected payment proof preview" style={{ width: 54, height: 54, objectFit: 'cover', borderRadius: 7 }} /><span style={{ minWidth: 0, color: '#475569', fontSize: 11, overflowWrap: 'anywhere' }}>{paymentProofName}</span><button type="button" onClick={() => selectPaymentProof()} className="sales-btn-secondary" style={{ marginLeft: 'auto', padding: '6px 9px' }}>Remove</button></div>}
                <div style={{ marginTop: 8, color: '#8490A3', fontSize: 10 }}>PNG, JPEG, or WebP · maximum 2 MB</div>
                {paymentError && <div role="alert" style={{ marginTop: 9, padding: '8px 10px', border: '1px solid #FECDD3', borderRadius: 9, color: '#BE123C', background: '#FFF1F2', fontSize: 11, fontWeight: 750 }}>{paymentError}</div>}
                <button type="button" onClick={() => void recordPayment()} disabled={savingPayment || !paymentAmount} className="sales-btn-primary" style={{ marginTop: 11, opacity: savingPayment || !paymentAmount ? .55 : 1, cursor: savingPayment || !paymentAmount ? 'not-allowed' : 'pointer' }}>{savingPayment ? 'Saving payment…' : 'Save payment'}</button>
              </section>

              {Array.isArray(selectedDeal.paymentHistory) && selectedDeal.paymentHistory.length > 0 && <section style={{ padding: 12, border: '1px solid #E6EAF2', borderRadius: 12, background: '#FFF' }}><h4 style={{ margin: '0 0 8px', color: '#273451', fontSize: 12 }}>Payment history · {selectedDeal.paymentHistory.length}</h4><div style={{ display: 'grid', gap: 7 }}>{[...selectedDeal.paymentHistory].reverse().map((payment: any, index: number) => <div key={payment._id || `${payment.recordedAt}-${index}`} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap', padding: '8px 9px', border: '1px solid #EDF0F6', borderRadius: 9, background: '#FAFBFD' }}><div><strong style={{ color: '#07866B', fontSize: 12 }}>{fmtINR(Number(payment.amount) || 0)}</strong><div style={{ marginTop: 2, color: '#64748B', fontSize: 10 }}>{payment.paymentMode || 'Method not specified'}{payment.transactionId ? ` · ${payment.transactionId}` : ''} · {payment.recordedAt ? new Date(payment.recordedAt).toLocaleString('en-IN') : 'Date unavailable'}</div><div style={{ marginTop: 2, color: '#8490A3', fontSize: 10 }}>Recorded by {payment.recordedByName || 'Team member'}</div></div>{payment.paymentProof && <a href={payment.paymentProof} target="_blank" rel="noreferrer" style={{ color: '#304A91', fontSize: 10, fontWeight: 850 }}>View proof</a>}</div>)}</div></section>}

              {!paymentOnly && Array.isArray(selectedDeal.stageHistory) && selectedDeal.stageHistory.length > 0 && (
                <div style={{ backgroundColor: '#FAF7FA', border: '1px solid #EFE4EA', borderRadius: '10px', padding: '10px', maxHeight: '130px', overflowY: 'auto' }}>
                  <div style={{ fontSize: '11px', fontWeight: 800, color: '#803160', marginBottom: '6px', display: 'flex', alignItems: 'center', gap: '5px' }}>
                    <History size={12} /> Stage History
                  </div>
                  {selectedDeal.stageHistory.map((h: any, idx: number) => (
                    <div key={idx} style={{ fontSize: '11.5px', color: '#475569', padding: '2px 0' }}>
                      <strong>{h.stage}</strong> {h.note ? `— ${h.note}` : ''}
                    </div>
                  ))}
                </div>
              )}

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', paddingTop: '6px' }}>
                <button type="button" onClick={() => setSelectedDeal(null)} className="sales-btn-secondary">Cancel</button>
                {!paymentOnly && <button type="submit" className="sales-btn-primary">Save Changes</button>}
              </div>
            </div>
          </form>
        </div>
      )}

      {/* Lost Reason Modal */}
      {lostPrompt && (
        <div className="sales-modal-backdrop">
          <form onSubmit={confirmLost} className="sales-modal-card" style={{ maxWidth: '420px', padding: '20px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: '#BE123C', fontWeight: 900, fontSize: '15px' }}>
              <AlertTriangle size={18} /> Mark Deal as Lost
            </div>
            <p style={{ margin: 0, fontSize: '12.5px', color: '#475569' }}>
              Please record the loss reason for <strong>{lostPrompt.deal.dealName}</strong>:
            </p>
            <input
              type="text"
              required
              className="sales-input"
              value={lostPrompt.reason}
              onChange={(e) => setLostPrompt({ ...lostPrompt, reason: e.target.value })}
              placeholder="e.g., Budget constraints, Competitor selected..."
            />
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
              <button type="button" onClick={() => setLostPrompt(null)} className="sales-btn-secondary">Cancel</button>
              <button type="submit" className="sales-btn-danger">Confirm Lost</button>
            </div>
          </form>
        </div>
      )}

      {/* Create New Deal Modal */}
      {showCreate && (
        <div className="sales-modal-backdrop">
          <form onSubmit={handleCreateSubmit} className="sales-modal-card" style={{ maxWidth: '560px', padding: 0, overflow: 'hidden' }}>
            <div style={{ background: 'linear-gradient(135deg, #2B072B 0%, #803160 100%)', color: '#FFFFFF', padding: '16px 20px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h3 style={{ margin: 0, fontSize: '17px', fontWeight: 900 }}>Create New Pipeline Deal</h3>
              <button type="button" onClick={() => setShowCreate(false)} style={{ background: 'none', border: 'none', color: '#FFFFFF', cursor: 'pointer' }}>
                <X size={18} />
              </button>
            </div>
            <div style={{ padding: '18px 20px', display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
              <div style={{ gridColumn: '1 / -1' }}>
                <label style={{ display: 'block', fontSize: '11px', fontWeight: 800, color: '#64748B', marginBottom: '4px' }}>Link Existing Lead (Optional)</label>
                <select
                  className="sales-input"
                  value={createForm.leadId}
                  onChange={(e) => {
                    const ld = leads.find((x) => x._id === e.target.value);
                    setCreateForm({
                      ...createForm,
                      leadId: e.target.value,
                      customerName: ld ? ld.customerName : createForm.customerName,
                      companyName: ld ? (ld.companyName || '') : createForm.companyName,
                      dealValue: ld ? String(ld.estimatedBudget || ld.estimatedValue || 150000) : createForm.dealValue,
                    });
                  }}
                >
                  <option value="">-- Direct Deal --</option>
                  {leads.map((l) => (
                    <option key={l._id} value={l._id}>{l.leadId} — {l.customerName}</option>
                  ))}
                </select>
              </div>
              <div style={{ gridColumn: '1 / -1' }}>
                <label style={{ display: 'block', fontSize: '11px', fontWeight: 800, color: '#64748B', marginBottom: '4px' }}>Deal Title *</label>
                <input type="text" required className="sales-input" value={createForm.dealName} onChange={(e) => setCreateForm({ ...createForm, dealName: e.target.value })} placeholder="e.g., Enterprise CRM Rollout" />
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '11px', fontWeight: 800, color: '#64748B', marginBottom: '4px' }}>Customer Name *</label>
                <input type="text" required className="sales-input" value={createForm.customerName} onChange={(e) => setCreateForm({ ...createForm, customerName: e.target.value })} />
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '11px', fontWeight: 800, color: '#64748B', marginBottom: '4px' }}>Deal Value (₹)</label>
                <input type="number" className="sales-input" value={createForm.dealValue} onChange={(e) => setCreateForm({ ...createForm, dealValue: e.target.value })} />
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '11px', fontWeight: 800, color: '#64748B', marginBottom: '4px' }}>Stage</label>
                <select className="sales-input" value={createForm.stage} onChange={(e) => setCreateForm({ ...createForm, stage: e.target.value })}>
                  {STAGES.filter((s) => s !== 'Lost').map((s) => <option key={s} value={s}>{s}</option>)}
                </select>
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '11px', fontWeight: 800, color: '#64748B', marginBottom: '4px' }}>Expected Close</label>
                <input type="date" className="sales-input" value={createForm.expectedClosingDate} onChange={(e) => setCreateForm({ ...createForm, expectedClosingDate: e.target.value })} />
              </div>
              <div style={{ gridColumn: '1 / -1', display: 'flex', justifyContent: 'flex-end', gap: '8px', paddingTop: '8px' }}>
                <button type="button" onClick={() => setShowCreate(false)} className="sales-btn-secondary">Cancel</button>
                <button type="submit" className="sales-btn-primary">Create Deal</button>
              </div>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
