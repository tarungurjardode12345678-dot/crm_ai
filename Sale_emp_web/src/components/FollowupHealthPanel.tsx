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
    <section style={{ ...cardStyle, overflowX: 'auto' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12, flexWrap: 'wrap', gap: 8 }}>
        <div>
          <h3 style={{ margin: 0, color: '#1E1B4B', fontSize: 15, fontWeight: 900 }}>Team Follow-ups & Tasks ({filtered.length})</h3>
          <p style={{ margin: '2px 0 0', color: '#64748B', fontSize: 11.5 }}>All follow-ups and tasks across teams under your administration</p>
        </div>
        <button onClick={exportRows} type="button" style={{ display: 'inline-flex', alignItems: 'center', gap: 6, padding: '7px 12px', border: '1px solid #CBD5E1', borderRadius: 8, color: '#1E293B', background: '#F8FAFC', fontWeight: 700, fontSize: 12, cursor: 'pointer' }}><Download size={14} />Export CSV</button>
      </div>
      {filtered.length === 0 ? (
        <div style={{ padding: 28, borderRadius: 12, border: '1px dashed #CBD5E1', background: '#F8FAFC', textAlign: 'center', color: '#64748B', fontSize: 13, fontWeight: 700 }}>
          No follow-ups or tasks match the selected filters.
        </div>
      ) : (
        <>
        <table className="admin-desktop-only" style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12.5 }}>
          <thead>
            <tr style={{ background: '#F8FAFC', borderBottom: '2px solid #E2E8F0', textAlign: 'left', color: '#475569' }}>
              <th style={{ padding: '10px' }}>Customer / Task</th>
              <th style={{ padding: '10px' }}>Type</th>
              <th style={{ padding: '10px' }}>Employee</th>
              <th style={{ padding: '10px' }}>Manager / Team</th>
              <th style={{ padding: '10px' }}>Due Date</th>
              <th style={{ padding: '10px' }}>Status</th>
              <th style={{ padding: '10px' }}>Details</th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((row: any, idx: number) => {
              const st = row._computedStatus;
              const badge = st === 'Overdue' ? { bg: '#FEE2E2', fg: '#B91C1C' } : st === 'Completed' ? { bg: '#DCFCE7', fg: '#166534' } : st === 'Rescheduled' ? { bg: '#FEF3C7', fg: '#B45309' } : { bg: '#EEF2FF', fg: '#4338CA' };
              return (
                <tr key={row._id || idx} style={{ borderBottom: '1px solid #F1F5F9' }}>
                  <td style={{ padding: '10px' }}>
                    <div style={{ fontWeight: 800, color: '#0F172A' }}>{row._title}</div>
                    <div style={{ fontSize: 11, color: '#64748B' }}>{row._reference} • {row._channel}</div>
                  </td>
                  <td style={{ padding: '10px', fontWeight: 700, color: '#334155' }}>{row._kind}</td>
                  <td style={{ padding: '10px', fontWeight: 700, color: '#0F172A' }}>{row._employeeName}</td>
                  <td style={{ padding: '10px', color: '#475569', fontWeight: 600 }}>{row._managerName}</td>
                  <td style={{ padding: '10px', color: '#334155', whiteSpace: 'nowrap' }}>{row._dateParsed ? row._dateParsed.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : '—'}</td>
                  <td style={{ padding: '10px' }}>
                    <span style={{ padding: '3px 9px', borderRadius: 99, fontSize: 11, fontWeight: 800, background: badge.bg, color: badge.fg }}>{st}</span>
                  </td>
                  <td style={{ padding: '10px', color: '#64748B', maxWidth: 220, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={row._details}>{row._details || '—'}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
        <div className="admin-mobile-only">
          {filtered.map((row: any, idx: number) => {
            const st = row._computedStatus;
            const badge = st === 'Overdue' ? { bg: '#FEE2E2', fg: '#B91C1C' } : st === 'Completed' ? { bg: '#DCFCE7', fg: '#166534' } : st === 'Rescheduled' ? { bg: '#FEF3C7', fg: '#B45309' } : { bg: '#EEF2FF', fg: '#4338CA' };
            return (
              <div key={`mob-${row._id || idx}`} style={{ padding: 12, borderRadius: 12, border: '1px solid #E2E8F0', background: '#F8FAFC', display: 'grid', gap: 6 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                  <strong style={{ fontSize: 13, color: '#0F172A' }}>{row._title}</strong>
                  <span style={{ padding: '2px 8px', borderRadius: 99, fontSize: 10.5, fontWeight: 800, background: badge.bg, color: badge.fg }}>{st}</span>
                </div>
                <div style={{ fontSize: 11, color: '#64748B' }}>{row._reference} • {row._channel} • {row._kind}</div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11.5, color: '#334155', fontWeight: 700 }}>
                  <span>{row._employeeName} ({row._managerName})</span>
                  <span>{row._dateParsed ? row._dateParsed.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' }) : '—'}</span>
                </div>
                {row._details && <div style={{ fontSize: 11, color: '#64748B' }}>{row._details}</div>}
              </div>
            );
          })}
        </div>
        </>
      )}
    </section>
    <div style={{ color: '#64748B', fontSize: 10 }}>This view reads live records for the signed-in company. Employee and manager filters use each employee’s reporting manager profile.</div>
  </div>;
};

export default FollowupHealthPanel;
