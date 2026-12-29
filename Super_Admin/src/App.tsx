import { useCallback, useEffect, useMemo, useState } from 'react';
import { Activity, AlertCircle, ArrowDownToLine, ArrowRight, BadgeCheck, Building2, Check, ChevronDown, CircleHelp, CreditCard, Crown, Database, Eye, EyeOff, FileClock, Gauge, Globe2, Headphones, LayoutDashboard, LockKeyhole, LogOut, Menu, Mic, MicOff, Plus, Search, Send, Settings, Shield, ShieldCheck, SlidersHorizontal, Sparkles, Users, X, Zap } from 'lucide-react';

const API = (import.meta.env.VITE_API_BASE_URL || (import.meta.env.DEV ? 'http://127.0.0.1:5000/api/v1' : 'https://crm-ai-blue.vercel.app/api/v1')).replace(/\/$/, '');
const LOCAL_PREVIEW_TOKEN = 'local-super-admin-preview';
const LOCAL_PREVIEW_DATA = { metrics: { organizations: 4, activeOrganizations: 3, users: 28, activeUsers: 24, openTickets: 3, tickets: 12 }, organizationStatus: [{ _id: 'active', count: 3 }, { _id: 'suspended', count: 1 }, { _id: 'cancelled', count: 0 }], activity: [], recentOrganizations: [], platformHealth: { database: 'preview' }, preview: true };
type Row = Record<string, any>;
const groups: { name: string; icon: React.ComponentType<{ size?: number }>; items: [string, string, React.ComponentType<{ size?: number }>] [] }[] = [
  { name: 'Platform overview', icon: Gauge, items: [['Dashboard', 'dashboard', LayoutDashboard], ['Organizations', 'organizations', Building2], ['Global users', 'users', Users], ['Business owners', 'owners', Crown]] },
  { name: 'Revenue & plans', icon: CreditCard, items: [['Plans & subscriptions', 'plans', Sparkles], ['Billing & payments', 'billing', CreditCard]] },
  { name: 'Operations', icon: Activity, items: [['AI Support', 'ai-support', Sparkles], ['Owner requests', 'owner-requests', Crown], ['Approval center', 'approvals', BadgeCheck], ['Platform roles', 'roles', ShieldCheck]] },
  { name: 'Security & control', icon: Shield, items: [['Security center', 'security', LockKeyhole], ['Audit logs', 'audit', FileClock], ['Platform settings', 'settings', Settings]] },
];
const future: string[] = [];
const normalizePage = (path: string) => path === 'support' ? 'ai-support' : path || 'dashboard';

async function request(path: string, options: RequestInit = {}) {
  const token = sessionStorage.getItem('platformToken');
  let response: Response;
  try {
    response = await fetch(`${API}/platform-admin${path}`, { ...options, headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}), ...options.headers } });
  } catch {
    throw new Error(`Cannot reach the CRM API at ${API}. Check the API URL and your network connection.`);
  }
  const json = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(json.message || `Request failed (${response.status})`);
  return json;
}
const money = (value: number) => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(Number(value) || 0);
const date = (value?: string) => value && !Number.isNaN(Date.parse(value)) ? new Date(value).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : '—';
const initials = (value = '') => value.trim().split(/\s+/).slice(0, 2).map((x) => x[0]).join('').toUpperCase() || 'SA';
function downloadCsv(rows: Row[], filename: string) {
  if (!rows.length) return;
  const keys = [...new Set(rows.flatMap((row) => Object.keys(row)))];
  const cell = (value: unknown) => {
    let text = String(value ?? '');
    if (/^[\s\u0000-\u001f]*[=+@\-]/.test(text)) text = `'${text}`;
    return `"${text.replaceAll('"', '""')}"`;
  };
  const csv = [keys.map(cell).join(','), ...rows.map((row) => keys.map((key) => cell(row[key])).join(','))].join('\r\n');
  const link = document.createElement('a'); link.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' })); link.download = filename; link.click(); URL.revokeObjectURL(link.href);
}

export default function App() {
  const [token, setToken] = useState(sessionStorage.getItem('platformToken'));
  const [user, setUser] = useState<Row | null>(null);
  const [page, setPage] = useState(() => (typeof window !== 'undefined' ? normalizePage(window.location.pathname.replace(/^\/+/, '').split('/')[0]) : 'dashboard'));
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const target = `/${page}`;
    if (window.location.pathname !== target) window.history.pushState({}, '', target);
  }, [page]);
  useEffect(() => {
    const onPop = () => { const next = normalizePage(window.location.pathname.replace(/^\/+/, '').split('/')[0]); setPage(next); setFilter(next === 'organizations' ? 'active' : 'all'); };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({ 'Platform overview': true, 'Revenue & plans': true, Operations: true, 'Security & control': true });
  const [mobileNav, setMobileNav] = useState(false);
  const [largeText, setLargeText] = useState(localStorage.getItem('platformLargeText') === 'true');
  const [query, setQuery] = useState('');
  const [data, setData] = useState<any>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [pageNum, setPageNum] = useState(1);
  const [filter, setFilter] = useState(() => page === 'organizations' ? 'active' : 'all');
  const [selected, setSelected] = useState<Row | null>(null);
  const [dialog, setDialog] = useState('');
  const [reason, setReason] = useState('');
  const [deleteConfirmationStep, setDeleteConfirmationStep] = useState(1);
  const [form, setForm] = useState<Row>({});

  const load = useCallback(async () => {
    if (!token) return;
    if (import.meta.env.DEV && token === LOCAL_PREVIEW_TOKEN) {
      setError('');
      setData(page === 'dashboard' || page === 'security' ? LOCAL_PREVIEW_DATA : { data: [], pagination: { page: 1, limit: 20, total: 0, pages: 1 } });
      return;
    }
    setBusy(true); setError('');
    try {
      const queryText = new URLSearchParams({ page: String(pageNum), limit: '20', ...(query ? { q: query } : {}), ...(filter !== 'all' ? { status: filter } : {}) });
      let result;
      if (page === 'dashboard') result = await request('/dashboard');
      else if (page === 'organizations') result = await request(`/organizations?${queryText}`);
      else if (page === 'users' || page === 'owners') result = await request(`/users?${new URLSearchParams({ page: String(pageNum), limit: '20', ...(query ? { q: query } : {}), ...(page === 'owners' ? { role: 'owner' } : {}), ...(filter !== 'all' ? { status: filter } : {}) })}`);
      else if (page === 'owner-requests') result = await request(`/owner-requests${query ? `?q=${encodeURIComponent(query)}` : ''}`);
      else if (page === 'approvals') result = await request(`/users?limit=100`);
      else if (page === 'plans') result = await request('/plans');
      else if (page === 'billing') { const [a, b] = await Promise.all([request(`/billing/invoices?${queryText}`), request(`/billing/payments?${queryText}`)]); result = { invoices: a, payments: b }; }
      else if (page === 'audit') result = await request(`/audit?${queryText}`);
      else if (page === 'settings') result = await request('/settings');
      else if (page === 'security') result = await request('/dashboard');
      else result = { data: [] };
      setData(result);
    } catch (err) { setError(err instanceof Error ? err.message : 'Could not load platform data.'); }
    finally { setBusy(false); }
  }, [token, page, query, filter, pageNum]);

  useEffect(() => { load(); }, [load]);
  useEffect(() => { if (!token || (import.meta.env.DEV && token === LOCAL_PREVIEW_TOKEN)) return; request('/me').then((r) => setUser(r.data)).catch(() => { sessionStorage.removeItem('platformToken'); setToken(null); }); }, [token]);
  useEffect(() => { if (!notice) return; const timer = window.setTimeout(() => setNotice(''), 3600); return () => window.clearTimeout(timer); }, [notice]);
  useEffect(() => { document.documentElement.classList.toggle('large-text', largeText); localStorage.setItem('platformLargeText', String(largeText)); }, [largeText]);

  const openPage = (key: string) => { const next = normalizePage(key); setPage(next); setQuery(''); setFilter(next === 'organizations' ? 'active' : 'all'); setPageNum(1); setMobileNav(false); setData(null); };
  const login = async (email: string, password: string) => { const r = await request('/login', { method: 'POST', body: JSON.stringify({ email, password }) }); sessionStorage.setItem('platformToken', r.token); setToken(r.token); setUser(r.user); };
  const logout = () => { sessionStorage.removeItem('platformToken'); setToken(null); setUser(null); setData(null); };
  const mutate = async (path: string, method: string, body: Row) => {
    if (method !== 'DELETE' && reason.trim().length < 5) { setError('Please provide a reason with at least 5 characters.'); return; }
    setBusy(true); setError('');
    try { await request(path, { method, body: JSON.stringify({ ...body, reason }) }); setDialog(''); setReason(''); setDeleteConfirmationStep(1); setSelected(null); setNotice(method === 'DELETE' ? 'Organization and tenant data permanently deleted.' : 'Changes saved and recorded in the platform audit log.'); await load(); }
    catch (err) { setError(err instanceof Error ? err.message : 'Could not save changes.'); }
    finally { setBusy(false); }
  };
  const titles: Row = { dashboard: 'Platform overview', organizations: 'Organization management', users: 'Global user management', owners: 'Business owner management', plans: 'Plans & subscriptions', billing: 'Billing & payments', 'ai-support': 'AI Support Assistant', 'owner-requests': 'Business owner requests', approvals: 'Approval center', roles: 'Platform roles & permissions', security: 'Security center', audit: 'Audit logs', settings: 'Platform settings' };
  const [saAiMsgs, setSaAiMsgs] = useState<{ from: 'ai' | 'user'; text: string; time: string }[]>([
    { from: 'ai', text: 'Hello Super Admin! Main aapka Platform AI Assistant hoon. Aap mujhse Organizations, Global Users, Business Owners, Plans, Billing, ya Support Tickets ke baare mein pooch sakte hain.', time: 'Now' }
  ]);
  const [saAiInput, setSaAiInput] = useState('');
  const [saAiBusy, setSaAiBusy] = useState(false);
  const [saVoiceActive, setSaVoiceActive] = useState(false);

  const askSaAi = async (txt: string) => {
    const q = txt.trim();
    if (!q || saAiBusy) return;
    setSaAiMsgs(prev => [...prev, { from: 'user', text: q, time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) }]);
    setSaAiBusy(true);
    try {
      const r = await fetch(`${API}/crm/ai-chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
        body: JSON.stringify({
          message: q,
          customerName: user?.name || 'Super Admin',
          ticketTitle: 'Super Admin AI Support',
          enquiriesCount: data?.metrics?.organizations ?? 0,
          context: `Role: Super Admin | Organizations: ${data?.metrics?.organizations ?? 'N/A'} | Active organizations: ${data?.metrics?.activeOrganizations ?? 'N/A'} | Users: ${data?.metrics?.users ?? 'N/A'} | Active users: ${data?.metrics?.activeUsers ?? 'N/A'} | Open tickets: ${data?.metrics?.openTickets ?? 'N/A'} | Total tickets: ${data?.metrics?.tickets ?? 'N/A'}`,
          history: saAiMsgs.slice(-8).map(m => ({ role: m.from === 'user' ? 'user' : 'assistant', text: m.text }))
        })
      });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(d.message || `AI request failed (${r.status}).`);
      setSaAiMsgs(prev => [...prev, { from: 'ai', text: d.reply || d.message || 'The AI returned no answer. Please try again.', time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) }]);
    } catch (err) {
      const message = err instanceof TypeError
        ? 'Could not connect to the AI service. Check that the backend is running and the API URL is correct.'
        : err instanceof Error ? err.message : 'AI request failed. Please try again.';
      setSaAiMsgs(prev => [...prev, { from: 'ai', text: message, time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) }]);
    } finally {
      setSaAiBusy(false);
    }
  };

  const sendSaAi = async () => {
    const txt = saAiInput.trim();
    if (!txt || saAiBusy) return;
    setSaAiInput('');
    await askSaAi(txt);
  };

  const toggleSaVoice = () => {
    const SR = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SR) { alert('Voice recognition is not supported in this browser. Please use Chrome/Edge.'); return; }
    if (saVoiceActive) { setSaVoiceActive(false); return; }
    const rec = new SR();
    rec.lang = 'en-IN';
    rec.interimResults = false;
    setSaVoiceActive(true);
    rec.onresult = (ev: any) => {
      const spoken = ev.results?.[0]?.[0]?.transcript || '';
      setSaVoiceActive(false);
      if (spoken.trim()) askSaAi(spoken);
    };
    rec.onerror = () => setSaVoiceActive(false);
    rec.onend = () => setSaVoiceActive(false);
    rec.start();
  };
  if (!token) return <Login onLogin={login} onRegister={async (payload) => {
    const r = await request('/register', { method: 'POST', body: JSON.stringify(payload) }); sessionStorage.setItem('platformToken', r.token); setToken(r.token); setUser(r.user);
  }} />;
  const moduleItems = groups.flatMap((g) => g.items);

  return <div className="shell">
    <aside className={`sidebar ${mobileNav ? 'sidebar-open' : ''}`}>
      <div className="brand"><div className="brand-mark"><Crown size={21} /></div><div><b>CRM <span>CONTROL</span></b><small>PLATFORM ADMIN</small></div><button className="icon-button mobile-close" onClick={() => setMobileNav(false)}><X size={18}/></button></div>
      <div className="sidebar-scroll">
        <div className="side-label">WORKSPACE</div>
        <nav>{groups.map((group) => { const isOpen = openGroups[group.name] !== false; return <section className="nav-group" key={group.name}><button type="button" className="group-title" onClick={() => setOpenGroups((p) => ({ ...p, [group.name]: !isOpen }))} style={{ width: '100%', background: 'transparent', border: 'none', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}><span style={{ display: 'flex', alignItems: 'center', gap: '8px' }}><group.icon size={15}/>{group.name}</span><ChevronDown size={14} style={{ transform: isOpen ? 'rotate(0deg)' : 'rotate(-90deg)', transition: 'transform 0.2s ease' }}/></button>{isOpen && group.items.map(([label, key, Icon]) => <button key={key as string} className={`nav-item ${page === key ? 'active' : ''}`} onClick={() => openPage(key as string)}><Icon size={17}/><span>{label}</span>{key === 'organizations' && <span className="nav-live"/>}</button>)}</section>; })}</nav>
        <div className="side-label roadmap-label">ROADMAP</div><div className="future-list">{future.map((label) => <div key={label} title="Planned module"><span className="future-dot"/>{label}<small>Later</small></div>)}</div>
      </div>
      <div className="sidebar-foot"><div className="secure-pill"><ShieldCheck size={15}/><span>Platform access is role protected</span></div><div className="profile-row"><div className="avatar">{initials(user?.name)}</div><div className="profile-info"><b>{user?.name || 'Platform Admin'}</b><span>Super Administrator</span></div><button className="icon-button" aria-label="Sign out" onClick={logout}><LogOut size={16}/></button></div></div>
    </aside>
    {mobileNav && <button className="scrim" aria-label="Close menu" onClick={() => setMobileNav(false)}/>}
    <main className="main">
      <header className="topbar"><div className="heading-wrap"><button className="icon-button menu-toggle" aria-label="Open menu" onClick={() => setMobileNav(true)}><Menu size={20}/></button><div className="breadcrumbs">Control plane <ArrowRight size={12}/> <b>{titles[page]}</b></div></div><div className="top-actions"><div className="status-chip">{import.meta.env.DEV&&token===LOCAL_PREVIEW_TOKEN?'Local preview · sample data':<><i/> Secure admin session</>}</div><button className="font-toggle" aria-label={largeText?'Use standard text size':'Increase text size'} title={largeText?'Standard text size':'Increase text size'} onClick={()=>setLargeText(!largeText)}>{largeText?'A−':'A+'}</button><div className="top-avatar">{initials(user?.name)}</div></div></header>
      <div className="content">
        {page !== 'dashboard' && <section className={`hero-panel${page === 'ai-support' ? ' superadmin-ai-hero' : page === 'users' || page === 'owners' ? ' superadmin-users-hero' : page === 'settings' ? ' superadmin-settings-hero' : ''}`}><div className="hero-grid"/><div className="hero-copy"><div className="eyebrow-tag"><span className="hero-spark">✦</span> PLATFORM CONTROL PLANE</div><h2>{titles[page]}, <em>in focus.</em></h2><div className="hero-meta"><span><i/> Database connected</span><span><i/> Live CRM records</span></div></div><div className="hero-art"><div className="hero-ring ring-a"/><div className="hero-ring ring-b"/><div className="hero-core"><Crown size={30}/></div><div className="hero-orbit-icon org-orbit"><Building2 size={17}/></div><div className="hero-orbit-icon user-orbit"><Users size={17}/></div><div className="hero-orbit-icon shield-orbit"><ShieldCheck size={17}/></div></div><div className="hero-badge"><span className="health-pulse"/> PLATFORM HEALTH <b>HEALTHY</b></div></section>}
        {error && <div className="alert error-alert"><AlertCircle size={17}/><span>{error}</span><button onClick={() => setError('')}><X size={16}/></button></div>}
        {notice && <div className="alert success-alert"><Check size={16}/>{notice}<button onClick={() => setNotice('')}><X size={16}/></button></div>}
        {busy && <div className="loading-line"><span/></div>}
        {busy ? <PageShimmer /> : <>
        {page === 'dashboard' && <Dashboard data={data?.data} onNavigate={openPage} />}
        {page === 'organizations' && <Organizations rows={data?.data || []} pagination={data?.pagination} statusCounts={data?.statusCounts} query={query} setQuery={setQuery} filter={filter} setFilter={(value: string) => { setFilter(value); setPageNum(1); }} pageNum={pageNum} setPageNum={setPageNum} onOpen={async (row: Row) => { setBusy(true); try { const r = await request(`/organizations/${row._id}`); setSelected(r.data); setDialog('organization'); } catch (e) { setError(e instanceof Error ? e.message : 'Could not open organization.'); } finally { setBusy(false); } }} onExport={() => downloadCsv(data?.data || [], 'platform-organizations.csv')} onEdit={(row: Row) => { setSelected(row); setForm({ name: row.name, industry: row.industry || '', plan: row.plan, status: row.status, country: row.country || '', officialEmail: row.officialEmail || '', officialMobile: row.officialMobile || '', reason: '' }); setReason(''); setDialog('edit-org'); }} onStatus={(row: Row) => { setSelected(row); setForm({ status: row.status === 'active' ? 'suspended' : 'active' }); setReason(''); setDialog('organization-status'); }} onDelete={(row: Row) => { setSelected(row); setDeleteConfirmationStep(1); setDialog('delete-organization'); }} />}
        {(page === 'users' || page === 'owners') && <UsersPage rows={data?.data || []} pagination={data?.pagination} query={query} setQuery={setQuery} filter={filter} setFilter={setFilter} pageNum={pageNum} setPageNum={setPageNum} onStatus={(row: Row) => { setSelected(row); setForm({ isActive: !row.isActive }); setDialog('user-status'); }} onExport={() => downloadCsv(data?.data || [], 'platform-users.csv')} onRefresh={load} onOwnerCreated={(notification: Row) => { setNotice(notification?.sent ? `Mail server accepted the account email for ${notification.to}. Check that inbox and its spam folder if it is not visible.` : notification?.message || 'Business Owner account created and saved.'); load(); }} ownerMode={page === 'owners'} />}
        {page === 'owner-requests' && <OwnerRequests rows={data?.data || []} query={query} setQuery={setQuery} onDecision={(row: Row, decision: 'approve' | 'reject') => { setSelected(row); setForm({ decision }); setReason(''); setDialog('owner-request'); }} />}
        {page === 'plans' && <Plans data={data?.data} />}
        {page === 'billing' && <Billing data={data} />}
        {page === 'ai-support' && (
          <section className="superadmin-ai-chat" style={{ background: '#FFFFFF', borderRadius: '18px', border: '1px solid #E2E8F0', boxShadow: '0 14px 34px rgba(15,23,42,0.08)', overflow: 'hidden', display: 'flex', flexDirection: 'column', height: 'calc(100vh - 140px)', minHeight: '540px' }}>
            <div style={{ padding: '16px 22px', background: 'linear-gradient(120deg, #0F172A 0%, #1E1B4B 60%, #312E81 100%)', color: '#FFFFFF', display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '2px solid #F59E0B' }}>
              <div>
                <div style={{ fontSize: '17px', fontWeight: 900, letterSpacing: '-0.2px' }}>✨ Super Admin AI Support Assistant</div>
                <div style={{ fontSize: '11px', color: '#CBD5E1', fontWeight: 600 }}>Real-time Platform AI • Organizations, Users, Billing & Governance</div>
              </div>
              <span style={{ padding: '4px 12px', borderRadius: '999px', background: 'rgba(245,158,11,0.18)', border: '1px solid #F59E0B', color: '#FDE68A', fontSize: '11px', fontWeight: 800 }}>● Live AI</span>
            </div>

            <div style={{ flex: 1, padding: '18px 22px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '12px', background: '#F8FAFC' }}>
              {saAiMsgs.map((m, idx) => (
                <div key={idx} style={{ display: 'flex', justifyContent: m.from === 'user' ? 'flex-end' : 'flex-start' }}>
                  <div style={{ maxWidth: '75%', padding: '12px 16px', borderRadius: m.from === 'user' ? '16px 16px 4px 16px' : '16px 16px 16px 4px', background: m.from === 'user' ? 'linear-gradient(135deg, #1E1B4B 0%, #4338CA 100%)' : '#FFFFFF', color: m.from === 'user' ? '#FFFFFF' : '#1E293B', border: m.from === 'user' ? 'none' : '1px solid #E2E8F0', boxShadow: '0 4px 12px rgba(15,23,42,0.05)', fontSize: '13.5px', lineHeight: 1.5, whiteSpace: 'pre-wrap' }}>
                    <div>{m.text}</div>
                    <div style={{ fontSize: '10px', opacity: 0.7, marginTop: '4px', textAlign: 'right' }}>{m.time}</div>
                  </div>
                </div>
              ))}
              {saAiBusy && (
                <div style={{ display: 'flex', justifyContent: 'flex-start' }}>
                  <div style={{ padding: '10px 14px', borderRadius: '14px', background: '#FFFFFF', border: '1px solid #E2E8F0', color: '#64748B', fontSize: '12.5px', fontWeight: 700 }}>Generating your answer. This may take a few minutes...</div>
                </div>
              )}
            </div>

            <div className="superadmin-ai-composer" style={{ padding: '12px 20px', background: '#FFFFFF', borderTop: '1px solid #E2E8F0', display: 'flex', gap: '10px', alignItems: 'center' }}>
              <input
                className="superadmin-ai-input"
                value={saAiInput}
                onChange={(e) => setSaAiInput(e.target.value)}
                onKeyDown={(e) => { if (e.key === 'Enter') sendSaAi(); }}
                placeholder="Ask AI about organizations, users, billing, or approvals..."
                style={{ flex: 1, padding: '11px 14px', borderRadius: '12px', border: '1px solid #CBD5E1', fontSize: '13.5px', outline: 'none' }}
              />
              <button className="superadmin-ai-voice" type="button" onClick={toggleSaVoice} aria-label={saVoiceActive ? 'Stop voice input' : 'Start voice input'} title={saVoiceActive ? 'Stop voice input' : 'Start voice input'} style={{ padding: '11px 16px', borderRadius: '12px', border: 'none', background: saVoiceActive ? '#DC2626' : '#F59E0B', color: saVoiceActive ? '#FFFFFF' : '#0F172A', fontWeight: 800, fontSize: '13px', cursor: 'pointer' }}>
                {saVoiceActive ? <MicOff size={17} /> : <Mic size={17} />}<span>{saVoiceActive ? 'Listening...' : 'Voice input'}</span>
              </button>
              <button className="superadmin-ai-send" type="button" onClick={sendSaAi} disabled={saAiBusy} aria-label="Send message" title="Send message" style={{ padding: '11px 20px', borderRadius: '12px', border: 'none', background: 'linear-gradient(135deg, #1E1B4B 0%, #4338CA 100%)', color: '#FFFFFF', fontWeight: 800, fontSize: '13px', cursor: 'pointer' }}>
                <Send size={16} /><span>Send</span>
              </button>
            </div>
          </section>
        )}
        {page === 'audit' && <Audit rows={data?.data || []} pagination={data?.pagination} query={query} setQuery={setQuery} pageNum={pageNum} setPageNum={setPageNum} onExport={() => downloadCsv(data?.data || [], 'platform-audit-log.csv')} />}
        {page === 'settings' && <SettingsPage data={data?.data} onSave={(payload) => { setForm(payload); setDialog('settings'); }} />}
        {page === 'security' && <Security data={data?.data} />}
        {page === 'roles' && <Roles />}
        {page === 'approvals' && <ApprovalCenter rows={data?.data || []} onStatus={(row: Row) => { setSelected(row); setForm(row.accountStatus === 'Pending' ? { isActive: true, accountStatus: 'Approved' } : { isActive: !row.isActive }); setDialog('user-status'); }} onExport={() => downloadCsv(data?.data || [], 'platform-approvals.csv')} />}
        </>}
      </div>
    </main>
    {dialog && <Dialog title={dialog === 'organization' ? 'Organization profile' : dialog === 'edit-org' ? 'Update organization' : dialog === 'organization-status' ? (form.status === 'suspended' ? 'Suspend organization' : 'Restore organization access') : dialog === 'delete-organization' ? (deleteConfirmationStep === 1 ? 'Review organization deletion' : 'Confirm permanent deletion') : dialog === 'user-status' ? 'Update account access' : dialog === 'ticket-status' ? 'Update support ticket' : dialog === 'owner-request' ? (form.decision === 'approve' ? 'Approve owner request' : 'Reject owner request') : 'Save platform settings'} onClose={() => { setDialog(''); setReason(''); setDeleteConfirmationStep(1); }}>
      {dialog === 'organization' && selected && <OrganizationDetail data={selected} onNote={async (body, category) => { const id = selected.organization._id; try { await request(`/organizations/${id}/notes`, { method: 'POST', body: JSON.stringify({ body, category }) }); const r = await request(`/organizations/${id}`); setSelected(r.data); setNotice('Internal note added.'); } catch (e) { setError(e instanceof Error ? e.message : 'Could not add note.'); } }} />}
      {dialog === 'edit-org' && <div className="form-grid">{[['name','Organization name'],['industry','Industry'],['officialEmail','Official email'],['officialMobile','Official phone'],['country','Country']].map(([key,label])=><label className="field" key={key}>{label}<input value={form[key] || ''} onChange={(e)=>setForm({...form,[key]:e.target.value})}/></label>)}<label className="field">Plan tier<select value={form.plan} onChange={(e)=>setForm({...form,plan:e.target.value})}><option value="starter">Starter</option><option value="professional">Professional</option><option value="enterprise">Enterprise</option></select></label><label className="field">Status<select value={form.status} onChange={(e)=>setForm({...form,status:e.target.value})}><option value="active">Active</option><option value="suspended">Suspended</option><option value="cancelled">Cancelled</option></select></label><label className="field full">Reason for change<textarea rows={3} value={reason} onChange={(e)=>setReason(e.target.value)} placeholder="Required for the audit trail"/></label><div className="modal-actions full"><button className="button ghost" onClick={()=>setDialog('')}>Cancel</button><button className="button primary" disabled={busy} onClick={()=>mutate(`/organizations/${selected?._id}`,'PATCH',form)}>Save changes</button></div></div>}
      {dialog === 'organization-status' && selected && <div className="simple-form"><p>{form.status === 'suspended' ? <>Suspending <b>{selected.name}</b> blocks sign-in and new company account creation for every user in this workspace.</> : <>Restoring <b>{selected.name}</b> re-enables sign-in and account creation for this workspace.</>}</p><label className="field">Reason<textarea rows={3} value={reason} onChange={(e)=>setReason(e.target.value)} placeholder="Enter at least 5 characters for the audit log"/></label><div className="modal-actions"><button className="button ghost" onClick={()=>setDialog('')}>Cancel</button><button className={`button ${form.status === 'suspended' ? 'danger' : 'primary'}`} disabled={busy || reason.trim().length < 5} onClick={()=>mutate(`/organizations/${selected._id}`,'PATCH',form)}>{form.status === 'suspended' ? 'Suspend organization' : 'Restore organization'}</button></div></div>}
      {dialog === 'delete-organization' && selected && <div className="simple-form"><p>{deleteConfirmationStep === 1 ? <><b>Delete {selected.name} and all of its data?</b> This includes the owner account, company users, and tenant records. Continue to the final confirmation to review this irreversible action.</> : <><b>Final confirmation: permanently delete {selected.name}?</b> Its owner, all company users, and every tenant record will be removed. This cannot be undone.</>}</p><div className="modal-actions"><button className="button ghost" disabled={busy} onClick={()=>{setDialog('');setDeleteConfirmationStep(1);}}>Cancel</button>{deleteConfirmationStep === 1 ? <button className="button danger" disabled={busy} onClick={()=>setDeleteConfirmationStep(2)}>Continue</button> : <><button className="button ghost" disabled={busy} onClick={()=>setDeleteConfirmationStep(1)}>Back</button><button className="button danger" disabled={busy} onClick={()=>mutate(`/organizations/${selected._id}`,'DELETE',{confirmDelete:true})}>{busy ? 'Deleting…' : 'Permanently delete'}</button></>}</div></div>}
      {dialog === 'user-status' && selected && <div className="simple-form"><p>Change sign-in access for <b>{selected.name}</b> ({selected.email}). This does not remove the account or alter its role.</p><div className="access-choice"><span className={form.isActive?'choice-on':''}>{form.isActive?'Activate account':'Suspend account'}</span><button className={`toggle ${form.isActive?'on':''}`} onClick={()=>setForm({isActive:!form.isActive})}><i/></button></div><label className="field">Reason<textarea rows={3} value={reason} onChange={(e)=>setReason(e.target.value)} placeholder="Required for the audit trail"/></label><div className="modal-actions"><button className="button ghost" onClick={()=>setDialog('')}>Cancel</button><button className="button primary" onClick={()=>mutate(`/users/${selected._id}/status`,'PATCH',form)}>Confirm access change</button></div></div>}
      {dialog === 'owner-request' && selected && <div className="simple-form"><p>{form.decision === 'approve' ? 'Approving this request creates the organization and activates the Business Owner account.' : 'Rejecting this request prevents the organization and owner account from being created.'}</p><div className="user-modal-grid"><div><span>Company</span><b>{selected.tenantName}</b></div><div><span>Owner</span><b>{selected.ownerName}</b></div><div><span>Email</span><b>{selected.email}</b></div><div><span>Workspace</span><b>{selected.slug}</b></div></div><label className="field">Review reason<textarea rows={3} value={reason} onChange={(e)=>setReason(e.target.value)} placeholder="Enter at least 5 characters for the audit log"/></label><div className="modal-actions"><button className="button ghost" onClick={()=>setDialog('')}>Cancel</button><button className={`button ${form.decision === 'approve' ? 'primary' : 'danger'}`} disabled={busy || reason.trim().length < 5} onClick={()=>mutate(`/owner-requests/${selected._id}`,'PATCH',{decision:form.decision})}>{form.decision === 'approve' ? 'Approve request' : 'Reject request'}</button></div></div>}
      {dialog === 'ticket-status' && selected && <div className="simple-form"><p><b>{selected.ticketId}</b> · {selected.title}</p><label className="field">Ticket status<select value={form.status} onChange={(e)=>setForm({status:e.target.value})}>{['Open','Assigned','In Progress','Waiting for Customer','Waiting for Internal Team','Escalated','Resolved','Closed','Reopened'].map((x)=><option key={x}>{x}</option>)}</select></label><label className="field">Reason<textarea rows={3} value={reason} onChange={(e)=>setReason(e.target.value)} placeholder="Required for the audit trail"/></label><div className="modal-actions"><button className="button ghost" onClick={()=>setDialog('')}>Cancel</button><button className="button primary" onClick={()=>mutate(`/support/tickets/${selected._id}/status`,'PATCH',form)}>Save status</button></div></div>}
      {dialog === 'settings' && <div className="simple-form"><p>These are platform display defaults. They do not change tenant billing, auth secrets, or customer company settings.</p><label className="field">Reason<textarea rows={3} value={reason} onChange={(e)=>setReason(e.target.value)} placeholder="Required for the audit trail"/></label><div className="modal-actions"><button className="button ghost" onClick={()=>setDialog('')}>Cancel</button><button className="button primary" onClick={()=>mutate('/settings','PUT',form)}>Save settings</button></div></div>}
    </Dialog>}
  </div>;
}

const pageDescriptions: Row = {
  dashboard: 'A real-time view across every organization, account and support queue.', organizations: 'Review organization records and manage platform access with a clear audit trail.', users: 'Find platform accounts across tenants and manage account access securely.', owners: 'Review organization owners and their account status.', 'owner-requests': 'Review company owner registrations. Approving a request creates the organization and enables owner sign-in.', plans: 'See how organizations are distributed across the plan tiers currently stored in CRM.', billing: 'Inspect customer invoices and payments recorded by tenant CRM workspaces.', support: 'Triage support tickets across all organizations from one operational queue.', approvals: 'Review platform requests when an approval workflow is connected.', roles: 'Understand access boundaries for the platform console.', security: 'Review available platform health and audit coverage.', audit: 'A traceable history of platform-admin changes recorded by this console.', settings: 'Manage global console identity and locale defaults.',
};

function Login({ onLogin, onRegister }: { onLogin: (email:string,password:string)=>Promise<void>; onRegister:(payload:Row)=>Promise<void> }) {
  const [mode,setMode]=useState<'login'|'register'>('login'); const [name,setName]=useState(''); const [email,setEmail]=useState(''); const [password,setPassword]=useState(''); const [confirm,setConfirm]=useState(''); const [setupKey,setSetupKey]=useState(''); const [showPassword,setShowPassword]=useState(false); const [error,setError]=useState(''); const [busy,setBusy]=useState(false); const [setupAvailable,setSetupAvailable]=useState(false); const [setupReason,setSetupReason]=useState('checking');
  useEffect(()=>{request('/setup-status').then((r)=>{setSetupAvailable(Boolean(r.data?.setupAvailable));setSetupReason(r.data?.reason||'available');}).catch(()=>setSetupReason('unavailable'));},[]);
  useEffect(()=>{requestAnimationFrame(()=>window.scrollTo({top:0,behavior:'smooth'}));},[mode]);
  const switchMode=(next:'login'|'register')=>{setMode(next);setError('');};
  const submit=async(e:React.FormEvent)=>{e.preventDefault();setBusy(true);setError('');try{if(mode==='login')await onLogin(email,password);else{const minimumPasswordLength=import.meta.env.DEV?6:14;if(password.length<minimumPasswordLength)throw new Error(`Password must be at least ${minimumPasswordLength} characters.`);if(password!==confirm)throw new Error('Passwords do not match.');await onRegister({name,email,password,...(!import.meta.env.DEV?{setupKey}:{})});}}catch(err){setError(mode==='login'&&setupAvailable?'No Super Admin account exists yet. Select Create account to set up the first platform admin.':err instanceof Error?err.message:'Could not complete your request.');}finally{setBusy(false);}};
  const setupMessage=setupReason==='already_configured'?'The single Super Admin account is already set up.':setupReason==='active_organization_required'?'Create an active organization before initial setup.':setupReason==='backend_setup_required'?'Initial setup key is not configured on the backend.':setupReason==='unavailable'?'Could not check setup status. Start the backend and try again.':'';
  return <div className={`login-shell ${mode==='register'?'register-mode':''}`}><section className="login-art"><div className="orbit orbit-one"/><div className="orbit orbit-two"/><div className="login-brand"><div className="brand-mark"><Crown size={23}/></div><div><b>CRM <span>CONTROL</span></b><small>PLATFORM ADMIN</small></div></div><div className="login-art-copy"><span className="eyebrow-tag"><Sparkles size={13}/> PLATFORM ADMINISTRATION</span><h1>Platform oversight,<br/><em>made clear.</em></h1><p>One secure place to manage organizations, accounts and support.</p><div className="login-highlights"><div><ShieldCheck/><span><b>Single platform owner</b><small>One protected Super Admin account</small></span></div></div></div><div className="login-foot">CRM CONTROL <span>·</span> PLATFORM CONSOLE</div></section><section className="login-side"><form className="login-card" onSubmit={submit}><div className="login-card-head"><div className="login-icon"><LockKeyhole size={21}/></div><span className="eyebrow">SECURE PLATFORM ACCESS</span><h2>{mode==='login'?'Welcome back':'Initial account setup'}</h2><p className="muted">{mode==='login'?'Sign in to your Super Admin workspace.':'Create the one Super Admin account for this platform.'}</p></div><div className="auth-tabs"><button type="button" className={mode==='login'?'selected':''} onClick={()=>switchMode('login')}>Sign in</button><button type="button" className={mode==='register'?'selected':''} onClick={()=>switchMode('register')}>Create account</button></div>{error&&<div className="alert error-alert"><AlertCircle size={16}/>{error}</div>}{mode==='register'&&setupMessage&&<div className="setup-message">{setupMessage}</div>}{mode==='register'&&import.meta.env.DEV&&<div className="setup-message">Local setup creates the Super Admin account in the connected database. No setup key is needed.</div>}{mode==='register'&&<label className="field">Full name<input required autoComplete="name" value={name} onChange={(e)=>setName(e.target.value)} placeholder="Your name"/></label>}<label className="field">Work email<input required type="email" autoComplete="username" value={email} onChange={(e)=>setEmail(e.target.value)} placeholder="name@company.com"/></label>{mode==='register'&&!import.meta.env.DEV&&<label className="field">Security Key *<div className="password-wrap"><input required autoComplete="off" type={showPassword?'text':'password'} value={setupKey} onChange={(e)=>setSetupKey(e.target.value)} placeholder="Enter your one-time setup key"/><button type="button" aria-label={showPassword?'Hide setup key':'Show setup key'} onClick={()=>setShowPassword(!showPassword)}>{showPassword?<EyeOff size={16}/>:<Eye size={16}/>}</button></div></label>}<label className="field">Password<div className="password-wrap"><input required minLength={import.meta.env.DEV?6:14} type={showPassword?'text':'password'} autoComplete={mode==='login'?'current-password':'new-password'} value={password} onChange={(e)=>setPassword(e.target.value)} placeholder={mode==='register'?`At least ${import.meta.env.DEV?6:14} characters`:'Enter your password'}/><button type="button" aria-label={showPassword?'Hide password':'Show password'} onClick={()=>setShowPassword(!showPassword)}>{showPassword?<EyeOff size={16}/>:<Eye size={16}/>}</button></div></label>{mode==='register'&&<label className="field">Confirm password<input required minLength={import.meta.env.DEV?6:14} type={showPassword?'text':'password'} autoComplete="new-password" value={confirm} onChange={(e)=>setConfirm(e.target.value)} placeholder="Enter your password again"/></label>}<button className="button primary login-submit" disabled={busy}>{busy?(mode==='login'?'Signing in…':'Creating account…'):(mode==='login'?'Sign in securely':import.meta.env.DEV?'Create Super Admin account':'Create Super Admin account')}<ArrowRight size={16}/></button>{mode==='login'&&setupAvailable&&<div className="login-footnote">First-time setup? <button type="button" onClick={()=>switchMode('register')}>Create the single admin account</button></div>}{mode==='register'&&<div className="login-footnote">{import.meta.env.DEV?'Local development setup · account is stored in the database':'This one-time setup closes automatically after account creation.'}</div>}</form></section></div>;
}

function Dashboard({data,onNavigate}:{data?:Row,onNavigate:(page:string)=>void}) {
  const m=data?.metrics||{}; const orgStatus=data?.organizationStatus||[]; const events: Row[] = data?.activity || []; const totalOrg=m.organizations||0; const maxStatus=Math.max(1,...orgStatus.map((x:Row)=>x.count));
  return <>
    <section className="hero-panel"><div className="hero-grid"/><div className="hero-copy"><div className="eyebrow-tag"><span className="hero-spark">✦</span> PLATFORM CONTROL PLANE</div><h2>Your platform, <em>in focus.</em></h2><p>Organization health, access activity and support load — together in one operational view.</p><div className="hero-meta"><span><i/> {data?.preview?'Sample data only':'Database connected'}</span><span><i/> {data?.preview?'No CRM changes':'Live CRM records'}</span></div></div><div className="hero-art"><div className="hero-ring ring-a"/><div className="hero-ring ring-b"/><div className="hero-core"><Crown size={30}/></div><div className="hero-orbit-icon org-orbit"><Building2 size={17}/></div><div className="hero-orbit-icon user-orbit"><Users size={17}/></div><div className="hero-orbit-icon shield-orbit"><ShieldCheck size={17}/></div></div><div className="hero-badge"><span className="health-pulse"/> PLATFORM HEALTH <b>{data?.preview?'DEMO':data?.platformHealth?.database==='connected'?'HEALTHY':'CHECK'}</b></div></section>
    <div className="metric-grid">{[
      ['Organizations',m.organizations||0,'Across all tenant workspaces',Building2,'violet'],['Active workspaces',m.activeOrganizations||0,'Organizations currently active',Globe2,'teal'],['Platform users',m.users||0,`${m.activeUsers||0} approved accounts active`,Users,'blue'],['Open support',m.openTickets||0,`${m.tickets||0} tickets in CRM`,Headphones,'amber']
    ].map(([label,value,sub,Icon,tone])=><article className={`metric-card ${tone}`} key={String(label)}><div className="metric-top"><span>{label}</span><div className="metric-icon"><Icon size={18}/></div></div><strong>{Number(value).toLocaleString('en-IN')}</strong><small>{sub}</small><div className="metric-foot"><span>PLATFORM-WIDE</span><span className="metric-foot-mark">↗</span></div></article>)}</div>
    <div className="dashboard-grid" style={{marginBottom:18}}><RevenueAreaChart /><CompanyRevenueChart /></div>
    <div className="dashboard-grid"><section className="panel org-health"><PanelHead icon={Building2} title="Workspace health" caption="Organization status across the platform" action={<button className="text-action" onClick={()=>onNavigate('organizations')}>All organizations <ArrowRight size={14}/></button>}/><div className="health-body"><div className="health-ring" style={{'--ring-progress':`${totalOrg?Math.round((m.activeOrganizations||0)/totalOrg*100):0}%`} as React.CSSProperties}><div><b>{totalOrg}</b><span>WORKSPACES</span></div></div><div className="status-legend">{[['Active','#23b890'],['Suspended','#efa948'],['Cancelled','#ef6678']].map(([label,color])=><div className="legend-row" key={label}><i style={{background:color}}/><span>{label}</span><b>{orgStatus.find((s:Row)=>s._id===String(label).toLowerCase())?.count||0}</b></div>)}</div></div><div className="status-bars">{[['Active','#23b890'],['Suspended','#efa948'],['Cancelled','#ef6678']].map(([label,color])=>{const n=orgStatus.find((s:Row)=>s._id===String(label).toLowerCase())?.count||0;return <div className="status-bar-row" key={label}><span>{label}</span><div><i style={{width:`${n/maxStatus*100}%`,background:color}}/></div><b>{n}</b></div>})}</div></section>
      <section className="panel activity-panel"><PanelHead icon={Activity} title="Latest platform activity" caption="Recently created workspaces and accounts" action={<button className="text-action" onClick={()=>onNavigate('audit')}>View audit <ArrowRight size={14}/></button>}/><div className="activity-list">{events.length?events.slice(0,5).map((a,i)=><div className="activity-row" key={`${a._id||i}`}><div className={`activity-icon activity-${i%3}`}>{a.targetType==='organization'?<Building2 size={15}/>:<ShieldCheck size={15}/>}</div><div className="activity-main"><b>{a.action?.replaceAll('.',' ')||'Platform event'}</b><span>{a.targetLabel||a.targetType} · {a.actorName}</span></div><time>{date(a.createdAt)}</time></div>):<div className="quiet-empty"><div className="empty-orb"><Activity size={19}/></div><b>Ready for activity</b><span>Platform console actions will appear here.</span></div>}</div></section></div>
    <div className="dashboard-grid lower-grid"><section className="panel recent-panel"><PanelHead icon={Building2} title="Recently added organizations" caption="Latest tenant workspaces" action={<button className="text-action" onClick={()=>onNavigate('organizations')}>Open directory <ArrowRight size={14}/></button>}/><DataRows rows={data?.recentOrganizations||[]} type="org" onClick={()=>onNavigate('organizations')}/></section><section className="panel intelligence-panel"><div className="intel-top"><div className="intel-icon"><Sparkles size={17}/></div><span>DATA COVERAGE</span></div><h3>Know what is live.</h3><p>This console reports only records and services that are currently connected to the CRM database.</p><div className="coverage-row"><span><Database size={14}/> CRM database</span><b className="coverage-live">CONNECTED</b></div><div className="coverage-note"><AlertCircle size={15}/><span>Subscription MRR, storage, API traffic and payment gateway metrics are not configured in the current data model.</span></div><button className="button subtle" onClick={()=>onNavigate('plans')}>Explore plan coverage <ArrowRight size={14}/></button></section></div>
  </>;
}

function PanelHead({icon:Icon,title,caption,action}:{icon:any,title:string,caption:string,action?:any}){return <div className="panel-head"><div className="panel-title-icon"><Icon size={16}/></div><div className="panel-title"><h3>{title}</h3><span>{caption}</span></div>{action&&<div className="panel-action">{action}</div>}</div>}
function DataRows({rows,type,onClick}:{rows:Row[],type:string,onClick:()=>void}){if(!rows.length)return <div className="inline-empty">No records to show yet.</div>;return <div className="compact-list">{rows.slice(0,5).map((r,i)=><button className="compact-row" key={r._id||i} onClick={onClick}><div className={`compact-avatar avatar-tone-${i%4}`}>{initials(r.name)}</div><span className="compact-name"><b>{r.name}</b><small>{type==='org'?r.slug:r.email}</small></span><span className="compact-meta">{type==='org'?r.plan:r.role}</span><span className={`status-tag ${r.status|| (r.isActive?'active':'inactive')}`}>{r.status|| (r.isActive?'Active':'Inactive')}</span><ArrowRight className="row-arrow" size={15}/></button>)}</div>}

function Organizations(props:Row){
  const [planFilter,setPlanFilter]=useState('all');
  const safeRows = Array.isArray(props.rows) ? props.rows : [];
  const filteredRows = planFilter==='all' ? safeRows : safeRows.filter((r:Row)=>String(r.plan||'').toLowerCase()===planFilter);
  const counts = props.statusCounts || {};
  const emptyText = props.filter === 'deleted' ? 'Deleted organization data was permanently removed. The deletion count is retained in the platform audit.' : 'No organizations match these filters.';
  return <>
    <div className="metric-grid organization-metrics">{[
      ['Total Workspaces',counts.total??props.pagination?.total??safeRows.length,'Current tenant workspaces',Building2,'violet'],
      ['Active Workspaces',counts.active??0,'Organizations with sign-in enabled',Globe2,'teal'],
      ['Suspended Workspaces',counts.suspended??0,'Organizations with access paused',LockKeyhole,'amber'],
      ['Deleted Records',counts.deleted??0,'Permanent tenant deletions recorded',AlertCircle,'blue']
    ].map(([label,val,sub,Icon,tone]:any)=><article className={`metric-card tone-${tone}`} key={label}><div className="metric-top"><span>{label}</span><div className="metric-icon"><Icon size={16}/></div></div><strong>{val}</strong><small>{sub}</small><div className="metric-foot">PLATFORM-WIDE</div></article>)}</div>
    <section className="panel data-panel">
    <div className="filterbar"><label className="searchbox"><Search size={16}/><input placeholder="Search name, slug, email…" value={props.query} onChange={(e)=>{props.setQuery(e.target.value);props.setPageNum(1)}}/></label><select value={planFilter} onChange={(e)=>setPlanFilter(e.target.value)}><option value="all">All plans</option><option value="starter">Starter</option><option value="professional">Professional</option><option value="enterprise">Enterprise</option></select><select value={props.filter} onChange={(e)=>props.setFilter(e.target.value)}><option value="all">All statuses ({counts.total??0})</option><option value="active">Active ({counts.active??0})</option><option value="suspended">Suspended ({counts.suspended??0})</option><option value="cancelled">Cancelled ({counts.cancelled??0})</option><option value="deleted">Deleted ({counts.deleted??0})</option></select><button className="button ghost" onClick={props.onExport}><ArrowDownToLine size={15}/> Export CSV</button></div>
    <div className="organizations-mobile-list">
      {filteredRows.map((r:Row)=><article className="organization-mobile-card" key={r._id}>
        <button className="organization-mobile-main" onClick={()=>props.onOpen(r)}>
          <span className="org-avatar">{initials(r.name)}{r.logo&&<img className="org-logo-image" src={r.logo} alt="" onError={(event)=>{event.currentTarget.style.display='none'}}/>}</span>
          <span className="organization-mobile-title"><b>{r.name}</b><small>{r.slug} · {r.country||'Country not set'}</small></span>
          <span className={`status-tag ${r.status}`}>{r.status}</span>
        </button>
        <div className="organization-mobile-details">
          <div><small>OWNER</small><b>{r.owner?.name || 'No owner profile'}</b>{r.owner?.email&&<span>{r.owner.email}</span>}</div>
          <div><small>PLAN</small><b className={`plan-pill ${r.plan}`}>{r.plan}</b></div>
          <div><small>USERS</small><b>{r.userCount}</b></div>
          <div><small>CREATED</small><b>{date(r.createdAt)}</b></div>
        </div>
        <div className="organization-mobile-actions"><button className="row-action view-btn" onClick={()=>props.onOpen(r)}>View</button><button className="row-action" onClick={()=>props.onEdit(r)}>Manage</button><button className={`row-action ${r.status==='active'?'suspend-btn':'activate-btn'}`} onClick={()=>props.onStatus(r)}>{r.status==='active'?'Suspend':'Restore'}</button><button className="row-action suspend-btn" onClick={()=>props.onDelete(r)}>Delete</button></div>
      </article>)}
      {!filteredRows.length&&<div className="organization-mobile-empty">{emptyText}</div>}
    </div>
    <div className="table-wrap organizations-desktop-table"><table><thead><tr><th>ORGANIZATION</th><th>OWNER</th><th>PLAN</th><th>USERS</th><th>STATUS</th><th>CREATED</th><th>ACTIONS</th></tr></thead><tbody>{filteredRows.map((r:Row)=><tr key={r._id}><td><button className="org-cell" onClick={()=>props.onOpen(r)}><span className="org-avatar">{initials(r.name)}{r.logo&&<img className="org-logo-image" src={r.logo} alt="" onError={(event)=>{event.currentTarget.style.display='none'}}/>}</span><span><b>{r.name}</b><small>{r.slug} · {r.country||'Country not set'}</small></span></button></td><td>{r.owner?<span className="owner-cell"><b>{r.owner.name}</b><small>{r.owner.email}</small></span>:<span className="muted">No owner profile</span>}</td><td><span className={`plan-pill ${r.plan}`}>{r.plan}</span></td><td><span className="workspace-pill">{r.userCount}</span></td><td><span className={`status-tag ${r.status}`}>{r.status}</span></td><td>{date(r.createdAt)}</td><td className="organization-actions-cell"><div className="organization-actions"><button className="row-action view-btn" onClick={()=>props.onOpen(r)}>View</button><button className="row-action" onClick={()=>props.onEdit(r)}>Manage</button><button className={`row-action ${r.status==='active'?'suspend-btn':'activate-btn'}`} onClick={()=>props.onStatus(r)}>{r.status==='active'?'Suspend':'Restore'}</button><button className="row-action suspend-btn" onClick={()=>props.onDelete(r)}>Delete</button></div></td></tr>)}</tbody></table>{!filteredRows.length && <EmptyRows text={emptyText}/>}</div>
    <Pagination {...props}/>
  </section></>;
}

function UsersPage(props:Row){
  const [roleFilter,setRoleFilter]=useState('all');
  const [selectedUser,setSelectedUser]=useState<Row|null>(null);
  const [createOpen,setCreateOpen]=useState(false);
  const [ownerForm,setOwnerForm]=useState({adminName:'',email:'',password:'',mobile:'',tenantName:'',slug:''});
  const [creating,setCreating]=useState(false);
  const [createErr,setCreateErr]=useState('');
  const [showOwnerPassword,setShowOwnerPassword]=useState(false);
  const handleCreateOwner = async (e:React.FormEvent) => {
    e.preventDefault();
    setCreateErr('');
    setCreating(true);
    try {
      const slug = (ownerForm.slug || ownerForm.tenantName).toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
      const result = await request('/owners', {
        method:'POST',
        body: JSON.stringify({ ...ownerForm, slug })
      });
      setCreateOpen(false);
      setOwnerForm({adminName:'',email:'',password:'',mobile:'',tenantName:'',slug:''});
      setShowOwnerPassword(false);
      if (props.onOwnerCreated) props.onOwnerCreated(result.emailNotification); else props.onRefresh?.();
    } catch(err:any) {
      setCreateErr(err?.message || 'Failed to create owner.');
    } finally {
      setCreating(false);
    }
  };
  const safeRows = Array.isArray(props.rows) ? props.rows : [];
  const filteredRows = roleFilter==='all' ? safeRows : safeRows.filter((r:Row)=>String(r.role||'').toLowerCase()===roleFilter.toLowerCase());
  const approvedCount = safeRows.filter((r:Row)=>r.isActive && r.accountStatus==='Approved').length;
  const pendingCount = safeRows.filter((r:Row)=>r.accountStatus==='Pending').length;
  const suspendedCount = safeRows.filter((r:Row)=>!r.isActive).length;
  const roleBadgeClass = (role:string) => {
    const k = String(role||'').toLowerCase();
    if(k.includes('owner')) return 'role-badge role-owner';
    if(k.includes('admin')) return 'role-badge role-admin';
    if(k.includes('manager')) return 'role-badge role-manager';
    return 'role-badge role-exec';
  };
  return <>
    <div className="metric-grid">{[
      ['Total Accounts',props.pagination?.total??safeRows.length,'Across all workspaces',Users,'violet'],
      ['Approved & Active',approvedCount,'Accounts with active access',ShieldCheck,'teal'],
      ['Pending Approval',pendingCount,'Awaiting review',LockKeyhole,'amber'],
      ['Suspended',suspendedCount,'Access currently disabled',AlertCircle,'blue']
    ].map(([label,val,sub,Icon,tone]:any)=><article className={`metric-card tone-${tone}`} key={label}><div className="metric-top"><span>{label}</span><div className="metric-icon"><Icon size={16}/></div></div><strong>{val}</strong><small>{sub}</small><div className="metric-foot">PLATFORM-WIDE</div></article>)}</div>
    <section className="panel data-panel">
    <div className={props.ownerMode ? "filterbar owners-filterbar" : "filterbar"}><label className="searchbox"><Search size={16}/><input placeholder={props.ownerMode?"Search owner name or email…":"Search name, email or role…"} value={props.query} onChange={(e)=>{props.setQuery(e.target.value);props.setPageNum(1)}}/></label>{!props.ownerMode && <select value={roleFilter} onChange={(e)=>setRoleFilter(e.target.value)}><option value="all">All roles</option><option value="Owner">Owner</option><option value="Admin">Admin</option><option value="Sales Manager">Sales Manager</option><option value="Sales Executive">Sales Executive</option></select>}<select value={props.filter} onChange={(e)=>props.setFilter(e.target.value)}><option value="all">All access states</option><option value="active">Active</option><option value="inactive">Inactive</option></select><button className="button ghost" onClick={props.onExport}><ArrowDownToLine size={15}/> Export CSV</button>{props.ownerMode && <button className="button primary" onClick={()=>{setCreateErr('');setShowOwnerPassword(false);setCreateOpen(true);}}>+ Create Owner</button>}</div>
    <div className={props.ownerMode ? "users-mobile-list owners-mobile-list" : "users-mobile-list"}>
      {filteredRows.map((r:Row)=><article className="user-mobile-card" key={r._id}>
        <div className="user-mobile-head">
          <span className="person-avatar">{initials(r.name)}</span>
          <span className="user-mobile-identity"><b>{r.name}</b><small>{r.email}</small></span>
          <span className={`status-tag ${r.isActive&&r.accountStatus==='Approved'?'active':'inactive'}`}>{r.isActive?r.accountStatus:'Suspended'}</span>
        </div>
        <div className="user-mobile-details">
          <div><small>ROLE</small><span className={roleBadgeClass(r.role)}>{r.role}</span></div>
          <div><small>WORKSPACE</small><b>{r.tenantId?.name||'—'}</b></div>
          <div><small>LAST SIGN IN</small><b>{date(r.lastLogin)}</b></div>
        </div>
        <div className="user-mobile-actions">
          <button className="row-action view-btn" onClick={()=>setSelectedUser(r)}>View account</button>
          <button className={`row-action ${r.isActive?'suspend-btn':'activate-btn'}`} onClick={()=>props.onStatus(r)}>{r.isActive?'Suspend':'Activate'}</button>
        </div>
      </article>)}
      {!filteredRows.length&&<div className="user-mobile-empty">No accounts match these filters.</div>}
    </div>
    <div className={props.ownerMode ? "table-wrap users-desktop-table owners-desktop-table" : "table-wrap users-desktop-table"}><table><thead><tr><th>ACCOUNT</th><th>ROLE</th><th>WORKSPACE</th><th>LAST SIGN IN</th><th>ACCESS</th><th>ACTIONS</th></tr></thead><tbody>{filteredRows.map((r:Row)=><tr key={r._id}><td><span className="person-cell"><span className="person-avatar">{initials(r.name)}</span><span><b>{r.name}</b><small>{r.email}</small></span></span></td><td><span className={roleBadgeClass(r.role)}>{r.role}</span></td><td><span className="workspace-pill">{r.tenantId?.name||'—'}</span></td><td>{date(r.lastLogin)}</td><td><span className={`status-tag ${r.isActive&&r.accountStatus==='Approved'?'active':'inactive'}`}>{r.isActive? r.accountStatus:'Suspended'}</span></td><td className="actions-cell"><button className="row-action view-btn" onClick={()=>setSelectedUser(r)}>View</button><button className={`row-action ${r.isActive?'suspend-btn':'activate-btn'}`} onClick={()=>props.onStatus(r)}>{r.isActive?'Suspend':'Activate'}</button></td></tr>)}</tbody></table>{!filteredRows.length && <EmptyRows text="No accounts match these filters."/>}</div>
    <Pagination {...props}/>
    {selectedUser && <div className="modal-backdrop" onClick={()=>setSelectedUser(null)}><div className="modal-card" onClick={(e)=>e.stopPropagation()}><div className="modal-head"><div><small>ACCOUNT PROFILE</small><h3>{selectedUser.name}</h3></div><button className="icon-btn" onClick={()=>setSelectedUser(null)}><X size={18}/></button></div><div className="user-modal-body"><div className="user-modal-grid"><div><span>Email</span><b>{selectedUser.email}</b></div><div><span>Mobile</span><b>{selectedUser.mobile||'—'}</b></div><div><span>Role</span><b>{selectedUser.role}</b></div><div><span>Workspace</span><b>{selectedUser.tenantId?.name||'—'}</b></div><div><span>Workspace Slug</span><b>{selectedUser.tenantId?.slug||'—'}</b></div><div><span>Status</span><b>{selectedUser.isActive?selectedUser.accountStatus:'Suspended'}</b></div><div><span>Last Sign In</span><b>{date(selectedUser.lastLogin)}</b></div><div><span>Account ID</span><b>{selectedUser._id}</b></div></div><div className="user-modal-actions"><button className={`button ${selectedUser.isActive?'danger':'primary'}`} onClick={()=>{props.onStatus(selectedUser);setSelectedUser(null);}}>{selectedUser.isActive?'Suspend Account':'Activate Account'}</button></div></div></div></div>}
    {createOpen && <div className="modal-backdrop" onClick={()=>setCreateOpen(false)}><div className="modal-card" onClick={(e)=>e.stopPropagation()}><div className="modal-head"><div><small>NEW BUSINESS OWNER</small><h3>Create Owner Account</h3></div><button className="icon-btn" aria-label="Close" onClick={()=>setCreateOpen(false)}><X size={18}/></button></div><form className="user-modal-body" autoComplete="off" onSubmit={handleCreateOwner}>{createErr && <div className="banner error" style={{marginBottom:14}}>{createErr}</div>}<p className="muted">Creates an active organization and an approved Business Owner account.</p><div className="form-grid"><label className="field">Full Name<input name="ownerFullName" autoComplete="off" required value={ownerForm.adminName} onChange={(e)=>setOwnerForm({...ownerForm,adminName:e.target.value})} placeholder="e.g. Rahul Sharma"/></label><label className="field">Work Email<input name="ownerWorkEmail" type="email" autoComplete="off" required value={ownerForm.email} onChange={(e)=>setOwnerForm({...ownerForm,email:e.target.value})} placeholder="owner@company.com"/></label><label className="field">Password<span className="owner-password-control"><input name="newOwnerPassword" type={showOwnerPassword?'text':'password'} autoComplete="new-password" required minLength={8} value={ownerForm.password} onChange={(e)=>setOwnerForm({...ownerForm,password:e.target.value})} placeholder="At least 8 characters"/><button type="button" className="owner-password-toggle" aria-label={showOwnerPassword?'Hide password':'Show password'} aria-pressed={showOwnerPassword} onClick={()=>setShowOwnerPassword((visible)=>!visible)}>{showOwnerPassword?<EyeOff size={17}/>:<Eye size={17}/>}<span>{showOwnerPassword?'Hide':'Show'}</span></button></span></label><label className="field">Mobile Number<input name="ownerMobile" autoComplete="off" value={ownerForm.mobile} onChange={(e)=>setOwnerForm({...ownerForm,mobile:e.target.value})} placeholder="+91 98765 43210"/></label><label className="field">Company / Organization Name<input name="ownerCompany" autoComplete="off" required value={ownerForm.tenantName} onChange={(e)=>setOwnerForm({...ownerForm,tenantName:e.target.value})} placeholder="e.g. Acme Pvt Ltd"/></label><label className="field">Workspace Slug<input name="ownerWorkspaceSlug" autoComplete="off" value={ownerForm.slug} onChange={(e)=>setOwnerForm({...ownerForm,slug:e.target.value})} placeholder="auto-generated if empty"/></label></div><div className="user-modal-actions" style={{marginTop:18,gap:10}}><button type="button" className="button ghost" onClick={()=>setCreateOpen(false)}>Cancel</button><button type="submit" className="button primary" disabled={creating}>{creating?'Creating…':'Create Business Owner'}</button></div></form></div></div>}
  </section></>;
}

function Plans({data}:{data?:Row}){
  const tiers:Row[] = Array.isArray(data?.tiers) ? data.tiers : [];
  const totalOrgs = tiers.reduce((a:number,x:Row)=>a+(x.organizations||0),0);
  const totalActive = tiers.reduce((a:number,x:Row)=>a+(x.active||0),0);
  const enterpriseCount = tiers.find((t:Row)=>t.name==='enterprise')?.organizations||0;
  const features:Record<string,string[]> = {
    starter: ['Core CRM & Lead Tracking','Up to 5 Team Members','Standard Email Support'],
    professional: ['Advanced Pipeline & Analytics','Multi-Manager Team Isolation','Priority Support & Exports'],
    enterprise: ['Unlimited Workspaces & Users','Dedicated Business Owner Portal','Full Audit Logs & SLA']
  };
  return <>
    <div className="metric-grid">{[
      ['Subscription Tiers',tiers.length||3,'Active platform plan tiers',Sparkles,'violet'],
      ['Total Organizations',totalOrgs,'Subscribed across all tiers',Building2,'teal'],
      ['Active Workspaces',totalActive,'Currently active tenants',ShieldCheck,'amber'],
      ['Enterprise Tier',enterpriseCount,'Organizations on Enterprise',Crown,'blue']
    ].map(([label,val,sub,Icon,tone]:any)=><article className={`metric-card tone-${tone}`} key={label}><div className="metric-top"><span>{label}</span><div className="metric-icon"><Icon size={16}/></div></div><strong>{val}</strong><small>{sub}</small><div className="metric-foot">PLATFORM-WIDE</div></article>)}</div>
    <div className="plan-grid">{tiers.map((t:Row,i:number)=>{
      const pct = Math.round(((t.organizations||0)/Math.max(1,totalOrgs))*100);
      return <article className={`plan-card plan-card-${i}`} key={t.name}><div className="plan-card-top"><div className="plan-card-icon"><Sparkles size={18}/></div><span className={`plan-pill ${t.name}`}>{t.name}</span></div><h3>{t.name[0].toUpperCase()+t.name.slice(1)}</h3><p>{i===0?'Core CRM workspace tier':i===1?'Growing team workspace tier':'Full platform workspace tier'}</p><div className="plan-count"><b>{t.organizations}</b><span>organizations ({pct}%)</span></div><div className="plan-progress"><i style={{width:`${pct}%`}}/></div><ul className="plan-features">{(features[t.name]||[]).map((f)=><li key={f}><ShieldCheck size={13}/> {f}</li>)}</ul><div className="plan-card-foot"><span>Active workspaces</span><b>{t.active}</b></div></article>;
    })}</div>
    <div className="notice-strip"><AlertCircle size={15}/> Plan assignments are live from each organization record and are audit logged when updated from Organization management.</div>
  </>;
}

function Billing({data}:{data?:Row}){
  const [tab,setTab]=useState('invoices');
  const [q,setQ]=useState('');
  const payload=tab==='invoices'?data?.invoices:data?.payments;
  const invSummary=data?.invoices?.summary||{};
  const rawRows:Row[]=Array.isArray(payload?.data)?payload.data:[];
  const rows=q.trim()?rawRows.filter((r:Row)=>JSON.stringify(r).toLowerCase().includes(q.toLowerCase())):rawRows;
  const totalRecords=(data?.invoices?.pagination?.total||0)+(data?.payments?.pagination?.total||0);
  return <>
    <div className="metric-grid billing-metric-grid">{[
      ['Invoice Value',money(invSummary.invoiceValue||0),'Total billed across workspaces',CreditCard,'violet'],
      ['Collected',money(invSummary.paid||0),'Payments received',ShieldCheck,'teal'],
      ['Outstanding',money(invSummary.outstanding||0),'Pending collection',AlertCircle,'amber'],
      ['Billing Records',totalRecords,'Invoices & payment receipts',Activity,'blue']
    ].map(([label,val,sub,Icon,tone]:any)=><article className={`metric-card tone-${tone}`} key={label}><div className="metric-top"><span>{label}</span><div className="metric-icon"><Icon size={16}/></div></div><strong>{val}</strong><small>{sub}</small><div className="metric-foot">PLATFORM-WIDE</div></article>)}</div>
    <section className="panel data-panel">
      <div className="filterbar billing-filterbar">
        <label className="searchbox"><Search size={16}/><input placeholder={`Search ${tab} by number or workspace…`} value={q} onChange={(e)=>setQ(e.target.value)}/></label>
        <div className="segmented"><button className={tab==='invoices'?'selected':''} onClick={()=>setTab('invoices')}>Invoices</button><button className={tab==='payments'?'selected':''} onClick={()=>setTab('payments')}>Payments</button></div>
        <button className="button ghost" onClick={()=>downloadCsv(rows,`platform-${tab}.csv`)}><ArrowDownToLine size={15}/> Export CSV</button>
      </div>
      <div className="billing-mobile-list">
        {rows.map((r:Row)=><article className="billing-mobile-card" key={r._id}>
          <div className="billing-mobile-head"><div><small>{tab==='invoices'?'INVOICE':'PAYMENT RECEIPT'}</small><b>{tab==='invoices'?r.invoiceNumber:r.receiptNumber}</b></div><span className={`status-tag ${tab==='invoices'?'active':r.status==='Paid'||r.status==='Verified'?'active':'pending'}`}>{r.status}</span></div>
          <div className="billing-mobile-workspace"><small>WORKSPACE</small><b>{r.tenantId?.name||'—'}</b></div>
          {tab==='invoices'?<div className="billing-mobile-details"><div><small>ISSUED</small><b>{date(r.invoiceDate)}</b></div><div><small>DUE</small><b>{date(r.dueDate)}</b></div><div><small>VALUE</small><b>{money(r.totalAmount)}</b></div><div><small>PAID</small><b>{money(r.amountPaid)}</b></div></div>:<div className="billing-mobile-details"><div><small>PAYMENT DATE</small><b>{date(r.paymentDate)}</b></div><div><small>METHOD</small><b>{r.paymentMode||'—'}</b></div><div><small>AMOUNT</small><b>{money(r.amount)}</b></div></div>}
        </article>)}
        {!rows.length&&<div className="billing-mobile-empty"><span><Search size={16}/></span><b>No billing records found.</b><small>Try another search or clear the current filters.</small></div>}
      </div>
      <div className="table-wrap billing-desktop-table"><table><thead><tr>{tab==='invoices'?<><th>INVOICE</th><th>WORKSPACE</th><th>ISSUED</th><th>DUE</th><th>VALUE</th><th>PAID</th><th>STATUS</th></>:<><th>RECEIPT</th><th>WORKSPACE</th><th>PAYMENT DATE</th><th>METHOD</th><th>AMOUNT</th><th>STATUS</th></>}</tr></thead><tbody>{rows.map((r:Row)=><tr key={r._id}>{tab==='invoices'?<><td><b>{r.invoiceNumber}</b></td><td><span className="workspace-pill">{r.tenantId?.name||'—'}</span></td><td>{date(r.invoiceDate)}</td><td>{date(r.dueDate)}</td><td>{money(r.totalAmount)}</td><td>{money(r.amountPaid)}</td><td><span className="status-tag active">{r.status}</span></td></>:<><td><b>{r.receiptNumber}</b></td><td><span className="workspace-pill">{r.tenantId?.name||'—'}</span></td><td>{date(r.paymentDate)}</td><td>{r.paymentMode}</td><td>{money(r.amount)}</td><td><span className={`status-tag ${r.status==='Paid'||r.status==='Verified'?'active':'pending'}`}>{r.status}</span></td></>}</tr>)}</tbody></table>{!rows.length&&<EmptyRows text="No billing records found."/>}</div>
      <div className="notice-strip"><LockKeyhole size={14}/> Platform admin has read-only visibility here. Payment verification and refunds remain in the tenant billing workflow.</div>
    </section>
  </>;
}

function Tickets(props:Row){
  const [prioFilter,setPrioFilter]=useState('all');
  const [viewTicket,setViewTicket]=useState<Row|null>(null);
  const safeRows = Array.isArray(props.rows) ? props.rows : [];
  const filteredRows = prioFilter==='all' ? safeRows : safeRows.filter((r:Row)=>String(r.priority||'').toLowerCase()===prioFilter);
  const openCount = safeRows.filter((r:Row)=>['Open','Assigned','In Progress','Reopened'].includes(r.status)).length;
  const escalatedCount = safeRows.filter((r:Row)=>r.status==='Escalated').length;
  const resolvedCount = safeRows.filter((r:Row)=>['Resolved','Closed'].includes(r.status)).length;
  return <>
    <div className="metric-grid">{[
      ['Total Tickets',props.pagination?.total??safeRows.length,'Across all workspaces',Headphones,'violet'],
      ['Open & Active',openCount,'Currently being handled',Activity,'teal'],
      ['Escalated',escalatedCount,'Needs urgent attention',AlertCircle,'amber'],
      ['Resolved / Closed',resolvedCount,'Completed support cases',ShieldCheck,'blue']
    ].map(([label,val,sub,Icon,tone]:any)=><article className={`metric-card tone-${tone}`} key={label}><div className="metric-top"><span>{label}</span><div className="metric-icon"><Icon size={16}/></div></div><strong>{val}</strong><small>{sub}</small><div className="metric-foot">PLATFORM-WIDE</div></article>)}</div>
    <section className="panel data-panel">
    <div className="filterbar"><label className="searchbox"><Search size={16}/><input placeholder="Search ticket, subject…" value={props.query} onChange={(e)=>props.setQuery(e.target.value)}/></label><select value={prioFilter} onChange={(e)=>setPrioFilter(e.target.value)}><option value="all">All priorities</option><option value="critical">Critical</option><option value="high">High</option><option value="medium">Medium</option><option value="low">Low</option></select><select value={props.filter} onChange={(e)=>props.setFilter(e.target.value)}><option value="all">All statuses</option>{['Open','Assigned','In Progress','Waiting for Customer','Waiting for Internal Team','Escalated','Resolved','Closed','Reopened'].map((s)=><option key={s}>{s}</option>)}</select><button className="button ghost" onClick={props.onExport}><ArrowDownToLine size={15}/> Export CSV</button></div>
    <div className="table-wrap"><table><thead><tr><th>TICKET</th><th>ORGANIZATION</th><th>REQUESTER</th><th>PRIORITY</th><th>ASSIGNED TO</th><th>STATUS</th><th>UPDATED</th><th>ACTIONS</th></tr></thead><tbody>{filteredRows.map((r:Row)=><tr key={r._id}><td><span className="ticket-cell"><b>{r.ticketId}</b><small>{r.title}</small></span></td><td><span className="workspace-pill">{r.tenantId?.name||'—'}</span></td><td>{r.raisedByName||r.raisedByEmail||'—'}</td><td><span className={`priority ${String(r.priority).toLowerCase()}`}>{r.priority}</span></td><td>{r.assignedTo?.name||'Unassigned'}</td><td><span className="status-tag pending">{r.status}</span></td><td>{date(r.updatedAt)}</td><td className="actions-cell"><button className="row-action view-btn" onClick={()=>setViewTicket(r)}>View</button><button className="row-action" onClick={()=>props.onStatus(r)}>Update</button></td></tr>)}</tbody></table>{!filteredRows.length && <EmptyRows text="No support tickets match these filters."/>}</div><Pagination {...props}/>
    {viewTicket && <div className="modal-backdrop" onClick={()=>setViewTicket(null)}><div className="modal-card" onClick={(e)=>e.stopPropagation()}><div className="modal-head"><div><small>SUPPORT TICKET · {viewTicket.ticketId}</small><h3>{viewTicket.title}</h3></div><button className="icon-btn" onClick={()=>setViewTicket(null)}><X size={18}/></button></div><div className="user-modal-body"><div className="user-modal-grid"><div><span>Organization</span><b>{viewTicket.tenantId?.name||'—'}</b></div><div><span>Requester</span><b>{viewTicket.raisedByName||viewTicket.raisedByEmail||'—'}</b></div><div><span>Priority</span><b>{viewTicket.priority}</b></div><div><span>Status</span><b>{viewTicket.status}</b></div><div><span>Assigned To</span><b>{viewTicket.assignedTo?.name||'Unassigned'}</b></div><div><span>Last Updated</span><b>{date(viewTicket.updatedAt)}</b></div></div>{viewTicket.description && <p style={{fontSize:13.5,color:'#334155',background:'#f8fafc',padding:12,borderRadius:10,border:'1px solid #e2e8f0',marginBottom:16}}>{viewTicket.description}</p>}<div className="user-modal-actions"><button className="button primary" onClick={()=>{props.onStatus(viewTicket);setViewTicket(null);}}>Update Status</button></div></div></div></div>}
  </section></>;
}

function Audit(props:Row){
  const [typeFilter,setTypeFilter]=useState('all');
  const safeRows = Array.isArray(props.rows) ? props.rows : [];
  const filteredRows = typeFilter==='all' ? safeRows : safeRows.filter((r:Row)=>typeFilter==='other' ? (r.targetType!=='organization'&&r.targetType!=='user') : r.targetType===typeFilter);
  const orgEvents = safeRows.filter((r:Row)=>r.targetType==='organization').length;
  const userEvents = safeRows.filter((r:Row)=>r.targetType==='user').length;
  const otherEvents = safeRows.length - orgEvents - userEvents;
  return <>
    <div className="metric-grid">{[
      ['Total Events',props.pagination?.total??safeRows.length,'Platform console audit trail',Activity,'violet'],
      ['Organization Events',orgEvents,'Workspace updates & notes',Building2,'teal'],
      ['User Events',userEvents,'Account & access changes',Users,'amber'],
      ['Other Events',otherEvents,'Settings & system actions',ShieldCheck,'blue']
    ].map(([label,val,sub,Icon,tone]:any)=><article className={`metric-card tone-${tone}`} key={label}><div className="metric-top"><span>{label}</span><div className="metric-icon"><Icon size={16}/></div></div><strong>{val}</strong><small>{sub}</small><div className="metric-foot">PLATFORM-WIDE</div></article>)}</div>
    <section className="panel data-panel">
    <div className="filterbar"><label className="searchbox"><Search size={16}/><input placeholder="Search action, actor or target…" value={props.query} onChange={(e)=>props.setQuery(e.target.value)}/></label><select value={typeFilter} onChange={(e)=>setTypeFilter(e.target.value)}><option value="all">All event types</option><option value="organization">Organization</option><option value="user">User</option><option value="other">Settings &amp; System</option></select><button className="button ghost" onClick={props.onExport}><ArrowDownToLine size={15}/> Export CSV</button></div>
    <div className="audit-mobile-list">{filteredRows.map((r:Row)=><article className="audit-mobile-card" key={r._id}>
      <div className="audit-mobile-head"><span className="audit-marker"><Activity size={14}/></span><b>{r.action}</b></div>
      <div className="audit-mobile-details"><div><small>ACTOR</small><b>{r.actorName||'—'}</b>{r.actorEmail&&<span>{r.actorEmail}</span>}</div><div><small>TARGET</small><b>{r.targetLabel||r.targetType||'—'}</b></div><div><small>DATE</small><b>{date(r.createdAt)}</b></div><div className="audit-mobile-reason"><small>REASON</small><p>{r.reason||'No reason provided'}</p></div></div>
    </article>)}{!filteredRows.length&&<div className="audit-mobile-empty">No platform changes recorded for this search.</div>}</div>
    <div className="table-wrap audit-desktop-table"><table><thead><tr><th>EVENT</th><th>ACTOR</th><th>TARGET</th><th>REASON</th><th>DATE</th></tr></thead><tbody>{filteredRows.map((r:Row)=><tr key={r._id}><td><span className="audit-action"><span className="audit-marker"><Activity size={14}/></span><b>{r.action}</b></span></td><td>{r.actorName}<small className="block-muted">{r.actorEmail}</small></td><td><span className="workspace-pill">{r.targetLabel||r.targetType}</span></td><td className="reason-cell">{r.reason}</td><td>{date(r.createdAt)}</td></tr>)}</tbody></table>{!filteredRows.length && <EmptyRows text="No platform changes recorded for this search."/>}</div><Pagination {...props}/></section></>;
}

function SettingsPage({data,onSave}:{data?:Row,onSave:(data:Row)=>void}){
  const [form,setForm]=useState<Row>({});
  useEffect(()=>setForm({platformName:data?.platformName||'',supportEmail:data?.supportEmail||'',defaultCountry:data?.defaultCountry||'India',defaultCurrency:data?.defaultCurrency||'INR',locale:data?.locale||'en-IN'}),[data]);
  return <>
    <div className="metric-grid settings-metric-grid">{[
      ['Platform Name',form.platformName||'CRM Platform','Global console identity',Settings,'violet'],
      ['Default Country',form.defaultCountry||'India','Primary operating region',Globe2,'teal'],
      ['Currency',form.defaultCurrency||'INR','Default display currency',CreditCard,'amber'],
      ['Locale',form.locale||'en-IN','Date & number formatting',Sparkles,'blue']
    ].map(([label,val,sub,Icon,tone]:any)=><article className={`metric-card tone-${tone}`} key={label}><div className="metric-top"><span>{label}</span><div className="metric-icon"><Icon size={16}/></div></div><strong>{val}</strong><small>{sub}</small><div className="metric-foot">PLATFORM-WIDE</div></article>)}</div>
    <div className="settings-layout"><section className="panel settings-card"><PanelHead icon={Settings} title="Platform identity" caption="Global display defaults for this console"/><div className="settings-fields">{[['platformName','Platform name'],['supportEmail','Support contact email'],['defaultCountry','Default country'],['defaultCurrency','Default currency'],['locale','Locale']].map(([k,l])=><label className="field" key={k}>{l}<input value={form[k]||''} onChange={(e)=>setForm({...form,[k]:e.target.value})}/></label>)}</div><div className="settings-save"><span>Updates are recorded in the platform audit log.</span><div style={{display:'flex',gap:10}}><button className="button ghost" onClick={()=>setForm({platformName:'CRM Platform',supportEmail:'',defaultCountry:'India',defaultCurrency:'INR',locale:'en-IN'})}>Reset defaults</button><button className="button primary" onClick={()=>onSave(form)}>Review &amp; save</button></div></div></section><aside className="panel settings-aside"><div className="aside-badge"><ShieldCheck size={20}/></div><h3>Safe by default</h3><p>These settings do not include secrets, tenant-specific settings, auth policies or billing configuration.</p><div className="aside-line"><Check size={14}/> Secrets never shown</div><div className="aside-line"><Check size={14}/> Change reason required</div><div className="aside-line"><Check size={14}/> Platform audit recorded</div></aside></div>
  </>;
}

function Security({data}:{data?:Row}){
  const dbOk = data?.platformHealth?.database==='connected';
  const controls = [
    ['Platform API','Online','Express + JWT','Platform API responded to this admin session'],
    ['Database Connection',dbOk?'Connected':'Check','MongoDB Atlas / Local','Live database runtime connection'],
    ['Role Gate','Enforced','Auth Middleware','All platform routes require Super Admin role'],
    ['Tenant Isolation','Active','Schema & Query','Company data strictly isolated per tenantId'],
    ['Audit Logging','Active','Platform Console','Organization & user actions are recorded']
  ];
  return <>
    <div className="metric-grid security-metric-grid">{[
      ['Platform API','Online','Responded to admin session',Zap,'violet'],
      ['Database',dbOk?'Connected':'Check','MongoDB runtime status',Database,'teal'],
      ['Role Gate','Super Admin','Token & role protected',ShieldCheck,'amber'],
      ['Audit Coverage','Active','Console change logging',FileClock,'blue']
    ].map(([label,val,sub,Icon,tone]:any)=><article className={`metric-card tone-${tone}`} key={label}><div className="metric-top"><span>{label}</span><div className="metric-icon"><Icon size={16}/></div></div><strong>{val}</strong><small>{sub}</small><div className="metric-foot">PLATFORM-WIDE</div></article>)}</div>
    <section className="panel data-panel security-controls-panel">
      <div className="security-controls-mobile">{controls.map(([ctrl,status,layer,desc])=><article className="security-control-card" key={ctrl}>
        <div className="security-control-head"><b>{ctrl}</b><span className={`status-tag ${status==='Check'?'pending':'active'}`}>{status}</span></div>
        <div className="security-control-layer"><small>ENFORCEMENT LAYER</small><span className="workspace-pill">{layer}</span></div>
        <p>{desc}</p>
      </article>)}</div>
      <div className="table-wrap security-controls-desktop"><table><thead><tr><th>SECURITY CONTROL</th><th>STATUS</th><th>ENFORCEMENT LAYER</th><th>DETAILS</th></tr></thead><tbody>{controls.map(([ctrl,status,layer,desc])=><tr key={ctrl}><td><b>{ctrl}</b></td><td><span className={`status-tag ${status==='Check'?'pending':'active'}`}>{status}</span></td><td><span className="workspace-pill">{layer}</span></td><td>{desc}</td></tr>)}</tbody></table></div>
    </section>
  </>;
}

function Roles(){
  const matrix = [
    ['Super Admin','Platform','Full Console','All Tenants','Full Access','Audit & Security'],
    ['Business Owner','Tenant','Company & Billing','Own Workspace','Full Access','Team & Approvals'],
    ['Business Admin','Tenant','Staff & CRM Config','Own Workspace','Scoped','User Approvals'],
    ['Sales Manager','Tenant','Team & Pipeline','Assigned Team','Team Scope','Lead Assignment'],
    ['Sales Executive','Tenant','Leads & Deals','Own Records','Own Scope','Calls & Follow-ups'],
    ['Customer','Tenant','Portal & Tickets','Own Account','Read / Ticket','Self-Service']
  ];
  return <>
    <div className="metric-grid">{[
      ['Total Roles',6,'Platform & tenant access roles',ShieldCheck,'violet'],
      ['Platform Scope',1,'Super Admin control plane',Crown,'teal'],
      ['Tenant Scope',5,'Organization-isolated roles',Building2,'amber'],
      ['Access Model','RBAC','Strict role-gated APIs',LockKeyhole,'blue']
    ].map(([label,val,sub,Icon,tone]:any)=><article className={`metric-card tone-${tone}`} key={label}><div className="metric-top"><span>{label}</span><div className="metric-icon"><Icon size={16}/></div></div><strong>{val}</strong><small>{sub}</small><div className="metric-foot">PLATFORM-WIDE</div></article>)}</div>
    <div className="role-grid"><article className="role-card platform-role"><div className="role-card-head"><div className="role-symbol"><ShieldCheck size={19}/></div><span className="role-pill">PLATFORM</span></div><h3>Super Admin</h3><p>Cross-organization operations through the separate platform console API.</p><ul><li>View organization and account metadata</li><li>Change workspace status and CRM plan tier</li><li>Manage user access with a reason</li><li>Review support and platform audit records</li></ul></article><article className="role-card tenant-role"><div className="role-card-head"><div className="role-symbol"><Building2 size={19}/></div><span className="role-pill">TENANT</span></div><h3>Company roles</h3><p>Operate inside a single organization, protected by tenant-scoped APIs.</p><ul><li>Owner and Business Owner</li><li>Admin and Business Admin</li><li>Sales, Support and Accounts roles</li><li>Customer portal users</li></ul></article></div>
    <section className="panel data-panel" style={{marginTop:18}}>
      <div className="roles-mobile-list">{matrix.map(([role,scope,auth,bound,level,cap])=><article className="roles-mobile-card" key={role}>
        <div className="roles-mobile-head"><b>{role}</b><span className={`status-tag ${scope==='Platform'?'active':'pending'}`}>{scope}</span></div>
        <div className="roles-mobile-details"><div><small>AUTHORITY</small><b>{auth}</b></div><div><small>DATA BOUNDARY</small><span className="workspace-pill">{bound}</span></div><div><small>ACCESS LEVEL</small><b>{level}</b></div><div><small>PRIMARY CAPABILITY</small><b>{cap}</b></div></div>
      </article>)}</div>
      <div className="table-wrap roles-desktop-table"><table><thead><tr><th>ROLE</th><th>SCOPE</th><th>AUTHORITY</th><th>DATA BOUNDARY</th><th>ACCESS LEVEL</th><th>PRIMARY CAPABILITY</th></tr></thead><tbody>{matrix.map(([role,scope,auth,bound,level,cap])=><tr key={role}><td><b>{role}</b></td><td><span className={`status-tag ${scope==='Platform'?'active':'pending'}`}>{scope}</span></td><td>{auth}</td><td><span className="workspace-pill">{bound}</span></td><td>{level}</td><td>{cap}</td></tr>)}</tbody></table></div>
    </section>
  </>;
}

function OrganizationDetail({data,onNote}:{data:Row,onNote:(body:string,category:string)=>void}){const o=data.organization;const [note,setNote]=useState('');const [category,setCategory]=useState('General');return <div className="org-detail"><div className="org-detail-hero"><div className="org-detail-avatar">{initials(o.name)}</div><div><h3>{o.name}</h3><span>{o.slug} · Created {date(o.createdAt)}</span></div><span className={`status-tag ${o.status}`}>{o.status}</span></div><div className="detail-stat-row"><div><span>PLAN</span><b>{o.plan}</b></div><div><span>CRM CUSTOMERS</span><b>{data.usage.customers}</b></div><div><span>CRM DEALS</span><b>{data.usage.deals}</b></div><div><span>SUPPORT TICKETS</span><b>{data.usage.tickets}</b></div></div><div className="detail-columns"><div className="detail-block"><h4>Workspace details</h4><p><span>Industry</span><b>{o.industry||'Not set'}</b></p><p><span>Country</span><b>{o.country||'Not set'}</b></p><p><span>Official email</span><b>{o.officialEmail||'Not set'}</b></p><p><span>Owner</span><b>{data.owner?.name||'Not assigned'}</b></p><h4>Team roles</h4>{(data.memberRoles||[]).map((x:Row)=><p key={x._id}><span>{x._id}</span><b>{x.count}</b></p>)}</div><div className="detail-block notes-block"><h4>Internal platform notes <span>PRIVATE</span></h4><label className="field">Category<select value={category} onChange={(e)=>setCategory(e.target.value)}>{['General','Verification','Billing','Security','Support'].map((x)=><option key={x}>{x}</option>)}</select></label><textarea rows={2} value={note} onChange={(e)=>setNote(e.target.value)} placeholder="Add a private internal note…"/><button className="button subtle" disabled={!note.trim()} onClick={()=>{onNote(note,category);setNote('')}}><Plus size={14}/> Add internal note</button><div className="note-list">{(data.notes||[]).map((n:Row)=><div className="note" key={n._id}><div><b>{n.authorName}</b><time>{date(n.createdAt)}</time></div><span className="note-category">{n.category}</span><p>{n.body}</p></div>)}{!data.notes?.length&&<span className="muted">No internal notes yet.</span>}</div></div></div><div className="detail-block"><h4>Recent company audit entries</h4>{(data.companyAudit||[]).length?data.companyAudit.map((a:Row,i:number)=><p key={i}><span>{a.action||'Company event'}</span><b>{date(a.createdAt)}</b></p>):<span className="muted">No company audit entries recorded.</span>}</div></div>}

function Pagination(props:Row){const page=props.pagination?.page||props.pageNum||1;const pages=props.pagination?.pages||1;return props.pagination?<div className="pagination"><span>Showing page <b>{page}</b> of <b>{Math.max(1,pages)}</b> · {props.pagination.total} total</span><div><button disabled={page<=1} onClick={()=>props.setPageNum(page-1)}>Previous</button><button disabled={page>=pages} onClick={()=>props.setPageNum(page+1)}>Next</button></div></div>:null}
function EmptyRows({text}:{text:string}){return <div className="empty-rows"><div><Search size={18}/></div><b>{text}</b><span>Try another search or clear the current filters.</span></div>}
function EmptyFeature({title,detail,icon:Icon}:Row){return <section className="feature-empty"><div className="feature-decoration decor-one"/><div className="feature-decoration decor-two"/><div className="feature-icon"><Icon size={24}/></div><span className="eyebrow">PLATFORM WORKFLOW</span><h2>{title}</h2><p>{detail}</p><div className="feature-state"><span/> WAITING FOR CONNECTED DATA SOURCE</div></section>}
function Dialog({title,onClose,children}:{title:string,onClose:()=>void,children:any}){return <div className="modal-backdrop" onMouseDown={(e)=>{if(e.target===e.currentTarget)onClose()}}><section className="modal"><div className="modal-head"><div><span className="eyebrow">PLATFORM CONSOLE</span><h2>{title}</h2></div><button className="icon-button" onClick={onClose}><X size={19}/></button></div><div className="modal-content">{children}</div></section></div>}

function PageShimmer(){
  return <section className="panel data-panel shimmer-panel" aria-busy="true" aria-label="Loading">
    <div className="shimmer-kpi-grid">
      <div className="shimmer-box shimmer-kpi"/><div className="shimmer-box shimmer-kpi"/><div className="shimmer-box shimmer-kpi"/><div className="shimmer-box shimmer-kpi"/>
    </div>
    <div className="shimmer-toolbar">
      <div className="shimmer-box shimmer-title"/><div className="shimmer-box shimmer-btn"/>
    </div>
    <div className="shimmer-rows">
      {[1,2,3,4,5,6].map((i)=><div key={i} className="shimmer-row"><div className="shimmer-box shimmer-avatar"/><div className="shimmer-box shimmer-line lg"/><div className="shimmer-box shimmer-line md"/><div className="shimmer-box shimmer-line sm"/></div>)}
    </div>
  </section>;
}

function OwnerRequests(props: { rows: Row[]; query: string; setQuery: (value: string) => void; onDecision: (row: Row, decision: 'approve' | 'reject') => void }) {
  const rows = Array.isArray(props.rows) ? props.rows : [];
  return <>
    <div className="metric-grid">
      <article className="metric-card tone-amber"><div className="metric-top"><span>Pending owner requests</span><div className="metric-icon"><Crown size={16}/></div></div><strong>{rows.length}</strong><small>Awaiting Super Admin review</small><div className="metric-foot">PLATFORM-WIDE</div></article>
    </div>
    <section className="panel data-panel">
      <div className="filterbar"><label className="searchbox"><Search size={16}/><input placeholder="Search company, owner, email, or workspace…" value={props.query} onChange={(event) => props.setQuery(event.target.value)}/></label></div>
      <div className="approvals-mobile-list">
        {rows.map((row) => <article className="approval-mobile-card" key={row._id}>
          <div className="approval-mobile-head"><span className="person-avatar">{initials(row.ownerName)}</span><span className="approval-mobile-identity"><b>{row.ownerName}</b><small>{row.email}</small></span><span className="status-tag pending">Pending</span></div>
          <div className="approval-mobile-details"><div><small>COMPANY</small><b>{row.tenantName}</b></div><div><small>WORKSPACE</small><b>{row.slug}</b></div><div><small>REQUESTED</small><b>{date(row.createdAt)}</b></div>{row.mobile && <div><small>MOBILE</small><b>{row.mobile}</b></div>}</div>
          <div className="approval-mobile-actions"><button className="row-action suspend-btn" onClick={() => props.onDecision(row, 'reject')}>Reject</button><button className="row-action activate-btn" onClick={() => props.onDecision(row, 'approve')}>Approve &amp; create account</button></div>
        </article>)}
        {!rows.length && <div className="approval-mobile-empty">No owner requests are waiting for review.</div>}
      </div>
      <div className="table-wrap approvals-desktop-table"><table><thead><tr><th>COMPANY</th><th>OWNER</th><th>WORKSPACE</th><th>CONTACT</th><th>REQUESTED</th><th>ACTIONS</th></tr></thead><tbody>{rows.map((row) => <tr key={row._id}>
        <td><b>{row.tenantName}</b></td>
        <td><span className="person-cell"><span className="person-avatar">{initials(row.ownerName)}</span><span><b>{row.ownerName}</b><small>{row.email}</small></span></span></td>
        <td><span className="workspace-pill">{row.slug}</span></td>
        <td>{row.mobile || '—'}</td>
        <td>{date(row.createdAt)}</td>
        <td className="actions-cell"><button className="row-action suspend-btn" onClick={() => props.onDecision(row, 'reject')}>Reject</button><button className="row-action activate-btn" onClick={() => props.onDecision(row, 'approve')}>Approve</button></td>
      </tr>)}</tbody></table>{!rows.length && <EmptyRows text="No owner requests are waiting for review."/>}</div>
    </section>
  </>;
}

function ApprovalCenter(props:Row){
  const [q,setQ]=useState('');
  const [statusFilter,setStatusFilter]=useState('all');
  const [roleFilter,setRoleFilter]=useState('all');
  const [editUser,setEditUser]=useState<Row|null>(null);
  const safeRows:Row[]=Array.isArray(props.rows)?props.rows:[];
  const pendingCount=safeRows.filter((r:Row)=>r.accountStatus==='Pending').length;
  const approvedCount=safeRows.filter((r:Row)=>r.isActive&&r.accountStatus==='Approved').length;
  const suspendedCount=safeRows.filter((r:Row)=>!r.isActive||r.accountStatus==='Rejected').length;
  const filtered=safeRows.filter((r:Row)=>{
    const matchQ=!q.trim()||`${r.name} ${r.email} ${r.role} ${r.tenantId?.name||''}`.toLowerCase().includes(q.toLowerCase());
    const matchStatus=statusFilter==='all'||(statusFilter==='pending'&&r.accountStatus==='Pending')||(statusFilter==='approved'&&r.isActive&&r.accountStatus==='Approved')||(statusFilter==='suspended'&&(!r.isActive||r.accountStatus==='Rejected'));
    const matchRole=roleFilter==='all'||String(r.role||'').toLowerCase()===roleFilter.toLowerCase();
    return matchQ&&matchStatus&&matchRole;
  });
  const roleBadge=(role:string)=>{
    const k=String(role||'').toLowerCase();
    if(k.includes('owner'))return 'role-badge role-owner';
    if(k.includes('admin'))return 'role-badge role-admin';
    if(k.includes('manager'))return 'role-badge role-manager';
    return 'role-badge role-exec';
  };
  return <>
    <div className="metric-grid">{[
      ['Total Requests',safeRows.length,'All account registrations',BadgeCheck,'violet'],
      ['Pending Approval',pendingCount,'Awaiting review',LockKeyhole,'amber'],
      ['Approved Accounts',approvedCount,'Active platform access',ShieldCheck,'teal'],
      ['Suspended / Rejected',suspendedCount,'Access disabled',AlertCircle,'blue']
    ].map(([label,val,sub,Icon,tone]:any)=><article className={`metric-card tone-${tone}`} key={label}><div className="metric-top"><span>{label}</span><div className="metric-icon"><Icon size={16}/></div></div><strong>{val}</strong><small>{sub}</small><div className="metric-foot">PLATFORM-WIDE</div></article>)}</div>
    <section className="panel data-panel">
      <div className="filterbar">
        <label className="searchbox"><Search size={16}/><input placeholder="Search employee name, email or workspace…" value={q} onChange={(e)=>setQ(e.target.value)}/></label>
        <select value={roleFilter} onChange={(e)=>setRoleFilter(e.target.value)}><option value="all">All roles</option><option value="Owner">Owner</option><option value="Admin">Admin</option><option value="Sales Manager">Sales Manager</option><option value="Sales Executive">Sales Executive</option></select>
        <select value={statusFilter} onChange={(e)=>setStatusFilter(e.target.value)}><option value="all">All requests</option><option value="pending">Pending</option><option value="approved">Approved</option><option value="suspended">Suspended</option></select>
        <button className="button ghost" onClick={props.onExport}><ArrowDownToLine size={15}/> Export CSV</button>
      </div>
      <div className="approvals-mobile-list">
        {filtered.map((r:Row)=><article className="approval-mobile-card" key={r._id}>
          <div className="approval-mobile-head"><span className="person-avatar">{initials(r.name)}</span><span className="approval-mobile-identity"><b>{r.name}</b><small>{r.email}</small></span><span className={`status-tag ${r.isActive&&r.accountStatus==='Approved'?'active':'inactive'}`}>{r.isActive?r.accountStatus:'Suspended'}</span></div>
          <div className="approval-mobile-details"><div><small>ROLE</small><span className={roleBadge(r.role)}>{r.role}</span></div><div><small>WORKSPACE</small><b>{r.tenantId?.name||'—'}</b></div><div><small>REQUESTED</small><b>{date(r.createdAt)}</b></div></div>
          <div className="approval-mobile-actions"><button className="row-action view-btn" onClick={()=>setEditUser(r)}>View request</button><button className={`row-action ${r.accountStatus==='Pending'||!r.isActive?'activate-btn':'suspend-btn'}`} onClick={()=>props.onStatus(r)}>{r.accountStatus==='Pending'?'Accept':r.isActive?'Suspend':'Activate'}</button></div>
        </article>)}
        {!filtered.length&&<div className="approval-mobile-empty">No account requests match these filters.</div>}
      </div>
      <div className="table-wrap approvals-desktop-table"><table><thead><tr><th>APPLICANT</th><th>ROLE</th><th>WORKSPACE</th><th>REQUESTED</th><th>STATUS</th><th>ACTIONS</th></tr></thead><tbody>{filtered.map((r:Row)=><tr key={r._id}><td><span className="person-cell"><span className="person-avatar">{initials(r.name)}</span><span><b>{r.name}</b><small>{r.email}</small></span></span></td><td><span className={roleBadge(r.role)}>{r.role}</span></td><td><span className="workspace-pill">{r.tenantId?.name||'—'}</span></td><td>{date(r.createdAt)}</td><td><span className={`status-tag ${r.isActive&&r.accountStatus==='Approved'?'active':'inactive'}`}>{r.isActive?r.accountStatus:'Suspended'}</span></td><td className="actions-cell"><button className="row-action view-btn" onClick={()=>setEditUser(r)}>Edit</button><button className={`row-action ${r.accountStatus==='Pending'||!r.isActive?'activate-btn':'suspend-btn'}`} onClick={()=>props.onStatus(r)}>{r.accountStatus==='Pending'?'Accept':r.isActive?'Suspend':'Activate'}</button></td></tr>)}</tbody></table>{!filtered.length&&<EmptyRows text="No account requests match these filters."/>}</div>
    {editUser && <div className="modal-backdrop" onClick={()=>setEditUser(null)}><div className="modal-card" onClick={(e)=>e.stopPropagation()}><div className="modal-head"><div><small>APPLICANT DETAILS</small><h3>{editUser.name}</h3></div><button className="icon-btn" onClick={()=>setEditUser(null)}><X size={18}/></button></div><div className="user-modal-body"><div className="user-modal-grid"><div><span>Full Name</span><b>{editUser.name}</b></div><div><span>Email</span><b>{editUser.email}</b></div><div><span>Role</span><b>{editUser.role}</b></div><div><span>Workspace</span><b>{editUser.tenantId?.name||'—'}</b></div><div><span>Account Status</span><b>{editUser.isActive?editUser.accountStatus:'Suspended'}</b></div><div><span>Requested On</span><b>{date(editUser.createdAt)}</b></div></div><div className="user-modal-actions" style={{gap:10}}><button className="button ghost" onClick={()=>setEditUser(null)}>Close</button><button className={`button ${editUser.accountStatus==='Pending'||!editUser.isActive?'primary':'danger'}`} onClick={()=>{props.onStatus(editUser);setEditUser(null);}}>{editUser.accountStatus==='Pending'?'Accept Account':editUser.isActive?'Suspend Account':'Activate Account'}</button></div></div></div></div>}
    </section>
  </>;
}

function RevenueAreaChart(){
  const [period,setPeriod]=useState<'weekly'|'monthly'|'quarterly'|'yearly'>('monthly');
  const [records,setRecords]=useState<Row[]>([]);
  useEffect(()=>{
    request('/billing').then((r)=>{
      const inv=Array.isArray(r?.data?.invoices?.data)?r.data.invoices.data:[];
      const pay=Array.isArray(r?.data?.payments?.data)?r.data.payments.data:[];
      setRecords([...inv,...pay]);
    }).catch(()=>{});
  },[]);
  const buckets=useMemo(()=>{
    const now=new Date();
    const items:{label:string,value:number}[]=[];
    if(period==='weekly'){
      for(let i=6;i>=0;i--){const d=new Date(now);d.setDate(now.getDate()-i);const k=d.toISOString().slice(0,10);const sum=records.filter((r)=>String(r.invoiceDate||r.paymentDate||r.createdAt||'').slice(0,10)===k).reduce((a,r)=>a+Number(r.totalAmount||r.amount||0),0);items.push({label:d.toLocaleDateString('en-IN',{weekday:'short'}),value:sum});}
    }else if(period==='monthly'){
      for(let i=5;i>=0;i--){const d=new Date(now.getFullYear(),now.getMonth()-i,1);const ym=`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}`;const sum=records.filter((r)=>String(r.invoiceDate||r.paymentDate||r.createdAt||'').slice(0,7)===ym).reduce((a,r)=>a+Number(r.totalAmount||r.amount||0),0);items.push({label:d.toLocaleDateString('en-IN',{month:'short'}),value:sum});}
    }else if(period==='quarterly'){
      const q=Math.floor(now.getMonth()/3);
      for(let i=3;i>=0;i--){const qi=(q-i+4)%4;const yr=now.getFullYear()-(q-i<0?1:0);const sum=records.filter((r)=>{const dt=new Date(r.invoiceDate||r.paymentDate||r.createdAt||0);return dt.getFullYear()===yr&&Math.floor(dt.getMonth()/3)===qi;}).reduce((a,r)=>a+Number(r.totalAmount||r.amount||0),0);items.push({label:`Q${qi+1} ${String(yr).slice(2)}`,value:sum});}
    }else{
      for(let i=3;i>=0;i--){const yr=now.getFullYear()-i;const sum=records.filter((r)=>new Date(r.invoiceDate||r.paymentDate||r.createdAt||0).getFullYear()===yr).reduce((a,r)=>a+Number(r.totalAmount||r.amount||0),0);items.push({label:String(yr),value:sum});}
    }
    return items;
  },[period,records]);
  const total=buckets.reduce((a,b)=>a+b.value,0);
  const max=Math.max(1,...buckets.map((b)=>b.value));
  const w=680,h=170,padX=28,padY=18;
  const pts=buckets.map((b,i)=>[padX+(i*(w-padX*2))/Math.max(1,buckets.length-1),h-padY-(b.value/max)*(h-padY*2)]);
  const linePath=pts.map((p,i)=>`${i===0?'M':'L'}${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(' ');
  const areaPath=`${linePath} L${pts[pts.length-1][0].toFixed(1)},${h-padY} L${pts[0][0].toFixed(1)},${h-padY} Z`;
  return <section className="panel" style={{marginBottom:18,padding:'20px 24px'}}>
    <div style={{display:'flex',justifyContent:'space-between',alignItems:'center',flexWrap:'wrap',gap:12,marginBottom:14}}>
      <div><h3 style={{margin:0,fontSize:16,color:'#1e1b4b'}}>Total Revenue Trend</h3><span style={{fontSize:12.5,color:'#64748b'}}>Live database revenue · Total: <b style={{color:'#4f46e5'}}>{money(total)}</b></span></div>
      <div className="segmented">{(['weekly','monthly','quarterly','yearly'] as const).map((p)=><button key={p} className={period===p?'selected':''} onClick={()=>setPeriod(p)} style={{textTransform:'capitalize'}}>{p}</button>)}</div>
    </div>
    <svg viewBox={`0 0 ${w} ${h+22}`} style={{width:'100%',height:195,overflow:'visible'}}>
      <defs><linearGradient id="revGrad" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#6366f1" stopOpacity="0.32"/><stop offset="100%" stopColor="#10b981" stopOpacity="0.02"/></linearGradient></defs>
      {[0.25,0.5,0.75].map((g)=><line key={g} x1={padX} y1={padY+(h-padY*2)*g} x2={w-padX} y2={padY+(h-padY*2)*g} stroke="#e2e8f0" strokeDasharray="4 4"/>)}
      <path d={areaPath} fill="url(#revGrad)"/>
      <path d={linePath} fill="none" stroke="#4f46e5" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"/>
      {pts.map(([x,y],i)=><g key={buckets[i].label}><circle cx={x} cy={y} r="4.5" fill="#ffffff" stroke="#4f46e5" strokeWidth="2.5"/><text x={x} y={h+12} textAnchor="middle" fontSize="11" fill="#64748b">{buckets[i].label}</text></g>)}
    </svg>
  </section>;
}

function CompanyRevenueChart(){
  const [period,setPeriod]=useState<'weekly'|'monthly'|'quarterly'|'yearly'>('monthly');
  const [records,setRecords]=useState<Row[]>([]);
  useEffect(()=>{
    request('/billing').then((r)=>{
      const inv=Array.isArray(r?.data?.invoices?.data)?r.data.invoices.data:[];
      const pay=Array.isArray(r?.data?.payments?.data)?r.data.payments.data:[];
      setRecords([...inv,...pay]);
    }).catch(()=>{});
  },[]);
  const companies=useMemo(()=>{
    const now=new Date();
    const cutoff=new Date(now);
    if(period==='weekly')cutoff.setDate(now.getDate()-7);
    else if(period==='monthly')cutoff.setMonth(now.getMonth()-1);
    else if(period==='quarterly')cutoff.setMonth(now.getMonth()-3);
    else cutoff.setFullYear(now.getFullYear()-1);
    const map:Record<string,number>={};
    records.forEach((r)=>{
      const dt=new Date(r.invoiceDate||r.paymentDate||r.createdAt||0);
      if(dt>=cutoff){const name=r.tenantId?.name||'Other Workspace';map[name]=(map[name]||0)+Number(r.totalAmount||r.amount||0);}
    });
    return Object.entries(map).map(([name,value])=>({name,value})).sort((a,b)=>b.value-a.value);
  },[period,records]);
  const max=Math.max(1,...companies.map((c)=>c.value));
  const colors=['#6366f1','#10b981','#f59e0b','#3b82f6','#ec4899'];
  return <section className="panel" style={{marginBottom:18,padding:'20px 24px'}}>
    <div style={{display:'flex',justifyContent:'space-between',alignItems:'center',flexWrap:'wrap',gap:12,marginBottom:16}}>
      <div><h3 style={{margin:0,fontSize:16,color:'#1e1b4b'}}>Company-wise Revenue</h3><span style={{fontSize:12.5,color:'#64748b'}}>Revenue earned per organization ({period})</span></div>
      <div className="segmented">{(['weekly','monthly','quarterly','yearly'] as const).map((p)=><button key={p} className={period===p?'selected':''} onClick={()=>setPeriod(p)} style={{textTransform:'capitalize'}}>{p}</button>)}</div>
    </div>
    {companies.length ? <div style={{display:'flex',flexDirection:'column',gap:12}}>{companies.map((c,i)=><div key={c.name} style={{display:'grid',gridTemplateColumns:'170px 1fr 110px',gap:14,alignItems:'center'}}><span style={{fontSize:13,fontWeight:600,color:'#1e293b',overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}}>{c.name}</span><div style={{height:12,background:'#f1f5f9',borderRadius:99,overflow:'hidden'}}><div style={{width:`${Math.max(4,(c.value/max)*100)}%`,height:'100%',background:colors[i%colors.length],borderRadius:99,transition:'width 0.4s ease'}}/></div><b style={{fontSize:13,color:'#0f172a',textAlign:'right'}}>{money(c.value)}</b></div>)}</div> : <div className="rev-empty-state"><div className="rev-empty-bars"><span/><span/><span/><span/><span/></div><b>No {period} revenue recorded yet</b><small>Company-wise earnings will animate here as invoices &amp; payments arrive.</small></div>}
  </section>;
}
