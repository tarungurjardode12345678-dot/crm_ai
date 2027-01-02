import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  BarChart3,
  Briefcase,
  Mic,
  MicOff,
  Send,
  Sparkles,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Crown,
  FileCheck2,
  LayoutDashboard,
  LogOut,
  Menu,
  PhoneCall,
  RefreshCw,
  Search,
  ShieldCheck,
  Target,
  UserCheck,
  Users,
  XCircle,
} from 'lucide-react';

interface SalesManagerPortalProps {
  apiBaseUrl: string;
  token: string;
  onLogout: () => void;
}

type ManagerTab =
  | 'overview'
  | 'analytics'
  | 'team'
  | 'leads'
  | 'pipeline'
  | 'customers'
  | 'approvals'
  | 'activities'
  | 'followups';

const fmtINR = (v: number) => `₹${Math.round(Number(v) || 0).toLocaleString('en-IN')}`;

export const SalesManagerPortal: React.FC<SalesManagerPortalProps> = ({
  apiBaseUrl,
  token,
  onLogout,
}) => {
  const onLogoutRef = useRef(onLogout);
  onLogoutRef.current = onLogout;
  const [tab, setTab] = useState<string>('overview');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [mgrAiMsgs, setMgrAiMsgs] = useState<Array<{ id: string; role: 'user' | 'ai'; text: string; time: string }>>([
    { id: 'welcome', role: 'ai', text: 'Hello Manager! Main aapka Sales Manager AI Assistant hoon. Aap mujhse apni team, leads, quotation approvals, ya targets ke baare mein pooch sakte hain.', time: 'Now' }
  ]);
  const [mgrAiInput, setMgrAiInput] = useState('');
  const [mgrAiBusy, setMgrAiBusy] = useState(false);
  const [mgrVoiceActive, setMgrVoiceActive] = useState(false);
  const askMgrAi = async (q: string) => {
    setMgrAiMsgs((p) => [...p, { id: String(Date.now()), role: 'user', text: q, time: new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }) }]);
    setMgrAiBusy(true);
    const ac = new AbortController();
    const timer = window.setTimeout(() => ac.abort(), 15000);
    try {
      const base = (import.meta as any).env?.VITE_API_URL || 'http://localhost:5000';
      const res = await fetch(`${base}/api/v1/crm/ai-chat`, {
        method: 'POST',
        signal: ac.signal,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: q, ticketTitle: 'Sales Manager AI Support', enquiriesCount: (data as any)?.team?.length ?? 0 })
      });
      const json = await res.json();
      const reply = json?.reply || json?.message || 'AI could not respond.';
      setMgrAiMsgs((p) => [...p, { id: String(Date.now() + 1), role: 'ai', text: reply, time: new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }) }]);
      return reply;
    } catch {
      setMgrAiMsgs((p) => [...p, { id: String(Date.now() + 1), role: 'ai', text: 'Connection timeout. Please try again.', time: new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }) }]);
      return '';
    } finally {
      window.clearTimeout(timer);
      setMgrAiBusy(false);
    }
  };
  const sendMgrAi = async (e: React.FormEvent) => {
    e.preventDefault();
    const q = mgrAiInput.trim();
    if (!q || mgrAiBusy) return;
    setMgrAiInput('');
    await askMgrAi(q);
  };
  const toggleMgrVoice = () => {
    const SR = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SR) return;
    if (mgrVoiceActive) { window.speechSynthesis?.cancel(); setMgrVoiceActive(false); return; }
    const rec = new SR();
    rec.lang = 'en-IN';
    rec.interimResults = true;
    setMgrVoiceActive(true);
    rec.onresult = async (ev: any) => {
      const res0 = ev.results?.[0];
      const spoken = res0?.[0]?.transcript || '';
      if (spoken) setMgrAiInput(spoken);
      if (!res0?.isFinal) return;
      setMgrVoiceActive(false);
      if (!spoken.trim()) return;
      setMgrAiInput('');
      const reply = await askMgrAi(spoken);
      if (reply && window.speechSynthesis) {
        const u = new SpeechSynthesisUtterance(String(reply).replace(/\*\*/g, ''));
        u.lang = 'en-IN';
        window.speechSynthesis.speak(u);
      }
    };
    rec.onerror = () => setMgrVoiceActive(false);
    rec.onend = () => setMgrVoiceActive(false);
    rec.start();
  };
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [banner, setBanner] = useState<string | null>(null);
  const [selectedLeadIds, setSelectedLeadIds] = useState<string[]>([]);
  const [assignEmpId, setAssignEmpId] = useState('');
  const [leadSearch, setLeadSearch] = useState('');
  const [leadFilter, setLeadFilter] = useState<'all' | 'unassigned' | 'high' | 'proposal' | 'negotiation'>('all');
  const [leadViewMode] = useState<'table' | 'cards'>('table');
  const [infoLead, setInfoLead] = useState<any>(null);
  const [expandedMgrCustomerId, setExpandedMgrCustomerId] = useState<string>('');
  const [expandedMgrDealId, setExpandedMgrDealId] = useState<string>('');
  const [dealPaymentInput, setDealPaymentInput] = useState<string>('');
  const [dealPaymentSavingId, setDealPaymentSavingId] = useState<string>('');
  const [dealValueEditId, setDealValueEditId] = useState<string>('');
  const [dealValueInput, setDealValueInput] = useState<string>('');
  const [dealValueSavingId, setDealValueSavingId] = useState<string>('');
  useEffect(() => { setInfoLead(null); setExpandedMgrCustomerId(''); setExpandedMgrDealId(''); setDealValueEditId(''); setDealPaymentInput(''); }, [tab]);
  const [assignModalLead, setAssignModalLead] = useState<any>(null);
  const [dealSearch, setDealSearch] = useState('');
  const [dealFilter, setDealFilter] = useState<'all' | 'Negotiation' | 'Proposal' | 'Qualification' | 'Closed Won'>('all');
  const [dealViewMode, setDealViewMode] = useState<'table' | 'cards'>('table');
  const [custSearch, setCustSearch] = useState('');
  const [custFilter, setCustFilter] = useState<'all' | 'High Value' | 'New' | 'GST Verified'>('all');
  const [custViewMode, setCustViewMode] = useState<'table' | 'cards'>('table');
  const [quoteSearch, setQuoteSearch] = useState('');
  const [quoteFilter, setQuoteFilter] = useState<'all' | 'Pending Approval' | 'Approved' | 'Rejected' | 'Draft'>('all');
  const [quoteViewMode, setQuoteViewMode] = useState<'table' | 'cards'>('table');
  const [teamSearch, _setTeamSearch] = useState('');
  const [activitiesViewMode, _setActivitiesViewMode] = useState<'table' | 'cards'>('table');
  const [teamMemberSearch, setTeamMemberSearch] = useState('');
  const [teamViewMode, setTeamViewMode] = useState<'table' | 'cards'>('table');
  const [teamFilter, setTeamFilter] = useState<'all' | 'Available' | 'Top Performers' | 'Pending Follow-ups'>('all');
  const [createEmpOpen, setCreateEmpOpen] = useState(false);
  const [empForm, setEmpForm] = useState({ name: '', email: '', password: '', mobile: '', designation: 'Senior Sales Executive', department: 'Enterprise Sales & Revenue', monthlySalesTarget: '500000' });
  const [tabSwitching, setTabSwitching] = useState(false);

  const handleTabChange = (nextTab: ManagerTab) => {
    setMobileNavOpen(false);
    if (nextTab === tab) return;
    setTabSwitching(true);
    setTab(nextTab);
    window.scrollTo({ top: 0, behavior: 'smooth' });
    window.setTimeout(() => setTabSwitching(false), 180);
  };
  const [targetModalEmp, setTargetModalEmp] = useState<any>(null);
  const [newTargetVal, setNewTargetVal] = useState('500000');
  const [selectedEmp, setSelectedEmp] = useState<any>(null);
  const [updatingEmployeeLeadId, setUpdatingEmployeeLeadId] = useState<string | null>(null);
  const [analyticsEmpId, setAnalyticsEmpId] = useState<string>('all');
  const [dateRange, setDateRange] = useState<'all' | 'today' | '7d' | '30d'>('all');
  const [collapsedGroups, setCollapsedGroups] = useState<Record<string, boolean>>({});
  const [menuSearch, setMenuSearch] = useState('');

  const mgrRequest = useCallback(
    async (path: string, method: 'GET' | 'POST' | 'PATCH' | 'DELETE' = 'GET', body?: any) => {
      const res = await fetch(`${apiBaseUrl}${path}`, {
        method,
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        ...(body ? { body: JSON.stringify(body) } : {}),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.success) {
        if (res.status === 401) {
          onLogoutRef.current();
          throw new Error('Your session expired. Please log in again.');
        }
        throw new Error(json.message || 'Manager API request failed');
      }
      return json;
    },
    [apiBaseUrl, token]
  );

  const loadManagerDashboard = useCallback(async () => {
    try {
      const res = await mgrRequest('/sales-manager/dashboard');
      setData(res.data);
    } catch (err: any) {
      setBanner(err.message || 'Unable to load Sales Manager workspace');
    } finally {
      setLoading(false);
    }
  }, [mgrRequest]);

  useEffect(() => {
    void loadManagerDashboard();
    const id = window.setInterval(() => void loadManagerDashboard(), 20000);
    return () => window.clearInterval(id);
  }, [loadManagerDashboard]);

  useEffect(() => {
    if (tabSwitching) return;
    const root = document.querySelector('.sales-manager-root');
    if (!root) return;

    root.querySelectorAll<HTMLTableElement>('table.sales-table').forEach((table) => {
      const headers = Array.from(table.querySelectorAll('thead tr:last-child th'))
        .map((header) => header.textContent?.trim() || 'Details');
      Array.from(table.tBodies).forEach((body) => {
        Array.from(body.rows).forEach((row) => {
          Array.from(row.cells).forEach((cell, index) => {
            if (cell.tagName === 'TD' && !cell.hasAttribute('colspan')) {
              cell.setAttribute('data-label', headers[index] || `Field ${index + 1}`);
            }
          });
        });
      });
    });
  });

  const notify = (msg: string) => {
    setBanner(msg);
    window.setTimeout(() => setBanner(null), 3200);
  };

  const handleAssignLeads = async () => {
    if (!assignEmpId || selectedLeadIds.length === 0) return;
    await mgrRequest('/sales-manager/leads/assign', 'POST', {
      leadIds: selectedLeadIds,
      employeeId: assignEmpId,
      reason: 'Manager team distribution',
    });
    setSelectedLeadIds([]);
    await loadManagerDashboard();
    notify('Leads assigned & team member notified.');
  };

  const handleReviewQuote = async (id: string, decision: 'approve' | 'reject') => {
    const reason = decision === 'reject' ? window.prompt('Enter rejection / revision reason:') || '' : '';
    if (decision === 'reject' && !reason.trim()) return;
    await mgrRequest(`/sales-manager/quotations/${id}/review`, 'POST', { decision, reason });
    await loadManagerDashboard();
    notify(`Quotation ${decision === 'approve' ? 'approved' : 'returned for revision'}.`);
  };

  const handleSaveTarget = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!targetModalEmp) return;
    await mgrRequest('/sales-manager/targets', 'POST', {
      employeeId: targetModalEmp._id,
      monthlySalesTarget: Number(newTargetVal) || 500000,
    });
    setTargetModalEmp(null);
    await loadManagerDashboard();
    notify('Employee monthly target updated.');
  };

  const handleUpdateEmployeeLeadStage = async (lead: any, lifecycleStage: string) => {
    let lostReason = '';
    if (lifecycleStage === 'Lost') {
      lostReason = window.prompt('Enter the reason for marking this lead as Lost:') || '';
      if (!lostReason.trim()) return;
    }
    setUpdatingEmployeeLeadId(String(lead._id));
    try {
      await mgrRequest(`/sales-manager/leads/${lead._id}/status`, 'PATCH', { lifecycleStage, lostReason });
      await loadManagerDashboard();
      notify(`Lead status updated to ${lifecycleStage}.`);
    } catch (err: any) {
      notify(err.message || 'Could not update lead status.');
    } finally {
      setUpdatingEmployeeLeadId(null);
    }
  };

  if (loading) {
    return (
      <div style={{ minHeight: '100vh', display: 'flex', background: '#F8FAFC' }}>
        <style>{`@keyframes mgrShimmer { 0% { background-position: -600px 0; } 100% { background-position: 600px 0; } } .mgr-skel { background: linear-gradient(90deg, #E2E8F0 25%, #F1F5F9 50%, #E2E8F0 75%); background-size: 1200px 100%; animation: mgrShimmer 1.4s infinite linear; border-radius: 12px; }`}</style>
        <div style={{ width: '250px', background: '#FFFFFF', borderRight: '1px solid #E2E8F0', padding: '20px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
          <div className="mgr-skel" style={{ height: '48px' }} />
          <div className="mgr-skel" style={{ height: '36px' }} />
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <div key={i} className="mgr-skel" style={{ height: '32px', opacity: 0.85 }} />
          ))}
        </div>
        <div style={{ flex: 1, display: 'flex', flexDirection: 'column' }}>
          <div style={{ height: '64px', background: '#0F172A', padding: '0 24px', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <div className="mgr-skel" style={{ width: '220px', height: '24px', opacity: 0.25 }} />
            <div className="mgr-skel" style={{ width: '140px', height: '28px', opacity: 0.25 }} />
          </div>
          <div style={{ padding: '24px', display: 'flex', flexDirection: 'column', gap: '18px' }}>
            <div className="mgr-skel" style={{ height: '100px' }} />
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '14px' }}>
              {[1, 2, 3, 4].map((i) => (
                <div key={i} className="mgr-skel" style={{ height: '92px' }} />
              ))}
            </div>
            <div className="mgr-skel" style={{ height: '260px' }} />
          </div>
        </div>
      </div>
    );
  }

  if (!data) {
    return (
      <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '12px', background: '#F8FAFC', padding: '24px', textAlign: 'center' }}>
        <div style={{ fontSize: '18px', fontWeight: 900, color: '#1E3A8A' }}>Unable to Load Sales Manager Dashboard</div>
        <div style={{ fontSize: '13px', color: '#475569', maxWidth: '460px' }}>
          {banner || 'Make sure the backend server is restarted and you are signed in with a Sales Manager account.'}
        </div>
        <div style={{ display: 'flex', gap: '10px' }}>
          <button type="button" onClick={() => { setLoading(true); void loadManagerDashboard(); }} className="sales-btn-primary">
            Retry
          </button>
          <button type="button" onClick={onLogout} className="sales-btn-danger">
            Sign Out
          </button>
        </div>
      </div>
    );
  }

  const { manager, kpis, teamMembers = [], leads = [], deals = [], customers = [], quotations = [], followUps = [], calls = [] } = data;
  const pendingQuotes = quotations.filter((q: any) => q.status === 'Pending Approval');
  const sortedTeamMembers = [...teamMembers].sort((a: any, b: any) => (a.stats?.assignedLeads || 0) - (b.stats?.assignedLeads || 0));
  const assignTeamOptions = sortedTeamMembers.map((m: any, idx: number) => {
    const initials = (m.name || 'E').split(' ').map((w: string) => w[0]).slice(0, 2).join('').toUpperCase();
    const leadCnt = m.stats?.assignedLeads || 0;
    const avgLeads = sortedTeamMembers.length > 0 ? sortedTeamMembers.reduce((s, tm) => s + (tm.stats?.assignedLeads || 0), 0) / sortedTeamMembers.length : 0;
    const loadPct = Math.min(100, Math.round((leadCnt / Math.max(1, avgLeads)) * 100));
    const isAvailable = m.availabilityStatus === 'Available';
    return (
      <div
        key={m._id}
        style={{
          animation: `itemFadeIn 0.4s ease-out ${idx * 60}ms forwards`,
          opacity: 0,
          transform: 'translateY(10px)',
          display: 'flex',
          alignItems: 'center',
          gap: '12px',
          padding: '14px 16px',
          borderRadius: '16px',
          border: '1px solid #E2E8F0',
          background: '#FFFFFF',
          cursor: 'pointer',
          transition: 'all 0.2s ease',
        }}
        onMouseEnter={(e) => {
          e.currentTarget.style.borderColor = '#2563EB';
          e.currentTarget.style.background = '#EFF6FF';
          e.currentTarget.style.transform = 'translateY(-2px)';
          e.currentTarget.style.boxShadow = '0 8px 20px rgba(37, 99, 235, 0.08)';
        }}
        onMouseLeave={(e) => {
          e.currentTarget.style.borderColor = '#E2E8F0';
          e.currentTarget.style.background = '#FFFFFF';
          e.currentTarget.style.transform = 'translateY(0)';
          e.currentTarget.style.boxShadow = 'none';
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexShrink: 0 }}>
          <div style={{ width: '40px', height: '40px', borderRadius: '50%', background: 'linear-gradient(135deg, #1E3A8A, #2563EB)', color: '#FFFFFF', fontWeight: 900, fontSize: '13px', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, boxShadow: '0 4px 12px rgba(30, 58, 138, 0.25)' }}>
            {initials}
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
            <div style={{ fontWeight: 800, color: '#0F172A', fontSize: '15px' }}>{m.name}</div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '11.5px', color: '#64748B', fontWeight: 700 }}>
              <span>{m.employeeId}</span>
              <span style={{ padding: '1px 7px', borderRadius: '999px', background: isAvailable ? '#DCFCE7' : '#FEF3C7', color: isAvailable ? '#1E3A8A' : '#1E3A8A', fontWeight: 800 }}>
                {isAvailable ? 'Available' : 'Busy'}
              </span>
            </div>
          </div>
        </div>
        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '4px', minWidth: 0 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
            <div style={{ fontSize: '11px', fontWeight: 800, color: '#475569' }}>{leadCnt} {leadCnt === 1 ? 'lead' : 'leads'}</div>
            <div style={{ fontSize: '10px', fontWeight: 700, color: leadCnt === 0 ? '#1E3A8A' : leadCnt <= avgLeads ? '#1E3A8A' : '#1E3A8A' }}>
              {leadCnt === 0 ? 'Open' : leadCnt <= avgLeads ? 'Balanced' : 'Heavy Load'}
            </div>
          </div>
          <div style={{ height: '6px', background: '#F1F5F9', borderRadius: '999px', overflow: 'hidden', width: '100%' }}>
            <div style={{ width: `${Math.min(100, loadPct)}%`, height: '100%', background: leadCnt === 0 ? '#22c55e' : leadCnt <= avgLeads ? '#1E3A8A' : '#1E3A8A', borderRadius: '999px', transition: 'width 0.5s ease' }} />
          </div>
        </div>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            (async () => {
              try {
                await mgrRequest('/sales-manager/leads/assign', 'POST', {
                  leadIds: [assignModalLead._id],
                  employeeId: m._id,
                });
                setAssignModalLead(null);
                await loadManagerDashboard();
                notify(`Lead assigned to ${m.name}!`);
              } catch (err: any) {
                setBanner(err?.message || 'Failed to assign lead');
              }
            })();
          }}
          style={{ padding: '8px 16px', borderRadius: '10px', fontSize: '12.5px', fontWeight: 800, background: 'linear-gradient(135deg, #1E3A8A, #1E3A8A)', color: '#FFFFFF', border: 'none', cursor: 'pointer', boxShadow: '0 4px 12px rgba(5, 150, 105, 0.25)', transition: 'all 0.2s ease', flexShrink: 0 }}
          onMouseEnter={(e) => { e.currentTarget.style.transform = 'translateY(-1px)'; e.currentTarget.style.boxShadow = '0 6px 16px rgba(5, 150, 105, 0.35)'; }}
          onMouseLeave={(e) => { e.currentTarget.style.transform = 'translateY(0)'; e.currentTarget.style.boxShadow = '0 4px 12px rgba(5, 150, 105, 0.25)'; }}
        >
          Assign
        </button>
      </div>
    );
  });

  const navGroups: Array<{
    heading: string;
    items: Array<{ id: ManagerTab; label: string; icon: any; badge?: number }>;
  }> = [
      {
        heading: 'OVERVIEW',
        items: [
          { id: 'overview', label: 'Manager Dashboard', icon: LayoutDashboard },
          { id: 'analytics', label: 'Team Analytics & Growth', icon: BarChart3 },
          { id: 'ai-support', label: 'AI Support', icon: Sparkles },
        ],
      },
      {
        heading: 'SALES WORKSPACE',
        items: [
          { id: 'leads', label: 'Lead Distribution', icon: UserCheck, badge: kpis.unassignedLeads },
          { id: 'pipeline', label: 'Team Pipeline & Deals', icon: Briefcase, badge: deals.length },
          { id: 'customers', label: 'Team Customers', icon: ShieldCheck, badge: customers.length },
        ],
      },
      {
        heading: 'OPERATIONS & APPROVALS',
        items: [
          { id: 'approvals', label: 'Quotation Approvals', icon: FileCheck2, badge: pendingQuotes.length },
        ],
      },
      {
        heading: 'TEAM MANAGEMENT',
        items: [{ id: 'team', label: 'Team & Targets', icon: Users, badge: teamMembers.length }],
      },
      {
        heading: 'ACTIVITIES & COMMS',
        items: [
          { id: 'calls' as any, label: 'Team Calls', icon: PhoneCall, badge: calls.length },
          { id: 'followups' as any, label: 'Team Follow-ups', icon: Target, badge: kpis.overdueFollowUps },
        ],
      },
    ];

  return (
    <div className="sales-manager-root" style={{ height: '100vh', overflow: 'hidden', display: 'flex', backgroundColor: '#F4F7FB' }}>
      {mobileNavOpen && <button type="button" aria-label="Close navigation" className="sales-manager-sidebar-scrim" onClick={() => setMobileNavOpen(false)} />}
      {/* Executive Manager Sidebar (Soft Royal Indigo-Mist & Gold) */}
      <aside
        className={`sales-manager-sidebar${mobileNavOpen ? ' is-open' : ''}`}
        style={{
          width: '268px',
          background: 'linear-gradient(180deg, #EEF2FF 0%, #E0E7FF 55%, #F8FAFC 100%)',
          borderRight: '1px solid #C7D2FE',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          padding: '18px 14px',
          flexShrink: 0,
          position: 'sticky',
          top: 0,
          height: '100vh',
          overflowY: 'hidden',
          boxShadow: '4px 0 20px rgba(30, 58, 138, 0.06)',
        }}
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: '14px', overflowY: 'auto' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', padding: '4px 6px 12px', borderBottom: '1px solid #C7D2FE' }}>
            <div style={{ width: '42px', height: '42px', flexShrink: 0, borderRadius: '12px', background: '#FFFFFF', border: '1px solid #D7E2F1', color: '#D4AF37', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '3px', boxShadow: '0 4px 12px rgba(30, 58, 138, 0.12)', overflow: 'hidden' }}>
              {data?.tenant?.logo ? <img src={data.tenant.logo} alt={`${data.tenant.name || 'Company'} logo`} style={{ width: '100%', height: '100%', objectFit: 'contain', borderRadius: '9px' }} /> : <Crown size={19} />}
            </div>
            <div>
              <div style={{ fontSize: '14.5px', fontWeight: 900, color: '#0F172A' }}>Sales Manager</div>
              <div style={{ fontSize: '10.5px', fontWeight: 800, color: '#1E3A8A' }}>Executive Command</div>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', backgroundColor: '#FFFFFF', border: '1px solid #C7D2FE', borderRadius: '10px', padding: '7px 10px' }}>
            <Search size={13} color="#1E3A8A" />
            <input
              type="text"
              value={menuSearch}
              onChange={(e) => setMenuSearch(e.target.value)}
              placeholder="Jump to menu..."
              style={{ border: 'none', background: 'transparent', outline: 'none', color: '#0F172A', fontSize: '12px', width: '100%' }}
            />
          </div>

          <nav style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            {navGroups.map((grp) => {
              const visibleItems = menuSearch.trim()
                ? grp.items.filter((it) => it.label.toLowerCase().includes(menuSearch.trim().toLowerCase()))
                : grp.items;
              if (visibleItems.length === 0) return null;
              const isCollapsed = Boolean(collapsedGroups[grp.heading]) && !menuSearch.trim();
              return (
                <div key={grp.heading} style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                  <button
                    type="button"
                    onClick={() => setCollapsedGroups((prev) => ({ ...prev, [grp.heading]: !prev[grp.heading] }))}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      background: 'none',
                      border: 'none',
                      fontSize: '10px',
                      fontWeight: 900,
                      color: '#475569',
                      letterSpacing: '0.08em',
                      padding: '4px 10px',
                      cursor: 'pointer',
                    }}
                  >
                    <span>{grp.heading}</span>
                    {isCollapsed ? <ChevronRight size={13} /> : <ChevronDown size={13} />}
                  </button>
                  {!isCollapsed && visibleItems.map((item) => {
                    const Icon = item.icon;
                    const active = tab === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => handleTabChange(item.id)}
                        className="sales-nav-item"
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          padding: '9px 12px',
                          borderRadius: '11px',
                          border: active ? '1px solid #93C5FD' : '1px solid transparent',
                          background: active ? 'linear-gradient(135deg, #1E3A8A 0%, #2563EB 100%)' : 'transparent',
                          color: active ? '#FFFFFF' : '#1E293B',
                          fontSize: '12.5px',
                          fontWeight: active ? 900 : 700,
                          cursor: 'pointer',
                          transition: 'all 0.16s ease',
                          boxShadow: active ? '0 4px 12px rgba(30, 58, 138, 0.22)' : 'none',
                        }}
                      >
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '9px' }}>
                          <Icon size={15} color={active ? '#FDE68A' : '#1E3A8A'} />
                          {item.label}
                        </span>
                        {typeof item.badge === 'number' && item.badge > 0 && (
                          <span style={{ fontSize: '10.5px', fontWeight: 900, padding: '1px 7px', borderRadius: '999px', backgroundColor: active ? '#FDE68A' : '#FFFFFF', color: '#1E3A8A' }}>
                            {item.badge}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              );
            })}
          </nav>
        </div>

        <button type="button" onClick={onLogout} className="sales-btn-danger" style={{ width: '100%' }}>
          <LogOut size={14} /> Sign Out
        </button>
      </aside>

      {/* Main Content */}
      <div className="sales-manager-main" style={{ flex: 1, display: 'flex', flexDirection: 'column', minWidth: 0 }}>
        {/* Topbar */}
        <header className="sales-topbar sales-manager-topbar sales-manager-topbar-clean" style={{ background: 'linear-gradient(125deg, #0B132B 0%, #1C2541 55%, #1E3A8A 100%)' }}>
          <button type="button" className="sales-manager-menu-button" aria-label="Open navigation" aria-expanded={mobileNavOpen} onClick={() => setMobileNavOpen(true)}><Menu size={19} /></button>
          <div className="sales-manager-identity" style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <div>
              <div style={{ fontSize: '16px', fontWeight: 900, display: 'flex', alignItems: 'center', gap: '8px' }}>
                {data?.tenant?.logo && <img src={data.tenant.logo} alt="Company Logo" style={{ width: 32, height: 32, objectFit: 'cover', borderRadius: 8 }} />}
                {manager.name}
              </div>
              <div style={{ fontSize: '11px', opacity: 0.85 }}>{manager.designation} • {manager.department}</div>
            </div>
          </div>
          <div className="sales-gold-trim" />
        </header>

        <main className="sales-manager-content" style={{ padding: '20px 24px', display: 'flex', flexDirection: 'column', gap: '16px', overflowY: 'auto' }}>
          {banner && (
            <div className="sales-card-anim" style={{ backgroundColor: '#ECFDF5', border: '1px solid #A7F3D0', color: '#065F46', padding: '10px 16px', borderRadius: '12px', fontSize: '12.5px', fontWeight: 800 }}>
              {banner}
            </div>
          )}

          {/* TAB 1: OVERVIEW */}
          {tabSwitching ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              <style>{`@keyframes mgrTabShimmer { 0% { background-position: -600px 0; } 100% { background-position: 600px 0; } } .mgr-tab-skel { background: linear-gradient(90deg, #E2E8F0 25%, #F1F5F9 50%, #E2E8F0 75%); background-size: 1200px 100%; animation: mgrTabShimmer 1.2s infinite linear; border-radius: 14px; }`}</style>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '12px' }}>
                {[1, 2, 3, 4].map((i) => <div key={i} className="mgr-tab-skel" style={{ height: '86px' }} />)}
              </div>
              <div className="mgr-tab-skel" style={{ height: '300px' }} />
            </div>
          ) : (
            <>
              {tab === 'overview' && (
                <>
                  {/* 8 Clickable Executive KPI Cards */}
                  <div className="sales-hero-4 sales-stagger">
                    {[
                      { label: 'TEAM PIPELINE VALUE', val: fmtINR(kpis.totalPipelineValue), sub: `${kpis.totalDeals} total deals · ${kpis.wonDeals} won`, pill: 'Live Deals', accent: '#3730A3', bg: '#EEF2FF', border: '#C7D2FE', path: 'M2 18 L22 14 L42 12 L62 6 L82 3', to: 'pipeline' as const },
                      { label: 'MONTHLY REVENUE', val: fmtINR(kpis.monthlyRevenue), sub: `${kpis.targetAchievementPct}% of ${fmtINR(kpis.monthlyTeamTarget)}`, pill: `${kpis.targetAchievementPct}% Target`, accent: '#065F46', bg: '#ECFDF5', border: '#A7F3D0', path: 'M2 19 L20 15 L40 12 L60 7 L82 2', to: 'pipeline' as const },
                      { label: 'TEAM MEMBERS', val: kpis.totalTeamMembers, sub: `${kpis.activeEmployees} Available now`, pill: 'Active Team', accent: '#075985', bg: '#F0F9FF', border: '#BAE6FD', path: 'M2 16 L22 14 L42 12 L62 6 L82 3', to: 'team' as const },
                      { label: 'PENDING APPROVALS', val: kpis.pendingApprovals, sub: `${kpis.unassignedLeads} unassigned leads`, pill: 'Approvals', accent: '#92400E', bg: '#FFFBEB', border: '#FDE68A', path: 'M2 15 L22 13 L42 10 L62 8 L82 4', to: 'approvals' as const },
                      { label: 'ASSIGNED LEADS', val: kpis.totalAssignedLeads, sub: `${kpis.qualifiedLeads} qualified / negotiation`, pill: 'Live Leads', accent: '#3730A3', bg: '#EEF2FF', border: '#C7D2FE', path: 'M2 18 L22 14 L42 12 L62 6 L82 3', to: 'leads' as const },
                      { label: 'UNASSIGNED LEADS', val: kpis.unassignedLeads, sub: `${kpis.newLeadsToday} new today`, pill: 'Routing', accent: '#92400E', bg: '#FFFBEB', border: '#FDE68A', path: 'M2 12 L22 14 L42 10 L62 15 L82 7', to: 'leads' as const },
                      { label: 'OVERDUE FOLLOW-UPS', val: kpis.overdueFollowUps, sub: `${kpis.followUpsDueToday} due today`, pill: 'Follow-ups', accent: '#9F1239', bg: '#FFF1F2', border: '#FECDD3', path: 'M2 14 L22 16 L42 11 L62 13 L82 6', to: 'activities' as const },
                      { label: 'TEAM CUSTOMERS', val: customers.length, sub: 'Active & converted accounts', pill: 'Accounts', accent: '#065F46', bg: '#ECFDF5', border: '#A7F3D0', path: 'M2 19 L20 15 L40 12 L60 7 L82 2', to: 'customers' as const },
                    ].map((c) => (
                      <div
                        key={c.label}
                        onClick={() => setTab(c.to)}
                        className="sales-kpi-card sales-sheen-card"
                        style={{ cursor: 'pointer', background: `linear-gradient(135deg, ${c.bg} 0%, #FFFFFF 100%)`, border: `1px solid ${c.border}`, borderTop: `4px solid ${c.accent}`, borderRadius: '16px', padding: '14px 16px', display: 'flex', flexDirection: 'column', gap: '8px' }}
                      >
                        <div style={{ fontSize: '10.5px', fontWeight: 800, color: c.accent }}>{c.label}</div>
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
                          <div style={{ fontSize: '23px', fontWeight: 900, color: c.accent }}>{c.val}</div>
                          <svg width="78" height="22" viewBox="0 0 84 22" fill="none">
                            <path d={c.path} stroke={c.accent} strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
                          </svg>
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '6px' }}>
                          <span style={{ fontSize: '11px', color: '#64748B', fontWeight: 600 }}>{c.sub}</span>
                          <span style={{ padding: '2px 8px', borderRadius: '99px', border: `1px solid ${c.accent}55`, background: '#FFFFFF', color: c.accent, fontSize: '10px', fontWeight: 800, whiteSpace: 'nowrap' }}>{c.pill}</span>
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* 2-Column Visual Graphs Row */}
                  <div className="sales-grid-2" style={{ flexShrink: 0 }}>
                    <div className="sales-card sales-card-anim sales-sheen-card" style={{ padding: '18px 20px', borderTop: '4px solid #1E3A8A' }}>
                      <h3 style={{ margin: '0 0 12px', fontSize: '15px', fontWeight: 900, display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <BarChart3 size={16} color="#1E3A8A" /> Team Workload & Pipeline Graph
                      </h3>
                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(6, minmax(0, 1fr))', gap: '10px', alignItems: 'end', height: '165px', padding: '14px 10px 10px', backgroundColor: '#F8FAFC', borderRadius: '14px', border: '1px solid #E2E8F0' }}>
                        {[
                          { label: 'Leads', count: kpis.totalAssignedLeads, color: 'linear-gradient(180deg, #6366F1 0%, #4338CA 100%)' },
                          { label: 'Qualified', count: kpis.qualifiedLeads, color: 'linear-gradient(180deg, #8B5CF6 0%, #6D28D9 100%)' },
                          { label: 'Deals', count: kpis.totalDeals, color: 'linear-gradient(180deg, #0EA5E9 0%, #0369A1 100%)' },
                          { label: 'Won', count: kpis.wonDeals, color: 'linear-gradient(180deg, #10B981 0%, #047857 100%)' },
                          { label: 'Follow-ups', count: followUps.length, color: 'linear-gradient(180deg, #F59E0B 0%, #B45309 100%)' },
                          { label: 'Calls', count: calls.length, color: 'linear-gradient(180deg, #14B8A6 0%, #0F766E 100%)' },
                        ].map((b, i) => {
                          const maxVal = Math.max(1, kpis.totalAssignedLeads, followUps.length, calls.length, kpis.totalDeals);
                          const h = Math.max(14, Math.round((b.count / maxVal) * 100));
                          return (
                            <div key={b.label} className="sales-card-anim" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '5px', height: '100%', justifyContent: 'flex-end', animationDelay: `${i * 55}ms` }}>
                              <span style={{ fontSize: '11px', fontWeight: 900, color: '#0F172A' }}>{b.count}</span>
                              <div style={{ width: '100%', maxWidth: '34px', height: `${h}%`, background: b.color, borderRadius: '8px 8px 3px 3px' }} />
                              <span style={{ fontSize: '10px', fontWeight: 800, color: '#475569' }}>{b.label}</span>
                            </div>
                          );
                        })}
                      </div>
                    </div>

                    <div className="sales-card sales-card-anim sales-sheen-card" style={{ padding: '18px 20px', borderTop: '4px solid #1E3A8A' }}>
                      <h3 style={{ margin: '0 0 12px', fontSize: '15px', fontWeight: 900, display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <BarChart3 size={16} color="#1E3A8A" /> Lead Source Pie Chart
                      </h3>
                      {(() => {
                        const entries = Object.entries(
                          leads.reduce((acc: Record<string, number>, l: any) => {
                            const src = l.source || l.leadSource || 'CRM';
                            acc[src] = (acc[src] || 0) + 1;
                            return acc;
                          }, {})
                        ).slice(0, 5);
                        const total = Math.max(1, leads.length);
                        const palette = ['#1E3A8A', '#1E3A8A', '#1E3A8A', '#1E3A8A', '#1E3A8A'];
                        let accPct = 0;
                        const stops = entries.map(([, cnt], i) => {
                          const pct = (Number(cnt) / total) * 100;
                          const start = accPct;
                          accPct += pct;
                          return `${palette[i % palette.length]} ${start.toFixed(1)}% ${accPct.toFixed(1)}%`;
                        });
                        const gradient = stops.length > 0 ? `conic-gradient(${stops.join(', ')})` : 'conic-gradient(#E2E8F0 0% 100%)';

                        return (
                          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-around', gap: '16px', flexWrap: 'wrap', backgroundColor: '#F8FAFC', borderRadius: '14px', border: '1px solid #E2E8F0', padding: '14px', minHeight: '165px' }}>
                            <div style={{ position: 'relative', width: '132px', height: '132px', borderRadius: '50%', background: gradient, display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: '0 8px 20px rgba(30, 58, 138, 0.16)', flexShrink: 0 }}>
                              <div style={{ width: '82px', height: '82px', borderRadius: '50%', backgroundColor: '#FFFFFF', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', boxShadow: 'inset 0 2px 6px rgba(15,23,42,0.06)' }}>
                                <span style={{ fontSize: '18px', fontWeight: 900, color: '#0F172A', lineHeight: 1 }}>{leads.length}</span>
                                <span style={{ fontSize: '9.5px', fontWeight: 800, color: '#64748B', textTransform: 'uppercase' }}>Leads</span>
                              </div>
                            </div>
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '7px', flex: '1 1 150px' }}>
                              {entries.map(([src, cnt], i) => {
                                const pct = Math.round((Number(cnt) / total) * 100);
                                return (
                                  <div key={src} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: '12px', fontWeight: 800 }}>
                                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '7px', color: '#1E293B' }}>
                                      <span style={{ width: '10px', height: '10px', borderRadius: '3px', backgroundColor: palette[i % palette.length] }} />
                                      {src}
                                    </span>
                                    <span style={{ color: '#0F172A' }}>{String(cnt)} ({pct}%)</span>
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        );
                      })()}
                    </div>
                  </div>

                  <div className="sales-card sales-card-anim sales-manager-leaderboard" style={{ padding: '20px', borderTop: '4px solid #1E3A8A' }}>
                    <h3 style={{ margin: '0 0 12px', fontSize: '16px', fontWeight: 900, display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <BarChart3 size={17} color="#1E3A8A" /> Employee-Wise Revenue & Target Leaderboard
                    </h3>
                    <div className="sales-table-wrap">
                      <table className="sales-table sales-manager-leaderboard-table">
                        <thead>
                          <tr>
                            <th>Executive</th>
                            <th>Status</th>
                            <th>Leads</th>
                            <th>Won Deals</th>
                            <th>Revenue</th>
                            <th>Target Achievement</th>
                          </tr>
                        </thead>
                        <tbody>
                          {teamMembers.map((m: any) => (
                            <tr key={m._id} onClick={() => setSelectedEmp(m)} style={{ cursor: 'pointer' }}>
                              <td data-label="Executive">
                                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                                  <div style={{ width: '34px', height: '34px', borderRadius: '10px', background: 'linear-gradient(135deg, #1E3A8A 0%, #3B82F6 100%)', color: '#FDE68A', fontWeight: 900, fontSize: '12px', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                                    {String(m.name || 'EX').slice(0, 2).toUpperCase()}
                                  </div>
                                  <div>
                                    <div style={{ fontWeight: 900, color: '#0E1828' }}>{m.name}</div>
                                    <div style={{ fontSize: '11px', color: '#64748B' }}>{m.employeeId} â€¢ {m.designation}</div>
                                  </div>
                                </div>
                              </td>
                              <td data-label="Status">
                                <span style={{ fontSize: '11px', fontWeight: 800, padding: '2px 8px', borderRadius: '999px', backgroundColor: m.availabilityStatus === 'Available' ? '#ECFDF5' : '#FEF3C7', color: m.availabilityStatus === 'Available' ? '#1E3A8A' : '#9A6715' }}>
                                  {m.availabilityStatus}
                                </span>
                              </td>
                              <td data-label="Leads">{m.stats.assignedLeads}</td>
                              <td data-label="Won deals">{m.stats.wonDeals} / {m.stats.totalDeals}</td>
                              <td data-label="Revenue" style={{ fontWeight: 900, color: '#1E3A8A' }}>{fmtINR(m.stats.revenue)}</td>
                              <td data-label="Target achievement">
                                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                  <div style={{ flex: 1, height: '7px', backgroundColor: '#F1E8EE', borderRadius: '999px', overflow: 'hidden' }}>
                                    <div style={{ width: `${Math.max(4, m.stats.achievementPct)}%`, height: '100%', background: 'linear-gradient(90deg, #3E103E, #1E3A8A)' }} />
                                  </div>
                                  <strong style={{ fontSize: '11.5px' }}>{m.stats.achievementPct}%</strong>
                                </div>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </>
              )}

              {/* TAB 1B: TEAM ANALYTICS & INDIVIDUAL GROWTH */}
              {tab === 'ai-support' && (
                <div className="sales-manager-ai-panel" style={{ background: '#FFFFFF', borderRadius: 18, border: '1px solid #DBEAFE', overflow: 'hidden', boxShadow: '0 10px 30px rgba(30,58,138,0.08)', display: 'flex', flexDirection: 'column', height: 'calc(100vh - 160px)', minHeight: 520 }}>
                  <div className="sales-manager-ai-header" style={{ background: 'linear-gradient(135deg, #1E1B4B 0%, #1E3A8A 100%)', padding: '16px 22px', color: '#FFF', display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '2px solid #D4AF37' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                      <Sparkles size={20} color="#FDE68A" />
                      <div>
                        <div style={{ fontSize: 16, fontWeight: 900 }}>Manager AI Support</div>
                      </div>
                    </div>
                  </div>
                  <div className="sales-manager-ai-messages" style={{ flex: 1, overflowY: 'auto', padding: 20, background: '#F8FAFC', display: 'flex', flexDirection: 'column', gap: 12 }}>
                    {mgrAiMsgs.map((m) => (
                      <div key={m.id} style={{ display: 'flex', justifyContent: m.role === 'user' ? 'flex-end' : 'flex-start' }}>
                        <div style={{ maxWidth: '76%', padding: '12px 16px', borderRadius: m.role === 'user' ? '14px 14px 4px 14px' : '14px 14px 14px 4px', background: m.role === 'user' ? '#EEF2FF' : '#FFFFFF', color: m.role === 'user' ? '#312E81' : '#0F172A', border: m.role === 'user' ? '1px solid #C7D2FE' : '1px solid #DBEAFE', boxShadow: '0 4px 12px rgba(30,58,138,0.06)', fontSize: 13.5, lineHeight: 1.55, whiteSpace: 'pre-wrap' }}>
                          <div>{m.text}</div>
                          <div style={{ fontSize: 10, opacity: 0.7, marginTop: 4, textAlign: 'right' }}>{m.time}</div>
                        </div>
                      </div>
                    ))}
                    {mgrAiBusy && <div style={{ fontSize: 12.5, fontWeight: 700, color: '#1E3A8A' }}>âœ¨ AI Assistant is typing...</div>}
                  </div>
                  <form className="sales-manager-ai-composer" onSubmit={sendMgrAi} style={{ padding: 14, borderTop: '1px solid #DBEAFE', background: '#FFF', display: 'flex', gap: 10 }}>
                    <input className="sales-manager-ai-input" value={mgrAiInput} onChange={(e) => setMgrAiInput(e.target.value)} placeholder="Ask AI anything about your team, leads, approvals..." style={{ flex: 1, padding: '11px 14px', borderRadius: 10, border: '1.5px solid #CBD5E1', fontSize: 13.5, outline: 'none' }} />
                    <button className="sales-manager-ai-voice" type="button" onClick={toggleMgrVoice} style={{ padding: '11px 16px', borderRadius: 10, border: mgrVoiceActive ? '1px solid #FDA4AF' : '1px solid #7DD3FC', background: mgrVoiceActive ? '#FFE4E6' : '#E0F2FE', color: mgrVoiceActive ? '#BE123C' : '#0369A1', fontWeight: 800, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                      {mgrVoiceActive ? <MicOff size={15} /> : <Mic size={15} />}
                      {mgrVoiceActive ? 'Listening...' : 'Voice Call'}
                    </button>
                    <button className="sales-manager-ai-send" type="submit" disabled={mgrAiBusy || !mgrAiInput.trim()} style={{ padding: '11px 20px', borderRadius: 10, border: '1px solid #C7D2FE', background: '#EEF2FF', color: '#3730A3', fontWeight: 800, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                      <Send size={15} /> Send
                    </button>
                  </form>
                </div>
              )}
              {tab === 'analytics' && (() => {
                const chosenEmp = analyticsEmpId === 'all' ? null : teamMembers.find((m: any) => m._id === analyticsEmpId) || null;

                return (
                  <div className="sales-manager-analytics" style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                    <div className="sales-card sales-card-anim sales-manager-analytics-header" style={{ padding: '16px 20px', display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: '12px', borderTop: '4px solid #1E3A8A' }}>
                      <div>
                        <h3 style={{ margin: 0, fontSize: '17px', fontWeight: 900, color: '#0F172A' }}>
                          {chosenEmp ? `${chosenEmp.name} — Performance` : 'Team Analytics'}
                        </h3>
                        <div style={{ fontSize: '12px', color: '#64748B' }}>
                          {chosenEmp ? `${chosenEmp.employeeId} · Revenue: ${fmtINR(chosenEmp.stats.revenue)} · Target: ${chosenEmp.stats.achievementPct}%` : `Team Revenue: ${fmtINR(kpis.monthlyRevenue)} · Target Achievement: ${kpis.targetAchievementPct}%`}
                        </div>
                      </div>
                      <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center' }}>
                        <select value={analyticsEmpId} onChange={(e) => setAnalyticsEmpId(e.target.value)} className="sales-input" style={{ width: 'auto', minWidth: '220px', fontWeight: 800 }}>
                          <option value="all">All Team Members ({teamMembers.length})</option>
                          {teamMembers.map((m: any) => (
                            <option key={m._id} value={m._id}>{m.name} ({m.employeeId})</option>
                          ))}
                        </select>
                        <button
                          type="button"
                          onClick={() => {
                            const rows = (chosenEmp ? [chosenEmp] : teamMembers).map((m: any) => [
                              m.employeeId,
                              `"${m.name}"`,
                              m.stats.assignedLeads,
                              m.stats.callsCount,
                              m.stats.pendingFollowUps,
                              m.stats.wonDeals,
                              m.stats.revenue,
                              m.stats.target,
                              `${m.stats.achievementPct}%`,
                            ]);
                            const csv = ['Employee ID,Name,Leads,Calls,Pending Follow-ups,Won Deals,Revenue,Target,Achievement', ...rows.map((r: any[]) => r.join(','))].join('\n');
                            const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
                            const url = URL.createObjectURL(blob);
                            const a = document.createElement('a');
                            a.href = url;
                            a.download = `manager-team-analytics.csv`;
                            a.click();
                            URL.revokeObjectURL(url);
                          }}
                          className="sales-btn-primary"
                          style={{ padding: '8px 14px', fontSize: '12px', background: '#EEF2FF', border: '1px solid #C7D2FE', color: '#3730A3', borderRadius: '10px', fontWeight: 800 }}
                        >
                          Export CSV
                        </button>
                      </div>
                    </div>

                    {(() => {
                      const scopedLeads = chosenEmp ? leads.filter((l: any) => l.assignedTo?._id === chosenEmp._id) : leads;
                      const scopedDeals = chosenEmp ? deals.filter((d: any) => d.owner?._id === chosenEmp._id || d.assignedTo?._id === chosenEmp._id) : deals;
                      const wonDealsCount = chosenEmp ? chosenEmp.stats.wonDeals : kpis.wonDeals;
                      const totalDealsCount = scopedDeals.length || (chosenEmp ? chosenEmp.stats.totalDeals : kpis.totalDeals);
                      const leadToDealPct = scopedLeads.length > 0 ? Math.round((totalDealsCount / scopedLeads.length) * 100) : 0;
                      const winRatePct = totalDealsCount > 0 ? Math.round((wonDealsCount / totalDealsCount) * 100) : 0;
                      const totalDealVal = scopedDeals.reduce((s: number, d: any) => s + Number(d.value || d.amount || 0), 0);
                      const avgDealSize = totalDealsCount > 0 ? Math.round(totalDealVal / totalDealsCount) : 0;

                      // Deal Stage Funnel
                      const stageMap: Record<string, { count: number; val: number }> = {};
                      scopedDeals.forEach((d: any) => {
                        const st = d.stage || 'Qualification';
                        if (!stageMap[st]) stageMap[st] = { count: 0, val: 0 };
                        stageMap[st].count += 1;
                        stageMap[st].val += Number(d.value || d.amount || 0);
                      });
                      const stageEntries = Object.entries(stageMap).sort((a, b) => b[1].count - a[1].count);
                      const maxStageCount = Math.max(1, ...stageEntries.map(([, v]) => v.count));
                      const stageColors = ['#2563EB', '#1E3A8A', '#1E3A8A', '#1E3A8A', '#1E3A8A'];

                      // Lead Priority Pie Chart
                      const prioCounts: Record<string, number> = {};
                      scopedLeads.forEach((l: any) => {
                        const p = l.priority || 'Medium';
                        prioCounts[p] = (prioCounts[p] || 0) + 1;
                      });
                      const prioPalette: Record<string, string> = { Urgent: '#1E3A8A', High: '#1E3A8A', Medium: '#2563EB', Low: '#1E3A8A' };
                      const prioEntries = Object.entries(prioCounts).sort((a, b) => b[1] - a[1]);
                      const totalPrio = Math.max(1, scopedLeads.length);
                      let acc = 0;
                      const prioSlices = prioEntries.map(([name, count]) => {
                        const pct = (count / totalPrio) * 100;
                        const start = acc;
                        acc += pct;
                        return { name, count, pct: Math.round(pct), start, end: acc, color: prioPalette[name] || '#64748B' };
                      });
                      const prioConic = prioSlices.length > 0
                        ? `conic-gradient(${prioSlices.map((s) => `${s.color} ${s.start}% ${s.end}%`).join(', ')})`
                        : 'conic-gradient(#E2E8F0 0% 100%)';

                      return (
                        <>
                          {/* 4 Growth & Conversion KPIs */}
                          <div className="sales-hero-4 sales-stagger" style={{ flexShrink: 0 }}>
                            <div className="sales-kpi-card sales-sheen-card" style={{ background: '#EEF2FF', border: '1px solid #C7D2FE', borderRadius: '14px', padding: '16px 18px' }}>
                              <div style={{ fontSize: '10.5px', fontWeight: 800, color: '#4338CA' }}>LEAD → DEAL CONVERSION</div>
                              <div style={{ fontSize: '23px', fontWeight: 900, color: '#3730A3', marginTop: '4px' }}>{leadToDealPct}%</div>
                              <div style={{ fontSize: '11px', color: '#64748B', fontWeight: 700 }}>{totalDealsCount} deals from {scopedLeads.length} leads</div>
                            </div>
                            <div className="sales-kpi-card sales-sheen-card" style={{ background: '#ECFDF5', border: '1px solid #A7F3D0', borderRadius: '14px', padding: '16px 18px' }}>
                              <div style={{ fontSize: '10.5px', fontWeight: 800, color: '#047857' }}>DEAL WIN RATE</div>
                              <div style={{ fontSize: '23px', fontWeight: 900, color: '#065F46', marginTop: '4px' }}>{winRatePct}%</div>
                              <div style={{ fontSize: '11px', color: '#64748B', fontWeight: 700 }}>{wonDealsCount} won / {totalDealsCount} total</div>
                            </div>
                            <div className="sales-kpi-card sales-sheen-card" style={{ background: '#FFFBEB', border: '1px solid #FDE68A', borderRadius: '14px', padding: '16px 18px' }}>
                              <div style={{ fontSize: '10.5px', fontWeight: 800, color: '#B45309' }}>AVG DEAL SIZE</div>
                              <div style={{ fontSize: '23px', fontWeight: 900, color: '#92400E', marginTop: '4px' }}>{fmtINR(avgDealSize)}</div>
                              <div style={{ fontSize: '11px', color: '#64748B', fontWeight: 700 }}>Across {totalDealsCount} deals</div>
                            </div>
                            <div className="sales-kpi-card sales-sheen-card" style={{ background: '#F0F9FF', border: '1px solid #BAE6FD', borderRadius: '14px', padding: '16px 18px' }}>
                              <div style={{ fontSize: '10.5px', fontWeight: 800, color: '#0369A1' }}>PIPELINE VALUE</div>
                              <div style={{ fontSize: '23px', fontWeight: 900, color: '#075985', marginTop: '4px' }}>{fmtINR(totalDealVal)}</div>
                              <div style={{ fontSize: '11px', color: '#64748B', fontWeight: 700 }}>Active deal volume</div>
                            </div>
                          </div>

                          {/* 2 Distinct Charts: Deal Stage Funnel & Lead Priority Pie */}
                          <div className="sales-manager-analytics-charts" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '16px', flexShrink: 0 }}>
                            <div className="sales-card sales-card-anim sales-sheen-card" style={{ padding: '20px', borderTop: '4px solid #1E3A8A' }}>
                              <h4 style={{ margin: '0 0 12px', fontSize: '15px', fontWeight: 900 }}>Deal Stage Conversion Funnel</h4>
                              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', padding: '14px', backgroundColor: '#F8FAFC', borderRadius: '14px', border: '1px solid #E2E8F0', minHeight: '185px', justifyContent: 'center' }}>
                                {stageEntries.length === 0 ? (
                                  <div style={{ fontSize: '12px', color: '#64748B', fontWeight: 700 }}>No deals yet. Deal stages will appear when your team adds deals.</div>
                                ) : stageEntries.map(([stage, info], idx) => (
                                  <div key={stage} style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px', fontWeight: 800 }}>
                                      <span style={{ color: '#0F172A' }}>{stage}</span>
                                      <span style={{ color: '#475569' }}>{info.count} deals · {fmtINR(info.val)}</span>
                                    </div>
                                    <div style={{ width: '100%', height: '10px', background: '#E2E8F0', borderRadius: '999px', overflow: 'hidden' }}>
                                      <div style={{ width: `${Math.max(8, Math.round((info.count / maxStageCount) * 100))}%`, height: '100%', background: stageColors[idx % stageColors.length], borderRadius: '999px' }} />
                                    </div>
                                  </div>
                                ))}
                              </div>
                            </div>

                            <div className="sales-card sales-card-anim sales-sheen-card" style={{ padding: '20px', borderTop: '4px solid #1E3A8A' }}>
                              <h4 style={{ margin: '0 0 12px', fontSize: '15px', fontWeight: 900 }}>Lead Priority</h4>
                              <div style={{ display: 'flex', alignItems: 'center', gap: '20px', flexWrap: 'wrap', padding: '14px', backgroundColor: '#F8FAFC', borderRadius: '14px', border: '1px solid #E2E8F0', minHeight: '185px' }}>
                                <div style={{ position: 'relative', width: '132px', height: '132px', borderRadius: '50%', background: prioConic, flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: '0 6px 16px rgba(15,23,42,0.12)' }}>
                                  <div style={{ width: '74px', height: '74px', borderRadius: '50%', background: '#FFFFFF', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
                                    <span style={{ fontSize: '18px', fontWeight: 900, color: '#0F172A' }}>{scopedLeads.length}</span>
                                    <span style={{ fontSize: '10px', fontWeight: 800, color: '#64748B' }}>LEADS</span>
                                  </div>
                                </div>
                                <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '8px', minWidth: '140px' }}>
                                  {prioSlices.length === 0 ? (
                                    <div style={{ fontSize: '12px', color: '#64748B', fontWeight: 700 }}>No leads yet. Priority breakdown will appear here.</div>
                                  ) : prioSlices.map((s) => (
                                    <div key={s.name} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: '12px', fontWeight: 800 }}>
                                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                        <span style={{ width: '10px', height: '10px', borderRadius: '3px', background: s.color, display: 'inline-block' }} />
                                        <span style={{ color: '#1E293B' }}>{s.name}</span>
                                      </div>
                                      <span style={{ color: '#475569' }}>{s.count} ({s.pct}%)</span>
                                    </div>
                                  ))}
                                </div>
                              </div>
                            </div>
                          </div>

                          {/* Leads by Source */}
                          {(() => {
                            const platformCounts: Record<string, number> = {};
                            scopedLeads.forEach((l: any) => {
                              const p = l.source || 'CRM';
                              platformCounts[p] = (platformCounts[p] || 0) + 1;
                            });
                            const platformEntries = Object.entries(platformCounts).sort((a, b) => b[1] - a[1]);
                            const maxPlatformCount = Math.max(1, ...platformEntries.map(([, c]) => c));
                            const dotColors = ['#1E3A8A', '#2563EB', '#1E3A8A', '#1E3A8A', '#1E3A8A'];

                            const svgW = 640;
                            const svgH = 190;
                            const padX = 56;
                            const padTop = 28;
                            const padBottom = 36;
                            const plotW = svgW - padX * 2;
                            const plotH = svgH - padTop - padBottom;

                            const pts = platformEntries.map(([platform, count], idx) => {
                              const x = platformEntries.length === 1
                                ? svgW / 2
                                : padX + (idx / (platformEntries.length - 1)) * plotW;
                              const y = padTop + plotH - (count / maxPlatformCount) * plotH;
                              const pct = scopedLeads.length > 0 ? Math.round((count / scopedLeads.length) * 100) : 0;
                              return { platform, count, pct, x, y, color: dotColors[idx % dotColors.length] };
                            });

                            const linePath = pts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.y}`).join(' ');
                            const areaPath = pts.length > 0
                              ? `${linePath} L ${pts[pts.length - 1].x} ${padTop + plotH} L ${pts[0].x} ${padTop + plotH} Z`
                              : '';

                            return (
                              <div className="sales-card sales-card-anim sales-sheen-card" style={{ padding: '20px', borderTop: '4px solid #1E3A8A', flexShrink: 0 }}>
                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px', flexWrap: 'wrap', gap: '8px' }}>
                                  <h4 style={{ margin: 0, fontSize: '15px', fontWeight: 900 }}>Leads by Source ({scopedLeads.length} Total Leads)</h4>
                                  <span style={{ fontSize: '11px', fontWeight: 800, color: '#0F766E', background: '#CCFBF1', padding: '3px 10px', borderRadius: '999px' }}>
                                    Lead source breakdown
                                  </span>
                                </div>
                                {pts.length === 0 ? (
                                  <div style={{ padding: '24px', textAlign: 'center', fontSize: '12px', color: '#64748B', fontWeight: 700, backgroundColor: '#F8FAFC', borderRadius: '14px', border: '1px solid #E2E8F0' }}>
                                    No lead source data yet.
                                  </div>
                                ) : (
                                  <div style={{ backgroundColor: '#F8FAFC', borderRadius: '14px', border: '1px solid #E2E8F0', padding: '12px' }}>
                                    <svg viewBox={`0 0 ${svgW} ${svgH}`} style={{ width: '100%', height: '200px', display: 'block' }}>
                                      <defs>
                                        <linearGradient id="platformAreaGrad" x1="0" y1="0" x2="0" y2="1">
                                          <stop offset="0%" stopColor="#1E3A8A" stopOpacity="0.42" />
                                          <stop offset="65%" stopColor="#2563EB" stopOpacity="0.16" />
                                          <stop offset="100%" stopColor="#2563EB" stopOpacity="0.02" />
                                        </linearGradient>
                                      </defs>

                                      {/* Horizontal Grid Lines */}
                                      {[0, 0.25, 0.5, 0.75, 1].map((t) => {
                                        const gy = padTop + plotH * (1 - t);
                                        return (
                                          <line key={t} x1={padX - 16} y1={gy} x2={svgW - padX + 16} y2={gy} stroke="#CBD5E1" strokeDasharray="4 4" strokeWidth="1" />
                                        );
                                      })}

                                      {/* Area Fill */}
                                      {pts.length > 1 && <path d={areaPath} fill="url(#platformAreaGrad)" />}

                                      {/* Line Stroke */}
                                      {pts.length > 1 && <path d={linePath} fill="none" stroke="#1E3A8A" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />}

                                      {/* Data Points & Labels */}
                                      {pts.map((p) => (
                                        <g key={p.platform}>
                                          <circle cx={p.x} cy={p.y} r="7" fill="#FFFFFF" stroke={p.color} strokeWidth="3.5" />
                                          <text x={p.x} y={p.y - 12} textAnchor="middle" fontSize="11.5" fontWeight="900" fill="#0F172A">
                                            {p.count} ({p.pct}%)
                                          </text>
                                          <text x={p.x} y={padTop + plotH + 22} textAnchor="middle" fontSize="12" fontWeight="800" fill="#334155">
                                            {p.platform}
                                          </text>
                                        </g>
                                      ))}
                                    </svg>
                                  </div>
                                )}
                              </div>
                            );
                          })()}

                          {/* Team Performance */}
                          <div className="sales-card sales-card-anim" style={{ padding: '18px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
                              <h4 style={{ margin: 0, fontSize: '15px', fontWeight: 900, color: '#0F172A' }}>
                                Team Performance ({chosenEmp ? 1 : teamMembers.length})
                              </h4>
                              {chosenEmp && (
                                <button type="button" onClick={() => setAnalyticsEmpId('all')} className="sales-btn-primary" style={{ padding: '6px 12px', fontSize: '11px' }}>
                                  Show All Team Members
                                </button>
                              )}
                            </div>
                            <div className="sales-table-wrap">
                              <table className="sales-table">
                                <thead>
                                  <tr>
                                    <th>Executive</th>
                                    <th>Lead → Deal %</th>
                                    <th>Win Rate %</th>
                                    <th>Calls Logged</th>
                                    <th>Pending Follow-ups</th>
                                    <th>Pending Tasks</th>
                                  </tr>
                                </thead>
                                <tbody>
                                  {(chosenEmp ? [chosenEmp] : teamMembers).map((m: any) => {
                                    const convPct = m.stats.assignedLeads > 0 ? Math.round((m.stats.totalDeals / m.stats.assignedLeads) * 100) : 0;
                                    const winPct = m.stats.totalDeals > 0 ? Math.round((m.stats.wonDeals / m.stats.totalDeals) * 100) : 0;
                                    return (
                                      <tr key={m._id} onClick={() => setAnalyticsEmpId(m._id)} style={{ cursor: 'pointer' }}>
                                        <td>
                                          <div style={{ fontWeight: 900, color: '#0F172A' }}>{m.name}</div>
                                          <div style={{ fontSize: '11px', color: '#64748B' }}>{m.employeeId} · {m.stats.assignedLeads} leads</div>
                                        </td>
                                        <td>
                                          <span style={{ padding: '4px 10px', borderRadius: '999px', fontSize: '11px', fontWeight: 800, background: '#EFF6FF', color: '#1D4ED8' }}>
                                            {convPct}%
                                          </span>
                                        </td>
                                        <td>
                                          <span style={{ padding: '4px 10px', borderRadius: '999px', fontSize: '11px', fontWeight: 800, background: '#ECFDF5', color: '#1E3A8A' }}>
                                            {winPct}%
                                          </span>
                                        </td>
                                        <td style={{ fontWeight: 800 }}>{m.stats.callsCount}</td>
                                        <td style={{ fontWeight: 800, color: m.stats.pendingFollowUps > 0 ? '#1E3A8A' : '#1E3A8A' }}>{m.stats.pendingFollowUps}</td>
                                        <td style={{ fontWeight: 800, color: m.stats.pendingTasks > 0 ? '#1E3A8A' : '#1E3A8A' }}>{m.stats.pendingTasks}</td>
                                      </tr>
                                    );
                                  })}
                                </tbody>
                              </table>
                            </div>
                          </div>
                        </>
                      );
                    })()}
                  </div>
                );
              })()}

              {/* TAB 2: TEAM & TARGETS */}
              {tab === 'team' && (() => {
                const availCount = teamMembers.filter((m: any) => m.availabilityStatus === 'Available').length;
                const totalTargetSum = teamMembers.reduce((s: number, m: any) => s + Number(m.stats?.target || 0), 0);
                const filteredTeam = [...teamMembers]
                  .sort((a: any, b: any) =>
                    (b.stats?.revenue || 0) - (a.stats?.revenue || 0) ||
                    (b.stats?.achievementPct || 0) - (a.stats?.achievementPct || 0) ||
                    (b.stats?.wonDeals || 0) - (a.stats?.wonDeals || 0) ||
                    (b.stats?.callsCount || 0) - (a.stats?.callsCount || 0)
                  )
                  .filter((m: any) => {
                    if (teamFilter === 'Available' && m.availabilityStatus !== 'Available') return false;
                    if (teamFilter === 'Top Performers' && (m.stats?.achievementPct || 0) <= 0 && (m.stats?.callsCount || 0) === 0) return false;
                    if (teamFilter === 'Pending Follow-ups' && (m.stats?.pendingFollowUps || 0) === 0) return false;
                    const q = teamMemberSearch.trim().toLowerCase();
                    if (!q) return true;
                    return (
                      (m.name || '').toLowerCase().includes(q) ||
                      (m.employeeId || '').toLowerCase().includes(q) ||
                      (m.email || '').toLowerCase().includes(q) ||
                      (m.mobile || '').toLowerCase().includes(q)
                    );
                  });

                return (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                    <div className="sales-stagger" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: '12px', flexShrink: 0 }}>
                      <div className="sales-card sales-kpi-card sales-sheen-card" style={{ padding: '14px 16px', background: 'linear-gradient(135deg, #EFF6FF, #FFFFFF)', borderLeft: '4px solid #2563EB' }}>
                        <div style={{ fontSize: '10px', fontWeight: 900, color: '#1E40AF', textTransform: 'uppercase' }}>Total Team Members</div>
                        <div style={{ fontSize: '24px', fontWeight: 900, color: '#0F172A', marginTop: '4px' }}>{teamMembers.length}</div>
                        <div style={{ fontSize: '11px', color: '#64748B', fontWeight: 700, marginTop: '2px' }}>{filteredTeam.length} shown</div>
                      </div>
                      <div className="sales-card sales-kpi-card sales-sheen-card" style={{ padding: '14px 16px', background: 'linear-gradient(135deg, #ECFDF5, #FFFFFF)', borderLeft: '4px solid #1E3A8A' }}>
                        <div style={{ fontSize: '10px', fontWeight: 900, color: '#1E3A8A', textTransform: 'uppercase' }}>Available Now</div>
                        <div style={{ fontSize: '24px', fontWeight: 900, color: '#1E3A8A', marginTop: '4px' }}>{availCount}</div>
                        <div style={{ fontSize: '11px', color: '#64748B', fontWeight: 700, marginTop: '2px' }}>Active on desk</div>
                      </div>
                      <div className="sales-card sales-kpi-card sales-sheen-card" style={{ padding: '14px 16px', background: 'linear-gradient(135deg, #FAF5FF, #FFFFFF)', borderLeft: '4px solid #1E3A8A' }}>
                        <div style={{ fontSize: '10px', fontWeight: 900, color: '#1E3A8A', textTransform: 'uppercase' }}>Total Monthly Target</div>
                        <div style={{ fontSize: '24px', fontWeight: 900, color: '#1E3A8A', marginTop: '4px' }}>{fmtINR(totalTargetSum)}</div>
                        <div style={{ fontSize: '11px', color: '#64748B', fontWeight: 700, marginTop: '2px' }}>Combined team quota</div>
                      </div>
                      <div className="sales-card sales-kpi-card sales-sheen-card" style={{ padding: '14px 16px', background: 'linear-gradient(135deg, #FFFBEB, #FFFFFF)', borderLeft: '4px solid #1E3A8A' }}>
                        <div style={{ fontSize: '10px', fontWeight: 900, color: '#1E3A8A', textTransform: 'uppercase' }}>Team Achievement</div>
                        <div style={{ fontSize: '24px', fontWeight: 900, color: '#1E3A8A', marginTop: '4px' }}>{kpis.targetAchievementPct || 0}%</div>
                        <div style={{ fontSize: '11px', color: '#64748B', fontWeight: 700, marginTop: '2px' }}>Revenue vs quota</div>
                      </div>
                    </div>

                    <div className="sales-card" style={{ padding: '14px 16px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
                        <div>
                          <h3 style={{ margin: 0, fontSize: '16px', fontWeight: 900, color: '#0F172A' }}>Team & Monthly Targets ({filteredTeam.length})</h3>
                          <div style={{ fontSize: '12px', color: '#64748B' }}>Ranked by performance. Select Analyze to view an employee's performance.</div>
                        </div>
                        <div style={{ display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' }}>
                          <button
                            type="button"
                            onClick={() => setCreateEmpOpen(true)}
                            style={{ padding: '7px 13px', borderRadius: '9px', fontSize: '12px', fontWeight: 800, background: 'linear-gradient(135deg, #1E3A8A, #1E3A8A)', color: '#FFFFFF', border: 'none', cursor: 'pointer' }}
                          >
                            + Create Sales Employee
                          </button>
                          <div style={{ display: 'inline-flex', background: '#F1F5F9', padding: '3px', borderRadius: '10px', border: '1px solid #CBD5E1' }}>
                            <button type="button" onClick={() => setTeamViewMode('table')} style={{ padding: '6px 12px', borderRadius: '7px', fontSize: '12px', fontWeight: 800, border: 'none', cursor: 'pointer', background: teamViewMode === 'table' ? '#1E3A8A' : 'transparent', color: teamViewMode === 'table' ? '#FFFFFF' : '#475569' }}>Table</button>
                            <button type="button" onClick={() => setTeamViewMode('cards')} style={{ padding: '6px 12px', borderRadius: '7px', fontSize: '12px', fontWeight: 800, border: 'none', cursor: 'pointer', background: teamViewMode === 'cards' ? '#1E3A8A' : 'transparent', color: teamViewMode === 'cards' ? '#FFFFFF' : '#475569' }}>Cards</button>
                          </div>
                        </div>
                      </div>
                      <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: '10px', padding: '10px 12px', background: '#F8FAFC', borderRadius: '10px', border: '1px solid #E2E8F0' }}>
                        <input
                          type="text"
                          value={teamMemberSearch}
                          onChange={(e) => setTeamMemberSearch(e.target.value)}
                          placeholder="Search executive name, ID, email, or phone..."
                          className="sales-input"
                          style={{ flex: '1 1 240px', maxWidth: '320px', background: '#FFFFFF' }}
                        />
                        <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                          {['all', 'Available', 'Top Performers', 'Pending Follow-ups'].map((f) => (
                            <button key={f} type="button" onClick={() => setTeamFilter(f as any)} style={{ padding: '6px 12px', borderRadius: '999px', fontSize: '11px', fontWeight: 800, border: teamFilter === f ? '1px solid #1E3A8A' : '1px solid #CBD5E1', background: teamFilter === f ? '#1E3A8A' : '#FFFFFF', color: teamFilter === f ? '#FFFFFF' : '#334155', cursor: 'pointer' }}>
                              {f === 'all' ? `All (${teamMembers.length})` : f}
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>

                    {teamViewMode === 'table' ? (
                      <div className="sales-card sales-card-anim" style={{ padding: '14px' }}>
                        <div className="sales-table-wrap">
                          <table className="sales-table sales-manager-team-table">
                            <thead>
                              <tr>
                                <th>Rank</th>
                                <th>Executive</th>
                                <th>Status</th>
                                <th>Leads / Calls</th>
                                <th>Target & Achievement</th>
                                <th>Actions</th>
                              </tr>
                            </thead>
                            <tbody>
                              {filteredTeam.map((m: any, idx: number) => {
                                const initials = (m.name || 'E').split(' ').map((w: string) => w[0]).slice(0, 2).join('').toUpperCase();
                                const achPct = Math.min(100, m.stats?.achievementPct || 0);
                                return (
                                  <tr key={m._id}>
                                    <td>
                                      <span style={{ padding: '3px 8px', borderRadius: '999px', fontSize: '11px', fontWeight: 900, background: idx === 0 ? '#FEF3C7' : idx === 1 ? '#E0F2FE' : '#F1F5F9', color: idx === 0 ? '#1E3A8A' : idx === 1 ? '#0369A1' : '#475569' }}>
                                        #{idx + 1}
                                      </span>
                                    </td>
                                    <td>
                                      <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                                        <div style={{ width: '34px', height: '34px', borderRadius: '50%', background: 'linear-gradient(135deg, #1E3A8A, #2563EB)', color: '#FFFFFF', fontWeight: 900, fontSize: '11.5px', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                                          {initials}
                                        </div>
                                        <div>
                                          <div style={{ fontWeight: 900, color: '#0F172A' }}>{m.name}</div>
                                          <div style={{ fontSize: '11px', color: '#64748B' }}>{m.employeeId} · {m.email}</div>
                                        </div>
                                      </div>
                                    </td>
                                    <td>
                                      <span style={{ padding: '3px 9px', borderRadius: '999px', fontSize: '11px', fontWeight: 800, background: m.availabilityStatus === 'Available' ? '#ECFDF5' : '#FEF3C7', color: m.availabilityStatus === 'Available' ? '#1E3A8A' : '#1E3A8A' }}>
                                        {m.availabilityStatus}
                                      </span>
                                    </td>
                                    <td style={{ fontSize: '12px', fontWeight: 700 }}>
                                      <div>{m.stats.assignedLeads} Leads · {m.stats.callsCount} Calls</div>
                                      <div style={{ fontSize: '11px', color: '#1E3A8A' }}>{m.stats.pendingFollowUps} Pending follow-ups</div>
                                    </td>
                                    <td>
                                      <div style={{ fontSize: '12px', fontWeight: 900, color: '#1E3A8A' }}>{fmtINR(m.stats.target)}</div>
                                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginTop: '3px' }}>
                                        <div style={{ width: '80px', height: '6px', background: '#E2E8F0', borderRadius: '999px', overflow: 'hidden' }}>
                                          <div style={{ width: `${achPct}%`, height: '100%', background: 'linear-gradient(90deg, #2563EB, #1E3A8A)' }} />
                                        </div>
                                        <span style={{ fontSize: '11px', fontWeight: 800 }}>{achPct}%</span>
                                      </div>
                                    </td>
                                    <td>
                                      <div style={{ display: 'flex', gap: '6px' }}>
                                        <button type="button" onClick={() => setSelectedEmp(m)} style={{ padding: '5px 10px', borderRadius: '7px', fontSize: '11px', fontWeight: 800, background: '#EFF6FF', color: '#1D4ED8', border: '1px solid #BFDBFE', cursor: 'pointer' }}>
                                          Analyze
                                        </button>
                                        <button type="button" onClick={() => { setTargetModalEmp(m); setNewTargetVal(String(m.stats.target)); }} style={{ padding: '5px 10px', borderRadius: '7px', fontSize: '11px', fontWeight: 800, background: '#1E3A8A', color: '#FFFFFF', border: 'none', cursor: 'pointer' }}>
                                          Set target
                                        </button>
                                      </div>
                                    </td>
                                  </tr>
                                );
                              })}
                            </tbody>
                          </table>
                        </div>
                      </div>
                    ) : (
                      <div className="sales-customer-grid sales-stagger sales-manager-team-cards">
                        {filteredTeam.map((m: any, idx: number) => {
                          const initials = (m.name || 'E').split(' ').map((w: string) => w[0]).slice(0, 2).join('').toUpperCase();
                          const achPct = Math.min(100, m.stats?.achievementPct || 0);
                          return (
                            <div key={m._id} className="sales-card-anim sales-sheen-card" style={{ backgroundColor: '#FFFFFF', borderRadius: '16px', padding: '16px', border: '1px solid #E2E8F0', borderTop: '4px solid #1E3A8A', display: 'flex', flexDirection: 'column', gap: '12px', animationDelay: `${idx * 45}ms`, boxShadow: '0 8px 20px rgba(15,23,42,0.06)' }}>
                              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                <span style={{ background: 'linear-gradient(135deg, #1E3A8A, #2563EB)', color: '#FFFFFF', fontSize: '10.5px', fontWeight: 900, padding: '3px 9px', borderRadius: '6px' }}>{m.employeeId}</span>
                                <span style={{ padding: '3px 9px', borderRadius: '999px', fontSize: '11px', fontWeight: 800, background: m.availabilityStatus === 'Available' ? '#ECFDF5' : '#FEF3C7', color: m.availabilityStatus === 'Available' ? '#1E3A8A' : '#1E3A8A' }}>{m.availabilityStatus}</span>
                              </div>
                              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                                <div style={{ width: '38px', height: '38px', borderRadius: '50%', background: 'linear-gradient(135deg, #1E3A8A, #2563EB)', color: '#FFFFFF', fontWeight: 900, fontSize: '12.5px', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                                  {initials}
                                </div>
                                <div style={{ minWidth: 0 }}>
                                  <h4 style={{ margin: 0, fontSize: '15px', fontWeight: 900, color: '#0F172A', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{m.name}</h4>
                                  <div style={{ fontSize: '11.5px', color: '#64748B', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{m.email} · {m.mobile}</div>
                                </div>
                              </div>
                              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px', backgroundColor: '#F8FAFC', padding: '10px', borderRadius: '10px', border: '1px solid #E2E8F0', fontSize: '12px' }}>
                                <div>Leads: <strong style={{ color: '#1E3A8A' }}>{m.stats.assignedLeads}</strong></div>
                                <div>Calls: <strong style={{ color: '#1E3A8A' }}>{m.stats.callsCount}</strong></div>
                                <div>Pending follow-ups: <strong style={{ color: '#1E3A8A' }}>{m.stats.pendingFollowUps}</strong></div>
                                <div>Target: <strong style={{ color: '#1E3A8A' }}>{fmtINR(m.stats.target)}</strong></div>
                              </div>
                              <div>
                                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '11px', fontWeight: 800, marginBottom: '4px' }}>
                                  <span style={{ color: '#64748B' }}>Target Achievement</span>
                                  <span style={{ color: '#0F172A' }}>{achPct}%</span>
                                </div>
                                <div style={{ width: '100%', height: '7px', background: '#E2E8F0', borderRadius: '999px', overflow: 'hidden' }}>
                                  <div style={{ width: `${achPct}%`, height: '100%', background: 'linear-gradient(90deg, #2563EB, #1E3A8A)', borderRadius: '999px' }} />
                                </div>
                              </div>
                              <div style={{ display: 'flex', gap: '8px' }}>
                                <button
                                  type="button"
                                  onClick={() => setSelectedEmp(m)}
                                  style={{ flex: 1, padding: '8px 10px', borderRadius: '8px', fontSize: '12px', fontWeight: 800, background: '#EFF6FF', color: '#1D4ED8', border: '1px solid #BFDBFE', cursor: 'pointer' }}
                                >
                                  Analyze
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setTargetModalEmp(m);
                                    setNewTargetVal(String(m.stats.target));
                                  }}
                                  className="sales-btn-primary"
                                  style={{ flex: 1, background: 'linear-gradient(135deg, #1E3A8A, #1E3A8A)', border: 'none' }}
                                >
                                  <Target size={13} /> Set target
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}

                    {/* Individual Executive Performance & Graph Modal */}
                    {selectedEmp && (() => {
                      const employeeId = String(selectedEmp._id);
                      const employeeLeads = leads.filter((lead: any) => String(lead.assignedTo?._id || lead.assignedTo || '') === employeeId);
                      const employeeCustomers = customers.filter((customer: any) => String(customer.assignedEmployee?._id || customer.assignedEmployee || '') === employeeId);
                      const leadStatuses = ['New', 'Under Review', 'Assigned', 'Contacted', 'Requirement Gathering', 'Interested', 'Qualified', 'Proposal Sent', 'Negotiation', 'Won', 'Lost', 'On Hold'];
                      const empBars = [
                        { label: 'Leads', val: selectedEmp.stats?.assignedLeads || 0, color: 'linear-gradient(180deg, #1E3A8A, #2563EB)' },
                        { label: 'Calls', val: selectedEmp.stats?.callsCount || 0, color: 'linear-gradient(180deg, #1E3A8A, #1E3A8A)' },
                        { label: 'Pending follow-ups', val: selectedEmp.stats?.pendingFollowUps || 0, color: 'linear-gradient(180deg, #1E3A8A, #1E3A8A)' },
                        { label: 'Tasks', val: selectedEmp.stats?.pendingTasks || 0, color: 'linear-gradient(180deg, #1E3A8A, #F43F5E)' },
                        { label: 'Deals', val: selectedEmp.stats?.totalDeals || 0, color: 'linear-gradient(180deg, #1E3A8A, #1E3A8A)' },
                        { label: 'Won', val: selectedEmp.stats?.wonDeals || 0, color: 'linear-gradient(180deg, #1E3A8A, #1E3A8A)' },
                      ];
                      const maxEmpBar = Math.max(1, ...empBars.map((b) => b.val));
                      return (
                        <div style={{ position: 'fixed', inset: 0, backgroundColor: 'rgba(15, 23, 42, 0.6)', backdropFilter: 'blur(4px)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 9999, padding: '16px' }}>
                          <div className="sales-card sales-card-anim sales-manager-employee-detail-modal" style={{ width: '100%', maxWidth: '760px', maxHeight: '92vh', borderRadius: '18px', background: '#FFFFFF', overflow: 'hidden', boxShadow: '0 24px 60px rgba(15, 23, 42, 0.35)' }}>
                            <div style={{ background: 'linear-gradient(135deg, #0F172A 0%, #1E3A8A 65%, #1E3A8A 100%)', padding: '16px 20px', color: '#FFFFFF', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                              <div>
                                <div style={{ fontSize: '10.5px', fontWeight: 900, color: '#FDE68A' }}>{selectedEmp.employeeId} · EXECUTIVE 360° PERFORMANCE</div>
                                <h3 style={{ margin: '2px 0 0', fontSize: '18px', fontWeight: 900 }}>{selectedEmp.name}</h3>
                                <div style={{ fontSize: '11.5px', opacity: 0.85 }}>{selectedEmp.email} · {selectedEmp.mobile}</div>
                              </div>
                              <button type="button" onClick={() => setSelectedEmp(null)} aria-label="Close performance details" style={{ background: 'rgba(255,255,255,0.18)', color: '#FFFFFF', border: 'none', borderRadius: '8px', padding: '6px 10px', fontWeight: 900, cursor: 'pointer' }}>×</button>
                            </div>
                            <div className="sales-manager-employee-detail-body" style={{ padding: '18px 20px', display: 'flex', flexDirection: 'column', gap: '14px', maxHeight: 'calc(92vh - 76px)', overflowY: 'auto' }}>
                              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '10px' }}>
                                <div style={{ padding: '10px', borderRadius: '10px', background: '#EFF6FF', textAlign: 'center' }}>
                                  <div style={{ fontSize: '10px', fontWeight: 800, color: '#1E40AF' }}>REVENUE</div>
                                  <div style={{ fontSize: '15px', fontWeight: 900, color: '#0F172A' }}>{fmtINR(selectedEmp.stats?.revenue || 0)}</div>
                                </div>
                                <div style={{ padding: '10px', borderRadius: '10px', background: '#ECFDF5', textAlign: 'center' }}>
                                  <div style={{ fontSize: '10px', fontWeight: 800, color: '#1E3A8A' }}>TARGET</div>
                                  <div style={{ fontSize: '15px', fontWeight: 900, color: '#1E3A8A' }}>{fmtINR(selectedEmp.stats?.target || 0)}</div>
                                </div>
                                <div style={{ padding: '10px', borderRadius: '10px', background: '#FAF5FF', textAlign: 'center' }}>
                                  <div style={{ fontSize: '10px', fontWeight: 800, color: '#1E3A8A' }}>ACHIEVEMENT</div>
                                  <div style={{ fontSize: '15px', fontWeight: 900, color: '#1E3A8A' }}>{selectedEmp.stats?.achievementPct || 0}%</div>
                                </div>
                                <div style={{ padding: '10px', borderRadius: '10px', background: '#FFFBEB', textAlign: 'center' }}>
                                  <div style={{ fontSize: '10px', fontWeight: 800, color: '#1E3A8A' }}>WON DEALS</div>
                                  <div style={{ fontSize: '15px', fontWeight: 900, color: '#1E3A8A' }}>{selectedEmp.stats?.wonDeals || 0}</div>
                                </div>
                              </div>
                              <section style={{ background: '#F8FAFC', border: '1px solid #E2E8F0', borderRadius: '12px', padding: '12px' }}>
                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', flexWrap: 'wrap', marginBottom: '8px' }}>
                                  <h4 style={{ margin: 0, color: '#0F172A', fontSize: '14px', fontWeight: 900 }}>Assigned customers</h4>
                                  <span style={{ padding: '4px 10px', borderRadius: '999px', background: '#E0F2FE', color: '#075985', fontSize: '12px', fontWeight: 900 }}>{employeeCustomers.length} customers</span>
                                </div>
                                {employeeCustomers.length ? (
                                  <div className="sales-manager-employee-customer-list">
                                    {employeeCustomers.map((customer: any) => (
                                      <div key={customer._id} className="sales-manager-employee-customer-row">
                                        <div style={{ minWidth: 0 }}>
                                          <div style={{ fontWeight: 800, color: '#0F172A' }}>{customer.name || customer.companyName || 'Customer'}</div>
                                          <div style={{ color: '#64748B', fontSize: '11px', overflowWrap: 'anywhere' }}>{customer.customerId || customer.email || customer.companyName || 'Customer account'}</div>
                                        </div>
                                        {customer.companyName && customer.name && <span style={{ color: '#64748B', fontSize: '11px' }}>{customer.companyName}</span>}
                                      </div>
                                    ))}
                                  </div>
                                ) : <div style={{ color: '#64748B', fontSize: '12px' }}>No customers are assigned to this employee yet.</div>}
                              </section>
                              <section style={{ border: '1px solid #E2E8F0', borderRadius: '12px', overflow: 'hidden' }}>
                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', padding: '12px', background: '#F8FAFC', borderBottom: '1px solid #E2E8F0' }}>
                                  <h4 style={{ margin: 0, color: '#0F172A', fontSize: '14px', fontWeight: 900 }}>Assigned leads and status</h4>
                                  <span style={{ color: '#64748B', fontSize: '12px', fontWeight: 800 }}>{employeeLeads.length} leads</span>
                                </div>
                                {employeeLeads.length ? (
                                  <div className="sales-manager-employee-lead-list">
                                    {employeeLeads.map((lead: any) => (
                                      <div key={lead._id} className="sales-manager-employee-lead-row">
                                        <div className="sales-manager-employee-lead-info">
                                          <div style={{ fontWeight: 900, color: '#0F172A' }}>{lead.customerName || 'Unnamed lead'}</div>
                                          <div style={{ color: '#64748B', fontSize: '11px', overflowWrap: 'anywhere' }}>{lead.leadId || 'Lead'}{lead.companyName ? ` · ${lead.companyName}` : ''}</div>
                                        </div>
                                        <label className="sales-manager-employee-lead-status">
                                          <span>Status</span>
                                          <select
                                            className="sales-input"
                                            aria-label={`Update status for ${lead.customerName || lead.leadId || 'lead'}`}
                                            value={lead.lifecycleStage || 'New'}
                                            disabled={updatingEmployeeLeadId === String(lead._id)}
                                            onChange={(event) => void handleUpdateEmployeeLeadStage(lead, event.target.value)}
                                          >
                                            {leadStatuses.map((status) => <option key={status} value={status}>{status}</option>)}
                                          </select>
                                        </label>
                                      </div>
                                    ))}
                                  </div>
                                ) : <div style={{ padding: '14px 12px', color: '#64748B', fontSize: '12px' }}>No leads are assigned to this employee yet.</div>}
                              </section>
                              {(() => {
                                const svgW = 540;
                                const svgH = 165;
                                const padX = 36;
                                const padTop = 24;
                                const padBottom = 28;
                                const plotW = svgW - padX * 2;
                                const plotH = svgH - padTop - padBottom;
                                const pts = empBars.map((b, i) => ({
                                  ...b,
                                  x: padX + (i / (empBars.length - 1)) * plotW,
                                  y: padTop + plotH - (b.val / maxEmpBar) * plotH,
                                }));
                                const linePath = pts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.y}`).join(' ');
                                const areaPath = `${linePath} L ${pts[pts.length - 1].x} ${padTop + plotH} L ${pts[0].x} ${padTop + plotH} Z`;
                                return (
                                  <div style={{ background: '#F8FAFC', borderRadius: '12px', border: '1px solid #E2E8F0', padding: '10px' }}>
                                    <div style={{ fontSize: '11px', fontWeight: 900, color: '#1E3A8A', marginBottom: '4px' }}>PERFORMANCE AREA GRAPH</div>
                                    <svg viewBox={`0 0 ${svgW} ${svgH}`} style={{ width: '100%', height: '165px', display: 'block' }}>
                                      <defs>
                                        <linearGradient id="empPerfAreaGrad" x1="0" y1="0" x2="0" y2="1">
                                          <stop offset="0%" stopColor="#2563EB" stopOpacity="0.4" />
                                          <stop offset="100%" stopColor="#1E3A8A" stopOpacity="0.03" />
                                        </linearGradient>
                                      </defs>
                                      {[0, 0.5, 1].map((t) => (
                                        <line key={t} x1={padX - 10} y1={padTop + plotH * (1 - t)} x2={svgW - padX + 10} y2={padTop + plotH * (1 - t)} stroke="#CBD5E1" strokeDasharray="4 4" strokeWidth="1" />
                                      ))}
                                      <path d={areaPath} fill="url(#empPerfAreaGrad)" />
                                      <path d={linePath} fill="none" stroke="#2563EB" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
                                      {pts.map((p) => (
                                        <g key={p.label}>
                                          <circle cx={p.x} cy={p.y} r="5.5" fill="#FFFFFF" stroke="#1E3A8A" strokeWidth="3" />
                                          <text x={p.x} y={p.y - 10} textAnchor="middle" fontSize="11" fontWeight="900" fill="#0F172A">{p.val}</text>
                                          <text x={p.x} y={padTop + plotH + 18} textAnchor="middle" fontSize="10.5" fontWeight="800" fill="#475569">{p.label}</text>
                                        </g>
                                      ))}
                                    </svg>
                                  </div>
                                );
                              })()}
                              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
                                <button type="button" onClick={() => { setTargetModalEmp(selectedEmp); setNewTargetVal(String(selectedEmp.stats?.target || 500000)); setSelectedEmp(null); }} className="sales-btn-primary">
                                  <Target size={13} /> Update Monthly Target
                                </button>
                                <button type="button" onClick={() => setSelectedEmp(null)} style={{ padding: '8px 14px', borderRadius: '8px', border: '1px solid #CBD5E1', background: '#FFFFFF', fontWeight: 800, cursor: 'pointer' }}>Close</button>
                              </div>
                            </div>
                          </div>
                        </div>
                      );
                    })()}
                  </div>
                );
              })()}

              {/* TAB 3: LEAD DISTRIBUTION */}
              {tab === 'leads' && (() => {
                const totalLeadVal = leads.reduce((s: number, l: any) => s + Number(l.estimatedBudget || l.estimatedValue || 0), 0);
                const unassignedCount = leads.filter((l: any) => !l.assignedTo).length;
                const highUrgentCount = leads.filter((l: any) => l.priority === 'High' || l.priority === 'Urgent').length;
                const filteredLeads = leads.filter((l: any) => {
                  const q = leadSearch.trim().toLowerCase();
                  const matchesSearch = !q ||
                    (l.customerName || '').toLowerCase().includes(q) ||
                    (l.leadId || '').toLowerCase().includes(q) ||
                    (l.phone || '').toLowerCase().includes(q) ||
                    (l.source || '').toLowerCase().includes(q) ||
                    (l.assignedTo?.name || '').toLowerCase().includes(q);
                  if (!matchesSearch) return false;
                  if (leadFilter === 'unassigned') return !l.assignedTo;
                  if (leadFilter === 'high') return l.priority === 'High' || l.priority === 'Urgent';
                  if (leadFilter === 'proposal') return (l.lifecycleStage || '').toLowerCase().includes('proposal');
                  if (leadFilter === 'negotiation') return (l.lifecycleStage || '').toLowerCase().includes('negotiation');
                  return true;
                });
                const allFilteredSelected = filteredLeads.length > 0 && filteredLeads.every((l: any) => selectedLeadIds.includes(l._id));

                return (
                  <div className="sales-manager-lead-distribution" style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                    {/* 4 Colorful KPI Cards */}
                    <div className="sales-manager-lead-kpi-grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: '12px', flexShrink: 0 }}>
                      <div className="sales-card sales-manager-lead-summary-card" style={{ padding: '16px 18px', background: '#EEF2FF', border: '1px solid #C7D2FE', borderRadius: '14px' }}>
                        <div style={{ fontSize: '10.5px', fontWeight: 900, color: '#4338CA', textTransform: 'uppercase' }}>Total Team Leads</div>
                        <div style={{ fontSize: '24px', fontWeight: 900, color: '#3730A3', marginTop: '4px' }}>{leads.length}</div>
                        <div style={{ fontSize: '11px', color: '#64748B', fontWeight: 700, marginTop: '2px' }}>{filteredLeads.length} shown</div>
                      </div>
                      <div className="sales-card sales-manager-lead-summary-card" style={{ padding: '16px 18px', background: '#ECFDF5', border: '1px solid #A7F3D0', borderRadius: '14px' }}>
                        <div style={{ fontSize: '10.5px', fontWeight: 900, color: '#047857', textTransform: 'uppercase' }}>Unassigned Leads</div>
                        <div style={{ fontSize: '24px', fontWeight: 900, color: '#065F46', marginTop: '4px' }}>{unassignedCount}</div>
                        <div style={{ fontSize: '11px', color: '#64748B', fontWeight: 700, marginTop: '2px' }}>{unassignedCount > 0 ? 'Needs immediate assignment' : 'All leads assigned'}</div>
                      </div>
                      <div className="sales-card sales-manager-lead-summary-card" style={{ padding: '16px 18px', background: '#FFFBEB', border: '1px solid #FDE68A', borderRadius: '14px' }}>
                        <div style={{ fontSize: '10.5px', fontWeight: 900, color: '#B45309', textTransform: 'uppercase' }}>High / Urgent Priority</div>
                        <div style={{ fontSize: '24px', fontWeight: 900, color: '#92400E', marginTop: '4px' }}>{highUrgentCount}</div>
                        <div style={{ fontSize: '11px', color: '#64748B', fontWeight: 700, marginTop: '2px' }}>Hot deals requiring focus</div>
                      </div>
                      <div className="sales-card sales-manager-lead-summary-card" style={{ padding: '16px 18px', background: '#F0F9FF', border: '1px solid #BAE6FD', borderRadius: '14px' }}>
                        <div style={{ fontSize: '10.5px', fontWeight: 900, color: '#0369A1', textTransform: 'uppercase' }}>Total Lead Value</div>
                        <div style={{ fontSize: '24px', fontWeight: 900, color: '#075985', marginTop: '4px' }}>{fmtINR(totalLeadVal)}</div>
                        <div style={{ fontSize: '11px', color: '#64748B', fontWeight: 700, marginTop: '2px' }}>Estimated pipeline potential</div>
                      </div>
                    </div>

                    {/* Main Lead Distribution Card */}
                    <div className="sales-card sales-card-anim sales-manager-lead-panel" style={{ padding: '18px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
                      <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: '12px' }}>
                        <div>
                          <h3 style={{ margin: 0, fontSize: '16px', fontWeight: 900, color: '#0F172A' }}>Team Lead Distribution ({filteredLeads.length})</h3>
                          <div style={{ fontSize: '12px', color: '#64748B', marginTop: '2px' }}>Select leads, choose an executive, and assign them.</div>
                        </div>
                        {leads.length > 0 && <div className="sales-manager-lead-actions" style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center' }}>
                          <select value={assignEmpId} onChange={(e) => setAssignEmpId(e.target.value)} className="sales-input" style={{ width: 'auto', fontWeight: 700 }}>
                            <option value="">-- Select Sales Executive (Lowest Leads First) --</option>
                            {[...teamMembers]
                              .sort((a: any, b: any) => (a.stats?.assignedLeads || 0) - (b.stats?.assignedLeads || 0))
                              .map((m: any) => (
                                <option key={m._id} value={m._id}>{m.name} ({m.stats?.assignedLeads || 0} leads)</option>
                              ))}
                          </select>
                          <button type="button" onClick={handleAssignLeads} disabled={!assignEmpId || selectedLeadIds.length === 0} className="sales-btn-primary">
                            Assign Selected ({selectedLeadIds.length})
                          </button>
                        </div>
                        }
                      </div>

                      {/* Search & Filter Pills */}
                      {leads.length > 0 && <div className="sales-manager-lead-filters" style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: '10px', padding: '10px 12px', background: '#F8FAFC', borderRadius: '10px', border: '1px solid #E2E8F0' }}>
                        <input
                          type="text"
                          value={leadSearch}
                          onChange={(e) => setLeadSearch(e.target.value)}
                          placeholder="Search lead name, ID, phone, source, or executive..."
                          className="sales-input"
                          style={{ flex: '1 1 240px', maxWidth: '340px', background: '#FFFFFF' }}
                        />
                        <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                          {[
                            { id: 'all', label: `All (${leads.length})` },
                            { id: 'unassigned', label: `Unassigned (${unassignedCount})` },
                            { id: 'high', label: `High / Urgent (${highUrgentCount})` },
                            { id: 'proposal', label: 'Proposal Sent' },
                            { id: 'negotiation', label: 'Negotiation' },
                          ].map((f) => (
                            <button
                              key={f.id}
                              type="button"
                              onClick={() => setLeadFilter(f.id as any)}
                              style={{
                                padding: '6px 12px',
                                borderRadius: '999px',
                                fontSize: '11px',
                                fontWeight: 800,
                                border: leadFilter === f.id ? '1px solid #263B73' : '1px solid #CBD5E1',
                                background: leadFilter === f.id ? '#263B73' : '#FFFFFF',
                                color: leadFilter === f.id ? '#FFFFFF' : '#334155',
                                cursor: 'pointer',
                              }}
                            >
                              {f.label}
                            </button>
                          ))}
                        </div>
                      </div>}

                      {leadViewMode === 'table' ? (
                        <div className="sales-table-wrap">
                          <table className={`sales-table sales-manager-lead-table${filteredLeads.length === 0 ? ' is-empty' : ''}`}>
                            {filteredLeads.length > 0 && <thead>
                              <tr>
                                <th style={{ width: '44px' }}>
                                  <input
                                    type="checkbox"
                                    checked={allFilteredSelected}
                                    onChange={(e) => {
                                      if (e.target.checked) {
                                        setSelectedLeadIds(Array.from(new Set([...selectedLeadIds, ...filteredLeads.map((l: any) => l._id)])));
                                      } else {
                                        const filteredSet = new Set(filteredLeads.map((l: any) => l._id));
                                        setSelectedLeadIds((prev) => prev.filter((id) => !filteredSet.has(id)));
                                      }
                                    }}
                                    title="Select all visible leads"
                                  />
                                </th>
                                <th>Lead</th>
                                <th>Source & Priority</th>
                                <th>Stage</th>
                                <th>Assigned To</th>
                                <th>Value</th>
                                <th>Actions</th>
                              </tr>
                            </thead>}
                            <tbody>
                              {filteredLeads.length === 0 ? (
                                <tr>
                                  <td colSpan={7} style={{ padding: '36px 16px', textAlign: 'center' }}>
                                    <div style={{ color: '#0F172A', fontWeight: 900, fontSize: '14px' }}>{leads.length === 0 ? 'No leads are available for your team yet.' : 'No leads match these filters.'}</div>
                                    <div style={{ color: '#64748B', fontSize: '12px', marginTop: '5px' }}>{leads.length === 0 ? 'Leads assigned to your manager workspace will appear here.' : 'Clear the search or choose another status filter.'}</div>
                                    {leads.length > 0 && (leadSearch || leadFilter !== 'all') && <button type="button" onClick={() => { setLeadSearch(''); setLeadFilter('all'); }} style={{ marginTop: '12px', padding: '7px 12px', borderRadius: '8px', border: '1px solid #BFDBFE', background: '#EFF6FF', color: '#1D4ED8', fontWeight: 800, cursor: 'pointer' }}>Clear filters</button>}
                                  </td>
                                </tr>
                              ) : filteredLeads.map((l: any) => {
                                const prio = l.priority || 'Medium';
                                const prioStyle = prio === 'Urgent'
                                  ? { bg: '#FFE4E6', color: '#1E3A8A' }
                                  : prio === 'High'
                                    ? { bg: '#FEF3C7', color: '#1E3A8A' }
                                    : { bg: '#E0F2FE', color: '#0369A1' };
                                const stage = l.lifecycleStage || 'New';
                                const stageStyle = stage.toLowerCase().includes('negotiation')
                                  ? { bg: '#EDE9FE', color: '#1E3A8A' }
                                  : stage.toLowerCase().includes('proposal')
                                    ? { bg: '#DCFCE7', color: '#1E3A8A' }
                                    : { bg: '#F1F5F9', color: '#334155' };
                                const initials = (l.customerName || 'L').split(' ').map((w: string) => w[0]).slice(0, 2).join('').toUpperCase();

                                return (
                                  <tr
                                    key={l._id}
                                    onClick={(e) => {
                                      if ((e.target as HTMLElement).closest('button, a, input, select')) return;
                                      setInfoLead(l);
                                    }}
                                    style={{ cursor: 'pointer' }}
                                  >
                                    <td>
                                      <input
                                        type="checkbox"
                                        checked={selectedLeadIds.includes(l._id)}
                                        onChange={(e) =>
                                          setSelectedLeadIds((prev) =>
                                            e.target.checked ? [...prev, l._id] : prev.filter((id) => id !== l._id)
                                          )
                                        }
                                      />
                                    </td>
                                    <td>
                                      <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                                        <div style={{ width: '32px', height: '32px', borderRadius: '50%', background: '#EFF6FF', color: '#1D4ED8', fontWeight: 900, fontSize: '11px', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                                          {initials}
                                        </div>
                                        <div>
                                          <div style={{ fontWeight: 900, color: '#0F172A' }}>{l.customerName}</div>
                                          <div style={{ fontSize: '11px', color: '#64748B' }}>{l.leadId} · {l.phone}</div>
                                        </div>
                                      </div>
                                    </td>
                                    <td>
                                      <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', alignItems: 'center' }}>
                                        <span style={{ padding: '3px 8px', borderRadius: '6px', fontSize: '11px', fontWeight: 800, background: '#F1F5F9', color: '#334155' }}>
                                          {l.source || 'CRM'}
                                        </span>
                                        <span style={{ padding: '3px 8px', borderRadius: '6px', fontSize: '11px', fontWeight: 800, background: prioStyle.bg, color: prioStyle.color }}>
                                          {prio}
                                        </span>
                                      </div>
                                    </td>
                                    <td onClick={(e) => e.stopPropagation()}>
                                      <select
                                        aria-label={`Change stage for ${l.customerName || 'lead'}`}
                                        value={stage}
                                        onChange={async (e) => {
                                          const nextStage = e.target.value;
                                          let lostReason = '';
                                          if (nextStage === 'Lost') {
                                            const r = window.prompt('Enter reason for marking lead as Lost:', '');
                                            if (r === null || !r.trim()) return;
                                            lostReason = r.trim();
                                          }
                                          try {
                                            const res = await fetch(`${apiBaseUrl}/sales-manager/leads/${l._id}/status`, { method: 'PATCH', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ status: nextStage, stage: nextStage, lifecycleStage: nextStage, ...(lostReason ? { lostReason } : {}) }) });
                                            if (!res.ok) throw new Error('Failed to update stage');
                                            await loadManagerDashboard();
                                            setBanner(`Updated ${l.customerName || 'lead'} stage to ${nextStage}.`);
                                          } catch (err: any) {
                                            setBanner(err?.message || 'Failed to update stage');
                                          }
                                        }}
                                        style={{ padding: '4px 10px', borderRadius: '999px', fontSize: '11px', fontWeight: 800, border: '1px solid #CBD5E1', background: stageStyle.bg, color: stageStyle.color, cursor: 'pointer', outline: 'none' }}
                                      >
                                        {['New', 'Assigned', 'Contacted', 'Interested', 'Qualified', 'Proposal Sent', 'Negotiation', 'Won', 'Lost'].map((stOpt) => (
                                          <option key={stOpt} value={stOpt}>{stOpt}</option>
                                        ))}
                                      </select>
                                    </td>
                                    <td>
                                      {l.assignedTo?.name ? (
                                        <div>
                                          <span style={{ padding: '4px 10px', borderRadius: '999px', fontSize: '11px', fontWeight: 800, background: '#ECFDF5', color: '#065F46' }}>
                                            {l.assignedTo.name}
                                          </span>
                                          {(l.assignedAt || l.updatedAt || l.createdAt) && (
                                            <div style={{ fontSize: '10px', color: '#64748B', marginTop: '3px', whiteSpace: 'nowrap' }}>
                                              {new Date(l.assignedAt || l.updatedAt || l.createdAt).toLocaleString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })}
                                            </div>
                                          )}
                                        </div>
                                      ) : (
                                        <span style={{ padding: '4px 10px', borderRadius: '999px', fontSize: '11px', fontWeight: 800, background: '#FFE4E6', color: '#1E3A8A' }}>
                                          Unassigned
                                        </span>
                                      )}
                                    </td>
                                    <td style={{ fontWeight: 900, color: '#1E3A8A' }}>{fmtINR(l.estimatedBudget || l.estimatedValue || 0)}</td>
                                    <td>
                                      <div className="sales-manager-lead-row-actions" style={{ display: 'flex', flexWrap: 'nowrap', gap: '5px', alignItems: 'center' }}>
                                        <a href={`tel:${l.phone || ''}`} style={{ padding: '5px 8px', borderRadius: '7px', fontSize: '11px', fontWeight: 700, border: '1px solid #86EFAC', background: '#DCFCE7', color: '#15803D', textDecoration: 'none', whiteSpace: 'nowrap' }}>
                                          Call
                                        </a>
                                        <a href={`https://wa.me/${(l.phone || '').replace(/\D/g, '')}`} target="_blank" rel="noreferrer" style={{ padding: '5px 8px', borderRadius: '7px', fontSize: '11px', fontWeight: 700, border: '1px solid #6EE7B7', background: '#D1FAE5', color: '#065F46', textDecoration: 'none', whiteSpace: 'nowrap' }}>
                                          WhatsApp
                                        </a>
                                        {l.email ? (
                                          <a href={`mailto:${l.email}`} style={{ padding: '5px 8px', borderRadius: '7px', fontSize: '11px', fontWeight: 700, border: '1px solid #7DD3FC', background: '#E0F2FE', color: '#0369A1', textDecoration: 'none', whiteSpace: 'nowrap' }}>
                                            Email
                                          </a>
                                        ) : (
                                          <button
                                            type="button"
                                            onClick={async () => {
                                              const nextEmail = window.prompt(`Add email for ${l.customerName || 'Lead'}:`, '');
                                              if (!nextEmail || !nextEmail.trim()) return;
                                              try {
                                                const res = await fetch(`${apiBaseUrl}/business-admin/leads/${l._id}`, { method: 'PUT', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ email: nextEmail.trim() }) });
                                                if (!res.ok) throw new Error('Failed to save email');
                                                await loadManagerDashboard();
                                                setBanner(`Email added for ${l.customerName || 'lead'}.`);
                                              } catch (err: any) {
                                                setBanner(err?.message || 'Failed to save email');
                                              }
                                            }}
                                            style={{ padding: '5px 8px', borderRadius: '7px', fontSize: '11px', fontWeight: 700, border: '1px solid #93C5FD', background: '#EFF6FF', color: '#1D4ED8', cursor: 'pointer', whiteSpace: 'nowrap' }}
                                          >
                                            + Email
                                          </button>
                                        )}
                                        <button type="button" onClick={() => setInfoLead(l)} style={{ padding: '5px 8px', borderRadius: '7px', fontSize: '11px', fontWeight: 700, border: '1px solid #C4B5FD', background: '#EDE9FE', color: '#5B21B6', cursor: 'pointer', whiteSpace: 'nowrap' }}>
                                          Details
                                        </button>
                                        <button type="button" onClick={() => setAssignModalLead(l)} style={{ padding: '5px 8px', borderRadius: '7px', fontSize: '11px', fontWeight: 700, border: '1px solid #C7D2FE', background: '#EEF2FF', color: '#3730A3', cursor: 'pointer', whiteSpace: 'nowrap' }}>
                                          Assign lead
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
                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: '12px' }}>
                          {filteredLeads.length === 0 ? (
                            <div className="sales-manager-lead-empty-state">
                              <div style={{ color: '#0F172A', fontWeight: 900, fontSize: '14px' }}>{leads.length === 0 ? 'No leads are available for your team yet.' : 'No leads match these filters.'}</div>
                              <div style={{ color: '#64748B', fontSize: '12px', marginTop: '5px' }}>{leads.length === 0 ? 'Leads assigned to your manager workspace will appear here.' : 'Clear the search or choose another status filter.'}</div>
                              {leads.length > 0 && (leadSearch || leadFilter !== 'all') && <button type="button" onClick={() => { setLeadSearch(''); setLeadFilter('all'); }}>Clear filters</button>}
                            </div>
                          ) : filteredLeads.map((l: any) => {
                            const prio = l.priority || 'Medium';
                            const prioStyle = prio === 'Urgent'
                              ? { bg: '#FFE4E6', color: '#1E3A8A' }
                              : prio === 'High'
                                ? { bg: '#FEF3C7', color: '#1E3A8A' }
                                : { bg: '#E0F2FE', color: '#0369A1' };
                            const stage = l.lifecycleStage || 'New';
                            const stageStyle = stage.toLowerCase().includes('negotiation')
                              ? { bg: '#EDE9FE', color: '#1E3A8A' }
                              : stage.toLowerCase().includes('proposal')
                                ? { bg: '#DCFCE7', color: '#1E3A8A' }
                                : { bg: '#F1F5F9', color: '#334155' };
                            const initials = (l.customerName || 'L').split(' ').map((w: string) => w[0]).slice(0, 2).join('').toUpperCase();
                            const isSelected = selectedLeadIds.includes(l._id);

                            return (
                              <div
                                key={l._id}
                                className="sales-card sales-sheen-card"
                                style={{
                                  padding: '14px',
                                  borderRadius: '14px',
                                  border: isSelected ? '2px solid #2563EB' : '1px solid #E2E8F0',
                                  background: isSelected ? '#EFF6FF' : '#FFFFFF',
                                  display: 'flex',
                                  flexDirection: 'column',
                                  gap: '10px',
                                }}
                              >
                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '8px' }}>
                                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                                    <div style={{ width: '36px', height: '36px', borderRadius: '50%', background: '#EFF6FF', color: '#1D4ED8', fontWeight: 900, fontSize: '12px', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                                      {initials}
                                    </div>
                                    <div>
                                      <div style={{ fontWeight: 900, color: '#0F172A', fontSize: '14px' }}>{l.customerName}</div>
                                      <div style={{ fontSize: '11px', color: '#64748B' }}>{l.leadId} · {l.phone}</div>
                                    </div>
                                  </div>
                                  <input
                                    type="checkbox"
                                    checked={isSelected}
                                    onChange={(e) =>
                                      setSelectedLeadIds((prev) =>
                                        e.target.checked ? [...prev, l._id] : prev.filter((id) => id !== l._id)
                                      )
                                    }
                                  />
                                </div>
                                <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                                  <span style={{ padding: '3px 8px', borderRadius: '6px', fontSize: '11px', fontWeight: 800, background: '#F1F5F9', color: '#334155' }}>
                                    {l.source || 'CRM'}
                                  </span>
                                  <span style={{ padding: '3px 8px', borderRadius: '6px', fontSize: '11px', fontWeight: 800, background: prioStyle.bg, color: prioStyle.color }}>
                                    {prio}
                                  </span>
                                  <span style={{ padding: '3px 8px', borderRadius: '6px', fontSize: '11px', fontWeight: 800, background: stageStyle.bg, color: stageStyle.color }}>
                                    {stage}
                                  </span>
                                </div>
                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingTop: '8px', borderTop: '1px solid #F1F5F9' }}>
                                  {l.assignedTo?.name ? (
                                    <span style={{ padding: '3px 9px', borderRadius: '999px', fontSize: '11px', fontWeight: 800, background: '#ECFDF5', color: '#1E3A8A' }}>
                                      {l.assignedTo.name}
                                    </span>
                                  ) : (
                                    <span style={{ padding: '3px 9px', borderRadius: '999px', fontSize: '11px', fontWeight: 800, background: '#FFE4E6', color: '#1E3A8A' }}>
                                      Unassigned
                                    </span>
                                  )}
                                  <span style={{ fontWeight: 900, color: '#1E3A8A', fontSize: '14px' }}>
                                    {fmtINR(l.estimatedBudget || l.estimatedValue || 0)}
                                  </span>
                                </div>
                                <div className="sales-manager-lead-row-actions" style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '5px', paddingTop: '4px' }}>
                                  <a href={`tel:${l.phone || ''}`} style={{ padding: '5px 6px', borderRadius: '6px', fontSize: '10.5px', fontWeight: 800, background: '#1E3A8A', color: '#FFFFFF', textDecoration: 'none', textAlign: 'center' }}>
                                    Call
                                  </a>
                                  <a href={`https://wa.me/${(l.phone || '').replace(/\D/g, '')}`} target="_blank" rel="noreferrer" style={{ padding: '5px 6px', borderRadius: '6px', fontSize: '10.5px', fontWeight: 800, background: '#1E3A8A', color: '#FFFFFF', textDecoration: 'none', textAlign: 'center' }}>
                                    WhatsApp
                                  </a>
                                  <a href={`mailto:${l.email || ''}`} style={{ padding: '5px 6px', borderRadius: '6px', fontSize: '10.5px', fontWeight: 800, background: '#2563EB', color: '#FFFFFF', textDecoration: 'none', textAlign: 'center' }}>
                                    Email
                                  </a>
                                  <button type="button" onClick={() => setInfoLead(l)} style={{ padding: '5px 6px', borderRadius: '6px', fontSize: '10.5px', fontWeight: 800, background: '#3E103E', color: '#FDE68A', border: 'none', cursor: 'pointer' }}>
                                    Details
                                  </button>
                                  <button type="button" onClick={() => setAssignModalLead(l)} style={{ gridColumn: '1 / -1', padding: '6px', borderRadius: '6px', fontSize: '11px', fontWeight: 900, background: '#1E3A8A', color: '#FFFFFF', border: 'none', cursor: 'pointer' }}>
                                    Assign lead
                                  </button>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>

                    {/* Assign Lead Modal (Premium, Animated, Load-Balanced) */}
                    {assignModalLead && (
                      <div
                        style={{
                          position: 'fixed',
                          inset: 0,
                          backgroundColor: 'rgba(15, 23, 42, 0.55)',
                          backdropFilter: 'blur(8px)',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          zIndex: 9999,
                          padding: '20px',
                          animation: 'modalBackdropFade 0.35s ease-out forwards',
                        }}
                      >
                        <div
                          style={{
                            width: '100%',
                            maxWidth: '560px',
                            maxHeight: '90vh',
                            overflow: 'hidden',
                            borderRadius: '22px',
                            background: '#FFFFFF',
                            display: 'flex',
                            flexDirection: 'column',
                            boxShadow: '0 25px 50px -12px rgba(15, 23, 42, 0.25)',
                            animation: 'modalSlideUp 0.4s cubic-bezier(0.16, 1, 0.3, 1) forwards',
                            opacity: 0,
                            transform: 'translateY(20px)',
                            animationFillMode: 'forwards',
                          }}
                        >
                          <div
                            style={{
                              background: 'linear-gradient(135deg, #0F172A 0%, #1E3A8A 55%, #1E3A8A 100%)',
                              padding: '20px 24px',
                              color: '#FFFFFF',
                              display: 'flex',
                              justifyContent: 'space-between',
                              alignItems: 'center',
                              borderBottom: '1px solid rgba(255,255,255,0.08)',
                            }}
                          >
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                              <div style={{ fontSize: '10px', fontWeight: 900, color: '#FDE68A', letterSpacing: '0.12em', textTransform: 'uppercase' }}>Assign Lead</div>
                              <h3 style={{ margin: 0, fontSize: '18px', fontWeight: 800, letterSpacing: '-0.02em' }}>
                                {assignModalLead.customerName}
                              </h3>
                              <div style={{ fontSize: '12px', color: '#93C5FD', fontWeight: 700 }}>
                                {assignModalLead.leadId} · {assignModalLead.priority || 'Medium'} priority
                              </div>
                            </div>
                            <button type="button" onClick={() => setAssignModalLead(null)} style={{ background: 'rgba(255,255,255,0.12)', color: '#FFFFFF', border: '1px solid rgba(255,255,255,0.25)', borderRadius: '10px', padding: '8px 12px', fontWeight: 800, fontSize: '13px', cursor: 'pointer', backdropFilter: 'blur(4px)' }}>
                              Close
                            </button>
                          </div>
                          <div style={{ padding: '20px 24px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '10px' }}>
                            <div style={{ fontSize: '11.5px', fontWeight: 800, color: '#475569', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: '4px' }}>
                              Choose Sales Executive (fewest leads first)
                            </div>
                            {teamMembers.length === 0 ? (
                              <div style={{ padding: '30px', textAlign: 'center', color: '#64748B' }}>
                                <div style={{ fontWeight: 800, color: '#0F172A' }}>No team members available</div>
                                <div style={{ fontSize: '12px', color: '#64748B', marginTop: '4px' }}>Add sales executives to assign leads.</div>
                              </div>
                            ) : (
                              <>{assignTeamOptions}</>
                            )}
                          </div>
                        </div>
                        <style>{`
                      @keyframes modalBackdropFade {
                        from { opacity: 0; }
                        to { opacity: 1; }
                      }
                      @keyframes modalSlideUp {
                        from { opacity: 0; transform: translateY(30px) scale(0.97); }
                        to { opacity: 1; transform: translateY(0) scale(1); }
                      }
                      @keyframes itemFadeIn {
                        from { opacity: 0; transform: translateY(12px); }
                        to { opacity: 1; transform: translateY(0); }
                      }
                    `}</style>
                      </div>
                    )}

                    {/* Lead 360 Info Modal - Full Lead Details */}
                    {infoLead && (() => {
                      const stages = ['New', 'Under Review', 'Assigned', 'Contacted', 'Requirement Gathering', 'Interested', 'Qualified', 'Proposal Sent', 'Negotiation', 'Won', 'Lost', 'On Hold'];
                      const curStage = infoLead.lifecycleStage || 'New';
                      const curIdx = stages.indexOf(curStage);
                      const leadFollowUps = (followUps || []).filter((f: any) => String(f.lead?._id || f.lead || '') === String(infoLead._id) || String(f.leadId || '') === String(infoLead.leadId || '') || (infoLead.phone && (String(f.customerPhone || f.phone || '') === String(infoLead.phone))) || (infoLead.customerName && String(f.customerName || '').toLowerCase() === String(infoLead.customerName).toLowerCase()));
                      const timeline = Array.isArray(infoLead.timeline) ? [...infoLead.timeline].reverse() : [];
                      return (
                        <div style={{ position: 'fixed', inset: 0, backgroundColor: 'rgba(15, 23, 42, 0.55)', backdropFilter: 'blur(4px)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 9999, padding: '16px' }}>
                          <div style={{ width: '100%', maxWidth: '1040px', maxHeight: '90vh', background: '#F8FAFC', borderRadius: '18px', border: '1px solid #E2E8F0', boxShadow: '0 24px 60px rgba(15, 23, 42, 0.3)', display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
                            {/* Sticky Top Action Bar */}
                            <div style={{ padding: '12px 18px', background: '#FFFFFF', borderBottom: '1px solid #E2E8F0', display: 'flex', flexWrap: 'wrap', gap: '8px', alignItems: 'center', justifyContent: 'space-between' }}>
                              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', alignItems: 'center' }}>
                                <button type="button" aria-label="Back" onClick={() => setInfoLead(null)} style={{ width: 34, height: 34, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', border: '1px solid #CBD5E1', borderRadius: '9px', background: '#F8FAFC', color: '#3730A3', fontSize: 17, fontWeight: 800, cursor: 'pointer' }}>←</button>
                                {infoLead.phone && <a href={`tel:${infoLead.phone}`} style={{ padding: '7px 13px', borderRadius: '9px', border: '1px solid #86EFAC', background: '#DCFCE7', color: '#15803D', fontWeight: 800, fontSize: '12px', textDecoration: 'none' }}>Direct Call</a>}
                                {infoLead.phone && <a href={`https://wa.me/${String(infoLead.phone).replace(/\D/g, '')}`} target="_blank" rel="noreferrer" style={{ padding: '7px 13px', borderRadius: '9px', border: '1px solid #6EE7B7', background: '#D1FAE5', color: '#065F46', fontWeight: 800, fontSize: '12px', textDecoration: 'none' }}>WhatsApp</a>}
                                {infoLead.email && <a href={`mailto:${infoLead.email}`} style={{ padding: '7px 13px', borderRadius: '9px', border: '1px solid #93C5FD', background: '#DBEAFE', color: '#1E40AF', fontWeight: 800, fontSize: '12px', textDecoration: 'none' }}>Email</a>}
                                <button type="button" onClick={() => { const target = infoLead; setInfoLead(null); setAssignModalLead(target); }} style={{ padding: '7px 13px', borderRadius: '9px', border: '1px solid #C7D2FE', background: '#EEF2FF', color: '#3730A3', fontWeight: 800, fontSize: '12px', cursor: 'pointer' }}>Reassign</button>
                              </div>
                              <button type="button" onClick={() => setInfoLead(null)} style={{ padding: '6px 12px', borderRadius: '8px', border: '1px solid #CBD5E1', background: '#FFFFFF', color: '#475569', fontWeight: 800, fontSize: '12px', cursor: 'pointer' }}>Close</button>
                            </div>

                            {/* 2-Column Body */}
                            <div style={{ display: 'grid', gridTemplateColumns: 'minmax(240px, 280px) 1fr', gap: '16px', padding: '16px', overflowY: 'auto' }}>
                              {/* Left Status & Progress */}
                              <div style={{ background: '#FFFFFF', borderRadius: '14px', border: '1px solid #E2E8F0', padding: '14px', display: 'flex', flexDirection: 'column', gap: '14px', alignSelf: 'start' }}>
                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '6px' }}>
                                  <span style={{ fontSize: '11px', fontWeight: 900, color: '#64748B', textTransform: 'uppercase' }}>LEAD STATUS</span>
                                  <span style={{ padding: '3px 9px', borderRadius: '999px', fontSize: '11px', fontWeight: 800, background: '#EEF2FF', color: '#3730A3' }}>• {curStage}</span>
                                </div>
                                <div style={{ borderTop: '1px solid #F1F5F9', paddingTop: '10px', display: 'grid', gap: '6px', fontSize: '12px' }}>
                                  <div style={{ fontWeight: 800, color: '#0F172A' }}>Assigned team</div>
                                  <div style={{ display: 'flex', justifyContent: 'space-between' }}><span style={{ color: '#64748B' }}>Sales employee</span><strong style={{ color: '#0369A1' }}>{infoLead.assignedTo?.name || 'Unassigned'}</strong></div>
                                  <div style={{ display: 'flex', justifyContent: 'space-between' }}><span style={{ color: '#64748B' }}>Value</span><strong style={{ color: '#065F46' }}>{fmtINR(infoLead.estimatedBudget || infoLead.estimatedValue || 0)}</strong></div>
                                </div>
                                <div style={{ borderTop: '1px solid #F1F5F9', paddingTop: '10px' }}>
                                  <div style={{ fontWeight: 800, color: '#0F172A', fontSize: '12px', marginBottom: '8px' }}>Lead progress</div>
                                  <div style={{ display: 'grid', gap: '6px' }}>
                                    {stages.map((st, idx) => {
                                      const active = st === curStage;
                                      const done = curIdx > idx && curIdx !== -1;
                                      return (
                                        <div key={st} style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '11.5px', fontWeight: active ? 800 : 600, color: active ? '#4F46E5' : done ? '#059669' : '#64748B' }}>
                                          <span style={{ width: 8, height: 8, borderRadius: '999px', background: active ? '#4F46E5' : done ? '#059669' : '#CBD5E1', flexShrink: 0 }} />
                                          {st}
                                        </div>
                                      );
                                    })}
                                  </div>
                                </div>
                              </div>

                              {/* Right Details & Activity */}
                              <div style={{ display: 'grid', gap: '14px', alignContent: 'start' }}>
                                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '14px' }}>
                                  <div style={{ background: '#FFFFFF', borderRadius: '14px', border: '1px solid #E2E8F0', padding: '14px' }}>
                                    <div style={{ fontSize: '13px', fontWeight: 900, color: '#3730A3', marginBottom: '10px' }}>Customer</div>
                                    <div style={{ display: 'grid', gap: '7px', fontSize: '12px' }}>
                                      <div style={{ display: 'flex', justifyContent: 'space-between' }}><span style={{ color: '#64748B' }}>Customer</span><strong>{infoLead.customerName || 'N/A'}</strong></div>
                                      <div style={{ display: 'flex', justifyContent: 'space-between' }}><span style={{ color: '#64748B' }}>Lead ID</span><strong>{infoLead.leadId || 'N/A'}</strong></div>
                                      <div style={{ display: 'flex', justifyContent: 'space-between' }}><span style={{ color: '#64748B' }}>Received</span><strong>{infoLead.createdAt ? new Date(infoLead.createdAt).toLocaleString('en-IN') : 'N/A'}</strong></div>
                                      <div style={{ display: 'flex', justifyContent: 'space-between' }}><span style={{ color: '#64748B' }}>Mobile</span><strong>{infoLead.phone || 'N/A'}</strong></div>
                                      <div style={{ display: 'flex', justifyContent: 'space-between' }}><span style={{ color: '#64748B' }}>Lead source</span><strong>{infoLead.source || 'CRM'}</strong></div>
                                    </div>
                                  </div>
                                  <div style={{ background: '#FFFFFF', borderRadius: '14px', border: '1px solid #E2E8F0', padding: '14px' }}>
                                    <div style={{ fontSize: '13px', fontWeight: 900, color: '#3730A3', marginBottom: '10px' }}>Project requirements</div>
                                    <div style={{ display: 'grid', gap: '7px', fontSize: '12px' }}>
                                      <div style={{ display: 'flex', justifyContent: 'space-between' }}><span style={{ color: '#64748B' }}>Project</span><strong>{infoLead.productInterestedIn || infoLead.projectType || 'General'}</strong></div>
                                      <div style={{ display: 'flex', justifyContent: 'space-between' }}><span style={{ color: '#64748B' }}>Type</span><strong>{infoLead.projectType || infoLead.productInterestedIn || 'General'}</strong></div>
                                      <div style={{ display: 'flex', justifyContent: 'space-between' }}><span style={{ color: '#64748B' }}>Requirements</span><strong>{infoLead.requirements || infoLead.notes || '-'}</strong></div>
                                      <div style={{ display: 'flex', justifyContent: 'space-between' }}><span style={{ color: '#64748B' }}>Priority</span><strong>{infoLead.priority || 'Medium'}</strong></div>
                                    </div>
                                  </div>
                                </div>

                                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '14px' }}>
                                  <div style={{ background: '#FFFFFF', borderRadius: '14px', border: '1px solid #E2E8F0', padding: '14px' }}>
                                    <div style={{ fontSize: '13px', fontWeight: 900, color: '#3730A3', marginBottom: '10px' }}>Follow-ups · {leadFollowUps.length}</div>
                                    {leadFollowUps.length ? (
                                      <div style={{ display: 'grid', gap: '8px' }}>
                                        {leadFollowUps.slice(0, 5).map((f: any, fi: number) => (
                                          <div key={f._id || fi} style={{ padding: '8px 10px', borderRadius: '9px', background: '#F8FAFC', border: '1px solid #E2E8F0', fontSize: '11.5px' }}>
                                            <div style={{ fontWeight: 800, color: '#0F172A' }}>{f.followUpType || 'Phone Call'} · {f.status || 'Upcoming'}</div>
                                            <div style={{ color: '#64748B', marginTop: '2px' }}>{f.followUpDate ? new Date(f.followUpDate).toLocaleDateString('en-IN') : ''}{f.followUpTime ? ` • ${f.followUpTime}` : ''}</div>
                                          </div>
                                        ))}
                                      </div>
                                    ) : <div style={{ fontSize: '12px', color: '#64748B' }}>No follow-ups recorded.</div>}
                                  </div>

                                  <div style={{ background: '#FFFFFF', borderRadius: '14px', border: '1px solid #E2E8F0', padding: '14px' }}>
                                    <div style={{ fontSize: '13px', fontWeight: 900, color: '#3730A3', marginBottom: '10px' }}>Recent activity · {timeline.length}</div>
                                    {timeline.length ? (
                                      <div style={{ display: 'grid', gap: '8px', maxHeight: '220px', overflowY: 'auto' }}>
                                        {timeline.slice(0, 8).map((act: any, ai: number) => (
                                          <div key={ai} style={{ fontSize: '11.5px', borderBottom: '1px dashed #E2E8F0', paddingBottom: '6px' }}>
                                            <div style={{ fontWeight: 800, color: '#1E40AF' }}>{act.title || act.type || 'Activity'}</div>
                                            {act.description && <div style={{ color: '#475569' }}>{act.description}</div>}
                                            <div style={{ fontSize: '10.5px', color: '#64748B' }}>{act.createdAt ? new Date(act.createdAt).toLocaleString('en-IN') : ''}</div>
                                          </div>
                                        ))}
                                      </div>
                                    ) : <div style={{ fontSize: '12px', color: '#64748B' }}>No recent activity recorded.</div>}
                                  </div>
                                </div>
                              </div>
                            </div>
                          </div>
                        </div>
                      );
                    })()}
                  </div>
                );
              })()}

              {/* TAB 4: PIPELINE & DEALS */}
              {tab === 'pipeline' && (() => {
                const openDeals = deals.filter((d: any) => !['Won', 'Lost'].includes(d.stage));
                const wonDeals = deals.filter((d: any) => d.stage === 'Won');
                const totalDealVal = openDeals.reduce((s: number, d: any) => s + Number(d.dealValue || 0), 0);
                const weightedForecast = openDeals.reduce((s: number, d: any) => s + (Number(d.dealValue || 0) * Number(d.probability || 0)) / 100, 0);
                const avgProb = openDeals.length > 0 ? Math.round(openDeals.reduce((s: number, d: any) => s + Number(d.probability || 0), 0) / openDeals.length) : 0;
                const filteredDeals = deals.filter((d: any) => {
                  const st = (d.stage || '').toLowerCase();
                  if (dealFilter === 'Closed Won' && d.stage !== 'Won') return false;
                  if (dealFilter !== 'all' && dealFilter !== 'Closed Won' && !st.includes(dealFilter.toLowerCase())) return false;
                  const q = dealSearch.trim().toLowerCase();
                  if (!q) return true;
                  return (
                    (d.dealName || '').toLowerCase().includes(q) ||
                    (d.dealId || '').toLowerCase().includes(q) ||
                    (d.customerName || '').toLowerCase().includes(q) ||
                    (d.owner?.name || d.ownerName || '').toLowerCase().includes(q) ||
                    (d.customer?.assignedEmployee?.name || '').toLowerCase().includes(q)
                  );
                });

                return (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                    <div className="sales-stagger" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: '12px', flexShrink: 0 }}>
                      <div className="sales-card sales-kpi-card sales-sheen-card" style={{ padding: '14px 16px', background: 'linear-gradient(135deg, #EFF6FF, #FFFFFF)', borderLeft: '4px solid #2563EB' }}>
                        <div style={{ fontSize: '10px', fontWeight: 900, color: '#1E40AF', textTransform: 'uppercase' }}>Total Active Deals</div>
                        <div style={{ fontSize: '24px', fontWeight: 900, color: '#0F172A', marginTop: '4px' }}>{openDeals.length}</div>
                        <div style={{ fontSize: '11px', color: '#64748B', fontWeight: 700, marginTop: '2px' }}>{wonDeals.length} won · {filteredDeals.length} shown</div>
                      </div>
                      <div className="sales-card sales-kpi-card sales-sheen-card" style={{ padding: '14px 16px', background: 'linear-gradient(135deg, #ECFDF5, #FFFFFF)', borderLeft: '4px solid #1E3A8A' }}>
                        <div style={{ fontSize: '10px', fontWeight: 900, color: '#1E3A8A', textTransform: 'uppercase' }}>Total Pipeline Value</div>
                        <div style={{ fontSize: '24px', fontWeight: 900, color: '#1E3A8A', marginTop: '4px' }}>{fmtINR(totalDealVal)}</div>
                        <div style={{ fontSize: '11px', color: '#64748B', fontWeight: 700, marginTop: '2px' }}>Open team pipeline</div>
                      </div>
                      <div className="sales-card sales-kpi-card sales-sheen-card" style={{ padding: '14px 16px', background: 'linear-gradient(135deg, #FAF5FF, #FFFFFF)', borderLeft: '4px solid #1E3A8A' }}>
                        <div style={{ fontSize: '10px', fontWeight: 900, color: '#1E3A8A', textTransform: 'uppercase' }}>Weighted Forecast</div>
                        <div style={{ fontSize: '24px', fontWeight: 900, color: '#1E3A8A', marginTop: '4px' }}>{fmtINR(Math.round(weightedForecast))}</div>
                        <div style={{ fontSize: '11px', color: '#64748B', fontWeight: 700, marginTop: '2px' }}>Probability-adjusted</div>
                      </div>
                      <div className="sales-card sales-kpi-card sales-sheen-card" style={{ padding: '14px 16px', background: 'linear-gradient(135deg, #FFFBEB, #FFFFFF)', borderLeft: '4px solid #1E3A8A' }}>
                        <div style={{ fontSize: '10px', fontWeight: 900, color: '#1E3A8A', textTransform: 'uppercase' }}>Avg Win Probability</div>
                        <div style={{ fontSize: '24px', fontWeight: 900, color: '#1E3A8A', marginTop: '4px' }}>{avgProb}%</div>
                        <div style={{ fontSize: '11px', color: '#64748B', fontWeight: 700, marginTop: '2px' }}>Across open deals</div>
                      </div>
                    </div>

                    <div className="sales-card sales-card-anim" style={{ padding: '18px', display: 'flex', flexDirection: 'column', gap: '14px', borderTop: '4px solid #1E3A8A' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
                        <div>
                          <h3 style={{ margin: 0, fontSize: '16px', fontWeight: 900, color: '#0F172A' }}>Team Pipeline & Deals ({filteredDeals.length})</h3>
                          <div style={{ fontSize: '12px', color: '#64748B', marginTop: '2px' }}>Track deal stages, win probability, and revenue forecast across your team</div>
                        </div>
                        <div style={{ display: 'inline-flex', background: '#F1F5F9', padding: '3px', borderRadius: '10px', border: '1px solid #CBD5E1' }}>
                          <button type="button" onClick={() => setDealViewMode('table')} style={{ padding: '6px 12px', borderRadius: '7px', fontSize: '12px', fontWeight: 800, border: 'none', cursor: 'pointer', background: dealViewMode === 'table' ? '#1E3A8A' : 'transparent', color: dealViewMode === 'table' ? '#FFFFFF' : '#475569' }}>Table</button>
                          <button type="button" onClick={() => setDealViewMode('cards')} style={{ padding: '6px 12px', borderRadius: '7px', fontSize: '12px', fontWeight: 800, border: 'none', cursor: 'pointer', background: dealViewMode === 'cards' ? '#1E3A8A' : 'transparent', color: dealViewMode === 'cards' ? '#FFFFFF' : '#475569' }}>Cards</button>
                        </div>
                      </div>

                      <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: '10px', padding: '10px 12px', background: '#F8FAFC', borderRadius: '10px', border: '1px solid #E2E8F0' }}>
                        <input type="text" value={dealSearch} onChange={(e) => setDealSearch(e.target.value)} placeholder="Search deal name, ID, client, or owner..." className="sales-input" style={{ flex: '1 1 240px', maxWidth: '340px', background: '#FFFFFF' }} />
                        <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                          {['all', 'Negotiation', 'Proposal', 'Qualification', 'Closed Won'].map((f) => (
                            <button key={f} type="button" onClick={() => setDealFilter(f as any)} style={{ padding: '6px 12px', borderRadius: '999px', fontSize: '11px', fontWeight: 800, border: dealFilter === f ? '1px solid #1E3A8A' : '1px solid #CBD5E1', background: dealFilter === f ? '#1E3A8A' : '#FFFFFF', color: dealFilter === f ? '#FFFFFF' : '#334155', cursor: 'pointer' }}>
                              {f === 'all' ? `All (${deals.length})` : f}
                            </button>
                          ))}
                        </div>
                      </div>

                      {dealViewMode === 'table' ? (
                        <div className="sales-table-wrap">
                          <table className="sales-table">
                            <thead>
                              <tr>
                                <th>Deal</th>
                                <th>Owner</th>
                                <th>Stage</th>
                                <th>Probability</th>
                                <th>Value</th>
                              </tr>
                            </thead>
                            <tbody>
                              {filteredDeals.map((d: any) => {
                                const prob = Number(d.probability || 0);
                                const st = d.stage || 'Qualification';
                                const stStyle = st.toLowerCase().includes('won')
                                  ? { bg: '#DCFCE7', color: '#1E3A8A' }
                                  : st.toLowerCase().includes('negotiation')
                                    ? { bg: '#EDE9FE', color: '#1E3A8A' }
                                    : { bg: '#E0F2FE', color: '#0369A1' };
                                const initials = (d.customerName || d.dealName || 'D').split(' ').map((w: string) => w[0]).slice(0, 2).join('').toUpperCase();
                                const isExpDeal = expandedMgrDealId === String(d._id);
                                const dealTotal = Number(d.dealValue || d.value || 0);
                                const dealPaid = Number(d.paidAmount || d.amountPaid || 0);
                                const dealRemaining = Math.max(0, dealTotal - dealPaid);
                                const paymentHistory = Array.isArray(d.paymentHistory) ? [...d.paymentHistory].sort((a: any, b: any) => new Date(b.recordedAt || 0).getTime() - new Date(a.recordedAt || 0).getTime()) : [];
                                return (
                                  <React.Fragment key={d._id}>
                                  <tr
                                    onClick={() => {
                                      setExpandedMgrDealId(isExpDeal ? '' : String(d._id));
                                      setDealPaymentInput('');
                                      setDealValueEditId('');
                                      setDealValueInput(String(dealTotal || ''));
                                    }}
                                    style={{ cursor: 'pointer', background: isExpDeal ? '#F8FAFC' : undefined }}
                                  >
                                    <td>
                                      <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                                        <div style={{ width: '34px', height: '34px', borderRadius: '50%', background: 'linear-gradient(135deg, #1E3A8A, #2563EB)', color: '#FFFFFF', fontWeight: 900, fontSize: '11.5px', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                                          {initials}
                                        </div>
                                        <div>
                                          <div style={{ fontWeight: 900, color: '#0F172A' }}>{d.dealName}</div>
                                          <div style={{ fontSize: '11px', color: '#64748B' }}>{d.dealId} · {d.customerName || d.customer?.name || 'Customer not linked'}</div>
                                          <div style={{ fontSize: '11px', color: '#475569', marginTop: '2px' }}>Handled by {d.customer?.assignedEmployee?.name || d.owner?.name || d.ownerName || 'Unassigned'}</div>
                                        </div>
                                      </div>
                                    </td>
                                    <td>
                                      <span style={{ padding: '4px 10px', borderRadius: '999px', fontSize: '11px', fontWeight: 800, background: '#ECFDF5', color: '#1E3A8A' }}>
                                        {d.owner?.name || d.ownerName || 'Team'}
                                      </span>
                                    </td>
                                    <td>
                                      <span style={{ padding: '4px 10px', borderRadius: '999px', fontSize: '11px', fontWeight: 800, background: stStyle.bg, color: stStyle.color }}>
                                        {st}
                                      </span>
                                    </td>
                                    <td>
                                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: '110px' }}>
                                        <div style={{ flex: 1, height: '8px', background: '#E2E8F0', borderRadius: '999px', overflow: 'hidden' }}>
                                          <div style={{ width: `${Math.min(100, prob)}%`, height: '100%', background: 'linear-gradient(90deg, #1E3A8A, #1E3A8A)', borderRadius: '999px' }} />
                                        </div>
                                        <span style={{ fontSize: '11px', fontWeight: 900, color: '#0F172A' }}>{prob}%</span>
                                      </div>
                                    </td>
                                    <td style={{ fontWeight: 900, color: '#1E3A8A' }}>{fmtINR(d.dealValue)}</td>
                                  </tr>
                                  {isExpDeal && (
                                    <tr>
                                      <td colSpan={5} style={{ padding: '14px', background: '#F8FAFC' }}>
                                        <div style={{ background: '#FFFFFF', borderRadius: '14px', border: '1px solid #E2E8F0', padding: '16px', display: 'grid', gap: '14px' }}>
                                          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: '10px' }}>
                                            <div style={{ padding: '10px 12px', borderRadius: '10px', background: '#EEF2FF', border: '1px solid #C7D2FE' }}>
                                              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
                                                <div style={{ fontSize: '10px', fontWeight: 800, color: '#4338CA', textTransform: 'uppercase' }}>Agreed Deal Value</div>
                                                {dealValueEditId !== String(d._id) && (
                                                  <button type="button" onClick={() => { setDealValueInput(String(dealTotal)); setDealValueEditId(String(d._id)); }} style={{ padding: '5px 9px', borderRadius: '7px', border: '1px solid #A5B4FC', background: '#FFFFFF', color: '#3730A3', fontSize: '11px', fontWeight: 800, cursor: 'pointer' }}>Edit value</button>
                                                )}
                                              </div>
                                              {dealValueEditId === String(d._id) ? (
                                                <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap', marginTop: '7px' }}>
                                                  <input type="number" min={Math.max(0.01, dealPaid)} step="0.01" value={dealValueInput} onChange={(e) => setDealValueInput(e.target.value)} aria-label={`Agreed deal value for ${d.dealName || d.dealId}`} disabled={dealValueSavingId === String(d._id)} style={{ width: '130px', maxWidth: '100%', padding: '6px 8px', borderRadius: '7px', border: '1px solid #A5B4FC', background: '#FFFFFF', color: '#3730A3', fontSize: '14px', fontWeight: 800 }} />
                                                  <button type="button" disabled={dealValueSavingId === String(d._id)} onClick={async () => {
                                                    const nextValue = Number(dealValueInput);
                                                    if (!Number.isFinite(nextValue) || nextValue <= 0) { setBanner('Enter a deal value greater than zero.'); return; }
                                                    if (nextValue < dealPaid) { setBanner(`Deal value cannot be lower than the ${fmtINR(dealPaid)} already paid.`); return; }
                                                    setDealValueSavingId(String(d._id));
                                                    try {
                                                      const res = await fetch(`${apiBaseUrl}/sales-manager/deals/${d._id}/value`, { method: 'PATCH', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ dealValue: nextValue }) });
                                                      const result = await res.json().catch(() => ({}));
                                                      if (!res.ok || !result.success) throw new Error(result.message || 'Could not update deal value.');
                                                      setDealValueEditId('');
                                                      await loadManagerDashboard();
                                                      setBanner(`Agreed value updated to ${fmtINR(nextValue)} for ${d.dealId || 'deal'}.`);
                                                    } catch (err: any) {
                                                      setBanner(err?.message || 'Could not update deal value.');
                                                    } finally {
                                                      setDealValueSavingId('');
                                                    }
                                                  }} style={{ padding: '5px 8px', borderRadius: '7px', border: '1px solid #A7F3D0', background: '#ECFDF5', color: '#047857', fontSize: '10.5px', fontWeight: 800, cursor: 'pointer' }}>{dealValueSavingId === String(d._id) ? 'Saving…' : 'Save'}</button>
                                                  <button type="button" disabled={dealValueSavingId === String(d._id)} onClick={() => setDealValueEditId('')} style={{ padding: '5px 8px', borderRadius: '7px', border: '1px solid #CBD5E1', background: '#FFFFFF', color: '#475569', fontSize: '10.5px', fontWeight: 800, cursor: 'pointer' }}>Cancel</button>
                                                </div>
                                              ) : (
                                                <div style={{ fontSize: '18px', fontWeight: 900, color: '#3730A3', marginTop: '2px' }}>{fmtINR(dealTotal)}</div>
                                              )}
                                            </div>
                                            <div style={{ padding: '10px 12px', borderRadius: '10px', background: '#ECFDF5', border: '1px solid #A7F3D0' }}>
                                              <div style={{ fontSize: '10px', fontWeight: 800, color: '#047857', textTransform: 'uppercase' }}>Paid Amount</div>
                                              <div style={{ fontSize: '18px', fontWeight: 900, color: '#065F46', marginTop: '2px' }}>{fmtINR(dealPaid)}</div>
                                            </div>
                                            <div style={{ padding: '10px 12px', borderRadius: '10px', background: '#FFFBEB', border: '1px solid #FDE68A' }}>
                                              <div style={{ fontSize: '10px', fontWeight: 800, color: '#B45309', textTransform: 'uppercase' }}>Remaining Amount</div>
                                              <div style={{ fontSize: '18px', fontWeight: 900, color: '#92400E', marginTop: '2px' }}>{fmtINR(dealRemaining)}</div>
                                            </div>
                                          </div>
                                          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 280px), 1fr))', gap: '12px', borderTop: '1px solid #F1F5F9', paddingTop: '12px' }}>
                                            <div style={{ display: 'grid', gap: '7px', alignContent: 'start', padding: '11px 12px', border: '1px solid #E2E8F0', borderRadius: '10px', background: '#FFFFFF' }}>
                                              <label htmlFor={`deal-stage-${d._id}`} style={{ fontSize: '11px', fontWeight: 900, color: '#475569' }}>DEAL STAGE</label>
                                              <select
                                                id={`deal-stage-${d._id}`}
                                                value={d.stage || 'Qualification'}
                                                onChange={async (e) => {
                                                  const nextStage = e.target.value;
                                                  try {
                                                    const res = await fetch(`${apiBaseUrl}/sales/deals/${d._id}`, { method: 'PUT', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ stage: nextStage }) });
                                                    if (!res.ok) throw new Error('Failed to update deal stage');
                                                    await loadManagerDashboard();
                                                    setBanner(`Deal ${d.dealId || ''} stage updated to ${nextStage}.`);
                                                  } catch (err: any) {
                                                    setBanner(err?.message || 'Failed to update deal stage');
                                                  }
                                                }}
                                                style={{ width: '100%', padding: '8px 10px', borderRadius: '8px', border: '1px solid #CBD5E1', background: '#F8FAFC', fontSize: '12px', fontWeight: 700 }}
                                              >
                                                {['Qualification', 'Proposal', 'Negotiation', 'Closed Won', 'Closed Lost'].map((opt) => (
                                                  <option key={opt} value={opt}>{opt}</option>
                                                ))}
                                              </select>
                                            </div>
                                            <div style={{ display: 'grid', gap: '7px', alignContent: 'start', padding: '11px 12px', border: '1px solid #D1FAE5', borderRadius: '10px', background: '#F8FFFB' }}>
                                              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                                                <label htmlFor={`deal-payment-${d._id}`} style={{ fontSize: '11px', fontWeight: 900, color: '#047857' }}>RECORD PAYMENT</label>
                                                <span style={{ fontSize: '11px', color: '#64748B' }}>Balance due: <strong style={{ color: '#92400E' }}>{fmtINR(dealRemaining)}</strong></span>
                                              </div>
                                              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                                              <input
                                                id={`deal-payment-${d._id}`}
                                                type="number"
                                                min={0.01}
                                                max={dealRemaining}
                                                step="0.01"
                                                value={dealPaymentInput}
                                                onChange={(e) => setDealPaymentInput(e.target.value)}
                                                placeholder="New payment (INR)"
                                                aria-label={`New payment amount for ${d.dealName || d.dealId}`}
                                                disabled={dealRemaining <= 0 || dealPaymentSavingId === String(d._id)}
                                                style={{ flex: '1 1 160px', minWidth: '0', padding: '8px 10px', borderRadius: '8px', border: '1px solid #CBD5E1', background: '#FFFFFF', fontSize: '12px' }}
                                              />
                                              <button
                                                type="button"
                                                onClick={async () => {
                                                  const amt = Number(dealPaymentInput);
                                                  if (!Number.isFinite(amt) || amt <= 0) {
                                                    setBanner('Enter a payment amount greater than zero.');
                                                    return;
                                                  }
                                                  if (amt > dealRemaining) {
                                                    setBanner(`Payment cannot exceed the remaining balance of ${fmtINR(dealRemaining)}.`);
                                                    return;
                                                  }
                                                  setDealPaymentSavingId(String(d._id));
                                                  try {
                                                    const res = await fetch(`${apiBaseUrl}/sales-manager/deals/${d._id}/payments`, { method: 'POST', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ amount: amt }) });
                                                    const result = await res.json().catch(() => ({}));
                                                    if (!res.ok || !result.success) throw new Error(result.message || 'Failed to record payment.');
                                                    await loadManagerDashboard();
                                                    setDealPaymentInput('');
                                                    setBanner(`${fmtINR(amt)} payment recorded for ${d.dealId || 'deal'}. Remaining balance: ${fmtINR(result.data?.remainingAmount ?? Math.max(0, dealRemaining - amt))}.`);
                                                  } catch (err: any) {
                                                    setBanner(err?.message || 'Failed to update payment');
                                                  } finally {
                                                    setDealPaymentSavingId('');
                                                  }
                                                }}
                                                disabled={!dealPaymentInput || dealRemaining <= 0 || dealPaymentSavingId === String(d._id)}
                                                style={{ padding: '7px 14px', borderRadius: '8px', border: '1px solid #86EFAC', background: dealRemaining <= 0 ? '#E2E8F0' : '#DCFCE7', color: dealRemaining <= 0 ? '#64748B' : '#15803D', fontSize: '12px', fontWeight: 800, cursor: dealRemaining <= 0 ? 'not-allowed' : 'pointer' }}
                                              >
                                                {dealPaymentSavingId === String(d._id) ? 'Saving...' : dealRemaining <= 0 ? 'Paid in full' : 'Add payment'}
                                              </button>
                                              </div>
                                            </div>
                                          </div>
                                          <div style={{ borderTop: '1px solid #F1F5F9', paddingTop: '12px' }}>
                                            <div style={{ fontSize: '12px', fontWeight: 900, color: '#334155', marginBottom: '8px' }}>PAYMENT HISTORY <span style={{ color: '#64748B', fontWeight: 700 }}>({paymentHistory.length})</span></div>
                                            {paymentHistory.length ? (
                                              <div style={{ display: 'grid', gap: '6px' }}>
                                                {paymentHistory.slice(0, 5).map((payment: any) => (
                                                  <div key={payment._id || `${payment.recordedAt}-${payment.amount}`} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px', padding: '8px 10px', borderRadius: '8px', background: '#F8FAFC', fontSize: '11.5px' }}>
                                                    <span style={{ color: '#64748B' }}>{payment.recordedAt ? new Date(payment.recordedAt).toLocaleString('en-IN') : 'Recorded payment'} | {payment.recordedByName || 'Team'}</span>
                                                    <strong style={{ color: '#047857', whiteSpace: 'nowrap' }}>+{fmtINR(payment.amount)}</strong>
                                                  </div>
                                                ))}
                                              </div>
                                            ) : <div style={{ fontSize: '11.5px', color: '#64748B' }}>No payments recorded yet.</div>}
                                          </div>
                                        </div>
                                      </td>
                                    </tr>
                                  )}
                                  </React.Fragment>
                                );
                              })}
                            </tbody>
                          </table>
                        </div>
                      ) : (
                        <div className="sales-stagger" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(290px, 1fr))', gap: '14px' }}>
                          {filteredDeals.map((d: any, idx: number) => {
                            const prob = Number(d.probability || 0);
                            const initials = (d.customerName || d.dealName || 'D').split(' ').map((w: string) => w[0]).slice(0, 2).join('').toUpperCase();
                            return (
                              <div key={d._id} className="sales-card sales-card-anim sales-sheen-card" style={{ padding: '16px', borderRadius: '14px', border: '1px solid #E2E8F0', borderTop: '4px solid #1E3A8A', background: '#FFFFFF', display: 'flex', flexDirection: 'column', gap: '10px', animationDelay: `${idx * 40}ms` }}>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                                  <div style={{ width: '36px', height: '36px', borderRadius: '50%', background: 'linear-gradient(135deg, #1E3A8A, #2563EB)', color: '#FFFFFF', fontWeight: 900, fontSize: '12px', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                                    {initials}
                                  </div>
                                  <div>
                                    <div style={{ fontWeight: 900, color: '#0F172A', fontSize: '14px' }}>{d.dealName}</div>
                                    <div style={{ fontSize: '11px', color: '#64748B' }}>{d.dealId} · {d.customerName || d.customer?.name || 'Customer not linked'}</div>
                                    <div style={{ fontSize: '11px', color: '#475569', marginTop: '2px' }}>Handled by {d.customer?.assignedEmployee?.name || d.owner?.name || d.ownerName || 'Unassigned'}</div>
                                  </div>
                                </div>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                  <div style={{ flex: 1, height: '8px', background: '#E2E8F0', borderRadius: '999px', overflow: 'hidden' }}>
                                    <div style={{ width: `${Math.min(100, prob)}%`, height: '100%', background: 'linear-gradient(90deg, #1E3A8A, #1E3A8A)', borderRadius: '999px' }} />
                                  </div>
                                  <span style={{ fontSize: '11px', fontWeight: 900, color: '#0F172A' }}>{prob}%</span>
                                </div>
                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingTop: '6px', borderTop: '1px solid #F1F5F9' }}>
                                  <span style={{ padding: '3px 9px', borderRadius: '999px', fontSize: '11px', fontWeight: 800, background: '#EDE9FE', color: '#1E3A8A' }}>{d.stage}</span>
                                  <span style={{ padding: '3px 9px', borderRadius: '999px', fontSize: '12px', fontWeight: 900, background: '#ECFDF5', color: '#1E3A8A' }}>{fmtINR(d.dealValue)}</span>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })()}

              {/* TAB 4B: TEAM CUSTOMERS */}
              {tab === 'customers' && (() => {
                const highValueCount = customers.filter((c: any) => (c.segment || '').toLowerCase().includes('high')).length;
                const gstVerifiedCount = customers.filter((c: any) => Boolean(c.gstNumber)).length;
                const newCustCount = customers.filter((c: any) => (c.segment || c.status || '').toLowerCase().includes('new')).length;
                const filteredCustomers = customers.filter((c: any) => {
                  if (custFilter === 'High Value' && !(c.segment || '').toLowerCase().includes('high')) return false;
                  if (custFilter === 'New' && !(c.segment || c.status || '').toLowerCase().includes('new')) return false;
                  if (custFilter === 'GST Verified' && !c.gstNumber) return false;
                  const q = custSearch.trim().toLowerCase();
                  if (!q) return true;
                  return (
                    (c.name || '').toLowerCase().includes(q) ||
                    (c.customerId || '').toLowerCase().includes(q) ||
                    (c.companyName || '').toLowerCase().includes(q) ||
                    (c.email || '').toLowerCase().includes(q) ||
                    (c.mobile || '').toLowerCase().includes(q) ||
                    (c.assignedEmployee?.name || '').toLowerCase().includes(q)
                  );
                });

                return (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                    <div className="sales-stagger" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: '12px', flexShrink: 0 }}>
                      <div className="sales-card sales-kpi-card sales-sheen-card" style={{ padding: '14px 16px', background: 'linear-gradient(135deg, #EFF6FF, #FFFFFF)', borderLeft: '4px solid #2563EB' }}>
                        <div style={{ fontSize: '10px', fontWeight: 900, color: '#1E40AF', textTransform: 'uppercase' }}>Total Customers</div>
                        <div style={{ fontSize: '24px', fontWeight: 900, color: '#0F172A', marginTop: '4px' }}>{customers.length}</div>
                        <div style={{ fontSize: '11px', color: '#64748B', fontWeight: 700, marginTop: '2px' }}>{filteredCustomers.length} shown</div>
                      </div>
                      <div className="sales-card sales-kpi-card sales-sheen-card" style={{ padding: '14px 16px', background: 'linear-gradient(135deg, #FAF5FF, #FFFFFF)', borderLeft: '4px solid #1E3A8A' }}>
                        <div style={{ fontSize: '10px', fontWeight: 900, color: '#1E3A8A', textTransform: 'uppercase' }}>High Value Accounts</div>
                        <div style={{ fontSize: '24px', fontWeight: 900, color: '#1E3A8A', marginTop: '4px' }}>{highValueCount}</div>
                        <div style={{ fontSize: '11px', color: '#64748B', fontWeight: 700, marginTop: '2px' }}>Enterprise clients</div>
                      </div>
                      <div className="sales-card sales-kpi-card sales-sheen-card" style={{ padding: '14px 16px', background: 'linear-gradient(135deg, #ECFDF5, #FFFFFF)', borderLeft: '4px solid #1E3A8A' }}>
                        <div style={{ fontSize: '10px', fontWeight: 900, color: '#1E3A8A', textTransform: 'uppercase' }}>GST Verified</div>
                        <div style={{ fontSize: '24px', fontWeight: 900, color: '#1E3A8A', marginTop: '4px' }}>{gstVerifiedCount}</div>
                        <div style={{ fontSize: '11px', color: '#64748B', fontWeight: 700, marginTop: '2px' }}>Tax-ready accounts</div>
                      </div>
                      <div className="sales-card sales-kpi-card sales-sheen-card" style={{ padding: '14px 16px', background: 'linear-gradient(135deg, #FFFBEB, #FFFFFF)', borderLeft: '4px solid #1E3A8A' }}>
                        <div style={{ fontSize: '10px', fontWeight: 900, color: '#1E3A8A', textTransform: 'uppercase' }}>New / Onboarding</div>
                        <div style={{ fontSize: '24px', fontWeight: 900, color: '#1E3A8A', marginTop: '4px' }}>{newCustCount}</div>
                        <div style={{ fontSize: '11px', color: '#64748B', fontWeight: 700, marginTop: '2px' }}>Recent signups</div>
                      </div>
                    </div>

                    <div className="sales-card sales-card-anim" style={{ padding: '18px', display: 'flex', flexDirection: 'column', gap: '14px', borderTop: '4px solid #1E3A8A' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
                        <div>
                          <h3 style={{ margin: 0, fontSize: '16px', fontWeight: 900, color: '#0F172A' }}>Team Customers Directory ({filteredCustomers.length})</h3>
                          <div style={{ fontSize: '12px', color: '#64748B', marginTop: '2px' }}>All client accounts, GSTIN status, assigned executives, and direct contact</div>
                        </div>
                        <div style={{ display: 'inline-flex', background: '#F1F5F9', padding: '3px', borderRadius: '10px', border: '1px solid #CBD5E1' }}>
                          <button type="button" onClick={() => setCustViewMode('table')} style={{ padding: '6px 12px', borderRadius: '7px', fontSize: '12px', fontWeight: 800, border: 'none', cursor: 'pointer', background: custViewMode === 'table' ? '#1E3A8A' : 'transparent', color: custViewMode === 'table' ? '#FFFFFF' : '#475569' }}>Table</button>
                          <button type="button" onClick={() => setCustViewMode('cards')} style={{ padding: '6px 12px', borderRadius: '7px', fontSize: '12px', fontWeight: 800, border: 'none', cursor: 'pointer', background: custViewMode === 'cards' ? '#1E3A8A' : 'transparent', color: custViewMode === 'cards' ? '#FFFFFF' : '#475569' }}>Cards</button>
                        </div>
                      </div>

                      <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: '10px', padding: '10px 12px', background: '#F8FAFC', borderRadius: '10px', border: '1px solid #E2E8F0' }}>
                        <input type="text" value={custSearch} onChange={(e) => setCustSearch(e.target.value)} placeholder="Search customer, company, ID, email, or executive..." className="sales-input" style={{ flex: '1 1 240px', maxWidth: '340px', background: '#FFFFFF' }} />
                        <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                          {['all', 'High Value', 'New', 'GST Verified'].map((f) => (
                            <button key={f} type="button" onClick={() => setCustFilter(f as any)} style={{ padding: '6px 12px', borderRadius: '999px', fontSize: '11px', fontWeight: 800, border: custFilter === f ? '1px solid #1E3A8A' : '1px solid #CBD5E1', background: custFilter === f ? '#1E3A8A' : '#FFFFFF', color: custFilter === f ? '#FFFFFF' : '#334155', cursor: 'pointer' }}>
                              {f === 'all' ? `All (${customers.length})` : f}
                            </button>
                          ))}
                        </div>
                      </div>

                      {custViewMode === 'table' ? (
                        <div className="sales-table-wrap">
                          <table className="sales-table">
                            <thead>
                              <tr>
                                <th>Customer</th>
                                <th>Company & GSTIN</th>
                                <th>Assigned Executive</th>
                                <th>Segment</th>
                                <th>Contact</th>
                              </tr>
                            </thead>
                            <tbody>
                              {filteredCustomers.map((c: any) => {
                                const initials = (c.name || 'C').split(' ').map((w: string) => w[0]).slice(0, 2).join('').toUpperCase();
                                const seg = c.segment || c.status || 'Existing';
                                const segStyle = seg.toLowerCase().includes('high')
                                  ? { bg: '#EDE9FE', color: '#1E3A8A' }
                                  : seg.toLowerCase().includes('new')
                                    ? { bg: '#E0F2FE', color: '#0369A1' }
                                    : { bg: '#F1F5F9', color: '#334155' };

                                const isExpCust = expandedMgrCustomerId === String(c._id);
                                const cPhone = String(c.mobile || c.phone || '').replace(/\D/g, '');
                                const linked = leads.find((l: any) => String(l._id) === String(c.convertedFromLead || '') || (cPhone && String(l.phone || '').replace(/\D/g, '') === cPhone) || (c.name && String(l.customerName || '').toLowerCase() === String(c.name).toLowerCase()));
                                const custDetail = linked || {
                                  _id: c._id,
                                  leadId: c.customerId || 'CUSTOMER',
                                  customerName: c.name || 'Customer',
                                  phone: c.mobile || c.phone || '',
                                  email: c.email || '',
                                  lifecycleStage: c.segment || 'Won',
                                  estimatedBudget: 0,
                                  assignedTo: c.assignedEmployee || { name: 'Unassigned' },
                                  productInterestedIn: c.companyName || 'Customer Account',
                                  createdAt: c.createdAt,
                                };
                                const custFollowUps = (followUps || []).filter((f: any) => String(f.lead?._id || f.lead || '') === String(custDetail._id) || String(f.leadId || '') === String(custDetail.leadId || '') || (custDetail.phone && String(f.customerPhone || f.phone || '') === String(custDetail.phone)) || (custDetail.customerName && String(f.customerName || '').toLowerCase() === String(custDetail.customerName).toLowerCase()));
                                const custTimeline = Array.isArray(custDetail.timeline) ? [...custDetail.timeline].reverse() : [];
                                const custStages = ['New', 'Under Review', 'Assigned', 'Contacted', 'Requirement Gathering', 'Interested', 'Qualified', 'Proposal Sent', 'Negotiation', 'Won', 'Lost', 'On Hold'];
                                const custStage = custDetail.lifecycleStage || 'Won';
                                const custStageIdx = custStages.indexOf(custStage);

                                return (
                                  <React.Fragment key={c._id}>
                                  <tr
                                    onClick={() => setExpandedMgrCustomerId(isExpCust ? '' : String(c._id))}
                                    style={{ cursor: 'pointer', background: isExpCust ? '#F8FAFC' : undefined }}
                                  >
                                    <td>
                                      <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                                        <div style={{ width: '34px', height: '34px', borderRadius: '50%', background: 'linear-gradient(135deg, #1E3A8A, #2563EB)', color: '#FFFFFF', fontWeight: 900, fontSize: '11.5px', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                                          {initials}
                                        </div>
                                        <div>
                                          <div style={{ fontWeight: 900, color: '#0F172A' }}>{c.name}</div>
                                          <div style={{ fontSize: '11px', color: '#64748B' }}>{c.customerId}</div>
                                        </div>
                                      </div>
                                    </td>
                                    <td>
                                      <div style={{ fontWeight: 700, color: '#0F172A' }}>{c.companyName || 'Organization'}</div>
                                      <span style={{ display: 'inline-block', marginTop: '2px', padding: '2px 7px', borderRadius: '6px', fontSize: '10.5px', fontWeight: 800, background: c.gstNumber ? '#ECFDF5' : '#FEF3C7', color: c.gstNumber ? '#1E3A8A' : '#1E3A8A' }}>
                                        {c.gstNumber || 'GST Pending'}
                                      </span>
                                    </td>
                                    <td>
                                      <span style={{ padding: '4px 10px', borderRadius: '999px', fontSize: '11px', fontWeight: 800, background: '#ECFDF5', color: '#1E3A8A' }}>
                                        {c.assignedEmployee?.name || 'Team'}
                                      </span>
                                    </td>
                                    <td>
                                      <span style={{ padding: '4px 10px', borderRadius: '999px', fontSize: '11px', fontWeight: 800, background: segStyle.bg, color: segStyle.color }}>
                                        {seg}
                                      </span>
                                    </td>
                                    <td>
                                      <div style={{ fontSize: '12px', fontWeight: 700, color: '#0F172A' }}>{c.mobile}</div>
                                      <div style={{ fontSize: '11px', color: '#64748B' }}>{c.email}</div>
                                    </td>
                                  </tr>
                                  {isExpCust && (
                                    <tr>
                                      <td colSpan={5} style={{ padding: '14px', background: '#F8FAFC' }}>
                                        <div style={{ display: 'grid', gridTemplateColumns: 'minmax(220px, 260px) 1fr', gap: '14px' }}>
                                          <div style={{ background: '#FFFFFF', borderRadius: '14px', border: '1px solid #E2E8F0', padding: '14px', display: 'grid', gap: '12px', alignSelf: 'start' }}>
                                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                              <span style={{ fontSize: '11px', fontWeight: 900, color: '#64748B', textTransform: 'uppercase' }}>LEAD STATUS</span>
                                              <span style={{ padding: '3px 9px', borderRadius: '999px', fontSize: '11px', fontWeight: 800, background: '#EEF2FF', color: '#3730A3' }}>• {custStage}</span>
                                            </div>
                                            <div style={{ borderTop: '1px solid #F1F5F9', paddingTop: '8px', display: 'grid', gap: '6px', fontSize: '12px' }}>
                                              <div style={{ fontWeight: 800, color: '#0F172A' }}>Assigned team</div>
                                              <div style={{ display: 'flex', justifyContent: 'space-between' }}><span style={{ color: '#64748B' }}>Sales employee</span><strong style={{ color: '#0369A1' }}>{custDetail.assignedTo?.name || 'Unassigned'}</strong></div>
                                              <div style={{ display: 'flex', justifyContent: 'space-between' }}><span style={{ color: '#64748B' }}>Value</span><strong style={{ color: '#065F46' }}>{fmtINR(custDetail.estimatedBudget || custDetail.estimatedValue || 0)}</strong></div>
                                            </div>
                                            <div style={{ borderTop: '1px solid #F1F5F9', paddingTop: '8px' }}>
                                              <div style={{ fontWeight: 800, color: '#0F172A', fontSize: '12px', marginBottom: '6px' }}>Lead progress</div>
                                              <div style={{ display: 'grid', gap: '5px' }}>
                                                {custStages.map((st, idx) => {
                                                  const active = st === custStage;
                                                  const done = custStageIdx > idx && custStageIdx !== -1;
                                                  return (
                                                    <div key={st} style={{ display: 'flex', alignItems: 'center', gap: '7px', fontSize: '11px', fontWeight: active ? 800 : 600, color: active ? '#4F46E5' : done ? '#059669' : '#64748B' }}>
                                                      <span style={{ width: 7, height: 7, borderRadius: '999px', background: active ? '#4F46E5' : done ? '#059669' : '#CBD5E1', flexShrink: 0 }} />
                                                      {st}
                                                    </div>
                                                  );
                                                })}
                                              </div>
                                            </div>
                                          </div>
                                          <div style={{ display: 'grid', gap: '12px', alignContent: 'start' }}>
                                            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '12px' }}>
                                              <div style={{ background: '#FFFFFF', borderRadius: '14px', border: '1px solid #E2E8F0', padding: '14px' }}>
                                                <div style={{ fontSize: '13px', fontWeight: 900, color: '#3730A3', marginBottom: '8px' }}>Customer</div>
                                                <div style={{ display: 'grid', gap: '6px', fontSize: '12px' }}>
                                                  <div style={{ display: 'flex', justifyContent: 'space-between' }}><span style={{ color: '#64748B' }}>Customer</span><strong>{custDetail.customerName || 'N/A'}</strong></div>
                                                  <div style={{ display: 'flex', justifyContent: 'space-between' }}><span style={{ color: '#64748B' }}>Lead ID</span><strong>{custDetail.leadId || 'N/A'}</strong></div>
                                                  <div style={{ display: 'flex', justifyContent: 'space-between' }}><span style={{ color: '#64748B' }}>Mobile</span><strong>{custDetail.phone || 'N/A'}</strong></div>
                                                  <div style={{ display: 'flex', justifyContent: 'space-between' }}><span style={{ color: '#64748B' }}>Lead source</span><strong>{custDetail.source || 'CRM'}</strong></div>
                                                </div>
                                              </div>
                                              <div style={{ background: '#FFFFFF', borderRadius: '14px', border: '1px solid #E2E8F0', padding: '14px' }}>
                                                <div style={{ fontSize: '13px', fontWeight: 900, color: '#3730A3', marginBottom: '8px' }}>Project requirements</div>
                                                <div style={{ display: 'grid', gap: '6px', fontSize: '12px' }}>
                                                  <div style={{ display: 'flex', justifyContent: 'space-between' }}><span style={{ color: '#64748B' }}>Project</span><strong>{custDetail.productInterestedIn || custDetail.projectType || 'General'}</strong></div>
                                                  <div style={{ display: 'flex', justifyContent: 'space-between' }}><span style={{ color: '#64748B' }}>Priority</span><strong>{custDetail.priority || 'Medium'}</strong></div>
                                                </div>
                                              </div>
                                            </div>
                                            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '12px' }}>
                                              <div style={{ background: '#FFFFFF', borderRadius: '14px', border: '1px solid #E2E8F0', padding: '14px' }}>
                                                <div style={{ fontSize: '13px', fontWeight: 900, color: '#3730A3', marginBottom: '8px' }}>Follow-ups · {custFollowUps.length}</div>
                                                {custFollowUps.length ? custFollowUps.slice(0, 4).map((f: any, fi: number) => (
                                                  <div key={f._id || fi} style={{ padding: '7px 9px', marginBottom: '6px', borderRadius: '8px', background: '#F8FAFC', border: '1px solid #E2E8F0', fontSize: '11.5px' }}>
                                                    <div style={{ fontWeight: 800, color: '#0F172A' }}>{f.followUpType || 'Phone Call'} · {f.status || 'Upcoming'}</div>
                                                    <div style={{ color: '#64748B' }}>{f.followUpDate ? new Date(f.followUpDate).toLocaleDateString('en-IN') : ''}{f.followUpTime ? ` • ${f.followUpTime}` : ''}</div>
                                                  </div>
                                                )) : <div style={{ fontSize: '12px', color: '#64748B' }}>No follow-ups recorded.</div>}
                                              </div>
                                              <div style={{ background: '#FFFFFF', borderRadius: '14px', border: '1px solid #E2E8F0', padding: '14px' }}>
                                                <div style={{ fontSize: '13px', fontWeight: 900, color: '#3730A3', marginBottom: '8px' }}>Recent activity · {custTimeline.length}</div>
                                                {custTimeline.length ? (
                                                  <div style={{ display: 'grid', gap: '6px', maxHeight: '180px', overflowY: 'auto' }}>
                                                    {custTimeline.slice(0, 6).map((act: any, ai: number) => (
                                                      <div key={ai} style={{ fontSize: '11.5px', borderBottom: '1px dashed #E2E8F0', paddingBottom: '5px' }}>
                                                        <div style={{ fontWeight: 800, color: '#1E40AF' }}>{act.title || act.type || 'Activity'}</div>
                                                        {act.description && <div style={{ color: '#475569' }}>{act.description}</div>}
                                                      </div>
                                                    ))}
                                                  </div>
                                                ) : <div style={{ fontSize: '12px', color: '#64748B' }}>No recent activity recorded.</div>}
                                              </div>
                                            </div>
                                          </div>
                                        </div>
                                      </td>
                                    </tr>
                                  )}
                                  </React.Fragment>
                                );
                              })}
                            </tbody>
                          </table>
                        </div>
                      ) : (
                        <div className="sales-stagger" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: '14px' }}>
                          {filteredCustomers.map((c: any, idx: number) => {
                            const initials = (c.name || 'C').split(' ').map((w: string) => w[0]).slice(0, 2).join('').toUpperCase();
                            return (
                              <div key={c._id} className="sales-card sales-card-anim sales-sheen-card" style={{ padding: '15px', borderRadius: '14px', border: '1px solid #E2E8F0', borderTop: '4px solid #1E3A8A', background: '#FFFFFF', display: 'flex', flexDirection: 'column', gap: '9px', animationDelay: `${idx * 40}ms` }}>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                                  <div style={{ width: '36px', height: '36px', borderRadius: '50%', background: 'linear-gradient(135deg, #1E3A8A, #2563EB)', color: '#FFFFFF', fontWeight: 900, fontSize: '12px', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                                    {initials}
                                  </div>
                                  <div>
                                    <div style={{ fontWeight: 900, color: '#0F172A', fontSize: '14px' }}>{c.name}</div>
                                    <div style={{ fontSize: '11px', color: '#64748B' }}>{c.customerId} â€¢ {c.companyName || 'Organization'}</div>
                                  </div>
                                </div>
                                <div style={{ fontSize: '12px', color: '#334155', background: '#F8FAFC', padding: '8px 10px', borderRadius: '8px', border: '1px solid #E2E8F0' }}>
                                  <div style={{ fontWeight: 700 }}>{c.mobile}</div>
                                  <div style={{ fontSize: '11px', color: '#64748B' }}>{c.email}</div>
                                </div>
                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingTop: '4px' }}>
                                  <span style={{ padding: '3px 9px', borderRadius: '999px', fontSize: '11px', fontWeight: 800, background: '#ECFDF5', color: '#1E3A8A' }}>{c.assignedEmployee?.name || 'Team'}</span>
                                  <span style={{ padding: '3px 9px', borderRadius: '999px', fontSize: '11px', fontWeight: 800, background: '#EDE9FE', color: '#1E3A8A' }}>{c.segment || c.status || 'Existing'}</span>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })()}

              {/* TAB 5: QUOTATION APPROVALS */}
              {tab === 'approvals' && (() => {
                const pendingQ = quotations.filter((q: any) => q.status === 'Pending Approval').length;
                const approvedQ = quotations.filter((q: any) => q.status === 'Approved' || q.status === 'Accepted' || q.status === 'Sent').length;
                const totalQVal = quotations.reduce((s: number, q: any) => s + Number(q.totalAmount || 0), 0);
                const filteredQuotes = quotations.filter((q: any) => {
                  if (quoteFilter !== 'all' && q.status !== quoteFilter) return false;
                  const s = quoteSearch.trim().toLowerCase();
                  if (!s) return true;
                  return (
                    (q.quotationNumber || '').toLowerCase().includes(s) ||
                    (q.title || '').toLowerCase().includes(s) ||
                    (q.customerName || '').toLowerCase().includes(s) ||
                    (q.createdBy?.name || '').toLowerCase().includes(s)
                  );
                });

                return (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                    <div className="sales-stagger" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: '12px', flexShrink: 0 }}>
                      <div className="sales-card sales-kpi-card sales-sheen-card" style={{ padding: '14px 16px', background: 'linear-gradient(135deg, #EFF6FF, #FFFFFF)', borderLeft: '4px solid #2563EB' }}>
                        <div style={{ fontSize: '10px', fontWeight: 900, color: '#1E40AF', textTransform: 'uppercase' }}>Total Quotations</div>
                        <div style={{ fontSize: '24px', fontWeight: 900, color: '#0F172A', marginTop: '4px' }}>{quotations.length}</div>
                        <div style={{ fontSize: '11px', color: '#64748B', fontWeight: 700, marginTop: '2px' }}>{filteredQuotes.length} shown</div>
                      </div>
                      <div className="sales-card sales-kpi-card sales-sheen-card" style={{ padding: '14px 16px', background: 'linear-gradient(135deg, #FFFBEB, #FFFFFF)', borderLeft: '4px solid #1E3A8A' }}>
                        <div style={{ fontSize: '10px', fontWeight: 900, color: '#1E3A8A', textTransform: 'uppercase' }}>Pending Approval</div>
                        <div style={{ fontSize: '24px', fontWeight: 900, color: '#1E3A8A', marginTop: '4px' }}>{pendingQ}</div>
                        <div style={{ fontSize: '11px', color: '#64748B', fontWeight: 700, marginTop: '2px' }}>{pendingQ > 0 ? 'Requires manager sign-off' : 'All caught up'}</div>
                      </div>
                      <div className="sales-card sales-kpi-card sales-sheen-card" style={{ padding: '14px 16px', background: 'linear-gradient(135deg, #ECFDF5, #FFFFFF)', borderLeft: '4px solid #1E3A8A' }}>
                        <div style={{ fontSize: '10px', fontWeight: 900, color: '#1E3A8A', textTransform: 'uppercase' }}>Approved / Sent</div>
                        <div style={{ fontSize: '24px', fontWeight: 900, color: '#1E3A8A', marginTop: '4px' }}>{approvedQ}</div>
                        <div style={{ fontSize: '11px', color: '#64748B', fontWeight: 700, marginTop: '2px' }}>Cleared for customer</div>
                      </div>
                      <div className="sales-card sales-kpi-card sales-sheen-card" style={{ padding: '14px 16px', background: 'linear-gradient(135deg, #FAF5FF, #FFFFFF)', borderLeft: '4px solid #1E3A8A' }}>
                        <div style={{ fontSize: '10px', fontWeight: 900, color: '#1E3A8A', textTransform: 'uppercase' }}>Total Quote Value</div>
                        <div style={{ fontSize: '24px', fontWeight: 900, color: '#1E3A8A', marginTop: '4px' }}>{fmtINR(totalQVal)}</div>
                        <div style={{ fontSize: '11px', color: '#64748B', fontWeight: 700, marginTop: '2px' }}>Combined proposal value</div>
                      </div>
                    </div>

                    <div className="sales-card sales-card-anim" style={{ padding: '18px', display: 'flex', flexDirection: 'column', gap: '14px', borderTop: '4px solid #1E3A8A' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
                        <div>
                          <h3 style={{ margin: 0, fontSize: '16px', fontWeight: 900, color: '#0F172A' }}>Quotation Approvals ({filteredQuotes.length})</h3>
                          <div style={{ fontSize: '12px', color: '#64748B', marginTop: '2px' }}>Review and approve executive quotations before they are sent to customers</div>
                        </div>
                        <div style={{ display: 'inline-flex', background: '#F1F5F9', padding: '3px', borderRadius: '10px', border: '1px solid #CBD5E1' }}>
                          <button type="button" onClick={() => setQuoteViewMode('table')} style={{ padding: '6px 12px', borderRadius: '7px', fontSize: '12px', fontWeight: 800, border: 'none', cursor: 'pointer', background: quoteViewMode === 'table' ? '#1E3A8A' : 'transparent', color: quoteViewMode === 'table' ? '#FFFFFF' : '#475569' }}>Table</button>
                          <button type="button" onClick={() => setQuoteViewMode('cards')} style={{ padding: '6px 12px', borderRadius: '7px', fontSize: '12px', fontWeight: 800, border: 'none', cursor: 'pointer', background: quoteViewMode === 'cards' ? '#1E3A8A' : 'transparent', color: quoteViewMode === 'cards' ? '#FFFFFF' : '#475569' }}>Cards</button>
                        </div>
                      </div>

                      <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: '10px', padding: '10px 12px', background: '#F8FAFC', borderRadius: '10px', border: '1px solid #E2E8F0' }}>
                        <input type="text" value={quoteSearch} onChange={(e) => setQuoteSearch(e.target.value)} placeholder="Search quote #, title, client, or executive..." className="sales-input" style={{ flex: '1 1 240px', maxWidth: '340px', background: '#FFFFFF' }} />
                        <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                          {['all', 'Pending Approval', 'Approved', 'Rejected', 'Draft'].map((f) => (
                            <button key={f} type="button" onClick={() => setQuoteFilter(f as any)} style={{ padding: '6px 12px', borderRadius: '999px', fontSize: '11px', fontWeight: 800, border: quoteFilter === f ? '1px solid #1E3A8A' : '1px solid #CBD5E1', background: quoteFilter === f ? '#1E3A8A' : '#FFFFFF', color: quoteFilter === f ? '#FFFFFF' : '#334155', cursor: 'pointer' }}>
                              {f === 'all' ? `All (${quotations.length})` : f}
                            </button>
                          ))}
                        </div>
                      </div>

                      {quoteViewMode === 'table' ? (
                        <div className="sales-table-wrap">
                          <table className="sales-table">
                            <thead>
                              <tr>
                                <th>Quotation</th>
                                <th>Created By</th>
                                <th>Status</th>
                                <th>Total Amount</th>
                                <th>Manager Decision</th>
                              </tr>
                            </thead>
                            <tbody>
                              {filteredQuotes.map((q: any) => {
                                const st = q.status || 'Draft';
                                const stStyle = st === 'Pending Approval'
                                  ? { bg: '#FEF3C7', color: '#1E3A8A' }
                                  : st === 'Rejected'
                                    ? { bg: '#FFE4E6', color: '#1E3A8A' }
                                    : st === 'Approved' || st === 'Accepted' || st === 'Sent'
                                      ? { bg: '#DCFCE7', color: '#1E3A8A' }
                                      : { bg: '#F1F5F9', color: '#334155' };

                                return (
                                  <tr key={q._id}>
                                    <td>
                                      <div style={{ fontWeight: 900, color: '#0F172A' }}>{q.quotationNumber} — {q.title}</div>
                                      <div style={{ fontSize: '11px', color: '#64748B' }}>
                                        Client: <strong>{q.customerName || 'Client Account'}</strong> • By: <strong>{q.createdBy?.name || 'Executive'}</strong>
                                      </div>
                                    </td>
                                    <td>
                                      <span style={{ padding: '4px 10px', borderRadius: '999px', fontSize: '11px', fontWeight: 800, background: '#EFF6FF', color: '#1D4ED8' }}>
                                        {q.createdBy?.name || 'Executive'}
                                      </span>
                                    </td>
                                    <td>
                                      <span style={{ padding: '4px 10px', borderRadius: '999px', fontSize: '11px', fontWeight: 800, background: stStyle.bg, color: stStyle.color }}>
                                        {st}
                                      </span>
                                    </td>
                                    <td style={{ fontWeight: 900, color: '#1E3A8A' }}>{fmtINR(q.totalAmount)}</td>
                                    <td>
                                      <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', alignItems: 'center' }}>
                                        {q.status === 'Pending Approval' && (
                                          <>
                                            <button type="button" onClick={() => handleReviewQuote(q._id, 'approve')} className="sales-btn-emerald">
                                              <CheckCircle2 size={13} /> Approve
                                            </button>
                                            <button type="button" onClick={() => handleReviewQuote(q._id, 'reject')} className="sales-btn-danger">
                                              <XCircle size={13} /> Reject
                                            </button>
                                          </>
                                        )}
                                        <button
                                          type="button"
                                          onClick={() => {
                                            const lines = [
                                              'COMMERCIAL QUOTATION',
                                              `Quotation #: ${q.quotationNumber || ''}   Status: ${q.status || 'Draft'}`,
                                              `Title: ${q.title || ''}`,
                                              `Prepared By: ${q.createdBy?.name || 'Sales Executive'}`,
                                              `Sent To: ${q.customerName || 'Client Account'}`,
                                              `Date: ${new Date(q.createdAt || Date.now()).toLocaleDateString('en-IN')}`,
                                              '--------------------------------------------------',
                                              `GRAND TOTAL (incl. GST): INR ${Number(q.totalAmount || 0).toLocaleString('en-IN')}`,
                                              q.deliveryDetails ? `Delivery: ${q.deliveryDetails}` : '',
                                              q.termsAndConditions ? `Terms: ${q.termsAndConditions}` : '',
                                            ].filter(Boolean);
                                            const blob = new Blob([lines.join('\n')], { type: 'application/pdf' });
                                            const url = URL.createObjectURL(blob);
                                            const a = document.createElement('a');
                                            a.href = url;
                                            a.download = `${q.quotationNumber || 'Quotation'}.pdf`;
                                            a.click();
                                            URL.revokeObjectURL(url);
                                          }}
                                          style={{ padding: '4px 9px', borderRadius: '8px', border: '1px solid #CBD5E1', background: '#F8FAFC', color: '#0F172A', fontSize: '11px', fontWeight: 800, cursor: 'pointer' }}
                                        >
                                          PDF
                                        </button>
                                        <button
                                          type="button"
                                          onClick={async () => {
                                            const nextTitle = window.prompt('Edit Quotation Title:', q.title || '');
                                            if (nextTitle === null || !nextTitle.trim()) return;
                                            const nextTotalRaw = window.prompt('Edit Total Amount (INR):', String(q.totalAmount || 0));
                                            if (nextTotalRaw === null) return;
                                            const nextTotal = Number(nextTotalRaw);
                                            if (!Number.isFinite(nextTotal) || nextTotal < 0) return;
                                            await apiRequest(`/sales/quotations/${q._id}`, 'PUT', {
                                              title: nextTitle.trim(),
                                              totalAmount: nextTotal,
                                            });
                                            await loadManagerDashboard();
                                          }}
                                          style={{ padding: '4px 9px', borderRadius: '8px', border: '1px solid #BFDBFE', background: '#EFF6FF', color: '#1D4ED8', fontSize: '11px', fontWeight: 800, cursor: 'pointer' }}
                                        >
                                          Edit
                                        </button>
                                        <button
                                          type="button"
                                          onClick={async () => {
                                            if (!window.confirm(`Delete quotation ${q.quotationNumber}?`)) return;
                                            await apiRequest(`/sales/quotations/${q._id}`, 'DELETE');
                                            await loadManagerDashboard();
                                          }}
                                          style={{ padding: '4px 9px', borderRadius: '8px', border: '1px solid #FECDD3', background: '#FFF1F2', color: '#1E3A8A', fontSize: '11px', fontWeight: 800, cursor: 'pointer' }}
                                        >
                                          Delete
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
                        <div className="sales-stagger" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(290px, 1fr))', gap: '14px' }}>
                          {filteredQuotes.map((q: any, idx: number) => (
                            <div key={q._id} className="sales-card sales-card-anim sales-sheen-card" style={{ padding: '15px', borderRadius: '14px', border: '1px solid #E2E8F0', borderTop: '4px solid #1E3A8A', background: '#FFFFFF', display: 'flex', flexDirection: 'column', gap: '9px', animationDelay: `${idx * 40}ms` }}>
                              <div style={{ fontWeight: 900, color: '#0F172A', fontSize: '14px' }}>{q.quotationNumber} â€” {q.title}</div>
                              <div style={{ fontSize: '11px', color: '#64748B' }}>{q.customerName || 'Client Account'} â€¢ By {q.createdBy?.name || 'Executive'}</div>
                              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '4px' }}>
                                <span style={{ padding: '3px 9px', borderRadius: '999px', fontSize: '11px', fontWeight: 800, background: '#FEF3C7', color: '#1E3A8A' }}>{q.status}</span>
                                <span style={{ fontWeight: 900, color: '#1E3A8A', fontSize: '14px' }}>{fmtINR(q.totalAmount)}</span>
                              </div>
                              {q.status === 'Pending Approval' && (
                                <div style={{ display: 'flex', gap: '6px', marginTop: '4px' }}>
                                  <button type="button" onClick={() => handleReviewQuote(q._id, 'approve')} className="sales-btn-emerald" style={{ flex: 1 }}>
                                    <CheckCircle2 size={13} /> Approve
                                  </button>
                                  <button type="button" onClick={() => handleReviewQuote(q._id, 'reject')} className="sales-btn-danger" style={{ flex: 1 }}>
                                    <XCircle size={13} /> Reject
                                  </button>
                                </div>
                              )}
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })()}

              {/* TAB 6A: TEAM CALLS */}
              {tab === ('calls' as any) && (() => {
                const incomingCnt = calls.filter((c: any) => c.direction === 'Incoming').length;
                const outgoingCnt = calls.filter((c: any) => c.direction !== 'Incoming').length;
                const avgSec = calls.length > 0 ? Math.round(calls.reduce((s: number, c: any) => s + Number(c.durationSeconds || 0), 0) / calls.length) : 0;
                const filteredCalls = calls.filter((c: any) => {
                  const q = teamSearch.trim().toLowerCase();
                  if (!q) return true;
                  return `${c.customerName} ${c.phone} ${c.employee?.name} ${c.direction} ${c.outcome} ${c.notes}`.toLowerCase().includes(q);
                });

                return (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                    <div className="sales-stagger" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: '12px', flexShrink: 0 }}>
                      <div className="sales-card sales-kpi-card sales-sheen-card" style={{ padding: '14px 16px', background: 'linear-gradient(135deg, #EFF6FF, #FFFFFF)', borderLeft: '4px solid #2563EB' }}>
                        <div style={{ fontSize: '10px', fontWeight: 900, color: '#1E40AF', textTransform: 'uppercase' }}>Total Calls</div>
                        <div style={{ fontSize: '24px', fontWeight: 900, color: '#0F172A', marginTop: '4px' }}>{calls.length}</div>
                        <div style={{ fontSize: '11px', color: '#64748B', fontWeight: 700 }}>{filteredCalls.length} shown</div>
                      </div>
                      <div className="sales-card sales-kpi-card sales-sheen-card" style={{ padding: '14px 16px', background: 'linear-gradient(135deg, #ECFDF5, #FFFFFF)', borderLeft: '4px solid #1E3A8A' }}>
                        <div style={{ fontSize: '10px', fontWeight: 900, color: '#1E3A8A', textTransform: 'uppercase' }}>Incoming Calls</div>
                        <div style={{ fontSize: '24px', fontWeight: 900, color: '#1E3A8A', marginTop: '4px' }}>{incomingCnt}</div>
                        <div style={{ fontSize: '11px', color: '#64748B', fontWeight: 700 }}>Client inbound</div>
                      </div>
                      <div className="sales-card sales-kpi-card sales-sheen-card" style={{ padding: '14px 16px', background: 'linear-gradient(135deg, #FFF1F2, #FFFFFF)', borderLeft: '4px solid #1E3A8A' }}>
                        <div style={{ fontSize: '10px', fontWeight: 900, color: '#1E3A8A', textTransform: 'uppercase' }}>Outgoing Calls</div>
                        <div style={{ fontSize: '24px', fontWeight: 900, color: '#1E3A8A', marginTop: '4px' }}>{outgoingCnt}</div>
                        <div style={{ fontSize: '11px', color: '#64748B', fontWeight: 700 }}>Executive outbound</div>
                      </div>
                      <div className="sales-card sales-kpi-card sales-sheen-card" style={{ padding: '14px 16px', background: 'linear-gradient(135deg, #FAF5FF, #FFFFFF)', borderLeft: '4px solid #1E3A8A' }}>
                        <div style={{ fontSize: '10px', fontWeight: 900, color: '#1E3A8A', textTransform: 'uppercase' }}>Avg Call Duration</div>
                        <div style={{ fontSize: '24px', fontWeight: 900, color: '#1E3A8A', marginTop: '4px' }}>{Math.floor(avgSec / 60)}m {avgSec % 60}s</div>
                        <div style={{ fontSize: '11px', color: '#64748B', fontWeight: 700 }}>Per logged call</div>
                      </div>
                    </div>

                    <div className="sales-card sales-card-anim" style={{ padding: '18px', display: 'flex', flexDirection: 'column', gap: '14px', borderTop: '4px solid #2563EB' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
                        <div>
                          <h3 style={{ margin: 0, fontSize: '16px', fontWeight: 900, color: '#0F172A' }}>Team Call History & Recordings ({filteredCalls.length})</h3>
                          <div style={{ fontSize: '12px', color: '#64748B' }}>Live call logs from all sales executives with duration, outcome, and audio recordings</div>
                        </div>
                        <input type="text" value={teamSearch} onChange={(e) => _setTeamSearch(e.target.value)} placeholder="Search customer, phone, executive, outcome..." className="sales-input" style={{ flex: '1 1 240px', maxWidth: '320px', background: '#F8FAFC' }} />
                      </div>

                      <div className="sales-table-wrap">
                        <table className="sales-table">
                          <thead>
                            <tr>
                              <th>Customer / Client</th>
                              <th>Executive</th>
                              <th>Direction & Outcome</th>
                              <th>Duration</th>
                              <th>Recording / Notes</th>
                              <th>Date & Time</th>
                            </tr>
                          </thead>
                          <tbody>
                            {filteredCalls.map((c: any) => {
                              const dur = Number(c.durationSeconds || 0);
                              return (
                                <tr key={c._id}>
                                  <td>
                                    <div style={{ fontWeight: 900, color: '#0F172A' }}>{c.customerName}</div>
                                    <div style={{ fontSize: '11px', color: '#64748B' }}>{c.phone || 'N/A'}</div>
                                  </td>
                                  <td>
                                    <span style={{ padding: '4px 10px', borderRadius: '999px', fontSize: '11px', fontWeight: 800, background: '#EFF6FF', color: '#1D4ED8' }}>
                                      {c.employee?.name || 'Executive'}
                                    </span>
                                  </td>
                                  <td>
                                    <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                                      <span style={{ padding: '3px 8px', borderRadius: '999px', fontSize: '11px', fontWeight: 800, background: c.direction === 'Incoming' ? '#ECFDF5' : '#FFE4E6', color: c.direction === 'Incoming' ? '#1E3A8A' : '#1E3A8A' }}>
                                        {c.direction || 'Outgoing'}
                                      </span>
                                      <span style={{ padding: '3px 8px', borderRadius: '999px', fontSize: '11px', fontWeight: 800, background: '#F1F5F9', color: '#334155' }}>
                                        {c.outcome || 'Connected'}
                                      </span>
                                    </div>
                                  </td>
                                  <td style={{ fontWeight: 900, color: '#1E3A8A' }}>{Math.floor(dur / 60)}m {dur % 60}s</td>
                                  <td style={{ fontSize: '11.5px', color: '#334155', maxWidth: '220px' }}>
                                    {c.recordingUrl ? (
                                      <audio controls src={c.recordingUrl} style={{ height: '28px', width: '180px' }} />
                                    ) : (
                                      <span>{c.notes || 'â€”'}</span>
                                    )}
                                  </td>
                                  <td style={{ fontSize: '11.5px', color: '#64748B', fontWeight: 700 }}>
                                    {c.createdAt ? new Date(c.createdAt).toLocaleString('en-IN', { dateStyle: 'short', timeStyle: 'short' }) : 'â€”'}
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  </div>
                );
              })()}

              {/* TAB 6B: TEAM FOLLOW-UPS */}
              {tab === ('followups' as any) && (() => {
                const overdueCnt = followUps.filter((f: any) => f.status !== 'Completed' && new Date(f.followUpDate) < new Date()).length;
                const completedCnt = followUps.filter((f: any) => f.status === 'Completed').length;
                const pendingCnt = followUps.length - completedCnt;
                const filteredFUs = followUps.filter((f: any) => {
                  const q = teamSearch.trim().toLowerCase();
                  if (!q) return true;
                  return `${f.customerName} ${f.employee?.name} ${f.status} ${f.notes}`.toLowerCase().includes(q);
                });

                return (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                    <div className="sales-stagger" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: '12px', flexShrink: 0 }}>
                      <div className="sales-card sales-kpi-card sales-sheen-card" style={{ padding: '14px 16px', background: 'linear-gradient(135deg, #EFF6FF, #FFFFFF)', borderLeft: '4px solid #2563EB' }}>
                        <div style={{ fontSize: '10px', fontWeight: 900, color: '#1E40AF', textTransform: 'uppercase' }}>Total Follow-ups</div>
                        <div style={{ fontSize: '24px', fontWeight: 900, color: '#0F172A', marginTop: '4px' }}>{followUps.length}</div>
                        <div style={{ fontSize: '11px', color: '#64748B', fontWeight: 700 }}>{filteredFUs.length} shown</div>
                      </div>
                      <div className="sales-card sales-kpi-card sales-sheen-card" style={{ padding: '14px 16px', background: 'linear-gradient(135deg, #FFF1F2, #FFFFFF)', borderLeft: '4px solid #1E3A8A' }}>
                        <div style={{ fontSize: '10px', fontWeight: 900, color: '#1E3A8A', textTransform: 'uppercase' }}>Overdue</div>
                        <div style={{ fontSize: '24px', fontWeight: 900, color: '#1E3A8A', marginTop: '4px' }}>{overdueCnt}</div>
                        <div style={{ fontSize: '11px', color: '#64748B', fontWeight: 700 }}>Needs immediate action</div>
                      </div>
                      <div className="sales-card sales-kpi-card sales-sheen-card" style={{ padding: '14px 16px', background: 'linear-gradient(135deg, #FFFBEB, #FFFFFF)', borderLeft: '4px solid #1E3A8A' }}>
                        <div style={{ fontSize: '10px', fontWeight: 900, color: '#1E3A8A', textTransform: 'uppercase' }}>Pending</div>
                        <div style={{ fontSize: '24px', fontWeight: 900, color: '#1E3A8A', marginTop: '4px' }}>{pendingCnt}</div>
                        <div style={{ fontSize: '11px', color: '#64748B', fontWeight: 700 }}>Scheduled</div>
                      </div>
                      <div className="sales-card sales-kpi-card sales-sheen-card" style={{ padding: '14px 16px', background: 'linear-gradient(135deg, #ECFDF5, #FFFFFF)', borderLeft: '4px solid #1E3A8A' }}>
                        <div style={{ fontSize: '10px', fontWeight: 900, color: '#1E3A8A', textTransform: 'uppercase' }}>Completed</div>
                        <div style={{ fontSize: '24px', fontWeight: 900, color: '#1E3A8A', marginTop: '4px' }}>{completedCnt}</div>
                        <div style={{ fontSize: '11px', color: '#64748B', fontWeight: 700 }}>Done by team</div>
                      </div>
                    </div>

                    <div className="sales-card sales-card-anim" style={{ padding: '18px', display: 'flex', flexDirection: 'column', gap: '14px', borderTop: '4px solid #1E3A8A' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
                        <div>
                          <h3 style={{ margin: 0, fontSize: '16px', fontWeight: 900, color: '#0F172A' }}>Team Follow-ups & Client Notes ({filteredFUs.length})</h3>
                          <div style={{ fontSize: '12px', color: '#64748B' }}>Track every scheduled follow-up, date, time, notes, and completion status</div>
                        </div>
                        <input type="text" value={teamSearch} onChange={(e) => _setTeamSearch(e.target.value)} placeholder="Search customer, executive, status, or notes..." className="sales-input" style={{ flex: '1 1 240px', maxWidth: '320px', background: '#F8FAFC' }} />
                      </div>

                      <div className="sales-table-wrap">
                        <table className="sales-table">
                          <thead>
                            <tr>
                              <th>Customer / Client</th>
                              <th>Executive</th>
                              <th>Follow-up Date</th>
                              <th>Time</th>
                              <th>Notes</th>
                              <th>Status</th>
                            </tr>
                          </thead>
                          <tbody>
                            {filteredFUs.map((f: any) => {
                              const isDone = f.status === 'Completed';
                              const isOver = !isDone && new Date(f.followUpDate) < new Date();
                              const stStyle = isDone
                                ? { bg: '#DCFCE7', color: '#1E3A8A' }
                                : isOver
                                  ? { bg: '#FFE4E6', color: '#1E3A8A' }
                                  : { bg: '#FEF3C7', color: '#1E3A8A' };

                              return (
                                <tr key={f._id}>
                                  <td style={{ fontWeight: 900, color: '#0F172A' }}>{f.customerName}</td>
                                  <td>
                                    <span style={{ padding: '4px 10px', borderRadius: '999px', fontSize: '11px', fontWeight: 800, background: '#EFF6FF', color: '#1D4ED8' }}>
                                      {f.employee?.name || 'Executive'}
                                    </span>
                                  </td>
                                  <td style={{ fontWeight: 700, color: '#334155' }}>{f.followUpDate ? new Date(f.followUpDate).toLocaleDateString('en-IN') : 'â€”'}</td>
                                  <td style={{ fontWeight: 700, color: '#334155' }}>{f.followUpTime || 'â€”'}</td>
                                  <td style={{ fontSize: '12px', color: '#475569', maxWidth: '240px' }}>{f.notes || 'â€”'}</td>
                                  <td>
                                    <span style={{ padding: '4px 10px', borderRadius: '999px', fontSize: '11px', fontWeight: 800, background: stStyle.bg, color: stStyle.color }}>
                                      {isDone ? 'Completed' : isOver ? 'Overdue' : f.status || 'Pending'}
                                    </span>
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  </div>
                );
              })()}

              {/* TAB 6: TEAM CALLS & FOLLOW-UPS */}
              {tab === 'activities' && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>

                  {activitiesViewMode === 'table' ? (
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))', gap: '16px', flexShrink: 0 }}>
                      {/* TEAM CALLS TABLE */}
                      <div className="sales-card sales-card-anim sales-sheen-card" style={{
                        padding: '20px',
                        borderRadius: '20px',
                        border: '1px solid #E2E8F0',
                        borderTop: '5px solid #2563EB',
                        boxShadow: '0 12px 32px rgba(15,23,42,0.08)',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '14px',
                      }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '10px' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                            <PhoneCall size={17} color="#2563EB" />
                            <h3 style={{ margin: 0, fontSize: '16px', fontWeight: 900, color: '#0F172A' }}>Recent Team Calls</h3>
                          </div>
                          <span style={{ fontSize: '11px', fontWeight: 900, color: '#2563EB', background: '#EFF6FF', padding: '3px 10px', borderRadius: '999px' }}>{calls.length} Logged</span>
                        </div>
                        <div className="sales-table-wrap sales-card-anim" style={{ overflowX: 'auto', borderRadius: '16px', border: '1px solid #E2E8F0', boxShadow: '0 10px 30px rgba(15,23,42,0.06)' }}>
                          <table className="sales-table" style={{ borderRadius: '16px' }}>
                            <thead style={{ background: 'linear-gradient(135deg, #1E3A8A 0%, #2563EB 100%)' }}>
                              <tr>
                                <th style={{ color: '#FFFFFF', fontSize: '10px', fontWeight: 900, textTransform: 'uppercase', letterSpacing: '0.06em', padding: '14px', border: 'none' }}>Customer</th>
                                <th style={{ color: '#FFFFFF', fontSize: '10px', fontWeight: 900, textTransform: 'uppercase', letterSpacing: '0.06em', padding: '14px', border: 'none' }}>Executive</th>
                                <th style={{ color: '#FFFFFF', fontSize: '10px', fontWeight: 900, textTransform: 'uppercase', letterSpacing: '0.06em', padding: '14px', border: 'none' }}>Direction</th>
                                <th style={{ color: '#FFFFFF', fontSize: '10px', fontWeight: 900, textTransform: 'uppercase', letterSpacing: '0.06em', padding: '14px', border: 'none' }}>Outcome</th>
                                <th style={{ color: '#FFFFFF', fontSize: '10px', fontWeight: 900, textTransform: 'uppercase', letterSpacing: '0.06em', padding: '14px', border: 'none' }}>Duration</th>
                                <th style={{ color: '#FFFFFF', fontSize: '10px', fontWeight: 900, textTransform: 'uppercase', letterSpacing: '0.06em', padding: '14px', border: 'none' }}>Date</th>
                              </tr>
                            </thead>
                            <tbody>
                              {calls.filter((c: any) => {
                                const q = teamSearch.trim().toLowerCase();
                                if (!q) return true;
                                return `${c.customerName} ${c.employee?.name} ${c.direction} ${c.outcome}`.toLowerCase().includes(q);
                              }).map((c: any, idx: number) => {
                                const duration = c.durationSeconds || 0;
                                const mins = Math.floor(duration / 60);
                                const secs = duration % 60;
                                const isIncoming = c.direction === 'Incoming';
                                return (
                                  <tr key={c._id} className="sales-card-anim" style={{
                                    animationDelay: `${idx * 30}ms`,
                                    borderBottom: '1px solid #F4ECF0',
                                    transition: 'all 0.2s ease',
                                  }}
                                    onMouseEnter={(e) => { e.currentTarget.style.background = '#EFF6FF'; e.currentTarget.style.transform = 'scale(1.02)'; e.currentTarget.style.boxShadow = '0 8px 20px rgba(37, 99, 235, 0.08)'; }}
                                    onMouseLeave={(e) => { e.currentTarget.style.background = 'transparent'; e.currentTarget.style.transform = 'scale(1)'; e.currentTarget.style.boxShadow = 'none'; }}
                                  >
                                    <td style={{ padding: '14px', fontWeight: 900, color: '#0F172A', border: 'none' }}>{c.customerName || 'Unknown Customer'}</td>
                                    <td style={{ padding: '14px', fontWeight: 800, color: '#2563EB', border: 'none' }}>{c.employee?.name || 'Executive'}</td>
                                    <td style={{ padding: '14px', border: 'none' }}>
                                      <span style={{ fontSize: '10.5px', fontWeight: 800, padding: '3px 9px', borderRadius: '999px', backgroundColor: isIncoming ? '#EFF6FF' : '#FEF2F2', color: isIncoming ? '#1E40AF' : '#991B1B', display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                                        <span style={{ width: '6px', height: '6px', borderRadius: '50%', background: isIncoming ? '#2563EB' : '#1E3A8A' }} />
                                        {isIncoming ? 'Incoming' : 'Outgoing'}
                                      </span>
                                    </td>
                                    <td style={{ padding: '14px', fontWeight: 800, color: '#0E1828', border: 'none' }}>{c.outcome || 'Completed'}</td>
                                    <td style={{ padding: '14px', fontWeight: 900, color: '#0F172A', border: 'none' }}>{mins}m {secs.toString().padStart(2, '0')}s</td>
                                    <td style={{ padding: '14px', fontSize: '11px', color: '#64748B', fontWeight: 700, border: 'none' }}>{new Date().toLocaleDateString('en-IN')}</td>
                                  </tr>
                                )
                              })}
                              {calls.length === 0 && (
                                <tr>
                                  <td colSpan={6} style={{ padding: '32px', textAlign: 'center', color: '#64748B', fontWeight: 700, border: 'none' }}>
                                    <PhoneCall size={32} style={{ opacity: 0.2, marginBottom: '10px' }} />
                                    <div>No calls logged yet</div>
                                  </td>
                                </tr>
                              )}
                            </tbody>
                          </table>
                        </div>
                      </div>

                      {/* TEAM FOLLOW-UPS TABLE */}
                      <div className="sales-card sales-card-anim sales-sheen-card" style={{
                        padding: '20px',
                        borderRadius: '20px',
                        border: '1px solid #E2E8F0',
                        borderTop: '5px solid #1E3A8A',
                        boxShadow: '0 12px 32px rgba(15,23,42,0.08)',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '14px',
                      }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '10px' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                            <Target size={17} color="#1E3A8A" />
                            <h3 style={{ margin: 0, fontSize: '16px', fontWeight: 900, color: '#0F172A' }}>Team Follow-ups</h3>
                          </div>
                          <span style={{ fontSize: '11px', fontWeight: 900, color: '#1E3A8A', background: '#FFFBEB', padding: '3px 10px', borderRadius: '999px' }}>{followUps.length} Pending</span>
                        </div>
                        <div className="sales-table-wrap sales-card-anim" style={{ overflowX: 'auto', borderRadius: '16px', border: '1px solid #E2E8F0', boxShadow: '0 10px 30px rgba(15,23,42,0.06)' }}>
                          <table className="sales-table" style={{ borderRadius: '16px' }}>
                            <thead style={{ background: 'linear-gradient(135deg, #1E3A8A 0%, #1E3A8A 100%)' }}>
                              <tr>
                                <th style={{ color: '#FFFFFF', fontSize: '10px', fontWeight: 900, textTransform: 'uppercase', letterSpacing: '0.06em', padding: '14px', border: 'none' }}>Customer</th>
                                <th style={{ color: '#FFFFFF', fontSize: '10px', fontWeight: 900, textTransform: 'uppercase', letterSpacing: '0.06em', padding: '14px', border: 'none' }}>Executive</th>
                                <th style={{ color: '#FFFFFF', fontSize: '10px', fontWeight: 900, textTransform: 'uppercase', letterSpacing: '0.06em', padding: '14px', border: 'none' }}>Follow-up Date</th>
                                <th style={{ color: '#FFFFFF', fontSize: '10px', fontWeight: 900, textTransform: 'uppercase', letterSpacing: '0.06em', padding: '14px', border: 'none' }}>Time</th>
                                <th style={{ color: '#FFFFFF', fontSize: '10px', fontWeight: 900, textTransform: 'uppercase', letterSpacing: '0.06em', padding: '14px', border: 'none' }}>Status</th>
                              </tr>
                            </thead>
                            <tbody>
                              {followUps.filter((f: any) => {
                                const q = teamSearch.trim().toLowerCase();
                                if (!q) return true;
                                return `${f.customerName} ${f.employee?.name} ${f.status}`.toLowerCase().includes(q);
                              }).map((f: any, idx: number) => {
                                const isOverdue = f.status !== 'Completed' && new Date(f.followUpDate) < new Date();
                                const isDueToday = f.status !== 'Completed' && new Date(f.followUpDate).toDateString() === new Date().toDateString();
                                const isCompleted = f.status === 'Completed';
                                const statusColor = isCompleted ? '#1E3A8A' : isOverdue ? '#1E3A8A' : isDueToday ? '#1E3A8A' : '#2563EB';
                                const statusBg = isCompleted ? '#ECFDF5' : isOverdue ? '#FFF1F2' : isDueToday ? '#FFFBEB' : '#EFF6FF';
                                return (
                                  <tr key={f._id} className="sales-card-anim" style={{
                                    animationDelay: `${idx * 30}ms`,
                                    borderBottom: '1px solid #F4ECF0',
                                    transition: 'all 0.2s ease',
                                  }}
                                    onMouseEnter={(e) => { e.currentTarget.style.background = '#FAF5FF'; e.currentTarget.style.transform = 'scale(1.02)'; e.currentTarget.style.boxShadow = '0 8px 20px rgba(217, 119, 6, 0.08)'; }}
                                    onMouseLeave={(e) => { e.currentTarget.style.background = 'transparent'; e.currentTarget.style.transform = 'scale(1)'; e.currentTarget.style.boxShadow = 'none'; }}
                                  >
                                    <td style={{ padding: '14px', fontWeight: 900, color: '#0F172A', border: 'none' }}>{f.customerName || 'Unknown Customer'}</td>
                                    <td style={{ padding: '14px', fontWeight: 800, color: '#2563EB', border: 'none' }}>{f.employee?.name || 'Executive'}</td>
                                    <td style={{ padding: '14px', fontWeight: 800, color: '#0E1828', border: 'none' }}>{new Date(f.followUpDate).toLocaleDateString('en-IN')}</td>
                                    <td style={{ padding: '14px', fontSize: '11px', color: '#64748B', fontWeight: 700, border: 'none' }}>{f.followUpTime || ''}</td>
                                    <td style={{ padding: '14px', border: 'none' }}>
                                      <span style={{ fontSize: '10.5px', fontWeight: 800, padding: '3px 9px', borderRadius: '999px', backgroundColor: statusBg, color: statusColor, display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                                        <span style={{ width: '6px', height: '6px', borderRadius: '50%', background: statusColor, animation: isCompleted ? 'none' : 'pulseDot 2s infinite' }} />
                                        {isCompleted ? 'Completed' : isOverdue ? 'Overdue' : isDueToday ? 'Due Today' : 'Pending'}
                                      </span>
                                    </td>
                                  </tr>
                                )
                              })}
                              {followUps.length === 0 && (
                                <tr>
                                  <td colSpan={5} style={{ padding: '32px', textAlign: 'center', color: '#64748B', fontWeight: 700, border: 'none' }}>
                                    <Target size={32} style={{ opacity: 0.2, marginBottom: '10px' }} />
                                    <div>No follow-ups scheduled</div>
                                  </td>
                                </tr>
                              )}
                            </tbody>
                          </table>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '16px', flexShrink: 0 }}>
                      {/* TEAM CALLS CARDS */}
                      <div className="sales-card sales-card-anim sales-sheen-card" style={{
                        padding: '20px',
                        borderRadius: '20px',
                        border: '1px solid #E2E8F0',
                        borderTop: '5px solid #2563EB',
                        boxShadow: '0 12px 32px rgba(15,23,42,0.08)',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '14px',
                      }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '10px' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                            <PhoneCall size={17} color="#2563EB" />
                            <h3 style={{ margin: 0, fontSize: '16px', fontWeight: 900, color: '#0F172A' }}>Recent Team Calls</h3>
                          </div>
                          <span style={{ fontSize: '11px', fontWeight: 900, color: '#2563EB', background: '#EFF6FF', padding: '3px 10px', borderRadius: '999px' }}>{calls.length} Logged</span>
                        </div>
                        <div className="sales-customer-grid sales-stagger">
                          {calls.filter((c: any) => {
                            const q = teamSearch.trim().toLowerCase();
                            if (!q) return true;
                            return `${c.customerName} ${c.employee?.name} ${c.direction} ${c.outcome}`.toLowerCase().includes(q);
                          }).map((c: any, idx: number) => {
                            const duration = c.durationSeconds || 0;
                            const mins = Math.floor(duration / 60);
                            const secs = duration % 60;
                            const isIncoming = c.direction === 'Incoming';
                            return (
                              <div key={c._id} className="sales-card-anim sales-sheen-card" style={{
                                backgroundColor: '#FFFFFF',
                                borderRadius: '20px',
                                padding: '18px',
                                border: `1px solid ${isIncoming ? '#E2E8F0' : '#FCE7F3'}`,
                                borderTop: `5px solid ${isIncoming ? '#2563EB' : '#1E3A8A'}`,
                                display: 'flex',
                                flexDirection: 'column',
                                gap: '12px',
                                animationDelay: `${idx * 40}ms`,
                                boxShadow: '0 12px 32px rgba(15,23,42,0.08)',
                                transition: 'all 0.3s cubic-bezier(0.22, 1, 0.36, 1)',
                              }}
                                onMouseEnter={(e) => {
                                  e.currentTarget.style.transform = 'translateY(-6px) scale(1.01)';
                                  e.currentTarget.style.boxShadow = '0 24px 48px rgba(37, 99, 235, 0.15)';
                                  e.currentTarget.style.borderColor = '#2563EB';
                                }}
                                onMouseLeave={(e) => {
                                  e.currentTarget.style.transform = 'translateY(0) scale(1)';
                                  e.currentTarget.style.boxShadow = '0 12px 32px rgba(15,23,42,0.08)';
                                  e.currentTarget.style.borderColor = isIncoming ? '#E2E8F0' : '#FCE7F3';
                                }}
                              >
                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                  <span style={{ backgroundColor: isIncoming ? '#1E3A8A' : '#1E3A8A', color: '#DBEAFE', fontSize: '10px', fontWeight: 900, padding: '3px 9px', borderRadius: '7px', textTransform: 'uppercase' }}>
                                    {isIncoming ? 'Incoming' : 'Outgoing'}
                                  </span>
                                  <span style={{ fontSize: '13px', fontWeight: 900, color: '#0F172A' }}>{mins}m {secs.toString().padStart(2, '0')}s</span>
                                </div>
                                <div>
                                  <div style={{ fontSize: '15px', fontWeight: 900, color: '#0E1828' }}>{c.customerName || 'Unknown Customer'}</div>
                                  <div style={{ fontSize: '11.5px', color: '#64748B', marginTop: '2px' }}>{c.employee?.name || 'Executive'} â€¢ {c.outcome || 'Completed'}</div>
                                </div>
                                <div style={{ height: '1px', background: '#F4ECF0' }} />
                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '11px', fontWeight: 800 }}>
                                  <span style={{ color: '#64748B' }}>Date</span>
                                  <span style={{ color: '#0F172A' }}>{new Date().toLocaleDateString('en-IN')}</span>
                                </div>
                              </div>
                            )
                          })}
                          {calls.length === 0 && (
                            <div className="sales-card-anim sales-sheen-card" style={{
                              gridColumn: '1 / -1',
                              textAlign: 'center',
                              padding: '48px 24px',
                              color: '#64748B',
                              fontWeight: 800,
                              fontSize: '14px',
                            }}>
                              <PhoneCall size={40} style={{ opacity: 0.2, marginBottom: '12px' }} />
                              <div>No calls logged yet</div>
                            </div>
                          )}
                        </div>
                      </div>

                      {/* TEAM FOLLOW-UPS CARDS */}
                      <div className="sales-card sales-card-anim sales-sheen-card" style={{
                        padding: '20px',
                        borderRadius: '20px',
                        border: '1px solid #E2E8F0',
                        borderTop: '5px solid #1E3A8A',
                        boxShadow: '0 12px 32px rgba(15,23,42,0.08)',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '14px',
                      }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '10px' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                            <Target size={17} color="#1E3A8A" />
                            <h3 style={{ margin: 0, fontSize: '16px', fontWeight: 900, color: '#0F172A' }}>Team Follow-ups</h3>
                          </div>
                          <span style={{ fontSize: '11px', fontWeight: 900, color: '#1E3A8A', background: '#FFFBEB', padding: '3px 10px', borderRadius: '999px' }}>{followUps.length} Pending</span>
                        </div>
                        <div className="sales-customer-grid sales-stagger">
                          {followUps.filter((f: any) => {
                            const q = teamSearch.trim().toLowerCase();
                            if (!q) return true;
                            return `${f.customerName} ${f.employee?.name} ${f.status}`.toLowerCase().includes(q);
                          }).map((f: any, idx: number) => {
                            const isOverdue = f.status !== 'Completed' && new Date(f.followUpDate) < new Date();
                            const isDueToday = f.status !== 'Completed' && new Date(f.followUpDate).toDateString() === new Date().toDateString();
                            const isCompleted = f.status === 'Completed';
                            const statusColor = isCompleted ? '#1E3A8A' : isOverdue ? '#1E3A8A' : isDueToday ? '#1E3A8A' : '#2563EB';
                            const statusBg = isCompleted ? '#ECFDF5' : isOverdue ? '#FFF1F2' : isDueToday ? '#FFFBEB' : '#EFF6FF';
                            return (
                              <div key={f._id} className="sales-card-anim sales-sheen-card" style={{
                                backgroundColor: '#FFFFFF',
                                borderRadius: '20px',
                                padding: '18px',
                                border: `1px solid ${isOverdue ? '#FECACA' : '#E2E8F0'}`,
                                borderTop: `5px solid ${statusColor}`,
                                display: 'flex',
                                flexDirection: 'column',
                                gap: '12px',
                                animationDelay: `${idx * 40}ms`,
                                boxShadow: '0 12px 32px rgba(15,23,42,0.08)',
                                transition: 'all 0.3s cubic-bezier(0.22, 1, 0.36, 1)',
                              }}
                                onMouseEnter={(e) => {
                                  e.currentTarget.style.transform = 'translateY(-6px) scale(1.01)';
                                  e.currentTarget.style.boxShadow = '0 24px 48px rgba(217, 119, 6, 0.15)';
                                  e.currentTarget.style.borderColor = statusColor;
                                }}
                                onMouseLeave={(e) => {
                                  e.currentTarget.style.transform = 'translateY(0) scale(1)';
                                  e.currentTarget.style.boxShadow = '0 12px 32px rgba(15,23,42,0.08)';
                                  e.currentTarget.style.borderColor = isOverdue ? '#FECACA' : '#E2E8F0';
                                }}
                              >
                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                  <span style={{ backgroundColor: statusBg, color: statusColor, fontSize: '10px', fontWeight: 900, padding: '3px 9px', borderRadius: '7px', textTransform: 'uppercase' }}>
                                    {isCompleted ? 'Completed' : isOverdue ? 'Overdue' : isDueToday ? 'Due Today' : 'Pending'}
                                  </span>
                                  <span style={{ fontSize: '13px', fontWeight: 900, color: statusColor }}>
                                    {isCompleted ? 'âœ“ Done' : isOverdue ? 'âš  Overdue' : isDueToday ? 'Today' : 'Pending'}
                                  </span>
                                </div>
                                <div>
                                  <div style={{ fontSize: '15px', fontWeight: 900, color: '#0E1828' }}>{f.customerName || 'Unknown Customer'}</div>
                                  <div style={{ fontSize: '11.5px', color: '#64748B', marginTop: '2px' }}>{f.employee?.name || 'Executive'} â€¢ {new Date(f.followUpDate).toLocaleDateString('en-IN')} â€¢ {f.followUpTime || ''}</div>
                                </div>
                                <div style={{ height: '1px', background: '#F4ECF0' }} />
                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '11px', fontWeight: 800 }}>
                                  <span style={{ color: '#64748B' }}>Follow-up Date</span>
                                  <span style={{ color: '#0F172A' }}>{new Date(f.followUpDate).toLocaleDateString('en-IN')}</span>
                                </div>
                              </div>
                            )
                          })}
                          {followUps.length === 0 && (
                            <div className="sales-card-anim sales-sheen-card" style={{
                              gridColumn: '1 / -1',
                              textAlign: 'center',
                              padding: '48px 24px',
                              color: '#64748B',
                              fontWeight: 800,
                              fontSize: '14px',
                            }}>
                              <Target size={40} style={{ opacity: 0.2, marginBottom: '12px' }} />
                              <div>No follow-ups scheduled</div>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* TAB 7: TASKS & ANNOUNCEMENTS */}

            </>
          )}
        </main>
      </div>

      {/* Create Sales Employee Modal */}
      {createEmpOpen && (
        <div style={{ position: 'fixed', inset: 0, backgroundColor: 'rgba(15, 23, 42, 0.6)', backdropFilter: 'blur(4px)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 99999, padding: '16px' }}>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              try {
                await mgrRequest('/sales-manager/employees', 'POST', {
                  ...empForm,
                  monthlySalesTarget: Number(empForm.monthlySalesTarget) || 500000,
                });
                setCreateEmpOpen(false);
                setEmpForm({ name: '', email: '', password: '', mobile: '', designation: 'Senior Sales Executive', department: 'Enterprise Sales & Revenue', monthlySalesTarget: '500000' });
                await loadManagerDashboard();
                notify('Sales Employee account created & approved!');
              } catch (err: any) {
                setBanner(err?.message || 'Failed to create employee');
              }
            }}
            className="sales-card sales-card-anim"
            style={{ width: '100%', maxWidth: '480px', borderRadius: '18px', background: '#FFFFFF', overflow: 'hidden', boxShadow: '0 24px 60px rgba(15, 23, 42, 0.35)' }}
          >
            <div style={{ background: 'linear-gradient(135deg, #0F172A 0%, #1E3A8A 65%, #1E3A8A 100%)', padding: '16px 20px', color: '#FFFFFF', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div>
                <div style={{ fontSize: '10.5px', fontWeight: 900, color: '#FDE68A' }}>MANAGER PROVISIONING</div>
                <h3 style={{ margin: '2px 0 0', fontSize: '17px', fontWeight: 900 }}>Create Sales Employee Account</h3>
              </div>
              <button type="button" onClick={() => setCreateEmpOpen(false)} style={{ background: 'rgba(255,255,255,0.18)', color: '#FFFFFF', border: 'none', borderRadius: '8px', padding: '6px 10px', fontWeight: 900, cursor: 'pointer' }}>âœ•</button>
            </div>
            <div style={{ padding: '18px 20px', display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
              <input required placeholder="Full Name *" value={empForm.name} onChange={(e) => setEmpForm((p) => ({ ...p, name: e.target.value }))} className="sales-input" style={{ gridColumn: '1 / -1' }} />
              <input required type="email" placeholder="Work Email *" value={empForm.email} onChange={(e) => setEmpForm((p) => ({ ...p, email: e.target.value }))} className="sales-input" />
              <input required type="password" placeholder="Password *" value={empForm.password} onChange={(e) => setEmpForm((p) => ({ ...p, password: e.target.value }))} className="sales-input" />
              <input placeholder="Mobile Number" value={empForm.mobile} onChange={(e) => setEmpForm((p) => ({ ...p, mobile: e.target.value }))} className="sales-input" />
              <input type="number" placeholder="Monthly Target (INR)" value={empForm.monthlySalesTarget} onChange={(e) => setEmpForm((p) => ({ ...p, monthlySalesTarget: e.target.value }))} className="sales-input" />
              <input placeholder="Designation" value={empForm.designation} onChange={(e) => setEmpForm((p) => ({ ...p, designation: e.target.value }))} className="sales-input" />
              <input placeholder="Department" value={empForm.department} onChange={(e) => setEmpForm((p) => ({ ...p, department: e.target.value }))} className="sales-input" />
              <div style={{ gridColumn: '1 / -1', display: 'flex', justifyContent: 'flex-end', gap: '8px', marginTop: '6px' }}>
                <button type="button" onClick={() => setCreateEmpOpen(false)} style={{ padding: '8px 14px', borderRadius: '8px', border: '1px solid #CBD5E1', background: '#FFFFFF', fontWeight: 800, cursor: 'pointer' }}>Cancel</button>
                <button type="submit" style={{ padding: '8px 16px', borderRadius: '8px', border: 'none', background: 'linear-gradient(135deg, #1E3A8A, #1E3A8A)', color: '#FFFFFF', fontWeight: 900, cursor: 'pointer' }}>âœ“ Create Account</button>
              </div>
            </div>
          </form>
        </div>
      )}

      {/* Target Modal */}
      {targetModalEmp && (
        <div style={{ position: 'fixed', inset: 0, backgroundColor: 'rgba(15, 23, 42, 0.6)', backdropFilter: 'blur(4px)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 9999, padding: '16px' }}>
          <form onSubmit={handleSaveTarget} className="sales-card sales-card-anim" style={{ width: '100%', maxWidth: '420px', borderRadius: '18px', background: '#FFFFFF', overflow: 'hidden', boxShadow: '0 24px 60px rgba(15, 23, 42, 0.35)' }}>
            <div style={{ background: 'linear-gradient(135deg, #0F172A 0%, #1E3A8A 65%, #1E3A8A 100%)', padding: '16px 20px', color: '#FFFFFF', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div>
                <div style={{ fontSize: '10.5px', fontWeight: 900, color: '#FDE68A' }}>MONTHLY SALES QUOTA</div>
                <h3 style={{ margin: '2px 0 0', fontSize: '17px', fontWeight: 900 }}>Set Target â€” {targetModalEmp.name}</h3>
              </div>
              <button type="button" onClick={() => setTargetModalEmp(null)} style={{ background: 'rgba(255,255,255,0.18)', color: '#FFFFFF', border: 'none', borderRadius: '8px', padding: '6px 10px', fontWeight: 900, cursor: 'pointer' }}>âœ•</button>
            </div>
            <div style={{ padding: '18px 20px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <div>
                <label style={{ display: 'block', fontSize: '11px', fontWeight: 800, color: '#475569', marginBottom: '5px' }}>Monthly Target Amount (INR)</label>
                <input type="number" required value={newTargetVal} onChange={(e) => setNewTargetVal(e.target.value)} className="sales-input" style={{ fontSize: '16px', fontWeight: 900, color: '#0F172A' }} />
              </div>
              <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                {[
                  { label: 'â‚¹2.5L', val: '250000' },
                  { label: 'â‚¹5L', val: '500000' },
                  { label: 'â‚¹10L', val: '1000000' },
                  { label: 'â‚¹25L', val: '2500000' },
                ].map((p) => (
                  <button
                    key={p.val}
                    type="button"
                    onClick={() => setNewTargetVal(p.val)}
                    style={{ padding: '5px 10px', borderRadius: '999px', fontSize: '11px', fontWeight: 800, border: newTargetVal === p.val ? '1px solid #1E3A8A' : '1px solid #CBD5E1', background: newTargetVal === p.val ? '#1E3A8A' : '#F8FAFC', color: newTargetVal === p.val ? '#FFFFFF' : '#334155', cursor: 'pointer' }}
                  >
                    {p.label}
                  </button>
                ))}
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', marginTop: '4px' }}>
                <button type="button" onClick={() => setTargetModalEmp(null)} style={{ padding: '8px 14px', borderRadius: '8px', border: '1px solid #CBD5E1', background: '#FFFFFF', fontWeight: 800, cursor: 'pointer' }}>Cancel</button>
                <button type="submit" style={{ padding: '8px 16px', borderRadius: '8px', border: 'none', background: 'linear-gradient(135deg, #1E3A8A, #1E3A8A)', color: '#FFFFFF', fontWeight: 900, cursor: 'pointer', boxShadow: '0 4px 12px rgba(5, 150, 105, 0.25)' }}>âœ“ Save Target</button>
              </div>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
