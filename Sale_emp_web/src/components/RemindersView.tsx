import React, { useMemo, useState } from 'react';
import {
  BellRing,
  Calendar,
  CalendarClock,
  CheckCircle2,
  Clock,
  LayoutGrid,
  PhoneCall,
  Plus,
  Search,
  Table2,
  X,
} from 'lucide-react';

interface RemindersViewProps {
  followUps: any[];
  leads: any[];
  onCreateReminder: (payload: any) => Promise<void>;
  onReminderAction: (id: string, payload: any) => Promise<void>;
  onQuickCall: (item: any) => void;
}

const calcDateAfterDays = (days: number) => {
  const safeDays = Math.max(0, Math.min(365, Math.floor(Number(days) || 0)));
  const d = new Date();
  d.setHours(12, 0, 0, 0);
  d.setDate(d.getDate() + safeDays);
  return d.toISOString().split('T')[0];
};

const formatWeekdayDate = (iso?: string) => {
  if (!iso) return 'Not scheduled';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return 'Invalid Date';
  return d.toLocaleDateString('en-IN', {
    weekday: 'long',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
};

const getDayDelta = (iso?: string) => {
  if (!iso) return 0;
  const target = new Date(iso);
  const now = new Date();
  target.setHours(0, 0, 0, 0);
  now.setHours(0, 0, 0, 0);
  return Math.round((target.getTime() - now.getTime()) / 86400000);
};

export const RemindersView: React.FC<RemindersViewProps> = ({
  followUps,
  leads,
  onCreateReminder,
  onReminderAction,
  onQuickCall,
}) => {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'today' | 'upcoming' | 'overdue' | 'completed'>('all');
  const [daysWindow, setDaysWindow] = useState<'all' | '0' | '3' | '7' | '15'>('all');
  const [viewMode, setViewMode] = useState<'table' | 'cards'>('table');

  // Create Reminder Modal with Auto No-of-Days Calculator
  const [createOpen, setCreateOpen] = useState(false);
  const [remindDays, setRemindDays] = useState('3');
  const [form, setForm] = useState({
    leadId: '',
    customerName: '',
    phone: '',
    followUpDate: calcDateAfterDays(3),
    followUpTime: '11:30 AM',
    followUpType: 'Phone Call',
    note: '',
  });

  // Reschedule by Days Modal
  const [rescheduleTarget, setRescheduleTarget] = useState<any | null>(null);
  const [reschedDays, setReschedDays] = useState('2');
  const [reschedDate, setReschedDate] = useState(calcDateAfterDays(2));
  const [reschedTime, setReschedTime] = useState('11:30 AM');
  const [reschedReason, setReschedReason] = useState('Client requested follow-up reminder');

  const remindersOnly = useMemo(() => {
    const nextFollowUpByLead = new Map(
      leads.filter((lead) => lead.nextFollowUpAt).map((lead) => [String(lead._id), new Date(lead.nextFollowUpAt).toDateString()])
    );
    return followUps.filter((f) => {
      const explicitlyMarked = f.followUpType === 'Reminder' || Boolean(f.isReminder) || f.reminderDays !== undefined || String(f.note || '').toLowerCase().includes('remind');
      const linkedLeadDate = f.lead ? nextFollowUpByLead.get(String(f.lead)) : undefined;
      const isLeadNextFollowUp = Boolean(linkedLeadDate && f.followUpDate && new Date(f.followUpDate).toDateString() === linkedLeadDate);
      return explicitlyMarked || isLeadNextFollowUp;
    });
  }, [followUps, leads]);

  const stats = useMemo(() => {
    const active = remindersOnly.filter((f) => f.status !== 'Completed');
    const todayCount = active.filter((f) => getDayDelta(f.followUpDate) === 0).length;
    const upcomingCount = active.filter((f) => getDayDelta(f.followUpDate) > 0).length;
    const overdueCount = active.filter((f) => getDayDelta(f.followUpDate) < 0).length;
    return {
      total: remindersOnly.length,
      todayCount,
      upcomingCount,
      overdueCount,
    };
  }, [remindersOnly]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return remindersOnly.filter((f) => {
      const delta = getDayDelta(f.followUpDate);
      const isDone = f.status === 'Completed';

      if (statusFilter === 'today' && (isDone || delta !== 0)) return false;
      if (statusFilter === 'upcoming' && (isDone || delta <= 0)) return false;
      if (statusFilter === 'overdue' && (isDone || delta >= 0)) return false;
      if (statusFilter === 'completed' && !isDone) return false;

      if (daysWindow !== 'all') {
        const win = Number(daysWindow);
        if (isDone) return false;
        if (win === 0 && delta !== 0) return false;
        if (win > 0 && (delta < 0 || delta > win)) return false;
      }

      if (!q) return true;
      const hay = `${f.followUpId || ''} ${f.leadCode || ''} ${f.customerName || ''} ${f.phone || ''} ${f.note || ''}`.toLowerCase();
      return hay.includes(q);
    });
  }, [remindersOnly, search, statusFilter, daysWindow]);

  const handleDaysInputChange = (val: string) => {
    setRemindDays(val);
    if (val !== '' && !Number.isNaN(Number(val))) {
      setForm((p) => ({ ...p, followUpDate: calcDateAfterDays(Number(val)) }));
    }
  };

  const handleDateInputChange = (iso: string) => {
    setForm((p) => ({ ...p, followUpDate: iso }));
    const delta = getDayDelta(iso);
    setRemindDays(String(Math.max(0, delta)));
  };

  const submitCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.customerName.trim()) return;
    await onCreateReminder({ ...form, isReminder: true, reminderDays: Number(remindDays) || 0 });
    setCreateOpen(false);
    setRemindDays('3');
    setForm({
      leadId: '',
      customerName: '',
      phone: '',
      followUpDate: calcDateAfterDays(3),
      followUpTime: '11:30 AM',
      followUpType: 'Phone Call',
      note: '',
    });
  };

  const submitReschedule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rescheduleTarget) return;
    await onReminderAction(rescheduleTarget._id, {
      action: 'reschedule',
      newDate: reschedDate,
      newTime: reschedTime,
      reason: reschedReason,
    });
    setRescheduleTarget(null);
  };

  const renderDeltaBadge = (f: any) => {
    if (f.status === 'Completed') {
      return { text: 'Completed', bg: '#DCFCE7', color: '#15803D', border: '#86EFAC' };
    }
    const delta = getDayDelta(f.followUpDate);
    if (delta < 0) {
      return { text: `${Math.abs(delta)}d Overdue`, bg: '#FFF1F2', color: '#BE123C', border: '#FECDD3' };
    }
    if (delta === 0) {
      return { text: 'Due Today', bg: '#EFF6FF', color: '#1D4ED8', border: '#BFDBFE' };
    }
    if (delta === 1) {
      return { text: 'Tomorrow (1d)', bg: '#FFFBEB', color: '#B45309', border: '#FDE68A' };
    }
    return { text: `In ${delta} Days`, bg: '#ECFDF5', color: '#047857', border: '#A7F3D0' };
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      {/* Header Banner */}
      <div className="sales-header-card" style={{ background: 'linear-gradient(135deg, #FFFFFF 0%, #FFF9F0 100%)' }}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
            <h2 style={{ margin: 0, fontSize: '20px', fontWeight: 900, color: '#3E103E', display: 'flex', alignItems: 'center', gap: '8px' }}>
              <BellRing size={20} color="#D97706" /> Client Reminders & Follow-up Queue ({filtered.length})
            </h2>
            <span style={{ fontSize: '10.5px', fontWeight: 800, padding: '3px 9px', borderRadius: '999px', backgroundColor: '#FEF3C7', color: '#92400E', border: '1px solid #FDE68A' }}>
              Auto-Day Date Sync
            </span>
          </div>
          <p style={{ margin: '3px 0 0', fontSize: '12px', color: '#64748B' }}>
            Every client marked with Remind appears here with exact target weekday, countdown & 1-click actions
          </p>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px', alignItems: 'center' }}>
          <div className="sales-pill-tabs">
            <button type="button" onClick={() => setViewMode('table')} className={`sales-pill-tab ${viewMode === 'table' ? 'active' : ''}`} style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
              <Table2 size={14} /> Table
            </button>
            <button type="button" onClick={() => setViewMode('cards')} className={`sales-pill-tab ${viewMode === 'cards' ? 'active' : ''}`} style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
              <LayoutGrid size={14} /> Cards
            </button>
          </div>
          <button type="button" onClick={() => setCreateOpen(true)} className="sales-btn-primary">
            <Plus size={15} /> Set Client Reminder
          </button>
        </div>
      </div>

      {/* 4 Colorful Reminder KPI Summary Cards */}
      <div className="sales-hero-4">
        {[
          { label: 'ALL REMINDED CLIENTS', value: stats.total, sub: 'Total tracked reminders', color: '#803160', bg: 'linear-gradient(145deg, #FFFFFF 0%, #FAF0F6 100%)', border: '#EBD3E2', tab: 'all' as const },
          { label: "TODAY'S REMINDERS", value: stats.todayCount, sub: 'Scheduled for today', color: '#2563EB', bg: 'linear-gradient(145deg, #FFFFFF 0%, #EFF6FF 100%)', border: '#BFDBFE', tab: 'today' as const },
          { label: 'UPCOMING SCHEDULED', value: stats.upcomingCount, sub: 'Future follow-up dates', color: '#059669', bg: 'linear-gradient(145deg, #FFFFFF 0%, #ECFDF5 100%)', border: '#A7F3D0', tab: 'upcoming' as const },
          { label: 'OVERDUE REMINDERS', value: stats.overdueCount, sub: 'Needs immediate callback', color: '#E11D48', bg: 'linear-gradient(145deg, #FFFFFF 0%, #FFF1F2 100%)', border: '#FECDD3', tab: 'overdue' as const },
        ].map((card, i) => (
          <button
            key={card.label}
            type="button"
            onClick={() => setStatusFilter(card.tab)}
            className="sales-card-anim sales-sheen-card"
            style={{
              textAlign: 'left',
              background: card.bg,
              border: `1px solid ${card.border}`,
              borderLeft: `4px solid ${card.color}`,
              borderRadius: '16px',
              padding: '14px 16px',
              cursor: 'pointer',
              animationDelay: `${i * 55}ms`,
            }}
          >
            <div style={{ fontSize: '10px', fontWeight: 900, color: '#475569' }}>{card.label}</div>
            <div style={{ fontSize: '23px', fontWeight: 900, color: card.color, marginTop: '3px' }}>{card.value}</div>
            <div style={{ fontSize: '11px', color: '#64748B', fontWeight: 600 }}>{card.sub}</div>
          </button>
        ))}
      </div>

      {/* Filters & Days-Window Selector */}
      <div className="sales-card" style={{ padding: '14px 16px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px', alignItems: 'center' }}>
          <div style={{ flex: '1 1 240px', display: 'flex', alignItems: 'center', gap: '8px', backgroundColor: '#FAF7F9', border: '1px solid #E2D5DD', borderRadius: '11px', padding: '8px 12px' }}>
            <Search size={14} color="#803160" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search client name, phone, lead ID, note..."
              style={{ border: 'none', background: 'transparent', outline: 'none', width: '100%', fontSize: '12.5px' }}
            />
          </div>

          <select
            value={daysWindow}
            onChange={(e) => setDaysWindow(e.target.value as any)}
            className="sales-input"
            style={{ width: 'auto', minWidth: '175px', fontWeight: 700 }}
          >
            <option value="all">Filter: All Day Windows</option>
            <option value="0">Due Today (0 Days)</option>
            <option value="3">Within Next 3 Days</option>
            <option value="7">Within Next 7 Days</option>
            <option value="15">Within Next 15 Days</option>
          </select>
        </div>

        <div style={{ display: 'flex', gap: '6px', overflowX: 'auto', paddingBottom: '2px' }}>
          {[
            { k: 'all' as const, l: 'All Reminders' },
            { k: 'today' as const, l: 'Today' },
            { k: 'upcoming' as const, l: 'Upcoming' },
            { k: 'overdue' as const, l: 'Overdue' },
            { k: 'completed' as const, l: 'Completed' },
          ].map((tab) => (
            <button
              key={tab.k}
              type="button"
              onClick={() => setStatusFilter(tab.k)}
              className={`sales-chip ${statusFilter === tab.k ? 'active' : ''}`}
              style={{ padding: '5px 13px', fontSize: '11.5px' }}
            >
              {tab.l}
            </button>
          ))}
        </div>
      </div>

      {/* DEFAULT TABLE VIEW */}
      {viewMode === 'table' && (
        <div className="sales-card" style={{ overflowX: 'auto' }}>
          <table className="sales-table">
            <thead>
              <tr>
                <th>ID</th>
                <th>Client & Lead</th>
                <th>Reminder Day & Date</th>
                <th>Countdown</th>
                <th>Type & Note</th>
                <th style={{ textAlign: 'right' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((f) => {
                const badge = renderDeltaBadge(f);
                return (
                  <tr key={f._id}>
                    <td style={{ fontWeight: 900, color: '#803160' }}>{f.followUpId}</td>
                    <td>
                      <div style={{ fontWeight: 900, fontSize: '13px', color: '#0E1828' }}>{f.customerName}</div>
                      <div style={{ fontSize: '11px', color: '#64748B' }}>
                        {f.phone || 'No phone'} {f.leadCode ? `• ${f.leadCode}` : ''}
                      </div>
                    </td>
                    <td>
                      <div style={{ fontWeight: 800, color: '#3E103E' }}>{formatWeekdayDate(f.followUpDate)}</div>
                      <div style={{ fontSize: '11px', color: '#64748B' }}>Time: {f.followUpTime || '11:30 AM'}</div>
                    </td>
                    <td>
                      <span
                        style={{
                          backgroundColor: badge.bg,
                          color: badge.color,
                          border: `1px solid ${badge.border}`,
                          fontSize: '11px',
                          fontWeight: 800,
                          padding: '3px 9px',
                          borderRadius: '999px',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        {badge.text}
                      </span>
                    </td>
                    <td>
                      <span style={{ fontSize: '10.5px', fontWeight: 800, color: '#803160', backgroundColor: '#FAF2F7', padding: '2px 7px', borderRadius: '6px' }}>
                        {f.followUpType || 'Phone Call'}
                      </span>
                      <div style={{ fontSize: '11.5px', color: '#475569', marginTop: '3px' }}>{f.note || '-'}</div>
                    </td>
                    <td>
                      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '6px', flexWrap: 'wrap' }}>
                        <button
                          type="button"
                          onClick={() => onQuickCall({ _id: f.lead, customerName: f.customerName, phone: f.phone })}
                          className="sales-action-pill"
                          style={{ background: 'linear-gradient(135deg, #10B981, #059669)', padding: '6px 9px' }}
                        >
                          <PhoneCall size={12} /> Call
                        </button>
                        {f.status !== 'Completed' && (
                          <>
                            <button
                              type="button"
                              onClick={() =>
                                onReminderAction(f._id, {
                                  action: 'complete',
                                  contacted: true,
                                  summary: 'Reminder follow-up completed',
                                })
                              }
                              className="sales-action-pill"
                              style={{ background: 'linear-gradient(135deg, #2563EB, #1D4ED8)', padding: '6px 9px' }}
                            >
                              <CheckCircle2 size={12} /> Done
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setRescheduleTarget(f);
                                setReschedDays('2');
                                setReschedDate(calcDateAfterDays(2));
                              }}
                              className="sales-action-pill"
                              style={{ background: 'linear-gradient(135deg, #F59E0B, #D97706)', padding: '6px 9px' }}
                            >
                              <CalendarClock size={12} /> Reschedule
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}

              {filtered.length === 0 && (
                <tr>
                  <td colSpan={6} style={{ padding: '36px', textAlign: 'center', color: '#94A3B8' }}>
                    No reminded clients match this filter. Click <strong>"+ Set Client Reminder"</strong> or use Remind on any Lead.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* CARDS VIEW */}
      {viewMode === 'cards' && (
        <div className="sales-customer-grid">
          {filtered.map((f) => {
            const badge = renderDeltaBadge(f);
            return (
              <div key={f._id} className="sales-card sales-sheen-card" style={{ padding: '16px', borderTop: `4px solid ${badge.color}`, display: 'flex', flexDirection: 'column', gap: '10px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ fontSize: '11px', fontWeight: 900, color: '#803160' }}>{f.followUpId} {f.leadCode ? `• ${f.leadCode}` : ''}</span>
                  <span style={{ backgroundColor: badge.bg, color: badge.color, border: `1px solid ${badge.border}`, fontSize: '10.5px', fontWeight: 800, padding: '2px 8px', borderRadius: '999px' }}>
                    {badge.text}
                  </span>
                </div>
                <div>
                  <h3 style={{ margin: 0, fontSize: '15.5px', fontWeight: 900, color: '#0E1828' }}>{f.customerName}</h3>
                  <div style={{ fontSize: '12px', color: '#64748B' }}>{f.phone || 'No phone'}</div>
                </div>
                <div style={{ backgroundColor: '#FAF7F9', border: '1px solid #F1E5EC', borderRadius: '10px', padding: '9px 11px', fontSize: '12px' }}>
                  <div style={{ fontWeight: 800, color: '#3E103E' }}>📅 {formatWeekdayDate(f.followUpDate)}</div>
                  <div style={{ fontSize: '11px', color: '#64748B', marginTop: '2px' }}>⏰ {f.followUpTime || '11:30 AM'} • {f.followUpType}</div>
                  {f.note && <div style={{ marginTop: '5px', color: '#334155' }}>{f.note}</div>}
                </div>
                <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    onClick={() => onQuickCall({ _id: f.lead, customerName: f.customerName, phone: f.phone })}
                    className="sales-action-pill"
                    style={{ background: 'linear-gradient(135deg, #10B981, #059669)', flex: 1 }}
                  >
                    <PhoneCall size={12} /> Call
                  </button>
                  {f.status !== 'Completed' && (
                    <>
                      <button
                        type="button"
                        onClick={() => onReminderAction(f._id, { action: 'complete', contacted: true, summary: 'Completed from Reminders' })}
                        className="sales-action-pill"
                        style={{ background: 'linear-gradient(135deg, #2563EB, #1D4ED8)', flex: 1 }}
                      >
                        <CheckCircle2 size={12} /> Done
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setRescheduleTarget(f);
                          setReschedDays('2');
                          setReschedDate(calcDateAfterDays(2));
                        }}
                        className="sales-action-pill"
                        style={{ background: 'linear-gradient(135deg, #F59E0B, #D97706)', flex: 1 }}
                      >
                        <CalendarClock size={12} /> +Days
                      </button>
                    </>
                  )}
                </div>
              </div>
            );
          })}
          {filtered.length === 0 && (
            <div className="sales-card" style={{ gridColumn: '1 / -1', padding: '36px', textAlign: 'center', color: '#94A3B8' }}>
              No reminded clients match this filter.
            </div>
          )}
        </div>
      )}

      {/* CREATE REMINDER WITH AUTO-DAY DATE & WEEKDAY CALCULATOR */}
      {createOpen && (
        <div className="sales-modal-backdrop">
          <form onSubmit={submitCreate} className="sales-modal-card" style={{ maxWidth: '490px', padding: 0, overflow: 'hidden' }}>
            <div style={{ background: 'linear-gradient(135deg, #92400E 0%, #D97706 100%)', color: '#FFFFFF', padding: '16px 20px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <BellRing size={19} color="#FDE68A" />
                <div>
                  <h3 style={{ margin: 0, fontSize: '16px', fontWeight: 900 }}>Set Client Reminder</h3>
                  <div style={{ fontSize: '11px', opacity: 0.9 }}>Enter No. of Days to auto-calculate reminder day & date</div>
                </div>
              </div>
              <button type="button" onClick={() => setCreateOpen(false)} style={{ background: 'rgba(255,255,255,0.2)', border: 'none', color: '#FFFFFF', width: '30px', height: '30px', borderRadius: '8px', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <X size={15} />
              </button>
            </div>

            <div style={{ padding: '18px 20px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <div>
                <label className="sales-field-label">Select Lead (Optional)</label>
                <select
                  value={form.leadId}
                  onChange={(e) => {
                    const l = leads.find((x) => x._id === e.target.value);
                    setForm((p) => ({
                      ...p,
                      leadId: e.target.value,
                      customerName: l?.customerName || p.customerName,
                      phone: l?.phone || p.phone,
                    }));
                  }}
                  className="sales-input"
                >
                  <option value="">-- Select Assigned Lead --</option>
                  {leads.map((l) => <option key={l._id} value={l._id}>{l.leadId} - {l.customerName}</option>)}
                </select>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '10px' }}>
                <div>
                  <label className="sales-field-label">Customer Name *</label>
                  <input required value={form.customerName} onChange={(e) => setForm((p) => ({ ...p, customerName: e.target.value }))} placeholder="Client Name" className="sales-input" />
                </div>
                <div>
                  <label className="sales-field-label">Phone</label>
                  <input value={form.phone} onChange={(e) => setForm((p) => ({ ...p, phone: e.target.value }))} placeholder="+91 98XXXXXXXX" className="sales-input" />
                </div>
              </div>

              {/* No. of Days Auto Calculator */}
              <div style={{ backgroundColor: '#FFFBEB', border: '1px solid #FDE68A', borderRadius: '14px', padding: '12px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '5px' }}>
                  {[0, 1, 3, 7, 15, 30].map((d) => (
                    <button
                      key={d}
                      type="button"
                      onClick={() => handleDaysInputChange(String(d))}
                      className={`sales-outcome-chip ${Number(remindDays) === d ? 'active' : ''}`}
                      style={Number(remindDays) === d ? { background: 'linear-gradient(135deg, #F59E0B, #D97706)' } : {}}
                    >
                      {d === 0 ? 'Today (0d)' : d === 1 ? 'Tomorrow (1d)' : `+${d} Days`}
                    </button>
                  ))}
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: '10px' }}>
                  <div>
                    <label className="sales-field-label" style={{ color: '#B45309' }}>Remind After (No. of Days)</label>
                    <input type="number" min={0} max={365} value={remindDays} onChange={(e) => handleDaysInputChange(e.target.value)} className="sales-input" />
                  </div>
                  <div>
                    <label className="sales-field-label" style={{ color: '#B45309' }}><Calendar size={12} /> Auto Reminder Date</label>
                    <input type="date" required value={form.followUpDate} onChange={(e) => handleDateInputChange(e.target.value)} className="sales-input" />
                  </div>
                </div>

                <div style={{ fontSize: '12px', fontWeight: 900, color: '#92400E', backgroundColor: '#FFFFFF', borderRadius: '9px', padding: '7px 10px', border: '1px dashed #F59E0B' }}>
                  Scheduled Day: {formatWeekdayDate(form.followUpDate)}
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: '10px' }}>
                <div>
                  <label className="sales-field-label"><Clock size={12} /> Time</label>
                  <input value={form.followUpTime} onChange={(e) => setForm((p) => ({ ...p, followUpTime: e.target.value }))} className="sales-input" />
                </div>
                <div>
                  <label className="sales-field-label">Reminder Channel</label>
                  <select value={form.followUpType} onChange={(e) => setForm((p) => ({ ...p, followUpType: e.target.value }))} className="sales-input">
                    {['Phone Call', 'WhatsApp', 'Email', 'Meeting', 'Product Demo', 'Quotation Discussion'].map((t) => <option key={t} value={t}>{t}</option>)}
                  </select>
                </div>
              </div>

              <textarea rows={2} value={form.note} onChange={(e) => setForm((p) => ({ ...p, note: e.target.value }))} placeholder="Reminder topic / note..." className="sales-input" />

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', borderTop: '1px solid #F1E8EE', paddingTop: '8px' }}>
                <button type="button" onClick={() => setCreateOpen(false)} className="sales-btn-secondary">Cancel</button>
                <button type="submit" className="sales-btn-primary">Save Client Reminder</button>
              </div>
            </div>
          </form>
        </div>
      )}

      {/* RESCHEDULE REMINDER BY DAYS */}
      {rescheduleTarget && (
        <div className="sales-modal-backdrop">
          <form onSubmit={submitReschedule} className="sales-modal-card" style={{ maxWidth: '410px', display: 'flex', flexDirection: 'column', gap: '11px' }}>
            <h3 style={{ margin: 0, fontSize: '15.5px', fontWeight: 900, color: '#3E103E' }}>
              Reschedule Reminder — {rescheduleTarget.customerName}
            </h3>
            <div>
              <label className="sales-field-label">Postpone by No. of Days</label>
              <input
                type="number"
                min={0}
                max={365}
                value={reschedDays}
                onChange={(e) => {
                  setReschedDays(e.target.value);
                  if (e.target.value !== '' && !Number.isNaN(Number(e.target.value))) {
                    setReschedDate(calcDateAfterDays(Number(e.target.value)));
                  }
                }}
                className="sales-input"
              />
            </div>
            <div>
              <label className="sales-field-label">Auto Target Date ({formatWeekdayDate(reschedDate)})</label>
              <input
                type="date"
                required
                value={reschedDate}
                onChange={(e) => {
                  setReschedDate(e.target.value);
                  setReschedDays(String(Math.max(0, getDayDelta(e.target.value))));
                }}
                className="sales-input"
              />
            </div>
            <div>
              <label className="sales-field-label">Time</label>
              <input value={reschedTime} onChange={(e) => setReschedTime(e.target.value)} className="sales-input" />
            </div>
            <input value={reschedReason} onChange={(e) => setReschedReason(e.target.value)} placeholder="Reason..." className="sales-input" />
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
              <button type="button" onClick={() => setRescheduleTarget(null)} className="sales-btn-secondary">Cancel</button>
              <button type="submit" className="sales-btn-primary">Confirm Reschedule</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
