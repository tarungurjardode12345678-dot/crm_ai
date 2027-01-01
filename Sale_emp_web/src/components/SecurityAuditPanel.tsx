import React, { useMemo, useState } from 'react';
import { Activity, CalendarClock, CheckCircle2, ChevronDown, Download, FileSearch, Filter, RefreshCw, Search, ShieldAlert, UserRound, X } from 'lucide-react';
import './SecurityAuditPanel.css';

type EventRecord = {
  _id?: string;
  actorName?: string;
  actorRole?: string;
  action?: string;
  type?: string;
  module?: string;
  target?: string;
  targetId?: string;
  leadId?: string;
  customerName?: string;
  companyName?: string;
  details?: string;
  description?: string;
  reason?: string;
  result?: string;
  previousValue?: unknown;
  newValue?: unknown;
  createdAt?: string;
  source?: string;
};

type Props = {
  logs: EventRecord[];
  users: any[];
  leads?: any[];
  adminActivity?: EventRecord[];
  lastSyncedAt?: Date | null;
  onRefresh?: () => void;
  onOpenLead?: (leadId: string) => void;
};

const validDate = (value?: string) => {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
};
const eventCategory = (event: EventRecord) => {
  const text = `${event.type || ''} ${event.action || ''} ${event.module || ''}`.toLowerCase();
  if (/assign|reassign/.test(text)) return 'Assignments';
  if (/lead|follow.?up|call|whatsapp|email|meeting|quotation|convert|status/.test(text)) return 'Lead activity';
  if (/login|session|security|password|permission|role|access/.test(text)) return 'Access & security';
  if (/team|admin|manager|employee|setting|config|organization/.test(text)) return 'Team & settings';
  return 'Other activity';
};
const timeLabel = (value?: string) => {
  const date = validDate(value);
  return date ? date.toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' }) : 'Time not recorded';
};
const jsonLabel = (value: unknown) => typeof value === 'string' ? value : value == null ? '' : JSON.stringify(value);

const SecurityAuditPanel: React.FC<Props> = ({ logs = [], users = [], leads = [], adminActivity = [], lastSyncedAt, onRefresh, onOpenLead }) => {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('All activity');
  const [userFilter, setUserFilter] = useState('All users');
  const [period, setPeriod] = useState('30 days');
  const [sort, setSort] = useState('Newest first');
  const [pageSize, setPageSize] = useState(10);
  const [page, setPage] = useState(1);
  const [expanded, setExpanded] = useState<string | null>(null);
  const [showFilters, setShowFilters] = useState(false);

  const events = useMemo<EventRecord[]>(() => {
    const leadEvents = leads.flatMap((lead) => {
      const common = { leadId: lead.leadId, customerName: lead.customerName, companyName: lead.companyName };
      const timeline = (lead.timeline || []).map((item: any) => ({
        _id: item._id ? String(item._id) : undefined,
        actorName: item.actorName || 'System', action: item.title || item.type || 'Lead activity',
        type: item.type, module: 'Lead management', target: `${lead.leadId || 'Lead'}${lead.customerName ? ` · ${lead.customerName}` : ''}`,
        targetId: lead.leadId, leadId: lead.leadId, customerName: lead.customerName, companyName: lead.companyName,
        details: item.description || '', createdAt: item.createdAt, source: 'Lead timeline',
      }));
      const assignmentEvents = (lead.assignmentHistory || []).map((item: any) => ({
        _id: item._id ? String(item._id) : undefined,
        actorName: item.assignedBy || 'System', actorRole: item.assignedByRole,
        action: `Assignment updated: ${item.fromManager || item.fromEmployee || item.fromAdmin || 'Unassigned'} → ${item.toManager || item.toEmployee || item.toAdmin || 'Unassigned'}`,
        type: 'Assignment', module: 'Lead assignment', target: `${lead.leadId || 'Lead'}${lead.customerName ? ` · ${lead.customerName}` : ''}`,
        targetId: lead.leadId, ...common, details: item.note || '', createdAt: item.timestamp, source: 'Assignment history',
      }));
      return [...timeline, ...assignmentEvents];
    });
    const settingEvents = logs.map((event) => ({ ...event, module: event.module || 'Company settings', source: event.source || 'Company audit log' }));
    const adminEvents = adminActivity.map((event) => ({
      ...event, action: event.action || 'Administrative activity', target: event.target || (event as any).targetLabel,
      details: event.details ? (typeof event.details === 'string' ? event.details : JSON.stringify(event.details)) : event.reason,
      module: event.module || (event as any).targetType || 'Administration', source: event.source || 'Administrative audit log',
    }));
    const seen = new Set<string>();
    return [...leadEvents, ...settingEvents, ...adminEvents].filter((event) => {
      const date = validDate(event.createdAt)?.getTime() || '';
      const key = event._id || `${event.source}|${event.action}|${event.target}|${date}|${event.actorName}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    }).sort((a, b) => (validDate(b.createdAt)?.getTime() || 0) - (validDate(a.createdAt)?.getTime() || 0));
  }, [logs, leads, adminActivity]);

  const now = new Date();
  const todayStart = new Date(now); todayStart.setHours(0, 0, 0, 0);
  const todayCount = events.filter((event) => { const date = validDate(event.createdAt); return !!date && date >= todayStart; }).length;
  const assignmentsCount = events.filter((event) => eventCategory(event) === 'Assignments').length;
  const importantCount = events.filter((event) => /delete|remove|suspend|reject|permission|role|security|failed/i.test(`${event.action} ${event.type}`)).length;
  const userNames = Array.from(new Set([...events.map((event) => event.actorName), ...users.map((user) => user?.name)].filter((name): name is string => !!name))).sort((a, b) => a.localeCompare(b));
  const filtered = useMemo(() => {
    const cutoff = period === '24 hours' ? now.getTime() - 86_400_000 : period === '7 days' ? now.getTime() - 7 * 86_400_000 : period === '30 days' ? now.getTime() - 30 * 86_400_000 : null;
    const list = events.filter((event) => {
      const date = validDate(event.createdAt);
      const text = `${event._id || ''} ${event.actorName || ''} ${event.actorRole || ''} ${event.action || ''} ${event.module || ''} ${event.target || ''} ${event.details || ''}`.toLowerCase();
      return (!query || text.includes(query.trim().toLowerCase())) && (category === 'All activity' || eventCategory(event) === category) && (userFilter === 'All users' || event.actorName === userFilter) && (cutoff === null || (date && date.getTime() >= cutoff));
    });
    if (sort === 'Oldest first') list.reverse();
    if (sort === 'Most important') list.sort((a, b) => Number(/delete|remove|suspend|reject|permission|role|security|failed/i.test(`${b.action} ${b.type}`)) - Number(/delete|remove|suspend|reject|permission|role|security|failed/i.test(`${a.action} ${a.type}`)) || (validDate(b.createdAt)?.getTime() || 0) - (validDate(a.createdAt)?.getTime() || 0));
    else if (sort === 'Newest first') list.sort((a, b) => (validDate(b.createdAt)?.getTime() || 0) - (validDate(a.createdAt)?.getTime() || 0));
    return list;
  }, [events, query, category, userFilter, period, sort]);
  const pageCount = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, pageCount);
  const visible = filtered.slice((safePage - 1) * pageSize, safePage * pageSize);

  const exportCsv = () => {
    const headers = ['Activity ID', 'User', 'Role', 'Category', 'Module', 'Action', 'Affected record', 'Details', 'Date and time', 'Source'];
    const rows = filtered.map((event) => [event._id || '', event.actorName || '', event.actorRole || '', eventCategory(event), event.module || '', event.action || '', event.target || '', event.details || '', event.createdAt || '', event.source || '']);
    const csv = [headers, ...rows].map((row) => row.map((cell) => `"${String(cell ?? '').replace(/"/g, '""')}"`).join(',')).join('\r\n');
    const url = URL.createObjectURL(new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8' }));
    const link = document.createElement('a'); link.href = url; link.download = 'company-activity.csv'; link.click(); URL.revokeObjectURL(url);
  };

  const resetFilters = () => { setQuery(''); setCategory('All activity'); setUserFilter('All users'); setPeriod('30 days'); setSort('Newest first'); setPage(1); };
  const summary = [
    { label: 'Recorded activity', value: events.length, note: 'Events returned by the owner API', tone: 'purple', icon: <Activity size={18} /> },
    { label: 'Today', value: todayCount, note: 'Recorded since local midnight', tone: 'blue', icon: <CalendarClock size={18} /> },
    { label: 'Assignment changes', value: assignmentsCount, note: 'From saved lead assignment history', tone: 'green', icon: <CheckCircle2 size={18} /> },
    { label: 'Important actions', value: importantCount, note: 'Recorded access and account changes', tone: 'amber', icon: <ShieldAlert size={18} /> },
  ];

  return <section className="owner-activity-page">

    <div className="owner-activity-summary">{summary.map((item) => { const toneMap: Record<string, { bg: string; bd: string; fg: string }> = { purple: { bg: '#EEF2FF', bd: '#C7D2FE', fg: '#3730A3' }, blue: { bg: '#F0F9FF', bd: '#BAE6FD', fg: '#075985' }, green: { bg: '#ECFDF5', bd: '#A7F3D0', fg: '#065F46' }, amber: { bg: '#FFFBEB', bd: '#FDE68A', fg: '#92400E' } }; const t = toneMap[item.tone] || toneMap.purple; return <article className={`owner-activity-stat ${item.tone}`} key={item.label} style={{ background: t.bg, border: `1px solid ${t.bd}`, borderTop: `1px solid ${t.bd}` }}><span className="owner-activity-stat-icon" style={{ color: t.fg }}>{item.icon}</span><div><span style={{ color: t.fg }}>{item.label}</span><strong style={{ color: t.fg }}>{item.value}</strong><small>{item.note}</small></div></article>; })}</div>

    <section className="owner-activity-panel">
      <div className="owner-activity-panel-head"><div><h3><FileSearch size={18} /> Activity history</h3><p>Search and filter events saved for this company.</p></div><button type="button" className="owner-activity-button" onClick={exportCsv} disabled={!filtered.length}><Download size={15} /> Export CSV</button></div>
      <div className="owner-activity-tabs" role="group" aria-label="Activity categories">
        {['All activity', 'Lead activity', 'Assignments', 'Team & settings', 'Access & security'].map((item) => <button type="button" key={item} className={category === item ? 'active' : ''} onClick={() => { setCategory(item); setPage(1); }}>{item}</button>)}
      </div>
      <div className="owner-activity-filterbar">
        <label className="owner-activity-search"><Search size={16} /><input value={query} onChange={(event) => { setQuery(event.target.value); setPage(1); }} placeholder="Search user, action, module, or record" aria-label="Search activity" /></label>
        <button type="button" className={`owner-activity-button ${showFilters ? 'selected' : ''}`} onClick={() => setShowFilters((value) => !value)}><Filter size={15} /> Filters <ChevronDown size={14} /></button>
        <button type="button" className="owner-activity-button" onClick={resetFilters}><X size={15} /> Clear</button>
        <button type="button" className="owner-activity-button owner-activity-export-mobile" onClick={exportCsv} disabled={!filtered.length}><Download size={15} /> Export</button>
      </div>
      {showFilters && <div className="owner-activity-extra-filters">
        <label>User<select value={userFilter} onChange={(event) => { setUserFilter(event.target.value); setPage(1); }}><option>All users</option>{userNames.map((name) => <option key={name}>{name}</option>)}</select></label>
        <label>Date range<select value={period} onChange={(event) => { setPeriod(event.target.value); setPage(1); }}><option>24 hours</option><option>7 days</option><option>30 days</option><option>All time</option></select></label>
        <label>Sort by<select value={sort} onChange={(event) => { setSort(event.target.value); setPage(1); }}><option>Newest first</option><option>Oldest first</option><option>Most important</option></select></label>
      </div>}

      <div className="owner-activity-list-head"><span>{filtered.length} {filtered.length === 1 ? 'event' : 'events'}</span><label>Show <select value={pageSize} onChange={(event) => { setPageSize(Number(event.target.value)); setPage(1); }}><option value={10}>10</option><option value={25}>25</option><option value={50}>50</option></select></label></div>
      {visible.length ? <div className="owner-activity-list">{visible.map((event, index) => {
        const key = event._id || `${event.source}-${event.action}-${event.createdAt}-${index}`;
        const expandedEvent = expanded === key;
        const leadId = event.leadId || (event.source === 'Lead timeline' || event.source === 'Assignment history' ? event.targetId : undefined);
        return <article className="owner-activity-event" key={key}>
          <span className={`owner-activity-event-mark ${eventCategory(event) === 'Assignments' ? 'assignment' : importantCount && /delete|remove|suspend|reject|permission|role/i.test(event.action || '') ? 'important' : ''}`}><Activity size={15} /></span>
          <div className="owner-activity-event-main"><div className="owner-activity-event-title"><strong>{event.action || 'Recorded activity'}</strong><span className="owner-activity-category">{eventCategory(event)}</span></div><div className="owner-activity-event-meta"><span><UserRound size={13} />{event.actorName || 'System'}{event.actorRole ? ` · ${event.actorRole}` : ''}</span><span>{event.module || 'Company activity'}</span></div>{event.target && <div className="owner-activity-target">Affected record: <strong>{event.target}</strong></div>}{event.details && <p className="owner-activity-description">{event.details}</p>}
            {expandedEvent && <div className="owner-activity-details"><div><span>Activity ID</span><strong>{event._id || 'Not recorded'}</strong></div><div><span>Module</span><strong>{event.module || 'Not recorded'}</strong></div><div><span>Result</span><strong>{event.result || 'Not recorded by source'}</strong></div><div><span>Recorded by</span><strong>{event.source || 'Owner API'}</strong></div>{event.reason && <div><span>Reason</span><strong>{event.reason}</strong></div>}{event.previousValue !== undefined && <div><span>Previous value</span><strong>{jsonLabel(event.previousValue) || 'Not recorded'}</strong></div>}{event.newValue !== undefined && <div><span>New value</span><strong>{jsonLabel(event.newValue) || 'Not recorded'}</strong></div>}</div>}
          </div>
          <time>{timeLabel(event.createdAt)}</time>
          <div className="owner-activity-event-actions"><button type="button" className="owner-activity-button" style={{ background: '#E0F2FE', border: '1px solid #7DD3FC', color: '#0369A1', fontWeight: 700 }} onClick={() => setExpanded(expandedEvent ? null : key)}>{expandedEvent ? 'Hide details' : 'Details'}</button>{leadId && onOpenLead && <button type="button" className="owner-activity-button owner-activity-open" style={{ background: '#EDE9FE', border: '1px solid #C4B5FD', color: '#5B21B6', fontWeight: 700 }} onClick={() => onOpenLead(leadId)}>Open lead</button>}</div>
        </article>;
      })}</div> : <div className="owner-activity-empty"><span><Activity size={22} /></span><strong>{events.length ? 'No activity matches these filters' : 'No activity has been recorded yet'}</strong><p>{events.length ? 'Change the search or filters to see other recorded events.' : 'This page shows events returned by your company owner API. It does not create sample activity.'}</p></div>}
      <footer className="owner-activity-pagination"><span>Showing {filtered.length ? (safePage - 1) * pageSize + 1 : 0}–{Math.min(safePage * pageSize, filtered.length)} of {filtered.length}</span><div><button type="button" disabled={safePage <= 1} onClick={() => setPage((value) => Math.max(1, value - 1))}>Previous</button><span>Page {safePage} of {pageCount}</span><button type="button" disabled={safePage >= pageCount} onClick={() => setPage((value) => Math.min(pageCount, value + 1))}>Next</button></div></footer>
    </section>
    <p className="owner-activity-source-note">Data is read from the authenticated, company-scoped owner dashboard API. Login/session history and security alerts appear only when those records are provided by the backend.</p>
  </section>;
};

export default SecurityAuditPanel;
