import React, { useMemo, useState } from 'react';
import { Calendar, CheckCircle2, Clock, Copy, ExternalLink, FolderKanban, Video, X, UserRound } from 'lucide-react';
import { RealIcon } from './RealIcon';

export interface CreateMeetingPayload {
  title: string;
  description: string;
  meetingType: string;
  projectId?: string;
  projectCode?: string;
  projectName?: string;
  hostName: string;
  requestedByName: string;
  requestedByMobile: string;
  date: string;
  startTime: string;
  endTime: string;
  platform: string;
  onlineMeetingLink?: string;
  agendaItems: Array<{ topic: string; owner: string; durationMins: number }>;
}

export interface RespondMeetingPayload {
  action: 'confirm' | 'reschedule' | 'complete' | 'cancel' | 'toggle_action_item';
  date?: string;
  startTime?: string;
  endTime?: string;
  reason?: string;
  momSummary?: string;
  outcome?: string;
  actionItems?: Array<{ task: string; owner: string; dueDate: string; completed: boolean }>;
  actionItemIndex?: number;
  actorName?: string;
}

interface MeetingsViewProps {
  meetings: any[];
  projects?: any[];
  customer?: {
    name?: string;
    companyName?: string;
    mobile?: string;
    email?: string;
  };
  onCreateMeeting?: (payload: CreateMeetingPayload) => Promise<void> | void;
  onRespondMeeting: (id: string, payload: RespondMeetingPayload) => Promise<void> | void;
}

const formatDateLabel = (val?: string) => {
  if (!val) return 'TBD';
  const parsed = new Date(val);
  if (Number.isNaN(parsed.getTime())) return val;
  return parsed.toLocaleDateString('en-IN', {
    weekday: 'short',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
};

const getStatusStyle = (status: string) => {
  switch (status) {
    case 'Confirmed':
      return { bg: '#ECFDF5', text: '#059669', border: '#A7F3D0', dot: '#10B981' };
    case 'Completed':
      return { bg: '#F0FDF4', text: '#15803D', border: '#BBF7D0', dot: '#16A34A' };
    case 'Rescheduled':
      return { bg: '#FFFBEB', text: '#B45309', border: '#FDE68A', dot: '#D97706' };
    case 'Cancelled':
      return { bg: '#FFF1F2', text: '#BE123C', border: '#FECDD3', dot: '#E11D48' };
    default:
      return { bg: '#EFF6FF', text: '#1D4ED8', border: '#BFDBFE', dot: '#2563EB' };
  }
};

const buildGoogleCalendarUrl = (mtg: any) => {
  const title = encodeURIComponent(`${mtg.meetingId ? `[${mtg.meetingId}] ` : ''}${mtg.title}`);
  const details = encodeURIComponent(
    `${mtg.description || ''}${mtg.projectName ? `\nProject: ${mtg.projectCode || ''} ${mtg.projectName}` : ''}${mtg.onlineMeetingLink ? `\nJoin Link: ${mtg.onlineMeetingLink}` : ''}`
  );
  const loc = encodeURIComponent(mtg.onlineMeetingLink || mtg.location || mtg.platform || 'Google Meet');
  return `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${title}&details=${details}&location=${loc}`;
};

const computeEndTime = (start: string, mins: number) => {
  const [hStr, mStr] = start.split(':');
  const h = Number(hStr);
  const m = Number(mStr);
  if (Number.isNaN(h) || Number.isNaN(m)) return '45 mins';
  const total = h * 60 + m + mins;
  const endH = Math.floor(total / 60) % 24;
  const endM = total % 60;
  return `${String(endH).padStart(2, '0')}:${String(endM).padStart(2, '0')}`;
};

export const MeetingsView: React.FC<MeetingsViewProps> = ({
  meetings,
  projects = [],
  customer,
  onCreateMeeting,
  onRespondMeeting,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [selectedMeeting, setSelectedMeeting] = useState<any | null>(null);

  // Schedule Meeting Modal State
  const [createOpen, setCreateOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [meetingType, setMeetingType] = useState('Sprint Review');
  const [selectedProjectId, setSelectedProjectId] = useState('');
  const [hostName, setHostName] = useState('Vikram Mehta (Account Director)');
  const [date, setDate] = useState(() => new Date(Date.now() + 86400000).toISOString().split('T')[0]);
  const [startTime24, setStartTime24] = useState('11:00');
  const [durationMins, setDurationMins] = useState(45);
  const [platform, setPlatform] = useState('Google Meet');
  const [customLink, setCustomLink] = useState('');
  const [description, setDescription] = useState('');
  const [agendaRows, setAgendaRows] = useState<Array<{ topic: string; owner: string; durationMins: number }>>([
    { topic: 'Sprint Deliverables & Progress Demo', owner: 'Engineering Lead', durationMins: 20 },
    { topic: 'Blocker Resolution & Next Milestone Sign-off', owner: 'Client & PM', durationMins: 15 },
  ]);

  // Action Modals
  const [rescheduleMtg, setRescheduleMtg] = useState<any | null>(null);
  const [newDate, setNewDate] = useState('');
  const [newStart, setNewStart] = useState('15:00');
  const [rescheduleReason, setRescheduleReason] = useState('');

  const [momMtg, setMomMtg] = useState<any | null>(null);
  const [momSummary, setMomSummary] = useState('');
  const [momOutcome, setMomOutcome] = useState('Sprint scope aligned; next milestone approved.');
  const [momActionItems, setMomActionItems] = useState<Array<{ task: string; owner: string; dueDate: string; completed: boolean }>>([
    { task: 'Share staging UAT credentials & feedback sheet', owner: 'Vikram Mehta', dueDate: '', completed: false },
  ]);

  const [cancelMtg, setCancelMtg] = useState<any | null>(null);
  const [cancelReason, setCancelReason] = useState('');

  const list = useMemo(() => (Array.isArray(meetings) ? meetings : []), [meetings]);

  const metrics = useMemo(() => {
    const active = list.filter((m) => !['Completed', 'Cancelled'].includes(m.status));
    const confirmed = list.filter((m) => m.status === 'Confirmed');
    const rescheduled = list.filter((m) => m.status === 'Rescheduled' || m.status === 'Requested');
    const completed = list.filter((m) => m.status === 'Completed');
    return {
      total: list.length,
      activeCount: active.length,
      confirmedCount: confirmed.length,
      rescheduledCount: rescheduled.length,
      completedCount: completed.length,
    };
  }, [list]);

  const filteredList = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return list.filter((m) => {
      const matchesStatus =
        statusFilter === 'All' ||
        (statusFilter === 'Active'
          ? !['Completed', 'Cancelled'].includes(m.status)
          : m.status === statusFilter);
      if (!matchesStatus) return false;
      if (!q) return true;
      const hay = `${m.meetingId || ''} ${m.title || ''} ${m.meetingType || ''} ${m.projectName || ''} ${m.projectCode || ''} ${m.hostName || ''} ${m.platform || ''}`.toLowerCase();
      return hay.includes(q);
    });
  }, [list, searchQuery, statusFilter]);

  const handleCopyLink = (id: string, link: string) => {
    try {
      navigator.clipboard.writeText(link);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 2000);
    } catch {
      // ignore clipboard error
    }
  };

  const handleScheduleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!onCreateMeeting || !title.trim()) return;
    const chosenProj = projects.find((p) => p._id === selectedProjectId || p.projectId === selectedProjectId);
    setSubmitting(true);
    try {
      await onCreateMeeting({
        title: title.trim(),
        description: description.trim(),
        meetingType,
        projectId: chosenProj?._id,
        projectCode: chosenProj?.projectId,
        projectName: chosenProj?.title,
        hostName,
        requestedByName: customer?.name || 'Client Stakeholder',
        requestedByMobile: customer?.mobile || '',
        date,
        startTime: startTime24,
        endTime: computeEndTime(startTime24, durationMins),
        platform,
        onlineMeetingLink: customLink.trim() || undefined,
        agendaItems: agendaRows.filter((r) => r.topic.trim()),
      });
      setCreateOpen(false);
      setTitle('');
      setDescription('');
      setCustomLink('');
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmReschedule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rescheduleMtg || !newDate) return;
    setSubmitting(true);
    try {
      await onRespondMeeting(rescheduleMtg._id, {
        action: 'reschedule',
        date: newDate,
        startTime: newStart,
        endTime: computeEndTime(newStart, 45),
        reason: rescheduleReason.trim() || 'Rescheduled via Customer Portal',
        actorName: customer?.name,
      });
      setRescheduleMtg(null);
      setRescheduleReason('');
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmComplete = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!momMtg || !momSummary.trim()) return;
    setSubmitting(true);
    try {
      await onRespondMeeting(momMtg._id, {
        action: 'complete',
        momSummary: momSummary.trim(),
        outcome: momOutcome.trim(),
        actionItems: momActionItems.filter((a) => a.task.trim()),
        actorName: customer?.name,
      });
      setMomMtg(null);
      setMomSummary('');
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmCancel = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cancelMtg) return;
    setSubmitting(true);
    try {
      await onRespondMeeting(cancelMtg._id, {
        action: 'cancel',
        reason: cancelReason.trim() || 'Cancelled by client team',
        actorName: customer?.name,
      });
      setCancelMtg(null);
      setCancelReason('');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      {/* 1. Executive Header */}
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
            <RealIcon name="meetings" size={26} color="#E2BE76" />
          </div>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
              <h2 style={{ margin: 0, fontSize: '21px', fontWeight: 900, letterSpacing: '-0.3px' }}>
                Scheduled Meetings & Sprint Syncs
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
                Calendar & MoM Hub
              </span>
            </div>
            <p style={{ margin: '5px 0 0', fontSize: '13px', color: 'rgba(255,255,255,0.82)' }}>
              Book sprint reviews, link calls to deliverables, confirm RSVPs, join video syncs & track Minutes of Meeting (MoM)
            </p>
          </div>
        </div>

        {onCreateMeeting && (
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
            }}
          >
            + Schedule Sync / Meeting
          </button>
        )}
      </div>

      {/* 2. Enterprise Meeting Lifecycle Stepper */}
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
          Meeting Execution Flow:
        </span>
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '8px' }}>
          {[
            '1. Book Slot & Project Context',
            '2. Structured Agenda',
            '3. RSVP Confirmation',
            '4. Live Video / Call',
            '5. MoM & Action Items',
          ].map((step, idx) => (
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
              {idx < 4 && <span style={{ color: '#B58A45', fontWeight: 900 }}>→</span>}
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
          }}
        >
          <div style={{ fontSize: '11px', fontWeight: 800, color: '#64748B', textTransform: 'uppercase' }}>
            Total Sync Calls
          </div>
          <div style={{ fontSize: '26px', fontWeight: 900, color: '#0E1828', marginTop: '6px' }}>
            {metrics.total}
          </div>
          <div style={{ fontSize: '12px', color: '#803160', fontWeight: 700, marginTop: '4px' }}>
            All Logged Calls & Reviews
          </div>
        </div>

        <div
          style={{
            backgroundColor: '#FFFFFF',
            borderRadius: '16px',
            padding: '18px',
            border: '1px solid #EFE4EA',
            borderTop: '4px solid #2563EB',
          }}
        >
          <div style={{ fontSize: '11px', fontWeight: 800, color: '#64748B', textTransform: 'uppercase' }}>
            Upcoming / Active
          </div>
          <div style={{ fontSize: '26px', fontWeight: 900, color: '#1D4ED8', marginTop: '6px' }}>
            {metrics.activeCount}
          </div>
          <div style={{ fontSize: '12px', color: '#2563EB', fontWeight: 700, marginTop: '4px' }}>
            {metrics.confirmedCount} RSVP Confirmed
          </div>
        </div>

        <div
          style={{
            backgroundColor: '#FFFFFF',
            borderRadius: '16px',
            padding: '18px',
            border: '1px solid #EFE4EA',
            borderTop: '4px solid #D97706',
          }}
        >
          <div style={{ fontSize: '11px', fontWeight: 800, color: '#64748B', textTransform: 'uppercase' }}>
            Rescheduled / Pending
          </div>
          <div style={{ fontSize: '26px', fontWeight: 900, color: '#B45309', marginTop: '6px' }}>
            {metrics.rescheduledCount}
          </div>
          <div style={{ fontSize: '12px', color: '#64748B', fontWeight: 700, marginTop: '4px' }}>
            Time Adjustments Logged
          </div>
        </div>

        <div
          style={{
            backgroundColor: '#FFFFFF',
            borderRadius: '16px',
            padding: '18px',
            border: '1px solid #EFE4EA',
            borderTop: '4px solid #16A36A',
          }}
        >
          <div style={{ fontSize: '11px', fontWeight: 800, color: '#64748B', textTransform: 'uppercase' }}>
            Completed w/ MoM
          </div>
          <div style={{ fontSize: '26px', fontWeight: 900, color: '#059669', marginTop: '6px' }}>
            {metrics.completedCount}
          </div>
          <div style={{ fontSize: '12px', color: '#059669', fontWeight: 700, marginTop: '4px' }}>
            Audit Notes & Action Items
          </div>
        </div>
      </div>

      {/* 4. Search & Filter Bar */}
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
          placeholder="Search MTG ID, project name, host, call topic, or platform..."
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
          {['All', 'Active', 'Confirmed', 'Rescheduled', 'Completed', 'Cancelled'].map((tab) => {
            const active = statusFilter === tab;
            return (
              <button
                key={tab}
                type="button"
                onClick={() => setStatusFilter(tab)}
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
                {tab}
              </button>
            );
          })}
        </div>
      </div>

      {/* 5. Meetings List or Empty State */}
      {filteredList.length === 0 ? (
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
            <RealIcon name="meetings" size={28} color="#803160" />
          </div>
          <h3 style={{ margin: 0, fontSize: '18px', fontWeight: 900, color: '#0E1828' }}>
            {list.length === 0 ? 'No Meetings or Sprint Syncs Scheduled' : 'No Meetings Match Your Filter'}
          </h3>
          <p style={{ margin: '8px auto 18px', maxWidth: '520px', fontSize: '13px', color: '#64748B', lineHeight: 1.6 }}>
            {list.length === 0
              ? 'Book an architecture review, weekly sprint sync, or UAT walkthrough directly with your Account Director and Engineering Lead.'
              : 'Try adjusting your search query or switching the status filter above.'}
          </p>
          {onCreateMeeting && list.length === 0 && (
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
              + Schedule Your First Sync Call
            </button>
          )}
        </div>
      ) : (
        <>
        <div style={{ background: '#fff', border: '1px solid #eadce4', borderRadius: 18, overflow: 'hidden', boxShadow: '0 12px 32px rgba(62,16,62,.07)' }}>
          <div style={{ padding: '15px 20px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, background: 'linear-gradient(110deg,#fff 0%,#fbf5f9 100%)', borderBottom: '1px solid #f0e6ec' }}>
            <div><strong style={{ color: '#3e103e', fontSize: 15 }}>Meeting register</strong><div style={{ color: '#64748b', fontSize: 12, marginTop: 4 }}>Select a meeting row to review its full details and available actions.</div></div>
            <span style={{ color: '#803160', background: '#f8edf4', borderRadius: 999, padding: '6px 11px', fontSize: 12, fontWeight: 800 }}>{filteredList.length} shown</span>
          </div>
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', minWidth: 820, borderCollapse: 'collapse', textAlign: 'left' }}>
              <thead><tr style={{ background: '#f7f5fa', color: '#64748b', fontSize: 11, textTransform: 'uppercase', letterSpacing: '.06em' }}>
                {['Meeting / project', 'Date & time', 'Host', 'Platform', 'Status', ''].map((label, i) => <th key={i} style={{ padding: '13px 16px', fontWeight: 900 }}>{label}</th>)}
              </tr></thead>
              <tbody>{filteredList.map((mtg) => { const st = getStatusStyle(mtg.status); return (
                <tr key={mtg._id} tabIndex={0} role="button" aria-label={`View details for ${mtg.title || 'meeting'}`} onClick={() => setSelectedMeeting(mtg)} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setSelectedMeeting(mtg); } }} style={{ cursor: 'pointer', borderTop: '1px solid #f0e8ee', background: '#fff' }}>
                  <td style={{ padding: '15px 16px' }}><div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 5 }}><span style={{ color: '#803160', fontWeight: 900, fontSize: 11 }}>{mtg.meetingId || 'MTG-SYNC'}</span><span style={{ color: '#64748b', fontSize: 11 }}>{mtg.meetingType || 'Meeting'}</span></div><strong style={{ color: '#162033', fontSize: 14 }}>{mtg.title || 'Untitled meeting'}</strong><div style={{ color: '#64748b', fontSize: 12, marginTop: 4 }}>{mtg.projectName || mtg.projectCode || mtg.requestedByName || customer?.companyName || 'Customer meeting'}</div></td>
                  <td style={{ padding: '15px 16px', color: '#334155', fontSize: 13, whiteSpace: 'nowrap' }}><div style={{ display: 'flex', gap: 7, alignItems: 'center' }}><Calendar size={14} color="#803160"/>{formatDateLabel(mtg.date)}</div><div style={{ margin: '5px 0 0 21px', color: '#64748b' }}>{mtg.startTime || 'Time TBD'}{mtg.endTime ? ` – ${mtg.endTime}` : ''}</div></td>
                  <td style={{ padding: '15px 16px', color: '#334155', fontSize: 13 }}><div style={{ display: 'flex', alignItems: 'center', gap: 7 }}><UserRound size={14} color="#64748b"/>{mtg.hostName || 'Host not assigned'}</div></td>
                  <td style={{ padding: '15px 16px', color: '#334155', fontSize: 13 }}><div style={{ display: 'flex', alignItems: 'center', gap: 7 }}><Video size={14} color="#2563eb"/>{mtg.platform || mtg.location || 'Not specified'}</div></td>
                  <td style={{ padding: '15px 16px' }}><span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, background: st.bg, color: st.text, border: `1px solid ${st.border}`, padding: '6px 10px', borderRadius: 999, fontSize: 11, fontWeight: 850 }}><i style={{ width: 7, height: 7, borderRadius: '50%', background: st.dot }}/>{mtg.status}</span></td>
                  <td style={{ padding: '15px 16px', color: '#4f46e5', fontSize: 12, fontWeight: 850, whiteSpace: 'nowrap' }}>View details →</td>
                </tr>
              ); })}</tbody>
            </table>
          </div>
        </div>
        <div style={{ display: 'none' }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
          {filteredList.map((mtg) => {
            const st = getStatusStyle(mtg.status);
            const isClosed = mtg.status === 'Completed' || mtg.status === 'Cancelled';
            const canConfirm = ['Scheduled', 'Requested', 'Rescheduled'].includes(mtg.status);

            return (
              <div
                key={mtg._id}
                style={{
                  backgroundColor: '#FFFFFF',
                  borderRadius: '18px',
                  border: '1px solid #EFE4EA',
                  boxShadow: '0 8px 24px rgba(62, 16, 62, 0.06)',
                  overflow: 'hidden',
                }}
              >
                {/* Header */}
                <div
                  style={{
                    padding: '18px 22px',
                    backgroundColor: '#FCF9FB',
                    borderBottom: '1px solid #F1E6ED',
                    display: 'flex',
                    flexWrap: 'wrap',
                    justifyContent: 'space-between',
                    alignItems: 'flex-start',
                    gap: '14px',
                  }}
                >
                  <div>
                    <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '8px' }}>
                      <span
                        style={{
                          backgroundColor: '#3E103E',
                          color: '#FDE68A',
                          fontSize: '11.5px',
                          fontWeight: 900,
                          padding: '4px 10px',
                          borderRadius: '8px',
                        }}
                      >
                        {mtg.meetingId || 'MTG-SYNC'}
                      </span>
                      <span
                        style={{
                          backgroundColor: st.bg,
                          color: st.text,
                          border: `1px solid ${st.border}`,
                          fontSize: '11px',
                          fontWeight: 800,
                          padding: '4px 10px',
                          borderRadius: '999px',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '6px',
                        }}
                      >
                        <span style={{ width: '7px', height: '7px', borderRadius: '50%', backgroundColor: st.dot }} />
                        {mtg.status}
                      </span>
                      <span
                        style={{
                          backgroundColor: '#FAF3F7',
                          color: '#803160',
                          border: '1px solid #DFC9D6',
                          fontSize: '11px',
                          fontWeight: 800,
                          padding: '4px 10px',
                          borderRadius: '999px',
                        }}
                      >
                        {mtg.meetingType || 'Sprint Review'}
                      </span>
                      {(mtg.projectName || mtg.projectCode) && (
                        <span
                          style={{
                            backgroundColor: '#F0FDF4',
                            color: '#166534',
                            border: '1px solid #BBF7D0',
                            fontSize: '11px',
                            fontWeight: 800,
                            padding: '4px 10px',
                            borderRadius: '999px',
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '5px',
                          }}
                        >
                          <FolderKanban size={12} />
                          {mtg.projectCode ? `${mtg.projectCode} • ` : ''}
                          {mtg.projectName || 'Linked Project'}
                        </span>
                      )}
                    </div>

                    <h3 style={{ margin: '10px 0 4px', fontSize: '18px', fontWeight: 900, color: '#0E1828' }}>
                      {mtg.title}
                    </h3>
                    {mtg.description && (
                      <p style={{ margin: 0, fontSize: '13px', color: '#475569' }}>{mtg.description}</p>
                    )}
                  </div>

                  {/* Date & Platform Box */}
                  <div
                    style={{
                      backgroundColor: '#FFFFFF',
                      border: '1px solid #EADCE4',
                      borderRadius: '12px',
                      padding: '10px 14px',
                      minWidth: '220px',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '5px',
                      fontSize: '12px',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '7px', fontWeight: 800, color: '#0E1828' }}>
                      <Calendar size={14} color="#803160" />
                      <span>{formatDateLabel(mtg.date)}</span>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '7px', fontWeight: 700, color: '#475569' }}>
                      <Clock size={14} color="#B58A45" />
                      <span>
                        {mtg.startTime}
                        {mtg.endTime ? ` – ${mtg.endTime}` : ''} ({mtg.timezone || 'IST'})
                      </span>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '7px', fontWeight: 700, color: '#2563EB' }}>
                      <Video size={14} />
                      <span>{mtg.platform || mtg.location || 'Google Meet'}</span>
                    </div>
                  </div>
                </div>

                {/* Body */}
                <div style={{ padding: '18px 22px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
                  {/* Participants Strip */}
                  <div
                    style={{
                      display: 'flex',
                      flexWrap: 'wrap',
                      gap: '16px',
                      fontSize: '12.5px',
                      color: '#475569',
                      backgroundColor: '#FAF8FA',
                      padding: '10px 14px',
                      borderRadius: '10px',
                      border: '1px solid #EFE4EA',
                    }}
                  >
                    <span>
                      <strong>Assigned Host:</strong> {mtg.hostName || 'Vikram Mehta (Account Director)'}
                    </span>
                    {mtg.requestedByName && (
                      <span>
                        <strong>Client Stakeholder:</strong> {mtg.requestedByName}
                        {mtg.requestedByMobile ? ` (${mtg.requestedByMobile})` : ''}
                      </span>
                    )}
                  </div>

                  {/* Structured Agenda & Action Items */}
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '14px' }}>
                    {Array.isArray(mtg.agendaItems) && mtg.agendaItems.length > 0 && (
                      <div
                        style={{
                          backgroundColor: '#FAF8FA',
                          borderRadius: '12px',
                          padding: '12px 14px',
                          border: '1px solid #EFE4EA',
                        }}
                      >
                        <div style={{ fontSize: '11.5px', fontWeight: 900, color: '#3E103E', textTransform: 'uppercase', marginBottom: '8px' }}>
                          Structured Call Agenda
                        </div>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                          {mtg.agendaItems.map((ag: any, idx: number) => (
                            <div
                              key={`${mtg._id}_ag_${idx}`}
                              style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12.5px', color: '#1E293B' }}
                            >
                              <span>
                                {idx + 1}. {ag.topic}
                              </span>
                              <span style={{ color: '#64748B', fontWeight: 700, whiteSpace: 'nowrap', marginLeft: '8px' }}>
                                {ag.durationMins || 15}m
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {Array.isArray(mtg.actionItems) && mtg.actionItems.length > 0 && (
                      <div
                        style={{
                          backgroundColor: '#F0FDF4',
                          borderRadius: '12px',
                          padding: '12px 14px',
                          border: '1px solid #BBF7D0',
                        }}
                      >
                        <div style={{ fontSize: '11.5px', fontWeight: 900, color: '#166534', textTransform: 'uppercase', marginBottom: '8px' }}>
                          Post-Call Action Items
                        </div>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                          {mtg.actionItems.map((act: any, idx: number) => (
                            <label
                              key={`${mtg._id}_act_${idx}`}
                              style={{
                                display: 'flex',
                                alignItems: 'center',
                                gap: '8px',
                                fontSize: '12.5px',
                                color: act.completed ? '#64748B' : '#0E1828',
                                textDecoration: act.completed ? 'line-through' : 'none',
                                cursor: 'pointer',
                              }}
                            >
                              <input
                                type="checkbox"
                                checked={Boolean(act.completed)}
                                onChange={() =>
                                  onRespondMeeting(mtg._id, { action: 'toggle_action_item', actionItemIndex: idx })
                                }
                              />
                              <span>
                                {act.task}
                                {act.owner ? ` (${act.owner})` : ''}
                              </span>
                            </label>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* MoM Summary */}
                  {mtg.momSummary && (
                    <div
                      style={{
                        backgroundColor: '#ECFDF5',
                        border: '1px solid #A7F3D0',
                        borderRadius: '12px',
                        padding: '12px 16px',
                        fontSize: '12.5px',
                        color: '#065F46',
                      }}
                    >
                      <div style={{ fontWeight: 900, marginBottom: '4px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                        <CheckCircle2 size={15} /> Minutes of Meeting (MoM) & Outcome
                      </div>
                      <div>{mtg.momSummary}</div>
                      {mtg.outcome && (
                        <div style={{ marginTop: '4px', fontWeight: 700 }}>Decision / Outcome: {mtg.outcome}</div>
                      )}
                    </div>
                  )}

                  {/* Reschedule Audit Log */}
                  {Array.isArray(mtg.rescheduleHistory) && mtg.rescheduleHistory.length > 0 && (
                    <div
                      style={{
                        backgroundColor: '#FFFBEB',
                        border: '1px solid #FDE68A',
                        borderRadius: '12px',
                        padding: '10px 14px',
                        fontSize: '12px',
                        color: '#92400E',
                      }}
                    >
                      <strong>Schedule Change Audit:</strong>{' '}
                      {mtg.rescheduleHistory[mtg.rescheduleHistory.length - 1].actor} moved call to{' '}
                      {mtg.rescheduleHistory[mtg.rescheduleHistory.length - 1].newDate} at{' '}
                      {mtg.rescheduleHistory[mtg.rescheduleHistory.length - 1].newTime} — "
                      {mtg.rescheduleHistory[mtg.rescheduleHistory.length - 1].reason}"
                    </div>
                  )}

                  {mtg.status === 'Cancelled' && mtg.cancellationReason && (
                    <div
                      style={{
                        backgroundColor: '#FFF1F2',
                        border: '1px solid #FECDD3',
                        borderRadius: '12px',
                        padding: '10px 14px',
                        fontSize: '12.5px',
                        color: '#9F1239',
                      }}
                    >
                      <strong>Cancellation Reason:</strong> {mtg.cancellationReason}
                    </div>
                  )}

                  {/* Action Buttons */}
                  <div
                    style={{
                      display: 'flex',
                      flexWrap: 'wrap',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: '10px',
                      paddingTop: '12px',
                      borderTop: '1px solid #F3EAEF',
                    }}
                  >
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                      {mtg.onlineMeetingLink && !isClosed && (
                        <>
                          <a
                            href={mtg.onlineMeetingLink}
                            target="_blank"
                            rel="noreferrer"
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '6px',
                              backgroundColor: '#2563EB',
                              color: '#FFFFFF',
                              padding: '9px 16px',
                              borderRadius: '10px',
                              textDecoration: 'none',
                              fontWeight: 900,
                              fontSize: '12.5px',
                              boxShadow: '0 4px 12px rgba(37, 99, 235, 0.22)',
                            }}
                          >
                            Join Video Call <ExternalLink size={14} />
                          </a>
                          <button
                            type="button"
                            onClick={() => handleCopyLink(mtg._id, mtg.onlineMeetingLink)}
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '6px',
                              backgroundColor: '#FAF7F9',
                              color: '#3E103E',
                              border: '1px solid #DECBD7',
                              padding: '9px 13px',
                              borderRadius: '10px',
                              fontWeight: 800,
                              fontSize: '12px',
                              cursor: 'pointer',
                            }}
                          >
                            <Copy size={13} />
                            {copiedId === mtg._id ? 'Copied!' : 'Copy Link'}
                          </button>
                        </>
                      )}

                      {!isClosed && (
                        <a
                          href={buildGoogleCalendarUrl(mtg)}
                          target="_blank"
                          rel="noreferrer"
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '6px',
                            backgroundColor: '#FFFFFF',
                            color: '#334155',
                            border: '1px solid #CBD5E1',
                            padding: '9px 13px',
                            borderRadius: '10px',
                            textDecoration: 'none',
                            fontWeight: 800,
                            fontSize: '12px',
                          }}
                        >
                          + Add to Google Calendar
                        </a>
                      )}
                    </div>

                    {!isClosed && (
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                        {canConfirm && (
                          <button
                            type="button"
                            onClick={() =>
                              onRespondMeeting(mtg._id, {
                                action: 'confirm',
                                actorName: customer?.name || 'Client Stakeholder',
                              })
                            }
                            style={{
                              backgroundColor: '#16A36A',
                              color: '#FFFFFF',
                              border: 'none',
                              padding: '9px 15px',
                              borderRadius: '10px',
                              fontSize: '12.5px',
                              fontWeight: 900,
                              cursor: 'pointer',
                            }}
                          >
                            Confirm Attendance
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            setNewDate(
                              mtg.date ? new Date(mtg.date).toISOString().split('T')[0] : date
                            );
                            setNewStart('15:00');
                            setRescheduleReason('');
                            setRescheduleMtg(mtg);
                          }}
                          style={{
                            backgroundColor: '#FFFBEB',
                            color: '#B45309',
                            border: '1px solid #FDE68A',
                            padding: '9px 14px',
                            borderRadius: '10px',
                            fontSize: '12px',
                            fontWeight: 800,
                            cursor: 'pointer',
                          }}
                        >
                          Reschedule
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setMomSummary('');
                            setMomMtg(mtg);
                          }}
                          style={{
                            backgroundColor: '#FAF3F7',
                            color: '#803160',
                            border: '1px solid #DFC9D6',
                            padding: '9px 14px',
                            borderRadius: '10px',
                            fontSize: '12px',
                            fontWeight: 800,
                            cursor: 'pointer',
                          }}
                        >
                          Complete & Log MoM
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setCancelReason('');
                            setCancelMtg(mtg);
                          }}
                          style={{
                            backgroundColor: '#FFF1F2',
                            color: '#E11D48',
                            border: '1px solid #FECDD3',
                            padding: '9px 14px',
                            borderRadius: '10px',
                            fontSize: '12px',
                            fontWeight: 800,
                            cursor: 'pointer',
                          }}
                        >
                          Cancel
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
        </div>
        </>
      )}

      {selectedMeeting && (() => {
        const mtg = selectedMeeting;
        const st = getStatusStyle(mtg.status);
        const isClosed = mtg.status === 'Completed' || mtg.status === 'Cancelled';
        const closeDetails = () => setSelectedMeeting(null);
        return <div role="presentation" onMouseDown={(e) => { if (e.target === e.currentTarget) closeDetails(); }} style={{ position: 'fixed', inset: 0, zIndex: 1300, padding: 20, background: 'rgba(15,23,42,.58)', backdropFilter: 'blur(5px)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <section role="dialog" aria-modal="true" aria-labelledby="meeting-detail-title" style={{ width: 'min(780px, 100%)', maxHeight: 'min(88vh, 900px)', overflowY: 'auto', background: '#fff', borderRadius: 20, boxShadow: '0 28px 80px rgba(15,23,42,.3)' }}>
            <header style={{ padding: '22px 24px', color: '#fff', background: 'linear-gradient(120deg,#3e103e,#803160)', display: 'flex', justifyContent: 'space-between', gap: 14, alignItems: 'flex-start' }}>
              <div><div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}><span style={{ background: 'rgba(255,255,255,.16)', color: '#fde68a', padding: '5px 9px', borderRadius: 8, fontSize: 11, fontWeight: 900 }}>{mtg.meetingId || 'MTG-SYNC'}</span><span style={{ background: st.bg, color: st.text, borderRadius: 999, padding: '5px 10px', fontSize: 11, fontWeight: 850 }}>{mtg.status}</span></div><h2 id="meeting-detail-title" style={{ margin: '12px 0 4px', fontSize: 21, lineHeight: 1.3 }}>{mtg.title || 'Meeting details'}</h2><div style={{ color: 'rgba(255,255,255,.78)', fontSize: 13 }}>{mtg.meetingType || 'Meeting'}{mtg.projectName ? ` · ${mtg.projectName}` : ''}</div></div>
              <button type="button" aria-label="Close details" onClick={closeDetails} style={{ border: '1px solid rgba(255,255,255,.35)', borderRadius: 10, background: 'rgba(255,255,255,.12)', color: '#fff', padding: 8, cursor: 'pointer' }}><X size={18}/></button>
            </header>
            <div style={{ padding: 24, display: 'grid', gap: 16 }}>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(190px,1fr))', gap: 10 }}>
                {[['Date', formatDateLabel(mtg.date)], ['Time', `${mtg.startTime || 'TBD'}${mtg.endTime ? ` – ${mtg.endTime}` : ''} (${mtg.timezone || 'IST'})`], ['Host', mtg.hostName || 'Not assigned'], ['Platform', mtg.platform || mtg.location || 'Not specified']].map(([label, value]) => <div key={label} style={{ padding: '13px 14px', borderRadius: 12, background: '#faf8fb', border: '1px solid #eee5eb' }}><div style={{ color: '#7c6b7a', fontSize: 10, fontWeight: 900, textTransform: 'uppercase', letterSpacing: '.06em' }}>{label}</div><div style={{ color: '#192235', fontSize: 13, fontWeight: 750, marginTop: 6 }}>{value}</div></div>)}
              </div>
              {mtg.description && <div style={{ padding: 15, borderRadius: 12, background: '#f8f6ff', border: '1px solid #e8e4ff' }}><strong style={{ color: '#3e103e', fontSize: 12 }}>Description</strong><p style={{ margin: '6px 0 0', color: '#475569', fontSize: 13, lineHeight: 1.6 }}>{mtg.description}</p></div>}
              {(mtg.requestedByName || mtg.requestedByMobile || customer?.companyName) && <div style={{ color: '#475569', fontSize: 13 }}><strong>Customer:</strong> {mtg.requestedByName || customer?.name || 'Customer'}{mtg.requestedByMobile ? ` · ${mtg.requestedByMobile}` : ''}{customer?.companyName ? ` · ${customer.companyName}` : ''}</div>}
              {Array.isArray(mtg.agendaItems) && mtg.agendaItems.length > 0 && <div style={{ padding: 15, border: '1px solid #eee5eb', borderRadius: 12 }}><strong style={{ color: '#3e103e', fontSize: 12 }}>Agenda</strong><div style={{ display: 'grid', gap: 8, marginTop: 10 }}>{mtg.agendaItems.map((a: any, i: number) => <div key={i} style={{ display: 'flex', justifyContent: 'space-between', gap: 12, color: '#334155', fontSize: 13 }}><span>{i + 1}. {a.topic}</span><span style={{ color: '#64748b', whiteSpace: 'nowrap' }}>{a.durationMins || 15} min{a.owner ? ` · ${a.owner}` : ''}</span></div>)}</div></div>}
              {mtg.momSummary && <div style={{ padding: 15, borderRadius: 12, background: '#ecfdf5', border: '1px solid #a7f3d0', color: '#065f46', fontSize: 13 }}><strong>Minutes & outcome</strong><p style={{ margin: '6px 0' }}>{mtg.momSummary}</p>{mtg.outcome && <strong>Outcome: {mtg.outcome}</strong>}</div>}
              {Array.isArray(mtg.actionItems) && mtg.actionItems.length > 0 && <div style={{ padding: 15, border: '1px solid #eee5eb', borderRadius: 12 }}><strong style={{ color: '#3e103e', fontSize: 12 }}>Action items</strong><div style={{ display: 'grid', gap: 8, marginTop: 9 }}>{mtg.actionItems.map((a: any, i: number) => <label key={i} style={{ display: 'flex', gap: 9, alignItems: 'center', color: a.completed ? '#64748b' : '#334155', fontSize: 13 }}><input type="checkbox" checked={Boolean(a.completed)} onChange={() => onRespondMeeting(mtg._id, { action: 'toggle_action_item', actionItemIndex: i })}/><span style={{ textDecoration: a.completed ? 'line-through' : 'none' }}>{a.task}{a.owner ? ` · ${a.owner}` : ''}</span></label>)}</div></div>}
              {mtg.status === 'Cancelled' && mtg.cancellationReason && <div style={{ color: '#9f1239', background: '#fff1f2', padding: 12, borderRadius: 10, fontSize: 13 }}><strong>Cancellation reason:</strong> {mtg.cancellationReason}</div>}
              {Array.isArray(mtg.rescheduleHistory) && mtg.rescheduleHistory.length > 0 && <div style={{ color: '#92400e', background: '#fffbeb', padding: 12, borderRadius: 10, fontSize: 12 }}><strong>Latest schedule change:</strong> {mtg.rescheduleHistory[mtg.rescheduleHistory.length - 1].actor} · {mtg.rescheduleHistory[mtg.rescheduleHistory.length - 1].newDate} {mtg.rescheduleHistory[mtg.rescheduleHistory.length - 1].newTime} · {mtg.rescheduleHistory[mtg.rescheduleHistory.length - 1].reason}</div>}
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, borderTop: '1px solid #eee5eb', paddingTop: 15 }}>
                {mtg.onlineMeetingLink && !isClosed && <><a href={mtg.onlineMeetingLink} target="_blank" rel="noreferrer" style={{ textDecoration: 'none', background: '#2563eb', color: '#fff', padding: '10px 13px', borderRadius: 9, fontWeight: 800, fontSize: 12 }}>Join meeting ↗</a><button type="button" onClick={() => handleCopyLink(mtg._id, mtg.onlineMeetingLink)} style={{ background: '#fff', border: '1px solid #ddd', color: '#3e103e', padding: '9px 12px', borderRadius: 9, fontWeight: 750, cursor: 'pointer' }}>{copiedId === mtg._id ? 'Copied!' : 'Copy link'}</button></>}
                {!isClosed && <a href={buildGoogleCalendarUrl(mtg)} target="_blank" rel="noreferrer" style={{ textDecoration: 'none', background: '#fff', border: '1px solid #ddd', color: '#334155', padding: '9px 12px', borderRadius: 9, fontWeight: 750, fontSize: 12 }}>Add to calendar</a>}
                {['Scheduled', 'Requested', 'Rescheduled'].includes(mtg.status) && <button type="button" onClick={() => { void onRespondMeeting(mtg._id, { action: 'confirm', actorName: customer?.name || 'Client Stakeholder' }); closeDetails(); }} style={{ background: '#059669', border: 0, color: '#fff', padding: '10px 12px', borderRadius: 9, fontWeight: 800, cursor: 'pointer' }}>Confirm attendance</button>}
                {!isClosed && <><button type="button" onClick={() => { setNewDate(mtg.date ? new Date(mtg.date).toISOString().split('T')[0] : date); setNewStart('15:00'); setRescheduleReason(''); setRescheduleMtg(mtg); closeDetails(); }} style={{ background: '#fffbeb', border: '1px solid #fde68a', color: '#92400e', padding: '9px 12px', borderRadius: 9, fontWeight: 800, cursor: 'pointer' }}>Reschedule</button><button type="button" onClick={() => { setMomSummary(''); setMomMtg(mtg); closeDetails(); }} style={{ background: '#faf3f7', border: '1px solid #dfc9d6', color: '#803160', padding: '9px 12px', borderRadius: 9, fontWeight: 800, cursor: 'pointer' }}>Complete & log MoM</button><button type="button" onClick={() => { setCancelReason(''); setCancelMtg(mtg); closeDetails(); }} style={{ background: '#fff1f2', border: '1px solid #fecdd3', color: '#e11d48', padding: '9px 12px', borderRadius: 9, fontWeight: 800, cursor: 'pointer' }}>Cancel meeting</button></>}
              </div>
            </div>
          </section>
        </div>;
      })()}

      {/* MODAL 1: Schedule Sync / Meeting */}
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
            onSubmit={handleScheduleSubmit}
            style={{
              backgroundColor: '#FFFFFF',
              borderRadius: '20px',
              width: '100%',
              maxWidth: '680px',
              maxHeight: '90vh',
              overflowY: 'auto',
              boxShadow: '0 24px 60px rgba(0, 0, 0, 0.25)',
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
                <h3 style={{ margin: 0, fontSize: '17px', fontWeight: 900 }}>Schedule Sprint Sync / Executive Call</h3>
                <p style={{ margin: '3px 0 0', fontSize: '12px', color: 'rgba(255,255,255,0.82)' }}>
                  Book a live video review linked directly to your project & structured call agenda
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

            <div style={{ padding: '22px 24px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
              <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: '12px' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '12px', fontWeight: 800, color: '#334155', marginBottom: '5px' }}>
                    Meeting Title *
                  </label>
                  <input
                    type="text"
                    required
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="e.g. Sprint 2 Architecture & API Walkthrough"
                    style={{ width: '100%', padding: '10px 12px', borderRadius: '10px', border: '1px solid #CBD5E1', boxSizing: 'border-box' }}
                  />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '12px', fontWeight: 800, color: '#334155', marginBottom: '5px' }}>
                    Meeting Type
                  </label>
                  <select
                    value={meetingType}
                    onChange={(e) => setMeetingType(e.target.value)}
                    style={{ width: '100%', padding: '10px 12px', borderRadius: '10px', border: '1px solid #CBD5E1', backgroundColor: '#FFFFFF' }}
                  >
                    <option value="Sprint Review">Sprint Review</option>
                    <option value="Architecture Sync">Architecture Sync</option>
                    <option value="Kickoff Call">Kickoff Call</option>
                    <option value="UAT Demo">UAT Demo</option>
                    <option value="Executive Business Review">Executive Business Review</option>
                    <option value="Support Escalation">Support Escalation</option>
                  </select>
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '12px', fontWeight: 800, color: '#334155', marginBottom: '5px' }}>
                    Related Project Context
                  </label>
                  <select
                    value={selectedProjectId}
                    onChange={(e) => setSelectedProjectId(e.target.value)}
                    style={{ width: '100%', padding: '10px 12px', borderRadius: '10px', border: '1px solid #CBD5E1', backgroundColor: '#FFFFFF' }}
                  >
                    <option value="">General Account Sync (No Specific Project)</option>
                    {projects.map((p) => (
                      <option key={p._id} value={p._id}>
                        {p.projectId ? `[${p.projectId}] ` : ''}
                        {p.title}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '12px', fontWeight: 800, color: '#334155', marginBottom: '5px' }}>
                    Host / Lead Contact
                  </label>
                  <input
                    type="text"
                    value={hostName}
                    onChange={(e) => setHostName(e.target.value)}
                    style={{ width: '100%', padding: '10px 12px', borderRadius: '10px', border: '1px solid #CBD5E1', boxSizing: 'border-box' }}
                  />
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr 1fr', gap: '10px' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '11.5px', fontWeight: 800, color: '#334155', marginBottom: '5px' }}>
                    Date *
                  </label>
                  <input
                    type="date"
                    required
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    style={{ width: '100%', padding: '9px 10px', borderRadius: '10px', border: '1px solid #CBD5E1', boxSizing: 'border-box' }}
                  />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '11.5px', fontWeight: 800, color: '#334155', marginBottom: '5px' }}>
                    Start Time *
                  </label>
                  <input
                    type="time"
                    required
                    value={startTime24}
                    onChange={(e) => setStartTime24(e.target.value)}
                    style={{ width: '100%', padding: '9px 10px', borderRadius: '10px', border: '1px solid #CBD5E1', boxSizing: 'border-box' }}
                  />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '11.5px', fontWeight: 800, color: '#334155', marginBottom: '5px' }}>
                    Duration
                  </label>
                  <select
                    value={durationMins}
                    onChange={(e) => setDurationMins(Number(e.target.value))}
                    style={{ width: '100%', padding: '9px 10px', borderRadius: '10px', border: '1px solid #CBD5E1', backgroundColor: '#FFFFFF' }}
                  >
                    <option value={30}>30 mins</option>
                    <option value={45}>45 mins</option>
                    <option value={60}>60 mins</option>
                  </select>
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '11.5px', fontWeight: 800, color: '#334155', marginBottom: '5px' }}>
                    Platform
                  </label>
                  <select
                    value={platform}
                    onChange={(e) => setPlatform(e.target.value)}
                    style={{ width: '100%', padding: '9px 10px', borderRadius: '10px', border: '1px solid #CBD5E1', backgroundColor: '#FFFFFF' }}
                  >
                    <option value="Google Meet">Google Meet</option>
                    <option value="Zoom">Zoom</option>
                    <option value="Microsoft Teams">Microsoft Teams</option>
                    <option value="Phone Call">Phone Call</option>
                    <option value="In-Person Office">In-Person Office</option>
                  </select>
                </div>
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '12px', fontWeight: 800, color: '#334155', marginBottom: '5px' }}>
                  Custom Meeting Link (Leave blank to auto-generate {platform} room URL)
                </label>
                <input
                  type="url"
                  value={customLink}
                  onChange={(e) => setCustomLink(e.target.value)}
                  placeholder="https://meet.google.com/..."
                  style={{ width: '100%', padding: '10px 12px', borderRadius: '10px', border: '1px solid #CBD5E1', boxSizing: 'border-box' }}
                />
              </div>

              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                  <label style={{ fontSize: '12px', fontWeight: 800, color: '#334155' }}>Call Agenda Topics</label>
                  <button
                    type="button"
                    onClick={() => setAgendaRows((p) => [...p, { topic: '', owner: 'All', durationMins: 15 }])}
                    style={{
                      backgroundColor: '#FAF3F7',
                      color: '#803160',
                      border: '1px solid #DFC9D6',
                      padding: '4px 10px',
                      borderRadius: '8px',
                      fontSize: '11.5px',
                      fontWeight: 800,
                      cursor: 'pointer',
                    }}
                  >
                    + Add Agenda Item
                  </button>
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  {agendaRows.map((ag, idx) => (
                    <div key={`ag_in_${idx}`} style={{ display: 'grid', gridTemplateColumns: '3fr 1fr auto', gap: '8px' }}>
                      <input
                        type="text"
                        value={ag.topic}
                        onChange={(e) =>
                          setAgendaRows((prev) => prev.map((r, i) => (i === idx ? { ...r, topic: e.target.value } : r)))
                        }
                        placeholder="Discussion point"
                        style={{ padding: '8px 10px', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '12.5px' }}
                      />
                      <input
                        type="number"
                        min={5}
                        value={ag.durationMins}
                        onChange={(e) =>
                          setAgendaRows((prev) =>
                            prev.map((r, i) => (i === idx ? { ...r, durationMins: Number(e.target.value) } : r))
                          )
                        }
                        style={{ padding: '8px 10px', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '12.5px' }}
                      />
                      {agendaRows.length > 1 && (
                        <button
                          type="button"
                          onClick={() => setAgendaRows((prev) => prev.filter((_, i) => i !== idx))}
                          style={{
                            backgroundColor: '#FFF1F2',
                            color: '#E11D48',
                            border: '1px solid #FECDD3',
                            padding: '6px 10px',
                            borderRadius: '8px',
                            fontWeight: 800,
                            cursor: 'pointer',
                          }}
                        >
                          ✕
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '12px', fontWeight: 800, color: '#334155', marginBottom: '5px' }}>
                  Discussion Brief / Pre-Read Notes
                </label>
                <textarea
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Share goals, staging links, or questions before the call..."
                  style={{ width: '100%', padding: '10px 12px', borderRadius: '10px', border: '1px solid #CBD5E1', boxSizing: 'border-box' }}
                />
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
                <button
                  type="button"
                  onClick={() => setCreateOpen(false)}
                  style={{ backgroundColor: '#F1F5F9', color: '#475569', border: 'none', padding: '10px 16px', borderRadius: '10px', fontWeight: 700, cursor: 'pointer' }}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  style={{ backgroundColor: '#803160', color: '#FFFFFF', border: 'none', padding: '10px 20px', borderRadius: '10px', fontWeight: 900, cursor: 'pointer' }}
                >
                  {submitting ? 'Scheduling...' : 'Confirm & Schedule Call'}
                </button>
              </div>
            </div>
          </form>
        </div>
      )}

      {/* MODAL 2: Reschedule */}
      {rescheduleMtg && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(14, 24, 40, 0.6)',
            zIndex: 1200,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '18px',
          }}
        >
          <form
            onSubmit={handleConfirmReschedule}
            style={{ backgroundColor: '#FFFFFF', borderRadius: '20px', width: '100%', maxWidth: '460px', overflow: 'hidden' }}
          >
            <div style={{ background: 'linear-gradient(135deg, #B45309 0%, #D97706 100%)', color: '#FFFFFF', padding: '18px 22px' }}>
              <h3 style={{ margin: 0, fontSize: '17px', fontWeight: 900 }}>Reschedule Meeting Slot</h3>
              <p style={{ margin: '4px 0 0', fontSize: '12px', color: 'rgba(255,255,255,0.88)' }}>
                {rescheduleMtg.meetingId} • {rescheduleMtg.title}
              </p>
            </div>
            <div style={{ padding: '20px 22px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '12px', fontWeight: 800, color: '#334155', marginBottom: '5px' }}>
                    New Date *
                  </label>
                  <input
                    type="date"
                    required
                    value={newDate}
                    onChange={(e) => setNewDate(e.target.value)}
                    style={{ width: '100%', padding: '9px 10px', borderRadius: '10px', border: '1px solid #CBD5E1', boxSizing: 'border-box' }}
                  />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '12px', fontWeight: 800, color: '#334155', marginBottom: '5px' }}>
                    New Time *
                  </label>
                  <input
                    type="time"
                    required
                    value={newStart}
                    onChange={(e) => setNewStart(e.target.value)}
                    style={{ width: '100%', padding: '9px 10px', borderRadius: '10px', border: '1px solid #CBD5E1', boxSizing: 'border-box' }}
                  />
                </div>
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '12px', fontWeight: 800, color: '#334155', marginBottom: '5px' }}>
                  Reason for Rescheduling
                </label>
                <textarea
                  rows={2}
                  value={rescheduleReason}
                  onChange={(e) => setRescheduleReason(e.target.value)}
                  placeholder="Share preferred availability window..."
                  style={{ width: '100%', padding: '10px 12px', borderRadius: '10px', border: '1px solid #CBD5E1', boxSizing: 'border-box' }}
                />
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
                <button type="button" onClick={() => setRescheduleMtg(null)} style={{ backgroundColor: '#F1F5F9', border: 'none', padding: '10px 16px', borderRadius: '10px', fontWeight: 700, cursor: 'pointer' }}>
                  Cancel
                </button>
                <button type="submit" disabled={submitting} style={{ backgroundColor: '#D97706', color: '#FFFFFF', border: 'none', padding: '10px 18px', borderRadius: '10px', fontWeight: 800, cursor: 'pointer' }}>
                  {submitting ? 'Updating...' : 'Save New Time'}
                </button>
              </div>
            </div>
          </form>
        </div>
      )}

      {/* MODAL 3: Complete & Log MoM */}
      {momMtg && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(14, 24, 40, 0.6)',
            zIndex: 1200,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '18px',
          }}
        >
          <form
            onSubmit={handleConfirmComplete}
            style={{ backgroundColor: '#FFFFFF', borderRadius: '20px', width: '100%', maxWidth: '560px', overflow: 'hidden' }}
          >
            <div style={{ background: 'linear-gradient(135deg, #065F46 0%, #16A36A 100%)', color: '#FFFFFF', padding: '18px 22px' }}>
              <h3 style={{ margin: 0, fontSize: '17px', fontWeight: 900 }}>Complete Call & Log Minutes of Meeting (MoM)</h3>
              <p style={{ margin: '4px 0 0', fontSize: '12px', color: 'rgba(255,255,255,0.88)' }}>
                {momMtg.meetingId} • Record key decisions & post-call follow-up action items
              </p>
            </div>
            <div style={{ padding: '20px 22px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <div>
                <label style={{ display: 'block', fontSize: '12px', fontWeight: 800, color: '#334155', marginBottom: '5px' }}>
                  Minutes of Meeting (MoM) Summary *
                </label>
                <textarea
                  rows={3}
                  required
                  value={momSummary}
                  onChange={(e) => setMomSummary(e.target.value)}
                  placeholder="Summarize topics discussed, client feedback, and architecture decisions..."
                  style={{ width: '100%', padding: '10px 12px', borderRadius: '10px', border: '1px solid #CBD5E1', boxSizing: 'border-box' }}
                />
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '12px', fontWeight: 800, color: '#334155', marginBottom: '5px' }}>
                  Call Outcome
                </label>
                <input
                  type="text"
                  value={momOutcome}
                  onChange={(e) => setMomOutcome(e.target.value)}
                  style={{ width: '100%', padding: '10px 12px', borderRadius: '10px', border: '1px solid #CBD5E1', boxSizing: 'border-box' }}
                />
              </div>
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                  <label style={{ fontSize: '12px', fontWeight: 800, color: '#334155' }}>Action Items</label>
                  <button
                    type="button"
                    onClick={() =>
                      setMomActionItems((p) => [...p, { task: '', owner: customer?.name || 'Client', dueDate: '', completed: false }])
                    }
                    style={{ backgroundColor: '#ECFDF5', color: '#059669', border: '1px solid #A7F3D0', padding: '4px 10px', borderRadius: '8px', fontSize: '11px', fontWeight: 800, cursor: 'pointer' }}
                  >
                    + Add Task
                  </button>
                </div>
                {momActionItems.map((it, idx) => (
                  <div key={`mom_act_${idx}`} style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: '8px', marginBottom: '6px' }}>
                    <input
                      type="text"
                      value={it.task}
                      onChange={(e) =>
                        setMomActionItems((prev) => prev.map((r, i) => (i === idx ? { ...r, task: e.target.value } : r)))
                      }
                      placeholder="Follow-up task"
                      style={{ padding: '8px 10px', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '12.5px' }}
                    />
                    <input
                      type="text"
                      value={it.owner}
                      onChange={(e) =>
                        setMomActionItems((prev) => prev.map((r, i) => (i === idx ? { ...r, owner: e.target.value } : r)))
                      }
                      placeholder="Owner"
                      style={{ padding: '8px 10px', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '12.5px' }}
                    />
                  </div>
                ))}
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
                <button type="button" onClick={() => setMomMtg(null)} style={{ backgroundColor: '#F1F5F9', border: 'none', padding: '10px 16px', borderRadius: '10px', fontWeight: 700, cursor: 'pointer' }}>
                  Cancel
                </button>
                <button type="submit" disabled={submitting} style={{ backgroundColor: '#16A36A', color: '#FFFFFF', border: 'none', padding: '10px 18px', borderRadius: '10px', fontWeight: 800, cursor: 'pointer' }}>
                  {submitting ? 'Saving...' : 'Mark Completed & Save MoM'}
                </button>
              </div>
            </div>
          </form>
        </div>
      )}

      {/* MODAL 4: Cancel */}
      {cancelMtg && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(14, 24, 40, 0.6)',
            zIndex: 1200,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '18px',
          }}
        >
          <form
            onSubmit={handleConfirmCancel}
            style={{ backgroundColor: '#FFFFFF', borderRadius: '20px', width: '100%', maxWidth: '440px', overflow: 'hidden' }}
          >
            <div style={{ background: 'linear-gradient(135deg, #881337 0%, #E11D48 100%)', color: '#FFFFFF', padding: '18px 22px' }}>
              <h3 style={{ margin: 0, fontSize: '17px', fontWeight: 900 }}>Cancel Scheduled Meeting</h3>
              <p style={{ margin: '4px 0 0', fontSize: '12px', color: 'rgba(255,255,255,0.88)' }}>{cancelMtg.meetingId}</p>
            </div>
            <div style={{ padding: '20px 22px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <textarea
                rows={3}
                value={cancelReason}
                onChange={(e) => setCancelReason(e.target.value)}
                placeholder="Reason for cancellation (optional)..."
                style={{ width: '100%', padding: '10px 12px', borderRadius: '10px', border: '1px solid #CBD5E1', boxSizing: 'border-box' }}
              />
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
                <button type="button" onClick={() => setCancelMtg(null)} style={{ backgroundColor: '#F1F5F9', border: 'none', padding: '10px 16px', borderRadius: '10px', fontWeight: 700, cursor: 'pointer' }}>
                  Keep Call
                </button>
                <button type="submit" disabled={submitting} style={{ backgroundColor: '#E11D48', color: '#FFFFFF', border: 'none', padding: '10px 18px', borderRadius: '10px', fontWeight: 800, cursor: 'pointer' }}>
                  {submitting ? 'Cancelling...' : 'Confirm Cancel'}
                </button>
              </div>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
