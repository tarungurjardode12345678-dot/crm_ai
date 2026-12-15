import React, { useMemo, useState } from 'react';
import { CalendarDays, CheckCircle2, Clock3, Download, Search, Users } from 'lucide-react';

type Props = { followUps?: any[]; tasks?: any[]; leads?: any[]; staff?: any[]; lastSyncedAt?: Date | null };
const idOf = (value: any) => String(value?._id || value || '');
const nameOf = (value: any, fallback = 'Unassigned') => value?.name || value?.employeeName || fallback;
const dateValue = (value: any) => { const date = value ? new Date(value) : null; return date && !Number.isNaN(date.getTime()) ? date : null; };
const dayKey = (date: Date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;

export const FollowupHealthPanel: React.FC<Props> = ({ followUps = [], tasks = [], leads = [], staff = [], lastSyncedAt }) => {
  const [period, setPeriod] = useState('past-30');
  const [employee, setEmployee] = useState('all');
  const [manager, setManager] = useState('all');
  const [status, setStatus] = useState('all');
  const [kind, setKind] = useState('all');
  const [search, setSearch] = useState('');
  const now = new Date();

  const records = useMemo(() => {
    const normalized = [
      ...followUps.map((item: any) => ({ ...item, _kind: 'Follow-up', _employee: item.employee, _date: item.followUpDate, _title: item.customerName || item.lead?.customerName || 'Customer follow-up', _reference: item.followUpId || item.leadCode || '—', _channel: item.followUpType || 'Follow-up', _details: item.note || item.completionDetails?.summary || '' })),
      ...tasks.map((item: any) => ({ ...item, _kind: 'Task', _employee: item.assignedTo, _date: item.dueDate, _title: item.title || 'Team task', _reference: item.taskId || '—', _channel: item.taskType || 'Task', _details: item.description || item.completionNotes || '', _status: item.status })),
    ];
    const existingLeadIds = new Set(normalized.map((item: any) => idOf(item.lead)).filter(Boolean));
    for (const lead of leads) {
      const due = dateValue(lead.nextFollowUpAt);
      if (due && !existingLeadIds.has(idOf(lead))) normalized.push({ _id: `lead-reminder-${lead._id}`, _kind: 'Lead reminder', _employee: lead.assignedTo, _date: due, _title: lead.customerName || lead.companyName || 'Lead reminder', _reference: lead.leadId || '—', _channel: 'Sales lead reminder', _details: lead.lifecycleStage || '', _status: 'Upcoming', lead: lead._id });
    }
    return normalized.map((item: any) => {
      const due = dateValue(item._date);
      const originalStatus = String(item._status || item.status || 'Upcoming');
      const completed = /completed|cancelled/i.test(originalStatus);
      const computedStatus = completed || /missed|cancelled/i.test(originalStatus) ? originalStatus : due && due < now ? 'Overdue' : originalStatus === 'Rescheduled' ? 'Rescheduled' : 'Upcoming';
      const assigned = item._employee;
      const assignedId = idOf(assigned);
      const employeeRecord = staff.find((person: any) => idOf(person) === assignedId);
      const employeeName = nameOf(assigned, item.employeeName || employeeRecord?.name || 'Unassigned');
      const managerName = employeeRecord?.reportingManagerName || assigned?.reportingManagerName || 'Unassigned';
      return { ...item, _dateParsed: due, _computedStatus: computedStatus, _employeeId: assignedId, _employeeName: employeeName, _managerName: managerName };
    });
  }, [followUps, tasks, leads, staff]);

  const filtered = useMemo(() => records.filter((item: any) => {
    const date = item._dateParsed;
    const todayStart = new Date(now); todayStart.setHours(0, 0, 0, 0);
    const todayEnd = new Date(now); todayEnd.setHours(23, 59, 59, 999);
    const start = new Date(todayStart); const end = new Date(todayEnd);
    if (period.startsWith('past-')) start.setDate(start.getDate() - Number(period.slice(5)) + 1);
    if (period.startsWith('next-')) end.setDate(end.getDate() + Number(period.slice(5)));
    const inRange = period === 'all' || (date && date >= start && date <= end);
    const employeeMatch = employee === 'all' || item._employeeId === employee;
    const managerMatch = manager === 'all' || item._managerName === manager;
    const statusMatch = status === 'all' || item._computedStatus.toLowerCase() === status;
    const kindMatch = kind === 'all' || item._kind === kind;
    const text = `${item._title} ${item._reference} ${item._employeeName} ${item._managerName} ${item._channel} ${item._details}`.toLowerCase();
    return inRange && employeeMatch && managerMatch && statusMatch && kindMatch && (!search || text.includes(search.toLowerCase()));
  }).sort((a: any, b: any) => (b._dateParsed?.getTime() || 0) - (a._dateParsed?.getTime() || 0)), [records, period, employee, manager, status, kind, search]);

  const kpis = [
    { label: 'Total follow-ups & tasks', value: filtered.length, color: '#4F46E5', bg: '#EEF2FF', icon: <CalendarDays size={17} /> },
    { label: 'Overdue', value: filtered.filter((r: any) => r._computedStatus === 'Overdue').length, color: '#E11D48', bg: '#FFF1F2', icon: <Clock3 size={17} /> },
    { label: 'Completed', value: filtered.filter((r: any) => r._computedStatus === 'Completed').length, color: '#059669', bg: '#ECFDF5', icon: <CheckCircle2 size={17} /> },
    { label: 'Sales employees', value: new Set(filtered.map((r: any) => r._employeeId).filter(Boolean)).size, color: '#0284C7', bg: '#F0F9FF', icon: <Users size={17} /> },
  ];
  const trend = Array.from({ length: 14 }, (_, index) => { const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - 13 + index); const key = dayKey(d); return { key, label: d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }), count: filtered.filter((item: any) => item._dateParsed && dayKey(item._dateParsed) === key).length }; });
  const maxTrend = Math.max(1, ...trend.map((item) => item.count));
  const people = [...new Set(filtered.map((r: any) => r._employeeName))].map((person) => ({ name: person, count: filtered.filter((r: any) => r._employeeName === person).length })).sort((a, b) => b.count - a.count).slice(0, 8);
  const maxPerson = Math.max(1, ...people.map((person) => person.count));
  const teams = [...new Set(filtered.map((r: any) => r._managerName))].map((name) => ({ name, count: filtered.filter((r: any) => r._managerName === name).length })).sort((a, b) => b.count - a.count).slice(0, 8);
  const maxTeam = Math.max(1, ...teams.map((team) => team.count));
  const managers = [...new Set(records.map((r: any) => r._managerName).filter((value: string) => value && value !== 'Unassigned'))].sort();
  const employees = staff.filter((person: any) => ['Sales Executive', 'Sales Employee', 'Sales Manager'].includes(person.role));
  const exportRows = () => {
    const cols = ['Type', 'Reference', 'Customer / Task', 'Channel', 'Employee', 'Manager / Team', 'Due date', 'Status', 'Details'];
    const values = filtered.map((row: any) => [row._kind, row._reference, row._title, row._channel, row._employeeName, row._managerName, row._dateParsed?.toISOString() || '', row._computedStatus, row._details]);
    const csv = [cols, ...values].map((line) => line.map((value) => `"${String(value ?? '').replace(/"/g, '""')}"`).join(',')).join('\r\n');
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' })); const anchor = document.createElement('a'); anchor.href = url; anchor.download = 'company-followups.csv'; anchor.click(); URL.revokeObjectURL(url);
  };
  const selectStyle: React.CSSProperties = { padding: '10px 11px', minWidth: '135px', border: '1px solid #D8DDF0', borderRadius: 10, color: '#25304A', background: '#FFF', fontWeight: 700, fontSize: 12 };
  const cardStyle: React.CSSProperties = { padding: 17, border: '1px solid #E2E8F0', borderRadius: 16, background: 'linear-gradient(145deg,#FFFFFF,#FAFBFF)', boxShadow: '0 8px 23px rgba(30,41,59,.055)' };

  return <div style={{ display: 'grid', gap: 15 }}>
    <section style={{ padding: '19px 20px', borderRadius: 18, color: '#FFF', background: 'linear-gradient(115deg,#312E81,#4F46E5 58%,#7C3AED)', boxShadow: '0 14px 28px #4338CA2B' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}><div><div style={{ color: '#C7D2FE', fontSize: 10, fontWeight: 900, letterSpacing: '.12em' }}>TEAM EXECUTION · LIVE CRM DATA</div><h2 style={{ margin: '5px 0', fontSize: 22, fontWeight: 900 }}>Follow-up & Task Health</h2><div style={{ color: '#E0E7FF', fontSize: 12 }}>All employee customer follow-ups and assigned tasks across this company.</div></div><button onClick={exportRows} type="button" style={{ display: 'inline-flex', alignItems: 'center', gap: 7, padding: '10px 13px', border: '1px solid #FFFFFF66', borderRadius: 10, color: '#FFF', background: '#FFFFFF18', fontWeight: 800, cursor: 'pointer' }}><Download size={15} />Export filtered CSV</button></div>
    </section>
    <section style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(190px,1fr))', gap: 11 }}>{kpis.map((item) => <article key={item.label} style={{ padding: 15, border: `1px solid ${item.color}30`, borderTop: `3px solid ${item.color}`, borderRadius: 14, background: `linear-gradient(145deg,#FFF,${item.bg})` }}><div style={{ display: 'flex', justifyContent: 'space-between', color: item.color }}><span style={{ color: '#64748B', fontSize: 10, fontWeight: 900, textTransform: 'uppercase' }}>{item.label}</span>{item.icon}</div><strong style={{ display: 'block', marginTop: 7, color: item.color, fontSize: 25 }}>{item.value}</strong></article>)}</section>
    <section style={{ ...cardStyle, display: 'flex', gap: 9, flexWrap: 'wrap', alignItems: 'center' }}>
      <label style={{ display: 'grid', gap: 4, color: '#64748B', fontSize: 10, fontWeight: 900 }}>PERIOD<select value={period} onChange={(e) => setPeriod(e.target.value)} style={selectStyle}><option value="1">Today</option><option value="past-7">Last 7 days</option><option value="past-30">Last 30 days</option><option value="past-90">Last 90 days</option><option value="next-7">Next 7 days</option><option value="next-30">Next 30 days</option><option value="all">All time</option></select></label>
      <label style={{ display: 'grid', gap: 4, color: '#64748B', fontSize: 10, fontWeight: 900 }}>EMPLOYEE<select value={employee} onChange={(e) => setEmployee(e.target.value)} style={selectStyle}><option value="all">All employees</option>{employees.map((person: any) => <option key={idOf(person)} value={idOf(person)}>{person.name} · {person.role}</option>)}</select></label>
      <label style={{ display: 'grid', gap: 4, color: '#64748B', fontSize: 10, fontWeight: 900 }}>MANAGER / TEAM<select value={manager} onChange={(e) => setManager(e.target.value)} style={selectStyle}><option value="all">All teams</option>{managers.map((name) => <option key={name} value={name}>{name}</option>)}</select></label>
      <label style={{ display: 'grid', gap: 4, color: '#64748B', fontSize: 10, fontWeight: 900 }}>STATUS<select value={status} onChange={(e) => setStatus(e.target.value)} style={selectStyle}><option value="all">All statuses</option><option value="upcoming">Upcoming</option><option value="overdue">Overdue</option><option value="completed">Completed</option><option value="missed">Missed</option><option value="rescheduled">Rescheduled</option><option value="cancelled">Cancelled</option></select></label>
      <label style={{ display: 'grid', gap: 4, color: '#64748B', fontSize: 10, fontWeight: 900 }}>RECORD TYPE<select value={kind} onChange={(e) => setKind(e.target.value)} style={selectStyle}><option value="all">All types</option><option>Follow-up</option><option>Task</option><option>Lead reminder</option></select></label>
      <div style={{ display: 'flex', alignItems: 'center', gap: 7, padding: '10px 11px', marginTop: 14, border: '1px solid #D8DDF0', borderRadius: 10, background: '#FFF', flex: '1 1 180px' }}><Search size={14} color="#64748B" /><input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search customer, employee, reference..." style={{ width: '100%', minWidth: 90, border: 0, outline: 0, fontSize: 12 }} /></div>
      <button onClick={() => { setPeriod('past-30'); setEmployee('all'); setManager('all'); setStatus('all'); setKind('all'); setSearch(''); }} type="button" style={{ marginTop: 14, padding: '10px 12px', border: '1px solid #C7D2FE', borderRadius: 10, color: '#4338CA', background: '#EEF2FF', fontWeight: 800, cursor: 'pointer' }}>Reset filters</button>
    </section>
    <section style={{ display: 'grid', gridTemplateColumns: 'minmax(0,1.5fr) minmax(250px,1fr)', gap: 14 }}>
      <article style={cardStyle}><h3 style={{ margin: 0, color: '#1E1B4B', fontSize: 15 }}>Follow-up workload trend</h3><p style={{ margin: '4px 0 12px', color: '#64748B', fontSize: 11 }}>Scheduled / due volume by day · recent 14 days · current filters</p><svg viewBox="0 0 640 220" role="img" aria-label="Follow-up volume over the last 14 days" style={{ display: 'block', width: '100%' }}>{[40,90,140,190].map((y) => <line key={y} x1="34" x2="625" y1={y} y2={y} stroke="#E8ECF6" strokeDasharray="4 5" />)}{trend.map((item, index) => { const x = 43 + index * 44; const height = item.count / maxTrend * 135; return <g key={item.key}><rect x={x} y={184 - height} width="24" height={height} rx="6" fill={index > 9 ? '#7C3AED' : '#4F46E5'} opacity=".88"><title>{`${item.label}: ${item.count} records`}</title></rect>{index % 2 === 0 && <text x={x - 3} y="207" fill="#64748B" fontSize="9">{item.label}</text>}</g>; })}</svg></article>
      <article style={cardStyle}><h3 style={{ margin: 0, color: '#1E1B4B', fontSize: 15 }}>Employee workload</h3><p style={{ margin: '4px 0 12px', color: '#64748B', fontSize: 11 }}>Follow-ups and tasks by assignee</p>{people.length ? people.map((person, index) => <div key={person.name} style={{ display: 'grid', gridTemplateColumns: 'minmax(70px,1fr) 2fr auto', gap: 8, alignItems: 'center', margin: '11px 0' }}><span title={person.name} style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', color: '#334155', fontSize: 11, fontWeight: 800 }}>{person.name}</span><div style={{ height: 9, borderRadius: 9, background: '#F1F5F9' }}><div style={{ width: `${person.count / maxPerson * 100}%`, height: '100%', borderRadius: 9, background: ['#4F46E5','#0284C7','#7C3AED','#D97706'][index % 4] }} /></div><b style={{ color: '#312E81', fontSize: 11 }}>{person.count}</b></div>) : <div style={{ padding: 22, color: '#64748B', textAlign: 'center', fontSize: 12 }}>No records match these filters.</div>}</article>
    </section>
    <section style={{ ...cardStyle }}><h3 style={{ margin: 0, color: '#1E1B4B', fontSize: 15 }}>Follow-ups by manager team</h3><p style={{ margin: '4px 0 12px', color: '#64748B', fontSize: 11 }}>Team totals are assigned using each employee’s reporting manager</p>{teams.length ? <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(220px,1fr))', gap: 10 }}>{teams.map((team, index) => { const color = ['#0D9488', '#4F46E5', '#D97706', '#7C3AED'][index % 4]; return <div key={team.name} style={{ padding: 12, border: `1px solid ${color}30`, borderRadius: 12, background: `linear-gradient(145deg,#FFF,${color}0B)` }}><div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, color: '#334155', fontSize: 11, fontWeight: 800 }}><span>{team.name}</span><b style={{ color }}>{team.count}</b></div><div style={{ height: 8, marginTop: 9, borderRadius: 9, background: '#F1F5F9' }}><div style={{ width: `${team.count / maxTeam * 100}%`, height: '100%', borderRadius: 9, background: `linear-gradient(90deg,${color},${color}AA)` }} /></div></div>; })}</div> : <div style={{ color: '#64748B', fontSize: 12 }}>No manager team workload in this filtered period.</div>}</section>
    <section style={{ ...cardStyle, padding: 0, overflow: 'hidden' }}><div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap', padding: '15px 17px', borderBottom: '1px solid #E2E8F0', background: 'linear-gradient(90deg,#EEF2FF,#F5F3FF)' }}><div><h3 style={{ margin: 0, color: '#1E1B4B', fontSize: 15 }}>Company follow-up register</h3><p style={{ margin: '4px 0 0', color: '#64748B', fontSize: 11 }}>{filtered.length} of {records.length} records · newest scheduled first</p></div><span style={{ color: '#64748B', fontSize: 10, alignSelf: 'center' }}>Synced {lastSyncedAt ? lastSyncedAt.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }) : 'when dashboard loaded'}</span></div><div style={{ overflowX: 'auto' }}><table style={{ width: '100%', minWidth: 920, borderCollapse: 'collapse', fontSize: 12 }}><thead><tr>{['Type / reference','Customer or task','Channel','Sales employee','Manager / team','Due','Status'].map((label) => <th key={label} style={{ padding: '11px 13px', textAlign: 'left', color: '#4338CA', background: '#F8FAFF', fontSize: 10, textTransform: 'uppercase' }}>{label}</th>)}</tr></thead><tbody>{filtered.map((row: any) => { const colors: Record<string,string> = { Overdue: '#E11D48', Completed: '#059669', Upcoming: '#0284C7', Rescheduled: '#7C3AED', Missed: '#D97706', Cancelled: '#64748B' }; const color = colors[row._computedStatus] || '#0284C7'; return <tr key={`${row._kind}-${row._id}`} style={{ borderTop: '1px solid #EEF2F7' }}><td style={{ padding: '12px 13px' }}><b style={{ color: '#312E81' }}>{row._kind}</b><div style={{ marginTop: 3, color: '#64748B', fontSize: 10 }}>{row._reference}</div></td><td style={{ padding: '12px 13px', color: '#1E293B', fontWeight: 800 }}>{row._title}<div style={{ marginTop: 3, color: '#64748B', fontSize: 10 }}>{row._details || '—'}</div></td><td style={{ padding: '12px 13px', color: '#475569' }}>{row._channel}</td><td style={{ padding: '12px 13px', color: '#1E293B', fontWeight: 700 }}>{row._employeeName}</td><td style={{ padding: '12px 13px', color: '#475569' }}>{row._managerName}</td><td style={{ padding: '12px 13px', color: '#475569' }}>{row._dateParsed ? row._dateParsed.toLocaleString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '—'}</td><td style={{ padding: '12px 13px' }}><span style={{ padding: '5px 8px', borderRadius: 99, color, background: `${color}14`, fontWeight: 900, fontSize: 10 }}>{row._computedStatus}</span></td></tr>; })}{!filtered.length && <tr><td colSpan={7} style={{ padding: 35, textAlign: 'center', color: '#64748B' }}>{records.length ? 'No follow-ups match the selected filters.' : 'No follow-ups or tasks have been recorded for this company yet. New employee records will appear here after Sync.'}</td></tr>}</tbody></table></div></section>
    <div style={{ color: '#64748B', fontSize: 10 }}>This view reads live records for the signed-in company. Employee and manager filters use each employee’s reporting manager profile.</div>
  </div>;
};

export default FollowupHealthPanel;
