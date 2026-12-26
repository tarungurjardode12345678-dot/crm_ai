import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import FollowupHealthPanel from './FollowupHealthPanel';
import SupportHealthPanel from './SupportHealthPanel';
import {
  Activity,
  BarChart3,
  Bell,
  ChevronDown,
  ChevronRight,
  Download,
  FileText,
  Filter,
  LayoutDashboard,
  Lock,
  LogOut,
  Menu,
  Plus,
  RefreshCw,
  Search,
  Shield,
  ShieldCheck,
  Sliders,
  TrendingUp,
  UserPlus,
  Users,
  X,
} from 'lucide-react';

interface BusinessAdminPortalProps {
  apiBaseUrl: string;
  token: string;
  onLogout: () => void;
}

interface NavSubItem {
  id: string;
  label: string;
}

interface NavGroup {
  id: string;
  label: string;
  icon: React.ReactNode;
  items: NavSubItem[];
}

const NAV_GROUPS: NavGroup[] = [
  {
    id: 'dashboard',
    label: 'Overview',
    icon: <LayoutDashboard size={16} />,
    items: [
      { id: 'overview', label: 'Dashboard Overview' },

      { id: 'reports-analytics', label: 'Reports & Analytics' },
      { id: 'ai-support', label: 'AI Support' },
    ],
  },
  {
    id: 'users',
    label: 'People & Org',
    icon: <Users size={16} />,
    items: [
      { id: 'all-users', label: 'User Directory' },
      { id: 'total-clients', label: 'Total Clients' },
      { id: 'role-management', label: 'Roles & Permissions' },
    ],
  },
  {
    id: 'portals',
    label: 'Portal Controls',
    icon: <ShieldCheck size={16} />,
    items: [
      { id: 'sales-exec-desk', label: 'Sales Executive Desk' },
      { id: 'sales-manager-desk', label: 'Sales Manager Desk' },
    ],
  },
  {
    id: 'sales-admin',
    label: 'CRM Operations',
    icon: <TrendingUp size={16} />,
    items: [
      { id: 'lead-management', label: 'Leads & Assignment' },
      { id: 'followup-health', label: 'Follow-up & Task Health' },

      { id: 'pipeline-config', label: 'Pipeline & Deals' },
      { id: 'products-services', label: 'Products & Quotations' },
    ],
  },
  {
    id: 'configuration',
    label: 'Settings & Plan',
    icon: <Sliders size={16} />,
    items: [
      { id: 'org-settings', label: 'My Account & Security' },
    ],
  },
];

export const BusinessAdminPortal: React.FC<BusinessAdminPortalProps> = ({ apiBaseUrl, token, onLogout }) => {
  const [activeGroup, setActiveGroup] = useState<string>('dashboard');
  const [activeItem, setActiveItem] = useState<string>('overview');
  const [expandedGroups, setExpandedGroups] = useState<Record<string, boolean>>({ dashboard: true, users: true });
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [sidebarSearch, setSidebarSearch] = useState('');

  const [loading, setLoading] = useState(true);
  const [tabSwitching, setTabSwitching] = useState(false);
  const [saving, setSaving] = useState(false);
  const [banner, setBanner] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [data, setData] = useState<any>(null);

  // Filters
  const [dateFilter, setDateFilter] = useState('This Month');
  const [deptFilter, setDeptFilter] = useState('all');
  const [scorecardTab, setScorecardTab] = useState<'all' | 'org' | 'sales' | 'governance'>('all');
  const [reportPeriod, setReportPeriod] = useState<'Weekly' | 'Monthly' | 'Yearly' | 'Overall'>('Monthly');
  const [userSearch, setUserSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [viewMode, setViewMode] = useState<'table' | 'cards'>(() => (typeof window !== 'undefined' && window.innerWidth <= 600 ? 'cards' : 'table'));
  const [editingUser, setEditingUser] = useState<any>(null);
  const [viewingUser, setViewingUser] = useState<any>(null);
  const [confirmDeleteUser, setConfirmDeleteUser] = useState<any>(null);
  const [expandedMgrId, setExpandedMgrId] = useState<string | null>(null);
  const [expandedExecId, setExpandedExecId] = useState<string | null>(null);
  const [analysisManager, setAnalysisManager] = useState<any>(null);
  const [infoExec, setInfoExec] = useState<any>(null);
  const [infoPeriod, setInfoPeriod] = useState<'Weekly' | 'Monthly' | 'Yearly' | 'Overall'>('Monthly');
  const [approveModalUser, setApproveModalUser] = useState<any>(null);
  const [approveManagerName, setApproveManagerName] = useState('');

  // Modals / Forms
  const [showCreateUser, setShowCreateUser] = useState(false);
  const [showCreatePwd, setShowCreatePwd] = useState(false);
  const [expandedDirMgrId, setExpandedDirMgrId] = useState('');
  const [showMgrTeams, setShowMgrTeams] = useState(false);
  const [selectedExecRankId, setSelectedExecRankId] = useState('');
  const [selectedManagerTeam, setSelectedManagerTeam] = useState<any>(null);
  const [showCreateQuote, setShowCreateQuote] = useState(false);
  const [quoteForm, setQuoteForm] = useState({ customerName: '', customerEmail: '', productName: '', amount: '', discountPercent: '0', notes: '' });
  const [myProfileForm, setMyProfileForm] = useState({ name: '', mobile: '', designation: 'Business Admin' });
  const [pwdForm, setPwdForm] = useState({ currentPassword: '', newPassword: '', confirmPassword: '' });
  const [showPwdFields, setShowPwdFields] = useState({ current: false, next: false, confirm: false });
  const [myPrefs, setMyPrefs] = useState({ inApp: true, email: true, push: false, securityAlerts: true, language: 'English', dateFormat: 'DD MMM YYYY', timeFormat: '12-hour', theme: 'Light' });
  const [clientTab, setClientTab] = useState<'finalized' | 'leads' | 'all'>('finalized');
  const [clientSearch, setClientSearch] = useState('');
  const [selectedClientRecord, setSelectedClientRecord] = useState<any>(null);
  const [selectedLead, setSelectedLead] = useState<any>(null);
  const [admAiMsgs, setAdmAiMsgs] = useState<Array<{ id: string; role: 'user' | 'ai'; text: string; time: string }>>([
    { id: 'welcome', role: 'ai', text: 'Hello Business Admin! Main aapka Admin AI Support Assistant hoon. Aap mujhse company ke Managers, Sales Executives, Leads, Approvals, ya Departments ke baare mein pooch sakte hain.', time: 'Now' }
  ]);
  const [admAiInput, setAdmAiInput] = useState('');
  const [admAiBusy, setAdmAiBusy] = useState(false);
  const [admVoiceActive, setAdmVoiceActive] = useState(false);
  const askAdmAi = async (q: string) => {
    setAdmAiMsgs((p) => [...p, { id: String(Date.now()), role: 'user', text: q, time: new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }) }]);
    setAdmAiBusy(true);
    const ac = new AbortController();
    const timer = window.setTimeout(() => ac.abort(), 15000);
    try {
      const base = (import.meta as any).env?.VITE_API_URL || 'http://localhost:5000';
      const res = await fetch(`${base}/api/v1/crm/ai-chat`, {
        method: 'POST',
        signal: ac.signal,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: q, ticketTitle: 'Business Admin AI Support', enquiriesCount: leads.length })
      });
      const json = await res.json();
      const reply = json?.reply || json?.message || 'AI could not respond.';
      setAdmAiMsgs((p) => [...p, { id: String(Date.now() + 1), role: 'ai', text: reply, time: new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }) }]);
      return reply;
    } catch {
      setAdmAiMsgs((p) => [...p, { id: String(Date.now() + 1), role: 'ai', text: 'Connection timeout. Please try again.', time: new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }) }]);
      return '';
    } finally {
      window.clearTimeout(timer);
      setAdmAiBusy(false);
    }
  };
  const sendAdmAi = async (e: React.FormEvent) => {
    e.preventDefault();
    const q = admAiInput.trim();
    if (!q || admAiBusy) return;
    setAdmAiInput('');
    await askAdmAi(q);
  };
  const toggleAdmVoice = () => {
    const SR = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SR) return;
    if (admVoiceActive) { window.speechSynthesis?.cancel(); setAdmVoiceActive(false); return; }
    const rec = new SR();
    rec.lang = 'en-IN';
    rec.interimResults = true;
    setAdmVoiceActive(true);
    rec.onresult = async (ev: any) => {
      const res0 = ev.results?.[0];
      const spoken = res0?.[0]?.transcript || '';
      if (spoken) setAdmAiInput(spoken);
      if (!res0?.isFinal) return;
      setAdmVoiceActive(false);
      if (!spoken.trim()) return;
      setAdmAiInput('');
      const reply = await askAdmAi(spoken);
      if (reply && window.speechSynthesis) {
        const u = new SpeechSynthesisUtterance(String(reply).replace(/\*\*/g, ''));
        u.lang = 'en-IN';
        window.speechSynthesis.speak(u);
      }
    };
    rec.onerror = () => setAdmVoiceActive(false);
    rec.onend = () => setAdmVoiceActive(false);
    rec.start();
  };
  const [newUser, setNewUser] = useState({
    name: '',
    email: '',
    mobile: '',
    password: '',
    role: 'Sales Executive',
    designation: 'Senior Sales Executive',
    department: 'Enterprise Sales',
    branch: 'Head Office',
    monthlySalesTarget: 500000,
  });

  const [newOrgUnit, setNewOrgUnit] = useState({ type: 'department', name: '', code: '', headName: '' });
  const [targetModal, setTargetModal] = useState<{ managerId: string; managerName: string; target: number } | null>(null);

  const fetchDashboard = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`${apiBaseUrl}/business-admin/dashboard`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.success) {
        setBanner({ type: 'error', text: json.message || 'Failed to load Business Admin dashboard.' });
        return;
      }
      setData(json.data);
    } catch (err: any) {
      setBanner({ type: 'error', text: err.message || 'Network error loading Business Admin dashboard.' });
    } finally {
      setLoading(false);
    }
  }, [apiBaseUrl, token]);

  useEffect(() => {
    fetchDashboard();
  }, [fetchDashboard]);

  useEffect(() => {
    if (!banner) return;
    const t = window.setTimeout(() => setBanner(null), 4000);
    return () => window.clearTimeout(t);
  }, [banner]);

  const toggleGroup = (groupId: string) => {
    setExpandedGroups((prev) => ({ ...prev, [groupId]: !prev[groupId] }));
  };

  const selectNav = (groupId: string, itemId: string) => {
    setTabSwitching(true);
    setActiveGroup(groupId);
    setActiveItem(itemId);
    const nextUrl = itemId === 'dashboard-overview' ? '/businessadmin' : `/businessadmin/${itemId}`;
    if (window.location.pathname !== nextUrl) window.history.pushState(null, '', nextUrl);
    setExpandedGroups((prev) => ({ ...prev, [groupId]: true }));
    setMobileMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
    window.setTimeout(() => setTabSwitching(false), 180);
  };

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setBanner(null);
    try {
      const res = await fetch(`${apiBaseUrl}/business-admin/users`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify(newUser),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.success) {
        setBanner({ type: 'error', text: json.message || 'Unable to create user.' });
        return;
      }
      setBanner({ type: 'success', text: `User ${newUser.name} (${newUser.role}) created. Sending credentials email...` });
      fetch(`${apiBaseUrl}/business-admin/send-credentials-email`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ name: newUser.name, email: newUser.email, password: newUser.password, role: newUser.role, companyName: data?.tenant?.name, masterKey: data?.tenant?.masterKey }),
      }).then((r) => r.json()).then((d) => {
        if (d?.success) setBanner({ type: 'success', text: `${newUser.role} ${newUser.name} created & credentials emailed to ${newUser.email}.` });
        else setBanner({ type: 'error', text: d?.message || 'User created, but email failed to send.' });
      }).catch(() => {});
      setShowCreateUser(false);
      setNewUser({
        name: '',
        email: '',
        mobile: '',
        password: '',
        role: 'Sales Executive',
        designation: 'Senior Sales Executive',
        department: 'Enterprise Sales',
        branch: 'Head Office',
        monthlySalesTarget: 500000,
      });
      fetchDashboard();
    } catch (err: any) {
      setBanner({ type: 'error', text: err.message || 'Error creating user.' });
    } finally {
      setSaving(false);
    }
  };

  const handleUserStatus = async (userId: string, accountStatus: string, reportingManagerName?: string) => {
    setSaving(true);
    try {
      const body: Record<string, any> = { accountStatus };
      if (reportingManagerName) body.reportingManagerName = reportingManagerName;
      const res = await fetch(`${apiBaseUrl}/business-admin/users/${userId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify(body),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.success) {
        setBanner({ type: 'error', text: json.message || 'Failed to update user status.' });
        return;
      }
      setBanner({ type: 'success', text: `User status updated to ${accountStatus}.` });
      fetchDashboard();
    } catch (err: any) {
      setBanner({ type: 'error', text: err.message || 'Error updating user.' });
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteUser = async (userId: string) => {
    setSaving(true);
    try {
      const res = await fetch(`${apiBaseUrl}/business-admin/users/${userId}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.success) {
        setBanner({ type: 'error', text: json.message || 'Failed to delete user.' });
        return;
      }
      setBanner({ type: 'success', text: 'User deleted permanently.' });
      fetchDashboard();
    } catch (err: any) {
      setBanner({ type: 'error', text: err.message || 'Error deleting user.' });
    } finally {
      setSaving(false);
    }
  };

  const handleSaveEditUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingUser?._id) return;
    setSaving(true);
    try {
      const res = await fetch(`${apiBaseUrl}/business-admin/users/${editingUser._id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          name: editingUser.name,
          email: editingUser.email,
          mobile: editingUser.mobile,
          role: editingUser.role,
          department: editingUser.department,
          designation: editingUser.designation,
          reportingManagerName: editingUser.reportingManagerName,
          monthlySalesTarget: editingUser.monthlySalesTarget,
          accountStatus: editingUser.accountStatus,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.success) {
        setBanner({ type: 'error', text: json.message || 'Failed to update user.' });
        return;
      }
      setBanner({ type: 'success', text: `Updated ${editingUser.name} successfully.` });
      setEditingUser(null);
      fetchDashboard();
    } catch (err: any) {
      setBanner({ type: 'error', text: err.message || 'Error updating user.' });
    } finally {
      setSaving(false);
    }
  };

  const handleSaveManagerTarget = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!targetModal?.managerId) return;
    setSaving(true);
    try {
      const res = await fetch(`${apiBaseUrl}/business-admin/users/${targetModal.managerId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ monthlySalesTarget: Number(targetModal.target) || 500000 }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.success) {
        setBanner({ type: 'error', text: json.message || 'Failed to update manager target.' });
        return;
      }
      setBanner({ type: 'success', text: `Monthly target updated for ${targetModal.managerName} (₹${Number(targetModal.target).toLocaleString('en-IN')}).` });
      setTargetModal(null);
      fetchDashboard();
    } catch (err: any) {
      setBanner({ type: 'error', text: err.message || 'Error updating manager target.' });
    } finally {
      setSaving(false);
    }
  };

  const handleAssignLeadToManager = async (leadId: string, managerId: string) => {
    if (!managerId) return;
    setSaving(true);
    try {
      const res = await fetch(`${apiBaseUrl}/business-admin/leads/${leadId}/assign-manager`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ managerId }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.success) {
        setBanner({ type: 'error', text: json.message || 'Failed to assign lead to manager.' });
        return;
      }
      setBanner({ type: 'success', text: `Lead assigned to ${json.data?.assignedManagerName || 'Sales Manager'}.` });
      fetchDashboard();
    } catch (err: any) {
      setBanner({ type: 'error', text: err.message || 'Error assigning lead.' });
    } finally {
      setSaving(false);
    }
  };

  const handleAssignLeadToEmployee = async (leadId: string, managerId: string, employeeId: string) => {
    if (!managerId) {
      setBanner({ type: 'error', text: 'Assign this lead to a Manager before selecting a Sales Employee.' });
      return;
    }
    setSaving(true);
    try {
      const res = await fetch(`${apiBaseUrl}/business-admin/leads/${leadId}/assign-manager`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ managerId, employeeId: employeeId || null }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.success) {
        setBanner({ type: 'error', text: json.message || 'Failed to assign lead to Sales Employee.' });
        return;
      }
      setBanner({ type: 'success', text: employeeId ? `Lead assigned to ${json.data?.assignedToName || 'Sales Employee'}.` : 'Sales Employee assignment cleared.' });
      await fetchDashboard();
    } catch (err: any) {
      setBanner({ type: 'error', text: err.message || 'Error assigning lead to Sales Employee.' });
    } finally {
      setSaving(false);
    }
  };

  const handleAddOrgUnit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newOrgUnit.name.trim()) return;
    setSaving(true);
    try {
      const res = await fetch(`${apiBaseUrl}/business-admin/org-structure`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify(newOrgUnit),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.success) {
        setBanner({ type: 'error', text: json.message || 'Unable to add organization unit.' });
        return;
      }
      setBanner({ type: 'success', text: `${newOrgUnit.type} "${newOrgUnit.name}" added.` });
      setNewOrgUnit({ type: newOrgUnit.type, name: '', code: '', headName: '' });
      fetchDashboard();
    } catch (err: any) {
      setBanner({ type: 'error', text: err.message || 'Error adding organization unit.' });
    } finally {
      setSaving(false);
    }
  };

  const handleConfigUpdate = async (patch: Record<string, any>, message: string) => {
    setSaving(true);
    try {
      const res = await fetch(`${apiBaseUrl}/business-admin/config`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify(patch),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.success) {
        setBanner({ type: 'error', text: json.message || 'Failed to save configuration.' });
        return;
      }
      setBanner({ type: 'success', text: message });
      fetchDashboard();
    } catch (err: any) {
      setBanner({ type: 'error', text: err.message || 'Error saving configuration.' });
    } finally {
      setSaving(false);
    }
  };

  const exportCsv = (rows: any[], filename: string) => {
    if (!rows.length) {
      setBanner({ type: 'error', text: 'No records available to export.' });
      return;
    }
    const headers = Object.keys(rows[0]);
    const csv = [
      headers.join(','),
      ...rows.map((r) => headers.map((h) => `"${String(r[h] ?? '').replace(/"/g, '""')}"`).join(',')),
    ].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
    setBanner({ type: 'success', text: `Exported ${rows.length} records to ${filename}.` });
  };

  const filteredNavGroups = useMemo(() => {
    const q = sidebarSearch.trim().toLowerCase();
    if (!q) return NAV_GROUPS;
    return NAV_GROUPS.map((g) => ({
      ...g,
      items: g.items.filter(
        (i) => i.label.toLowerCase().includes(q) || g.label.toLowerCase().includes(q)
      ),
    })).filter((g) => g.items.length > 0);
  }, [sidebarSearch]);

  if (loading && !data) {
    return (
      <div style={{ minHeight: '100vh', display: 'flex', background: '#F1F5F9', padding: '24px', gap: '20px' }}>
        <style>{`@keyframes adminShimmer{0%{background-position:-600px 0}100%{background-position:600px 0}}.admin-shimmer{background:linear-gradient(90deg,#E2E8F0 25%,#F8FAFC 50%,#E2E8F0 75%);background-size:1200px 100%;animation:adminShimmer 1.4s infinite linear}`}</style>
        <div className="admin-shimmer" style={{ width: '270px', height: '92vh', borderRadius: '16px' }} />
        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <div className="admin-shimmer" style={{ height: '84px', borderRadius: '16px' }} />
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4,1fr)', gap: '14px' }}>
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="admin-shimmer" style={{ height: '110px', borderRadius: '14px' }} />
            ))}
          </div>
          <div className="admin-shimmer" style={{ height: '300px', borderRadius: '16px' }} />
        </div>
      </div>
    );
  }

  if (!data) {
    return (
      <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '12px', background: '#F8FAFC' }}>
        <div style={{ fontWeight: 900, fontSize: '16px', color: '#BE123C' }}>
          {banner?.text || 'Access denied or session expired.'}
        </div>
        <button
          type="button"
          onClick={onLogout}
          style={{ background: '#0F766E', color: '#FFF', border: 'none', padding: '10px 18px', borderRadius: '10px', fontWeight: 800, cursor: 'pointer' }}
        >
          Return to Login
        </button>
      </div>
    );
  }

  const { admin = {}, kpis = {}, users = [], customers = [], leads = [], deals = [], quotations = [], tickets = [], config = {} } = data;

  const filteredUsers = users.filter((u: any) => {
    if (activeItem === 'sales-managers' && u.role !== 'Sales Manager') return false;
    if (activeItem === 'sales-executives' && u.role !== 'Sales Executive') return false;
    if (activeItem === 'account-requests' && u.accountStatus !== 'Pending') return false;
    if (roleFilter !== 'all' && u.role !== roleFilter) return false;
    if (statusFilter !== 'all' && u.accountStatus !== statusFilter) return false;
    if (deptFilter !== 'all' && u.department !== deptFilter) return false;
    const q = userSearch.trim().toLowerCase();
    if (!q) return true;
    return `${u.name} ${u.email} ${u.mobile || ''} ${u.role} ${u.employeeId || ''}`.toLowerCase().includes(q);
  });

  const activeGroupObj = NAV_GROUPS.find((g) => g.id === activeGroup);
  const activeItemObj = activeGroupObj?.items.find((i) => i.id === activeItem);

  return (
    <div style={{ height: '100vh', overflow: 'hidden', display: 'flex', background: 'linear-gradient(135deg, #F8FAFC 0%, #EEF2FF 50%, #F0FDFA 100%)', color: '#0F172A', fontFamily: 'Inter, system-ui, sans-serif' }}>
      <style>{`
        @keyframes adminShimmer { 0% { background-position: -600px 0; } 100% { background-position: 600px 0; } }
        @keyframes adminFadeIn { from { opacity: 0; transform: translateY(8px); } to { opacity: 1; transform: translateY(0); } }
        @keyframes adminBarGrow { from { transform: scaleX(0); } to { transform: scaleX(1); } }
        .admin-shimmer { background: linear-gradient(90deg, #E2E8F0 25%, #F8FAFC 50%, #E2E8F0 75%); background-size: 1200px 100%; animation: adminShimmer 1.4s infinite linear; }
        .admin-fade-in { animation: adminFadeIn 0.25s ease-out both; }
        .admin-bar-grow { transform-origin: left; animation: adminBarGrow 0.65s cubic-bezier(0.22, 1, 0.36, 1) both; }
        .admin-card-hover { transition: transform 0.2s ease, box-shadow 0.2s ease; }
        .admin-card-hover:hover { transform: translateY(-3px); box-shadow: 0 12px 24px rgba(15, 23, 42, 0.08) !important; }
        .admin-mobile-menu-btn { display: none; }
        .admin-mobile-only { display: none; }
        @media (max-width: 900px) {
          .admin-sidebar { display: none !important; position: fixed !important; left: 0; top: 0; bottom: 0; z-index: 100 !important; }
          .admin-sidebar.open { display: flex !important; box-shadow: 0 0 40px rgba(15, 23, 42, 0.35) !important; }
          .admin-mobile-menu-btn { display: inline-flex !important; }
          .admin-main-shell { padding: 12px !important; }
          .admin-topbar { padding: 12px 14px !important; flex-wrap: wrap !important; gap: 10px !important; }
          main { padding: 12px !important; }
        }
        @media (max-width: 600px) {
          .admin-desktop-only { display: none !important; }
          .admin-mobile-only { display: grid !important; gap: 10px !important; }
          .admin-topbar { padding: 10px 12px !important; gap: 8px !important; }
          .admin-topbar button, .admin-topbar span { white-space: nowrap !important; }
          .admin-topbar > div:last-child { flex-wrap: nowrap !important; width: 100%; justify-content: space-between; }
          .admin-topbar > div:last-child > div:last-child { max-width: 120px !important; overflow: hidden !important; text-overflow: ellipsis !important; white-space: nowrap !important; }
          .admin-card-hover { padding: 12px !important; border-radius: 12px !important; }
          .admin-card-hover > div { flex-wrap: wrap !important; gap: 8px !important; }
          main [style*="grid-template-columns"] { grid-template-columns: 1fr !important; gap: 10px !important; }
          main [style*="minmax(140px"], main [style*="minmax(150px"], main [style*="minmax(160px"], main [style*="minmax(170px"], main [style*="minmax(180px"], main [style*="minmax(190px"], main [style*="minmax(200px"], main [style*="minmax(210px"], main [style*="minmax(220px"], main [style*="minmax(230px"] { grid-template-columns: repeat(2, minmax(0, 1fr)) !important; gap: 10px !important; }
          .admin-card-hover div[style*="display: flex"] { flex-wrap: wrap !important; gap: 6px !important; }
          .admin-card-hover > div > div[style*="justify-content: space-between"] { flex-direction: column !important; align-items: flex-start !important; }
          main { padding: 10px !important; }
          main * { max-width: 100%; box-sizing: border-box; }
          main svg { max-width: 100%; height: auto; }
          main button, main select, main input { font-size: 12px !important; padding: 7px 10px !important; height: auto !important; align-self: flex-start !important; }
          main h2, main h3 { font-size: 15px !important; }
          table { font-size: 11.5px !important; min-width: 680px !important; }
          main table th, main table td { padding: 7px 8px !important; }
          main table td:last-child { white-space: nowrap !important; flex-wrap: nowrap !important; }
        }
      `}</style>
      {/* Clean Light Enterprise Sidebar */}
      <aside
        className={`admin-sidebar${mobileMenuOpen ? ' open' : ''}`}
        style={{
          width: '272px',
          flexShrink: 0,
          background: 'linear-gradient(180deg, #FFFFFF 0%, #F0FDFA 100%)',
          color: '#0F172A',
          display: mobileMenuOpen ? 'flex' : 'flex',
          flexDirection: 'column',
          position: 'sticky',
          top: 0,
          height: '100vh',
          borderRight: '1px solid #CCFBF1',
          boxShadow: '4px 0 20px rgba(15, 118, 110, 0.05)',
          zIndex: 40,
        }}
      >
        <div style={{ padding: '18px 16px', borderBottom: '1px solid #E2E8F0', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <div style={{ width: '38px', height: '38px', borderRadius: '11px', background: 'linear-gradient(135deg, #0F766E 0%, #0D9488 100%)', display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: '0 4px 10px rgba(13, 148, 136, 0.28)' }}>
              <ShieldCheck size={20} color="#FFF" />
            </div>
            <div>
              <div style={{ fontWeight: 900, fontSize: '14.5px', color: '#0F172A' }}>Business Admin</div>
              <div style={{ fontSize: '11px', fontWeight: 700, color: '#0F766E' }}>Enterprise Control</div>
            </div>
          </div>
          {mobileMenuOpen && (
            <button type="button" onClick={() => setMobileMenuOpen(false)} style={{ background: '#F1F5F9', border: 'none', color: '#0F172A', borderRadius: '8px', padding: '4px', cursor: 'pointer' }}>
              <X size={18} />
            </button>
          )}
        </div>

        <div style={{ padding: '10px 12px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', background: '#FFFFFF', border: '1px solid #CBD5E1', borderRadius: '10px', padding: '7px 10px' }}>
            <Search size={14} color="#64748B" />
            <input
              value={sidebarSearch}
              onChange={(e) => setSidebarSearch(e.target.value)}
              placeholder="Search admin modules..."
              style={{ background: 'transparent', border: 'none', outline: 'none', color: '#0F172A', fontSize: '12px', width: '100%', fontWeight: 600 }}
            />
          </div>
        </div>

        <nav style={{ flex: 1, overflowY: 'auto', padding: '4px 10px 16px' }}>
          {filteredNavGroups.map((group) => {
            const isExpanded = !!expandedGroups[group.id] || sidebarSearch.trim().length > 0;
            const isGroupActive = activeGroup === group.id;
            return (
              <div key={group.id} style={{ marginBottom: '4px' }}>
                <button
                  type="button"
                  onClick={() => toggleGroup(group.id)}
                  style={{
                    width: '100%',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: '8px 10px',
                    borderRadius: '9px',
                    border: 'none',
                    background: isGroupActive ? '#CCFBF1' : 'transparent',
                    color: isGroupActive ? '#0F766E' : '#334155',
                    fontWeight: 800,
                    fontSize: '12.5px',
                    cursor: 'pointer',
                    textAlign: 'left',
                  }}
                >
                  <span style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    {group.icon}
                    {group.label}
                  </span>
                  {isExpanded ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
                </button>
                {isExpanded && (
                  <div style={{ paddingLeft: '22px', marginTop: '3px', display: 'flex', flexDirection: 'column', gap: '2px' }}>
                    {group.items.map((item) => {
                      const isActive = activeItem === item.id;
            return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => selectNav(group.id, item.id)}
                          style={{
                            textAlign: 'left',
                            padding: '6px 10px',
                            borderRadius: '8px',
                            border: 'none',
                            background: isActive ? 'linear-gradient(135deg, #0F766E 0%, #0D9488 100%)' : 'transparent',
                            color: isActive ? '#FFFFFF' : '#475569',
                            fontWeight: isActive ? 700 : 600,
                            fontSize: '12px',
                            cursor: 'pointer',
                            boxShadow: isActive ? '0 3px 8px rgba(13, 148, 136, 0.25)' : 'none',
                          }}
                        >
                          {item.label}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </nav>

        <div style={{ padding: '12px', borderTop: '1px solid #E2E8F0' }}>
          <button
            type="button"
            onClick={onLogout}
            style={{
              width: '100%',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '8px',
              padding: '9px',
              borderRadius: '9px',
              border: '1px solid #FECDD3',
              background: '#FFF1F2',
              color: '#BE123C',
              fontWeight: 800,
              fontSize: '12.5px',
              cursor: 'pointer',
            }}
          >
            <LogOut size={15} /> Sign Out
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', minWidth: 0, height: '100vh', overflowY: 'auto' }}>
        {/* Top Bar */}
        <header
          className="admin-topbar"
          style={{
            background: 'linear-gradient(135deg, #042F2E 0%, #0F766E 55%, #0D9488 100%)',
            borderBottom: '2px solid #D4AF37',
            padding: '14px 24px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            position: 'sticky',
            top: 0,
            zIndex: 20,
            boxShadow: '0 4px 20px rgba(4, 47, 46, 0.18)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <button
              type="button"
              className="admin-mobile-menu-btn"
              onClick={() => setMobileMenuOpen((v) => !v)}
              style={{ background: 'rgba(255,255,255,0.14)', color: '#FFF', border: 'none', padding: '8px', borderRadius: '8px', cursor: 'pointer', alignItems: 'center', justifyContent: 'center' }}
            >
              <Menu size={18} />
            </button>
            <div>
              <div style={{ fontSize: '11px', fontWeight: 800, color: '#99F6E4', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
                {activeGroupObj?.label}
              </div>
              <h1 style={{ margin: 0, fontSize: '20px', fontWeight: 900, color: '#FFFFFF' }}>
                {activeItemObj?.label || 'Business Admin Overview'}
              </h1>
              <div
                title={`${data?.tenant?.name || 'Company'} | Company ID: ${data?.tenant?.companyId || admin.tenantId || 'N/A'} | ${admin.role || 'Business Admin'}`}
                style={{ marginTop: '3px', fontSize: '10.5px', fontWeight: 700, color: '#CCFBF1', maxWidth: 'min(60vw, 620px)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}
              >
                {data?.tenant?.name || 'Company'} | Company ID: {data?.tenant?.companyId || admin.tenantId || 'N/A'} | {admin.role || 'Business Admin'}
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <button
              type="button"
              onClick={fetchDashboard}
              disabled={loading}
              style={{ display: 'none' }}
              style={{ display: 'flex', alignItems: 'center', gap: '6px', background: 'rgba(255,255,255,0.14)', color: '#FFFFFF', border: '1px solid rgba(255,255,255,0.28)', padding: '8px 12px', borderRadius: '9px', fontWeight: 700, fontSize: '12px', cursor: 'pointer' }}
            >
              <RefreshCw size={14} /> Sync
            </button>
            <button
              type="button"
              onClick={() => setShowCreateUser(true)}
              style={{ display: 'flex', alignItems: 'center', gap: '6px', background: 'linear-gradient(135deg, #F59E0B 0%, #D97706 100%)', color: '#FFFFFF', border: 'none', padding: '8px 14px', borderRadius: '9px', fontWeight: 800, fontSize: '12.5px', cursor: 'pointer', boxShadow: '0 4px 12px rgba(217, 119, 6, 0.35)' }}
            >
              <UserPlus size={14} /> Add Team
            </button>
            <div style={{ padding: '6px 12px', borderRadius: '10px', background: 'rgba(255,255,255,0.16)', border: '1px solid rgba(253, 230, 138, 0.45)', fontSize: '12px', fontWeight: 800, color: '#FDE68A' }}>
              {admin.name || 'Business Admin'} {data?.tenant?.name ? `• ${data.tenant.name}` : ''}
            </div>
          </div>
        </header>

        <main className={tabSwitching ? 'admin-shimmer' : 'admin-fade-in'} style={{ padding: '22px 24px', flex: 1 }}>
          {banner && (
            <div
              style={{
                marginBottom: '16px',
                padding: '12px 16px',
                borderRadius: '10px',
                background: banner.type === 'success' ? '#ECFDF5' : '#FFF1F2',
                border: `1px solid ${banner.type === 'success' ? '#6EE7B7' : '#FECDD3'}`,
                color: banner.type === 'success' ? '#065F46' : '#BE123C',
                fontWeight: 700,
                fontSize: '13px',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
              }}
            >
              <span>{banner.text}</span>
              <button type="button" onClick={() => setBanner(null)} style={{ background: 'transparent', border: 'none', cursor: 'pointer', fontWeight: 900 }}>✕</button>
            </div>
          )}
              {/* 1A. DASHBOARD OVERVIEW */}
          {activeGroup === 'dashboard' && activeItem === 'overview' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              {/* Executive Hero Banner */}
              <div
                className="admin-card-hover"
                style={{
                  background: 'linear-gradient(135deg, #042F2E 0%, #0F766E 55%, #0D9488 100%)',
                  borderRadius: '16px',
                  padding: '22px 24px',
                  color: '#FFFFFF',
                  display: 'flex',
                  flexWrap: 'wrap',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: '16px',
                  boxShadow: '0 10px 26px rgba(4, 47, 46, 0.22)',
                }}
              >
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                    <h2 style={{ margin: 0, fontSize: '22px', fontWeight: 900 }}>Welcome back, {admin.name || 'Business Admin'}</h2>
                    <span style={{ padding: '3px 10px', borderRadius: '99px', background: 'rgba(253, 230, 138, 0.2)', border: '1px solid rgba(253, 230, 138, 0.5)', color: '#FDE68A', fontSize: '11px', fontWeight: 800 }}>
                      ● Business Admin • Live
                    </span>
                  </div>
                  <div style={{ fontSize: '12.5px', color: '#CCFBF1', marginTop: '4px' }}>
                    Organization Command Center • {users.length} Users • {customers.length} Customers • {leads.length} Leads
                  </div>
                  <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', marginTop: '14px' }}>
                    <button
                      type="button"
                      onClick={() => {
                        const firstMgr = users.find((u: any) => u.role === 'Sales Manager');
                        setTargetModal({
                          managerId: firstMgr?._id || '',
                          managerName: firstMgr?.name || 'Sales Manager',
                          target: firstMgr?.monthlySalesTarget || 2500000,
                        });
                      }}
                      style={{ padding: '8px 14px', borderRadius: '9px', border: 'none', background: 'linear-gradient(135deg, #F59E0B, #D97706)', color: '#FFF', fontWeight: 800, fontSize: '12.5px', cursor: 'pointer' }}
                    >
                      Set Manager Target
                    </button>
                    <button type="button" onClick={() => selectNav('dashboard', 'action-center')} style={{ padding: '8px 14px', borderRadius: '9px', border: '1px solid rgba(255,255,255,0.35)', background: 'rgba(255,255,255,0.14)', color: '#FFF', fontWeight: 800, fontSize: '12.5px', cursor: 'pointer' }}>
                      Pending Approvals ({users.filter((u: any) => u.accountStatus === 'Pending').length})
                    </button>
                    <button type="button" onClick={() => selectNav('users', 'all-users')} style={{ padding: '8px 14px', borderRadius: '9px', border: '1px solid rgba(255,255,255,0.25)', background: 'rgba(255,255,255,0.08)', color: '#FFF', fontWeight: 700, fontSize: '12.5px', cursor: 'pointer' }}>
                      Manage Users ({users.length})
                    </button>
                  </div>
                </div>

                <div style={{ background: 'rgba(255,255,255,0.12)', border: '1px solid rgba(255,255,255,0.2)', borderRadius: '14px', padding: '14px 18px', minWidth: '210px' }}>
                  <div style={{ fontSize: '11px', fontWeight: 800, color: '#99F6E4', textTransform: 'uppercase' }}>Company Won Revenue</div>
                  <div style={{ fontSize: '22px', fontWeight: 900, color: '#FFFFFF', marginTop: '4px' }}>
                    ₹{Number(kpis.wonRevenue || 0).toLocaleString('en-IN')}
                  </div>
                  <div style={{ fontSize: '11.5px', color: '#FDE68A', fontWeight: 700, marginTop: '2px' }}>
                    Pipeline: ₹{Number(kpis.pipelineValue || 0).toLocaleString('en-IN')}
                  </div>
                </div>
              </div>

              {/* Live Organization Pulse */}
              <div style={{ background: '#FFF', padding: '10px 16px', borderRadius: '12px', border: '1px solid #E2E8F0', display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: '10px' }}>
                <span style={{ fontSize: '12px', fontWeight: 900, color: '#0F766E' }}>⚡ LIVE ORGANIZATION PULSE</span>
                <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                  <span style={{ padding: '4px 10px', borderRadius: '99px', background: '#FFFBEB', color: '#B45309', fontSize: '11.5px', fontWeight: 800 }}>{users.filter((u: any) => u.accountStatus === 'Pending').length} Pending Approvals</span>
                  <span style={{ padding: '4px 10px', borderRadius: '99px', background: '#FFF1F2', color: '#BE123C', fontSize: '11.5px', fontWeight: 800 }}>{tickets.length} Open Tickets</span>
                  <span style={{ padding: '4px 10px', borderRadius: '99px', background: '#EFF6FF', color: '#1D4ED8', fontSize: '11.5px', fontWeight: 800 }}>{leads.filter((l: any) => !l.assignedTo).length} Unassigned Leads</span>
                  <span style={{ padding: '4px 10px', borderRadius: '99px', background: '#ECFDF5', color: '#047857', fontSize: '11.5px', fontWeight: 800 }}>{deals.length} Active Deals</span>
                </div>
              </div>

              {/* 4-Card Sparkline KPI Row */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '14px' }}>
                {[
                  { label: 'COMPANY PIPELINE', value: `₹${Number(kpis.pipelineValue || 0).toLocaleString('en-IN')}`, sub: `${leads.length} Leads • ${deals.length} Deals`, pill: 'Live Pipeline', accent: '#2563EB', bg: '#EFF6FF', path: 'M2 18 L18 14 L34 15 L50 8 L66 10 L82 3' },
                  { label: 'TOTAL WON REVENUE', value: `₹${Number(kpis.wonRevenue || 0).toLocaleString('en-IN')}`, sub: `${kpis.wonDeals ?? 0} Won Deals`, pill: 'Verified', accent: '#059669', bg: '#ECFDF5', path: 'M2 19 L20 15 L38 12 L56 7 L82 2' },
                  { label: 'QUOTATION PORTFOLIO', value: `${quotations.length} Quotes`, sub: `${kpis.pendingQuotations ?? 0} Pending Approval`, pill: `${quotations.length} Quotes`, accent: '#D97706', bg: '#FFFBEB', path: 'M2 16 L22 15 L42 12 L62 6 L82 2' },
                  { label: 'WORKFORCE & CUSTOMERS', value: `${users.length} / ${customers.length}`, sub: `${users.filter((u: any) => u.role === 'Sales Manager').length} Mgrs • ${users.filter((u: any) => u.role === 'Sales Executive').length} Execs`, pill: 'Active Org', accent: '#E11D48', bg: '#FFF1F2', path: 'M2 10 L20 13 L38 11 L56 15 L70 10 L82 6' },
                ].map((c) => (
                  <div key={c.label} className="admin-card-hover" style={{ background: c.bg, padding: '16px', borderRadius: '14px', border: `1px solid ${c.accent}33`, borderTop: `4px solid ${c.accent}`, display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: '10px' }}>
                    <div style={{ fontSize: '11px', fontWeight: 800, color: '#475569' }}>{c.label}</div>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
                      <div style={{ fontSize: '23px', fontWeight: 900, color: c.accent }}>{c.value}</div>
                      <svg width="84" height="22" viewBox="0 0 84 22" fill="none">
                        <path d={c.path} stroke={c.accent} strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
                      </svg>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
                      <span style={{ fontSize: '12px', fontWeight: 700, color: '#334155' }}>{c.sub}</span>
                      <span style={{ padding: '2px 9px', borderRadius: '99px', border: `1px solid ${c.accent}55`, background: '#FFFFFF', color: c.accent, fontSize: '11px', fontWeight: 800 }}>
                        {c.pill}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
              {/* Filters + Quick Actions */}
              <div style={{ background: '#FFF', padding: '14px 18px', borderRadius: '14px', border: '1px solid #E2E8F0', display: 'flex', flexWrap: 'wrap', gap: '10px', alignItems: 'center', justifyContent: 'space-between' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                  <Filter size={15} color="#0F766E" />
                  <select value={dateFilter} onChange={(e) => setDateFilter(e.target.value)} style={{ padding: '6px 10px', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '12px', fontWeight: 700 }}>
                    {['Today', 'Yesterday', 'Last 7 Days', 'Last 30 Days', 'This Month', 'Last Month', 'This Quarter', 'This Year'].map((d) => (
                      <option key={d} value={d}>{d}</option>
                    ))}
                  </select>
                  <select value={deptFilter} onChange={(e) => setDeptFilter(e.target.value)} style={{ padding: '6px 10px', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '12px', fontWeight: 700 }}>
                    <option value="all">All Departments</option>
                    {(config.departments || []).map((d: any) => (
                      <option key={d.name} value={d.name}>{d.name}</option>
                    ))}
                  </select>
                </div>
                <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                  <button type="button" onClick={() => setShowCreateUser(true)} style={{ padding: '6px 12px', borderRadius: '8px', border: '1px solid #0D9488', background: '#F0FDFA', color: '#0F766E', fontWeight: 700, fontSize: '12px', cursor: 'pointer' }}>+ Add Employee</button>
                  <button type="button" onClick={() => selectNav('users', 'departments')} style={{ padding: '6px 12px', borderRadius: '8px', border: '1px solid #CBD5E1', background: '#F8FAFC', fontWeight: 700, fontSize: '12px', cursor: 'pointer' }}>Create Department</button>
                  <button type="button" onClick={() => selectNav('users', 'role-management')} style={{ padding: '6px 12px', borderRadius: '8px', border: '1px solid #CBD5E1', background: '#F8FAFC', fontWeight: 700, fontSize: '12px', cursor: 'pointer' }}>Manage Permissions</button>
                  <button type="button" onClick={() => exportCsv(users, 'crm-users.csv')} style={{ padding: '6px 12px', borderRadius: '8px', border: '1px solid #CBD5E1', background: '#F8FAFC', fontWeight: 700, fontSize: '12px', cursor: 'pointer' }}>Export Users</button>
                </div>
              </div>

              {/* Live 20-Metric Business Admin Scorecard */}
              <div style={{ background: '#FFF', padding: '18px 20px', borderRadius: '16px', border: '1px solid #E2E8F0', boxShadow: '0 4px 16px rgba(15,23,42,0.04)' }}>
                <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: '12px', marginBottom: '16px' }}>
                  <div>
                    <div style={{ fontSize: '16px', fontWeight: 900, color: '#0F172A' }}>Live 20-Metric Business Admin Scorecard</div>
                    <div style={{ fontSize: '12px', color: '#64748B', marginTop: '2px' }}>Click any metric card to jump directly to its live management module</div>
                  </div>
                  <div style={{ display: 'flex', gap: '4px', background: '#F1F5F9', padding: '4px', borderRadius: '10px', flexWrap: 'wrap' }}>
                    {[
                      { id: 'all' as const, label: 'All 20 KPIs' },
                      { id: 'org' as const, label: 'Users & Org' },
                      { id: 'sales' as const, label: 'Sales & Leads' },
                      { id: 'governance' as const, label: 'Governance & Health' },
                    ].map((t) => (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => setScorecardTab(t.id)}
                        style={{
                          padding: '6px 12px',
                          borderRadius: '8px',
                          border: 'none',
                          background: scorecardTab === t.id ? '#FFFFFF' : 'transparent',
                          color: scorecardTab === t.id ? '#0F766E' : '#475569',
                          fontWeight: 800,
                          fontSize: '12px',
                          cursor: 'pointer',
                          boxShadow: scorecardTab === t.id ? '0 1px 4px rgba(15,23,42,0.08)' : 'none',
                        }}
                      >
                        {t.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(205px, 1fr))', gap: '12px' }}>
                  {[
                    { cat: 'org', label: 'TOTAL REGISTERED USERS', value: kpis.totalUsers ?? users.length, accent: '#0D9488', bg: '#F0FDFA', nav: ['users', 'all-users'] },
                    { cat: 'org', label: 'ACTIVE USERS', value: kpis.activeUsers ?? users.filter((u: any) => u.accountStatus !== 'Suspended' && u.accountStatus !== 'Inactive').length, accent: '#059669', bg: '#ECFDF5', nav: ['users', 'all-users'] },
                    { cat: 'org', label: 'PENDING APPROVALS', value: kpis.pendingUsers ?? users.filter((u: any) => u.accountStatus === 'Pending').length, accent: '#D97706', bg: '#FFFBEB', nav: ['users', 'account-requests'] },
                    { cat: 'org', label: 'SALES MANAGERS', value: kpis.salesManagers ?? users.filter((u: any) => u.role === 'Sales Manager').length, accent: '#2563EB', bg: '#EFF6FF', nav: ['users', 'all-users'] },
                    { cat: 'org', label: 'SALES EXECUTIVES', value: kpis.salesExecutives ?? users.filter((u: any) => u.role === 'Sales Executive').length, accent: '#7C3AED', bg: '#F5F3FF', nav: ['users', 'all-users'] },
                    { cat: 'org', label: 'TOTAL CUSTOMERS', value: kpis.totalCustomers ?? customers.length, accent: '#0284C7', bg: '#F0F9FF',  },
                    { cat: 'org', label: 'DEPARTMENTS', value: (config.departments || []).length, accent: '#4F46E5', bg: '#EEF2FF', nav: ['users', 'departments'] },
                    { cat: 'org', label: 'ACTIVE TEAMS', value: (config.teams || []).length, accent: '#0F766E', bg: '#F0FDFA', nav: ['users', 'departments'] },
                    { cat: 'sales', label: 'TOTAL LEADS', value: kpis.totalLeads ?? leads.length, accent: '#EA580C', bg: '#FFF7ED', nav: ['sales-admin', 'lead-management'] },
                    { cat: 'sales', label: 'UNASSIGNED LEADS', value: kpis.unassignedLeads ?? leads.filter((l: any) => !l.assignedTo).length, accent: '#E11D48', bg: '#FFF1F2', nav: ['sales-admin', 'lead-management'] },
                    { cat: 'sales', label: 'QUALIFIED LEADS', value: leads.filter((l: any) => l.status === 'Qualified').length, accent: '#7C3AED', bg: '#F5F3FF', nav: ['sales-admin', 'lead-management'] },
                    { cat: 'sales', label: 'ACTIVE DEALS', value: kpis.totalDeals ?? deals.length, accent: '#2563EB', bg: '#EFF6FF', nav: ['sales-admin', 'pipeline-config'] },
                    { cat: 'sales', label: 'WON DEALS', value: kpis.wonDeals ?? deals.filter((d: any) => d.stage === 'Won').length, accent: '#059669', bg: '#ECFDF5', nav: ['sales-admin', 'pipeline-config'] },
                    { cat: 'sales', label: 'PIPELINE VALUE', value: `₹${Number(kpis.pipelineValue || 0).toLocaleString('en-IN')}`, accent: '#0D9488', bg: '#F0FDFA', nav: ['sales-admin', 'pipeline-config'] },
                    { cat: 'sales', label: 'WON REVENUE', value: `₹${Number(kpis.wonRevenue || 0).toLocaleString('en-IN')}`, accent: '#16A34A', bg: '#F0FDF4', nav: ['sales-admin', 'pipeline-config'] },
                    { cat: 'sales', label: 'TOTAL QUOTATIONS', value: quotations.length, accent: '#D97706', bg: '#FFFBEB', nav: ['sales-admin', 'products-services'] },
                    { cat: 'governance', label: 'PENDING QUOTES', value: kpis.pendingQuotations ?? quotations.filter((q: any) => q.status === 'Pending Approval').length, accent: '#EA580C', bg: '#FFF7ED', nav: ['portals', 'pending-approvals'] },
                    { cat: 'governance', label: 'OPEN SUPPORT TICKETS', value: kpis.openTickets ?? tickets.length, accent: '#E11D48', bg: '#FFF1F2', nav: ['configuration', 'my-profile'] },
                    { cat: 'governance', label: 'AUDIT LOG EVENTS', value: (config.auditLogs || []).length, accent: '#475569', bg: '#F8FAFC', nav: ['security', 'audit-logs'] },
                    { cat: 'governance', label: 'SYSTEM HEALTH', value: '99.9%', accent: '#059669', bg: '#ECFDF5', nav: ['security', 'audit-logs'] },
                  ]
                    .filter((c) => scorecardTab === 'all' || c.cat === scorecardTab)
                    .map((card) => (
                      <button
                        key={card.label}
                        type="button"
                        onClick={() => card.nav && selectNav(card.nav[0], card.nav[1])}
                        className="admin-card-hover"
                        style={{
                          textAlign: 'left',
                          background: card.bg,
                          padding: '13px 14px',
                          borderRadius: '12px',
                          border: `1px solid ${card.accent}33`,
                          borderLeft: `4px solid ${card.accent}`,
                          cursor: 'pointer',
                        }}
                      >
                        <div style={{ fontSize: '10.5px', fontWeight: 800, color: '#475569', letterSpacing: '0.02em' }}>{card.label}</div>
                        <div style={{ fontSize: '21px', fontWeight: 900, color: card.accent, marginTop: '6px' }}>{card.value}</div>
                      </button>
                    ))}
                </div>
              </div>

              {/* Visual Charts Grid */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '16px' }}>
                <div className="admin-card-hover" style={{ background: '#FFF', padding: '18px', borderRadius: '14px', border: '1px solid #E2E8F0' }}>
                  <div style={{ fontWeight: 900, fontSize: '15px', marginBottom: '12px', display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <BarChart3 size={17} color="#0F766E" /> Organization Activity Breakdown ({dateFilter})
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '10px' }}>
                    {[
                      { name: 'Users', count: users.length, max: Math.max(users.length, 10), grad: 'linear-gradient(90deg, #0D9488, #2DD4BF)' },
                      { name: 'Customers', count: customers.length, max: Math.max(customers.length, 10), grad: 'linear-gradient(90deg, #2563EB, #60A5FA)' },
                      { name: 'Leads', count: leads.length, max: Math.max(leads.length, 10), grad: 'linear-gradient(90deg, #D97706, #FBBF24)' },
                      { name: 'Deals', count: deals.length, max: Math.max(deals.length, 10), grad: 'linear-gradient(90deg, #7C3AED, #A78BFA)' },
                      { name: 'Quotations', count: quotations.length, max: Math.max(quotations.length, 10), grad: 'linear-gradient(90deg, #059669, #34D399)' },
                      { name: 'Tickets', count: tickets.length, max: Math.max(tickets.length, 10), grad: 'linear-gradient(90deg, #E11D48, #FB7185)' },
                    ].map((bar) => (
                      <div key={bar.name} style={{ background: '#F8FAFC', padding: '10px 12px', borderRadius: '10px', border: '1px solid #F1F5F9' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px', fontWeight: 800, marginBottom: '6px' }}>
                          <span>{bar.name}</span>
                          <span>{bar.count}</span>
                        </div>
                        <div style={{ height: '8px', background: '#E2E8F0', borderRadius: '99px', overflow: 'hidden' }}>
                          <div style={{ width: `${Math.min(100, (bar.count / bar.max) * 100)}%`, height: '100%', background: bar.grad, borderRadius: '99px', transition: 'width 0.4s ease' }} />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Role & Pipeline Donut */}
                <div className="admin-card-hover" style={{ background: '#FFF', padding: '18px', borderRadius: '14px', border: '1px solid #E2E8F0', display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
                  <div style={{ fontWeight: 900, fontSize: '15px', marginBottom: '12px', display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <TrendingUp size={17} color="#7C3AED" /> Workforce & Pipeline Mix
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '20px', flexWrap: 'wrap' }}>
                    <svg width="120" height="120" viewBox="0 0 36 36">
                      <circle cx="18" cy="18" r="15.915" fill="transparent" stroke="#E2E8F0" strokeWidth="3.5" />
                      <circle cx="18" cy="18" r="15.915" fill="transparent" stroke="#0D9488" strokeWidth="3.5" strokeDasharray="40 60" strokeDashoffset="25" />
                      <circle cx="18" cy="18" r="15.915" fill="transparent" stroke="#6366F1" strokeWidth="3.5" strokeDasharray="35 65" strokeDashoffset="85" />
                      <circle cx="18" cy="18" r="15.915" fill="transparent" stroke="#F59E0B" strokeWidth="3.5" strokeDasharray="25 75" strokeDashoffset="50" />
                    </svg>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', fontSize: '12.5px', fontWeight: 700 }}>
                      <div><span style={{ display: 'inline-block', width: '10px', height: '10px', borderRadius: '50%', background: '#0D9488', marginRight: '8px' }} />Active Users: {users.length}</div>
                      <div><span style={{ display: 'inline-block', width: '10px', height: '10px', borderRadius: '50%', background: '#6366F1', marginRight: '8px' }} />Customers: {customers.length}</div>
                      <div><span style={{ display: 'inline-block', width: '10px', height: '10px', borderRadius: '50%', background: '#F59E0B', marginRight: '8px' }} />Leads & Deals: {leads.length + deals.length}</div>
                    </div>
                  </div>
                </div>
              </div>
              {/* Interactive Manager -> Executive -> Client/Lead/Deal/Quote Drill-Down */}
              <div className="admin-card-hover" style={{ background: '#FFF', padding: '18px', borderRadius: '14px', border: '1px solid #E2E8F0', borderTop: '4px solid #7C3AED' }}>
                <h3 style={{ margin: '0 0 12px', fontSize: '15px', fontWeight: 900, color: '#0F172A' }}>
                  Interactive Manager → Sales Executive → Client & Deal Drill-Down
                </h3>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                  {users.filter((u: any) => u.role === 'Sales Manager').map((mgr: any) => {
                    const mgrExecs = users.filter((e: any) => e.role === 'Sales Executive' && (e.reportingManagerName === mgr.name || e.department === mgr.department));
                    const isMgrOpen = expandedMgrId === mgr._id;
                    return (
                      <div key={mgr._id} style={{ border: '1px solid #E2E8F0', borderRadius: '12px', overflow: 'hidden' }}>
                        <button
                          type="button"
                          onClick={() => setExpandedMgrId(isMgrOpen ? null : mgr._id)}
                          style={{ width: '100%', padding: '12px 14px', background: isMgrOpen ? '#EEF2FF' : '#F8FAFC', border: 'none', display: 'flex', justifyContent: 'space-between', alignItems: 'center', cursor: 'pointer', textAlign: 'left' }}
                        >
                          <div>
                            <strong style={{ fontSize: '14px', color: '#1E3A8A' }}>{mgr.name}</strong>
                            <span style={{ fontSize: '12px', color: '#64748B', marginLeft: '8px' }}>{mgr.department || 'Sales'}</span>
                          </div>
                          <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                            <span
                              onClick={(e) => {
                                e.stopPropagation();
                                setAnalysisManager(mgr);
                              }}
                              style={{ padding: '4px 10px', borderRadius: '99px', background: '#0F766E', color: '#FFF', fontSize: '11px', fontWeight: 800, cursor: 'pointer' }}
                            >
                              Analysis & Graph
                            </span>
                            <span style={{ padding: '3px 10px', borderRadius: '99px', background: '#4F46E5', color: '#FFF', fontSize: '11.5px', fontWeight: 800 }}>
                              {mgrExecs.length} Executives {isMgrOpen ? '▲' : '▼'}
                            </span>
                          </div>
                        </button>
                        {isMgrOpen && (
                          <div style={{ padding: '12px 14px', display: 'flex', flexDirection: 'column', gap: '8px', background: '#FFF' }}>
                            {mgrExecs.map((ex: any) => {
                              const exLeads = leads.filter((l: any) => String(l.assignedTo) === String(ex._id) || l.assignedToName === ex.name);
                              const exDeals = deals.filter((d: any) => String(d.ownerId) === String(ex._id) || d.ownerName === ex.name);
                              const exQuotes = quotations.filter((q: any) => String(q.createdBy) === String(ex._id) || q.salesExecutiveName === ex.name);
                              const exRevenue = exDeals.filter((d: any) => d.stage === 'Won').reduce((sum: number, d: any) => sum + (Number(d.value) || 0), 0);
                              const exCalls = (data.callLogs || []).filter((c: any) => String(c.employeeId) === String(ex._id) || c.employeeName === ex.name).length;
                              const isExOpen = expandedExecId === ex._id;
                              return (
                                <div key={ex._id} style={{ border: '1px solid #E2E8F0', borderRadius: '10px', overflow: 'hidden' }}>
                                  <button
                                    type="button"
                                    onClick={() => setExpandedExecId(isExOpen ? null : ex._id)}
                                    style={{ width: '100%', padding: '10px 12px', background: isExOpen ? '#F0FDFA' : '#F8FAFC', border: 'none', display: 'flex', justifyContent: 'space-between', alignItems: 'center', cursor: 'pointer', textAlign: 'left', flexWrap: 'wrap', gap: '8px' }}
                                  >
                                    <div>
                                      <strong style={{ fontSize: '13px', color: '#0F172A' }}>{ex.name}</strong>
                                      <span style={{ fontSize: '11.5px', color: '#64748B', marginLeft: '8px' }}>{ex.email}</span>
                                    </div>
                                    <div style={{ display: 'flex', gap: '6px', fontSize: '11px', fontWeight: 800, flexWrap: 'wrap' }}>
                                      <span style={{ padding: '2px 8px', borderRadius: '99px', background: '#FFFBEB', color: '#B45309' }}>{exLeads.length} Leads</span>
                                      <span style={{ padding: '2px 8px', borderRadius: '99px', background: '#ECFDF5', color: '#047857' }}>{exDeals.length} Deals</span>
                                      <span style={{ padding: '2px 8px', borderRadius: '99px', background: '#EFF6FF', color: '#1D4ED8' }}>{exQuotes.length} Quotes</span>
                                      <span style={{ padding: '2px 8px', borderRadius: '99px', background: '#F5F3FF', color: '#6D28D9' }}>₹{exRevenue.toLocaleString('en-IN')} Rev</span>
                                      <span
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          setInfoExec(ex);
                                        }}
                                        style={{ padding: '2px 9px', borderRadius: '99px', background: '#0F766E', color: '#FFF', cursor: 'pointer' }}
                                      >
                                        Info
                                      </span>
                                    </div>
                                  </button>
                                  {isExOpen && (
                                    <div style={{ padding: '10px 12px', background: '#FFF', fontSize: '12px', color: '#334155', borderTop: '1px solid #F1F5F9' }}>
                                      <div><strong>Handled Clients / Leads ({exLeads.length}):</strong> {Array.from(new Set(exLeads.map((l: any) => l.name || l.company || l.email).filter(Boolean))).join(', ') || 'None assigned yet'}</div>
                                      <div style={{ marginTop: '4px' }}><strong>Active / Confirmed Deals ({exDeals.length}):</strong> {Array.from(new Set(exDeals.map((d: any) => `${d.title || d.name} (${d.stage})`))).join(', ') || 'No deals yet'}</div>
                                      <div style={{ marginTop: '4px' }}><strong>Calls:</strong> {exCalls} • <strong>Follow-ups:</strong> {(data.followUps || []).filter((f: any) => String(f.employee?._id || f.employeeId || f.employee) === String(ex._id)).length} • <strong>Quotes:</strong> {exQuotes.length} • <strong>Won Revenue:</strong> ₹{exRevenue.toLocaleString('en-IN')}</div>
                                    </div>
                                  )}
                                </div>
                              );
                            })}
                            {mgrExecs.length === 0 && <div style={{ fontSize: '12.5px', color: '#64748B' }}>No Sales Executives under this manager.</div>}
                          </div>
                        )}
                      </div>
                    );
                  })}
                  {users.filter((u: any) => u.role === 'Sales Manager').length === 0 && (
                    <div style={{ fontSize: '12.5px', color: '#64748B' }}>No Sales Managers found.</div>
                  )}
                </div>
              </div>
              {/* Leads by Source & Manager-wise Team Graph */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '16px' }}>
                <div className="admin-card-hover" style={{ background: '#FFF', padding: '18px', borderRadius: '14px', border: '1px solid #E2E8F0' }}>
                  <div style={{ fontWeight: 900, fontSize: '15px', marginBottom: '12px', color: '#0F172A' }}>
                    Leads by Source ({leads.length} Total)
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                    {Object.entries(
                      leads.reduce((acc: Record<string, number>, l: any) => {
                        const src = l.source || 'Website';
                        acc[src] = (acc[src] || 0) + 1;
                        return acc;
                      }, {})
                    ).map(([src, cnt]: [string, any], i) => {
                      const colors = ['#0D9488', '#2563EB', '#D97706', '#7C3AED', '#E11D48', '#059669'];
                      const pct = leads.length ? Math.round((cnt / leads.length) * 100) : 0;
                      return (
                        <div key={src} style={{ fontSize: '12.5px' }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 700, marginBottom: '4px' }}>
                            <span>{src}</span>
                            <span>{cnt} ({pct}%)</span>
                          </div>
                          <div style={{ height: '7px', background: '#F1F5F9', borderRadius: '99px', overflow: 'hidden' }}>
                            <div style={{ width: `${pct}%`, height: '100%', background: colors[i % colors.length], borderRadius: '99px' }} />
                          </div>
                        </div>
                      );
                    })}
                    {leads.length === 0 && <div style={{ fontSize: '12.5px', color: '#64748B' }}>No leads recorded yet.</div>}
                  </div>
                </div>

                <div className="admin-card-hover" style={{ background: '#FFF', padding: '18px', borderRadius: '14px', border: '1px solid #E2E8F0' }}>
                  <div style={{ fontWeight: 900, fontSize: '15px', marginBottom: '12px', color: '#0F172A' }}>
                    Manager-wise Team & Executives
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                    {users.filter((u: any) => u.role === 'Sales Manager').map((mgr: any) => {
                      const execCount = users.filter((e: any) => e.role === 'Sales Executive' && (e.reportingManagerName === mgr.name || e.department === mgr.department)).length;
                      return (
                        <div key={mgr._id} style={{ padding: '10px 12px', background: '#F8FAFC', borderRadius: '10px', border: '1px solid #E2E8F0', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                          <div>
                            <div style={{ fontWeight: 800, fontSize: '13px' }}>{mgr.name}</div>
                            <div style={{ fontSize: '11.5px', color: '#64748B' }}>{mgr.department || 'Sales'}</div>
                          </div>
                          <span style={{ padding: '4px 10px', borderRadius: '99px', background: '#EEF2FF', color: '#4338CA', fontWeight: 800, fontSize: '12px' }}>
                            {execCount} Executives
                          </span>
                        </div>
                      );
                    })}
                    {users.filter((u: any) => u.role === 'Sales Manager').length === 0 && (
                      <div style={{ fontSize: '12.5px', color: '#64748B' }}>No Sales Managers found.</div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* 1B. ACTION CENTER */}
          {activeGroup === 'dashboard' && activeItem === 'action-center' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: '12px' }}>
                {[
                  { label: 'PENDING ACCOUNT APPROVALS', val: users.filter((u: any) => u.accountStatus === 'Pending').length, sub: 'Awaiting Review', pill: 'Action Needed', accent: '#D97706', bg: '#FFFBEB', path: 'M2 16 L22 14 L42 12 L62 6 L82 3' },
                  { label: 'PENDING QUOTATIONS', val: quotations.filter((q: any) => q.status === 'Pending Approval').length, sub: `${quotations.length} Total Quotes`, pill: 'Approvals', accent: '#7C3AED', bg: '#F5F3FF', path: 'M2 18 L20 15 L40 13 L60 8 L82 4' },
                  { label: 'OPEN SUPPORT TICKETS', val: tickets.length, sub: 'Support Queue', pill: 'Live Queue', accent: '#E11D48', bg: '#FFF1F2', path: 'M2 12 L22 14 L42 10 L62 15 L82 7' },
                  { label: 'UNASSIGNED LEADS', val: leads.filter((l: any) => !l.assignedTo).length, sub: `${leads.length} Total Leads`, pill: 'Lead Routing', accent: '#0D9488', bg: '#F0FDFA', path: 'M2 19 L22 14 L42 15 L62 9 L82 3' },
                ].map((c) => (
                  <div key={c.label} className="admin-card-hover" style={{ background: c.bg, padding: '14px 16px', borderRadius: '14px', border: `1px solid ${c.accent}33`, borderTop: `4px solid ${c.accent}`, display: 'flex', flexDirection: 'column', gap: '8px' }}>
                    <div style={{ fontSize: '11px', fontWeight: 800, color: '#475569' }}>{c.label}</div>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
                      <div style={{ fontSize: '23px', fontWeight: 900, color: c.accent }}>{c.val}</div>
                      <svg width="84" height="22" viewBox="0 0 84 22" fill="none">
                        <path d={c.path} stroke={c.accent} strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
                      </svg>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
                      <span style={{ fontSize: '11.5px', fontWeight: 700, color: '#334155' }}>{c.sub}</span>
                      <span style={{ padding: '2px 8px', borderRadius: '99px', border: `1px solid ${c.accent}55`, background: '#FFFFFF', color: c.accent, fontSize: '10.5px', fontWeight: 800 }}>{c.pill}</span>
                    </div>
                  </div>
                ))}
              </div>

              <div className="admin-card-hover" style={{ background: '#FFF', padding: '18px', borderRadius: '14px', border: '1px solid #E2E8F0', boxShadow: '0 4px 16px rgba(15,23,42,0.04)' }}>
                <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: '10px', marginBottom: '14px' }}>
                  <h2 style={{ margin: 0, fontSize: '16px', fontWeight: 900, color: '#0F172A' }}>
                    Pending Account Approvals ({users.filter((u: any) => u.accountStatus === 'Pending').length})
                  </h2>
                  <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center' }}>
                    <input
                      value={userSearch}
                      onChange={(e) => setUserSearch(e.target.value)}
                      placeholder="Search applicant..."
                      style={{ padding: '6px 10px', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '12px', minWidth: '180px' }}
                    />
                    <select value={roleFilter} onChange={(e) => setRoleFilter(e.target.value)} style={{ padding: '6px 10px', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '12px' }}>
                      <option value="all">All Roles</option>
                      <option value="Sales Executive">Sales Executive</option>
                      <option value="Sales Manager">Sales Manager</option>
                      <option value="Admin">Business Admin</option>
                    </select>
                    <button type="button" onClick={() => setViewMode('table')} style={{ padding: '6px 12px', borderRadius: '8px', border: '1px solid #CBD5E1', background: viewMode === 'table' ? '#0F766E' : '#F8FAFC', color: viewMode === 'table' ? '#FFF' : '#0F172A', fontWeight: 700, fontSize: '12px', cursor: 'pointer' }}>Table</button>
                    <button type="button" onClick={() => setViewMode('cards')} style={{ padding: '6px 12px', borderRadius: '8px', border: '1px solid #CBD5E1', background: viewMode === 'cards' ? '#0F766E' : '#F8FAFC', color: viewMode === 'cards' ? '#FFF' : '#0F172A', fontWeight: 700, fontSize: '12px', cursor: 'pointer' }}>Cards</button>
                  </div>
                </div>

                {viewMode === 'cards' ? (
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: '12px' }}>
                    {filteredUsers.filter((u: any) => u.accountStatus === 'Pending').map((u: any) => (
                      <div key={u._id} className="admin-card-hover" style={{ background: '#F8FAFC', padding: '14px', borderRadius: '12px', border: '1px solid #E2E8F0', borderTop: '3px solid #D97706', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                        <div style={{ fontWeight: 800, fontSize: '14px' }}>{u.name}</div>
                        <div style={{ fontSize: '12px', color: '#475569' }}>{u.email}</div>
                        <span style={{ alignSelf: 'flex-start', padding: '2px 8px', borderRadius: '99px', background: '#EEF2FF', color: '#4338CA', fontSize: '11px', fontWeight: 800 }}>{u.role}</span>
                        <div style={{ display: 'flex', gap: '8px', marginTop: '4px' }}>
                          <button type="button" disabled={saving} onClick={() => { if (u.role === 'Sales Executive') { setApproveManagerName(u.reportingManagerName || users.find((m: any) => m.role === 'Sales Manager')?.name || ''); setApproveModalUser(u); } else { handleUserStatus(u._id, 'Approved'); } }} style={{ flex: 1, padding: '6px', borderRadius: '8px', border: 'none', background: '#059669', color: '#FFF', fontWeight: 700, fontSize: '12px', cursor: 'pointer' }}>Approve</button>
                          <button type="button" disabled={saving} onClick={() => handleUserStatus(u._id, 'Suspended')} style={{ flex: 1, padding: '6px', borderRadius: '8px', border: '1px solid #FCA5A5', background: '#FEF2F2', color: '#991B1B', fontWeight: 700, fontSize: '12px', cursor: 'pointer' }}>Reject</button>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div style={{ overflowX: 'auto' }}>
                    <table className="admin-desktop-only" style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px' }}>
                      <thead>
                        <tr style={{ background: '#F8FAFC', borderBottom: '2px solid #E2E8F0', textAlign: 'left' }}>
                          <th style={{ padding: '10px' }}>Applicant</th>
                          <th style={{ padding: '10px' }}>Role</th>
                          <th style={{ padding: '10px' }}>Status</th>
                          <th style={{ padding: '10px' }}>Actions</th>
                        </tr>
                      </thead>
                      <tbody>
                        {filteredUsers.filter((u: any) => u.accountStatus === 'Pending').map((u: any) => (
                          <tr key={u._id} style={{ borderBottom: '1px solid #F1F5F9' }}>
                            <td style={{ padding: '10px' }}>
                              <div style={{ fontWeight: 800 }}>{u.name}</div>
                              <div style={{ fontSize: '11.5px', color: '#64748B' }}>{u.email}</div>
                            </td>
                            <td style={{ padding: '10px', fontWeight: 700 }}>{u.role}</td>
                            <td style={{ padding: '10px' }}>
                              <span style={{ padding: '3px 9px', borderRadius: '99px', fontSize: '11px', fontWeight: 800, background: '#FEF3C7', color: '#92400E' }}>Pending</span>
                            </td>
                            <td style={{ padding: '10px', display: 'flex', gap: '8px' }}>
                              <button type="button" disabled={saving} onClick={() => { if (u.role === 'Sales Executive') { setApproveManagerName(u.reportingManagerName || users.find((m: any) => m.role === 'Sales Manager')?.name || ''); setApproveModalUser(u); } else { handleUserStatus(u._id, 'Approved'); } }} style={{ padding: '6px 12px', borderRadius: '8px', border: 'none', background: '#059669', color: '#FFF', fontWeight: 700, fontSize: '12px', cursor: 'pointer' }}>Approve</button>
                              <button type="button" disabled={saving} onClick={() => handleUserStatus(u._id, 'Suspended')} style={{ padding: '6px 12px', borderRadius: '8px', border: '1px solid #FCA5A5', background: '#FEF2F2', color: '#991B1B', fontWeight: 700, fontSize: '12px', cursor: 'pointer' }}>Reject</button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
                {users.filter((u: any) => u.accountStatus === 'Pending').length === 0 && (
                  <div style={{ color: '#64748B', fontSize: '13px', padding: '12px 0' }}>No pending account requests.</div>
                )}
              </div>
            </div>
          )}

          {activeItem === 'ai-support' && (
            <div style={{ background: '#FFFFFF', borderRadius: 18, border: '1px solid #CCFBF1', overflow: 'hidden', boxShadow: '0 10px 30px rgba(15,118,110,0.08)', display: 'flex', flexDirection: 'column', height: 'calc(100vh - 160px)', minHeight: 520 }}>
              <div style={{ background: 'linear-gradient(135deg, #0F766E 0%, #0D9488 100%)', padding: '16px 22px', color: '#FFF', display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '2px solid #FDE68A' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <span style={{ fontSize: 18 }}>✨</span>
                  <div>
                    <div style={{ fontSize: 16, fontWeight: 900 }}>Admin AI Support Assistant</div>
                    <div style={{ fontSize: 11.5, color: '#CCFBF1' }}>Real-time Gemini AI · Organization, Managers &amp; Leads</div>
                  </div>
                </div>
                <span style={{ fontSize: 11, fontWeight: 800, padding: '4px 10px', borderRadius: 99, background: 'rgba(253,230,138,0.18)', color: '#FDE68A', border: '1px solid rgba(253,230,138,0.35)' }}>● Live AI</span>
              </div>
              <div style={{ flex: 1, overflowY: 'auto', padding: 20, background: '#F8FAFC', display: 'flex', flexDirection: 'column', gap: 12 }}>
                {admAiMsgs.map((m) => (
                  <div key={m.id} style={{ display: 'flex', justifyContent: m.role === 'user' ? 'flex-end' : 'flex-start' }}>
                    <div style={{ maxWidth: '76%', padding: '12px 16px', borderRadius: m.role === 'user' ? '14px 14px 4px 14px' : '14px 14px 14px 4px', background: m.role === 'user' ? 'linear-gradient(135deg, #0F766E 0%, #0D9488 100%)' : '#FFFFFF', color: m.role === 'user' ? '#FFF' : '#0F172A', border: m.role === 'user' ? 'none' : '1px solid #CCFBF1', boxShadow: '0 4px 12px rgba(15,118,110,0.06)', fontSize: 13.5, lineHeight: 1.55, whiteSpace: 'pre-wrap' }}>
                      <div>{m.text}</div>
                      <div style={{ fontSize: 10, opacity: 0.7, marginTop: 4, textAlign: 'right' }}>{m.time}</div>
                    </div>
                  </div>
                ))}
                {admAiBusy && <div style={{ fontSize: 12.5, fontWeight: 700, color: '#0F766E' }}>✨ AI Assistant is typing...</div>}
              </div>
              <form onSubmit={sendAdmAi} style={{ padding: 14, borderTop: '1px solid #CCFBF1', background: '#FFF', display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                <input value={admAiInput} onChange={(e) => setAdmAiInput(e.target.value)} placeholder="Ask AI anything about company, managers, leads..." style={{ flex: 1, padding: '11px 14px', borderRadius: 10, border: '1.5px solid #CBD5E1', fontSize: 13.5, outline: 'none' }} />
                <button type="button" onClick={toggleAdmVoice} style={{ padding: '11px 16px', borderRadius: 10, border: 'none', background: admVoiceActive ? '#DC2626' : 'linear-gradient(135deg, #FDE68A 0%, #F59E0B 100%)', color: admVoiceActive ? '#FFF' : '#0F172A', fontWeight: 800, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                  {admVoiceActive ? '🛑 Listening...' : '🎤 Voice Call'}
                </button>
                <button type="submit" disabled={admAiBusy || !admAiInput.trim()} style={{ padding: '11px 20px', borderRadius: 10, border: 'none', background: 'linear-gradient(135deg, #0F766E 0%, #0D9488 100%)', color: '#FFF', fontWeight: 800, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                  Send
                </button>
              </form>
            </div>
          )}
          {/* 1C. REPORTS & ANALYTICS */}
          {activeGroup === 'dashboard' && activeItem === 'reports-analytics' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              {/* Period Selector + Exports */}
              <div style={{ background: '#FFF', padding: '14px 18px', borderRadius: '14px', border: '1px solid #E2E8F0', display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: '12px' }}>
                <div style={{ display: 'flex', gap: '6px', background: '#F1F5F9', padding: '4px', borderRadius: '10px' }}>
                  {(['Weekly', 'Monthly', 'Yearly', 'Overall'] as const).map((p) => (
                    <button
                      key={p}
                      type="button"
                      onClick={() => setReportPeriod(p)}
                      style={{
                        padding: '6px 14px',
                        borderRadius: '8px',
                        border: 'none',
                        background: reportPeriod === p ? '#0F766E' : 'transparent',
                        color: reportPeriod === p ? '#FFFFFF' : '#475569',
                        fontWeight: 800,
                        fontSize: '12px',
                        cursor: 'pointer',
                      }}
                    >
                      {p}
                    </button>
                  ))}
                </div>
                <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                  <button type="button" onClick={() => exportCsv(users, 'users-report.csv')} style={{ padding: '7px 12px', borderRadius: '9px', border: '1px solid #0D9488', background: '#F0FDFA', color: '#0F766E', fontWeight: 700, fontSize: '12px', cursor: 'pointer' }}>Export Users ({users.length})</button>
                  <button type="button" onClick={() => exportCsv(customers, 'customers-report.csv')} style={{ padding: '7px 12px', borderRadius: '9px', border: '1px solid #2563EB', background: '#EFF6FF', color: '#1D4ED8', fontWeight: 700, fontSize: '12px', cursor: 'pointer' }}>Export Customers ({customers.length})</button>
                  <button type="button" onClick={() => exportCsv(leads, 'leads-report.csv')} style={{ padding: '7px 12px', borderRadius: '9px', border: '1px solid #D97706', background: '#FFFBEB', color: '#B45309', fontWeight: 700, fontSize: '12px', cursor: 'pointer' }}>Export Leads ({leads.length})</button>
                  <button type="button" onClick={() => exportCsv(deals, 'deals-report.csv')} style={{ padding: '7px 12px', borderRadius: '9px', border: '1px solid #7C3AED', background: '#F5F3FF', color: '#6D28D9', fontWeight: 700, fontSize: '12px', cursor: 'pointer' }}>Export Deals ({deals.length})</button>
                </div>
              </div>

              {/* 4 Sparkline KPI Cards */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: '12px' }}>
                {[
                  { label: 'TOTAL LEADS', value: leads.length, sub: `${reportPeriod} Scope`, pill: 'All Platforms', accent: '#D97706', bg: '#FFFBEB', path: 'M2 18 L22 14 L42 12 L62 6 L82 3' },
                  { label: 'TOTAL DEALS', value: deals.length, sub: `${kpis.wonDeals ?? 0} Won Deals`, pill: 'Pipeline', accent: '#2563EB', bg: '#EFF6FF', path: 'M2 17 L22 15 L42 11 L62 7 L82 4' },
                  { label: 'TOTAL REVENUE', value: `₹${Number(kpis.wonRevenue || 0).toLocaleString('en-IN')}`, sub: `Pipeline: ₹${Number(kpis.pipelineValue || 0).toLocaleString('en-IN')}`, pill: 'Revenue', accent: '#059669', bg: '#ECFDF5', path: 'M2 19 L20 15 L40 12 L60 7 L82 2' },
                  { label: 'COMPANY POSITION', value: deals.length ? `${Math.round(((kpis.wonDeals ?? 0) / deals.length) * 100)}% Win` : 'Active', sub: `${customers.length} Customers • ${users.length} Staff`, pill: 'Growth', accent: '#7C3AED', bg: '#F5F3FF', path: 'M2 15 L22 13 L42 9 L62 8 L82 3' },
                ].map((c) => (
                  <div key={c.label} className="admin-card-hover" style={{ background: c.bg, padding: '14px 16px', borderRadius: '14px', border: `1px solid ${c.accent}33`, borderTop: `4px solid ${c.accent}`, display: 'flex', flexDirection: 'column', gap: '8px' }}>
                    <div style={{ fontSize: '11px', fontWeight: 800, color: '#475569' }}>{c.label}</div>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
                      <div style={{ fontSize: '22px', fontWeight: 900, color: c.accent }}>{c.value}</div>
                      <svg width="84" height="22" viewBox="0 0 84 22" fill="none">
                        <path d={c.path} stroke={c.accent} strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
                      </svg>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
                      <span style={{ fontSize: '11.5px', fontWeight: 700, color: '#334155' }}>{c.sub}</span>
                      <span style={{ padding: '2px 8px', borderRadius: '99px', border: `1px solid ${c.accent}55`, background: '#FFFFFF', color: c.accent, fontSize: '10.5px', fontWeight: 800 }}>{c.pill}</span>
                    </div>
                  </div>
                ))}
              </div>

              {/* Platform Pie Chart + Revenue Area Graph */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '16px' }}>
                <div className="admin-card-hover" style={{ background: '#FFF', padding: '18px', borderRadius: '14px', border: '1px solid #E2E8F0' }}>
                  <div style={{ fontWeight: 900, fontSize: '15px', marginBottom: '12px', color: '#0F172A' }}>
                    Leads by Platform ({reportPeriod})
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '20px', flexWrap: 'wrap' }}>
                    <svg width="120" height="120" viewBox="0 0 36 36">
                      <circle cx="18" cy="18" r="15.915" fill="transparent" stroke="#E2E8F0" strokeWidth="4" />
                      <circle cx="18" cy="18" r="15.915" fill="transparent" stroke="#0D9488" strokeWidth="4" strokeDasharray="45 55" strokeDashoffset="25" />
                      <circle cx="18" cy="18" r="15.915" fill="transparent" stroke="#2563EB" strokeWidth="4" strokeDasharray="30 70" strokeDashoffset="80" />
                      <circle cx="18" cy="18" r="15.915" fill="transparent" stroke="#D97706" strokeWidth="4" strokeDasharray="25 75" strokeDashoffset="50" />
                    </svg>
                    <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '8px' }}>
                      {Object.entries(
                        leads.reduce((acc: Record<string, number>, l: any) => {
                          const src = l.source || 'Website';
                          acc[src] = (acc[src] || 0) + 1;
                          return acc;
                        }, {})
                      ).map(([src, cnt]: [string, any], i) => {
                        const colors = ['#0D9488', '#2563EB', '#D97706', '#7C3AED', '#E11D48'];
                        const pct = leads.length ? Math.round((cnt / leads.length) * 100) : 0;
                        return (
                          <div key={src} style={{ fontSize: '12px' }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 800 }}>
                              <span>{src}</span>
                              <span>{cnt} ({pct}%)</span>
                            </div>
                            <div style={{ height: '6px', background: '#F1F5F9', borderRadius: '99px', overflow: 'hidden', marginTop: '3px' }}>
                              <div style={{ width: `${pct}%`, height: '100%', background: colors[i % colors.length] }} />
                            </div>
                          </div>
                        );
                      })}
                      {leads.length === 0 && <div style={{ fontSize: '12px', color: '#64748B' }}>No leads recorded yet.</div>}
                    </div>
                  </div>
                </div>

                {/* Revenue & Deals Area Graph */}
                <div className="admin-card-hover" style={{ background: '#FFF', padding: '18px', borderRadius: '14px', border: '1px solid #E2E8F0' }}>
                  <div style={{ fontWeight: 900, fontSize: '15px', marginBottom: '12px', color: '#0F172A' }}>
                    Deals & Revenue Area Trend ({reportPeriod})
                  </div>
                  <svg width="100%" height="140" viewBox="0 0 300 100" preserveAspectRatio="none">
                    <defs>
                      <linearGradient id="adminAreaGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#0D9488" stopOpacity="0.38" />
                        <stop offset="100%" stopColor="#0D9488" stopOpacity="0.02" />
                      </linearGradient>
                    </defs>
                    <path d="M0 85 L50 70 L100 75 L150 48 L200 55 L250 28 L300 15 L300 100 L0 100 Z" fill="url(#adminAreaGrad)" />
                    <path d="M0 85 L50 70 L100 75 L150 48 L200 55 L250 28 L300 15" fill="none" stroke="#0F766E" strokeWidth="3" strokeLinecap="round" />
                  </svg>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '11.5px', fontWeight: 700, color: '#475569', marginTop: '8px' }}>
                    <span>Active Deals: {deals.length}</span>
                    <span>Won Deals: {kpis.wonDeals ?? 0}</span>
                    <span>Total Revenue: ₹{Number(kpis.wonRevenue || 0).toLocaleString('en-IN')}</span>
                  </div>
                </div>
              </div>

              {/* Separate Platform-Wise Lead Graphs */}
              <div style={{ background: '#FFF', padding: '18px', borderRadius: '14px', border: '1px solid #E2E8F0' }}>
                <div style={{ fontWeight: 900, fontSize: '15px', marginBottom: '12px', color: '#0F172A' }}>
                  Separate Platform Lead Graphs ({reportPeriod})
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: '12px' }}>
                  {[
                    { name: 'Instagram', match: (s: string) => s.includes('instagram'), accent: '#E11D48', bg: '#FFF1F2' },
                    { name: 'Facebook', match: (s: string) => s.includes('facebook'), accent: '#2563EB', bg: '#EFF6FF' },
                    { name: 'WhatsApp', match: (s: string) => s.includes('whatsapp'), accent: '#059669', bg: '#ECFDF5' },
                    { name: 'Website', match: (s: string) => s.includes('website') || s.includes('web'), accent: '#0D9488', bg: '#F0FDFA' },
                    { name: 'Other Platforms', match: (s: string) => !['instagram', 'facebook', 'whatsapp', 'website', 'web'].some((k) => s.includes(k)), accent: '#7C3AED', bg: '#F5F3FF' },
                  ].map((plat) => {
                    const count = leads.filter((l: any) => plat.match(String(l.source || 'website').toLowerCase())).length;
                    const pct = leads.length ? Math.round((count / leads.length) * 100) : 0;
                    return (
                      <div key={plat.name} className="admin-card-hover" style={{ background: plat.bg, padding: '14px', borderRadius: '12px', border: `1px solid ${plat.accent}33`, borderTop: `4px solid ${plat.accent}` }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                          <span style={{ fontWeight: 800, fontSize: '13px', color: '#0F172A' }}>{plat.name}</span>
                          <span style={{ padding: '2px 8px', borderRadius: '99px', background: '#FFF', color: plat.accent, fontSize: '11px', fontWeight: 800 }}>{pct}%</span>
                        </div>
                        <div style={{ fontSize: '24px', fontWeight: 900, color: plat.accent, marginBottom: '8px' }}>{count} Leads</div>
                        <svg width="100%" height="36" viewBox="0 0 120 36" preserveAspectRatio="none">
                          <path d={`M0 32 L25 ${30 - Math.min(20, count * 4)} L55 ${26 - Math.min(18, count * 5)} L85 ${22 - Math.min(16, count * 5)} L120 ${count > 0 ? 6 : 30}`} fill="none" stroke={plat.accent} strokeWidth="2.5" strokeLinecap="round" />
                        </svg>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* 2. USER MANAGEMENT */}
          {activeGroup === 'users' && activeItem !== 'departments' && activeItem !== 'role-management' && activeItem !== 'total-clients' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              {/* 4 Sparkline KPI Cards */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: '12px' }}>
                {[
                  { label: 'TOTAL USERS', val: users.length, sub: `${filteredUsers.length} Shown`, pill: 'Directory', accent: '#0D9488', bg: '#F0FDFA', path: 'M2 18 L22 14 L42 12 L62 6 L82 3' },
                  { label: 'ACTIVE / APPROVED', val: users.filter((u: any) => u.accountStatus !== 'Pending' && u.accountStatus !== 'Suspended' && u.accountStatus !== 'Inactive').length, sub: 'Verified Access', pill: 'Active', accent: '#059669', bg: '#ECFDF5', path: 'M2 19 L20 15 L40 12 L60 7 L82 2' },
                  { label: 'PENDING APPROVALS', val: users.filter((u: any) => u.accountStatus === 'Pending').length, sub: 'Awaiting Review', pill: 'Pending', accent: '#D97706', bg: '#FFFBEB', path: 'M2 16 L22 14 L42 12 L62 6 L82 3' },
                  { label: 'SUSPENDED / INACTIVE', val: users.filter((u: any) => u.accountStatus === 'Suspended' || u.accountStatus === 'Inactive').length, sub: 'Restricted', pill: 'Blocked', accent: '#E11D48', bg: '#FFF1F2', path: 'M2 12 L22 14 L42 10 L62 15 L82 7' },
                ].map((c) => (
                  <div key={c.label} className="admin-card-hover" style={{ background: c.bg, padding: '14px 16px', borderRadius: '14px', border: `1px solid ${c.accent}33`, borderTop: `4px solid ${c.accent}`, display: 'flex', flexDirection: 'column', gap: '8px' }}>
                    <div style={{ fontSize: '11px', fontWeight: 800, color: '#475569' }}>{c.label}</div>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
                      <div style={{ fontSize: '23px', fontWeight: 900, color: c.accent }}>{c.val}</div>
                      <svg width="84" height="22" viewBox="0 0 84 22" fill="none">
                        <path d={c.path} stroke={c.accent} strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
                      </svg>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
                      <span style={{ fontSize: '11.5px', fontWeight: 700, color: '#334155' }}>{c.sub}</span>
                      <span style={{ padding: '2px 8px', borderRadius: '99px', border: `1px solid ${c.accent}55`, background: '#FFFFFF', color: c.accent, fontSize: '10.5px', fontWeight: 800 }}>{c.pill}</span>
                    </div>
                  </div>
                ))}
              </div>

              <div className="admin-card-hover" style={{ background: '#FFF', padding: '18px', borderRadius: '14px', border: '1px solid #E2E8F0', boxShadow: '0 4px 16px rgba(15,23,42,0.04)' }}>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px', justifyContent: 'space-between', marginBottom: '14px' }}>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', flex: 1 }}>
                    <input
                      value={userSearch}
                      onChange={(e) => setUserSearch(e.target.value)}
                      placeholder="Search name, email, mobile, ID..."
                      style={{ padding: '8px 12px', borderRadius: '9px', border: '1px solid #CBD5E1', minWidth: '220px', fontSize: '13px' }}
                    />
                    <select value={roleFilter} onChange={(e) => setRoleFilter(e.target.value)} style={{ padding: '8px 10px', borderRadius: '9px', border: '1px solid #CBD5E1', fontSize: '12.5px' }}>
                      <option value="all">All Roles</option>
                      <option value="Admin">Business Admin</option>
                      <option value="Sales Manager">Sales Manager</option>
                      <option value="Sales Executive">Sales Executive</option>
                    </select>
                    <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} style={{ padding: '8px 10px', borderRadius: '9px', border: '1px solid #CBD5E1', fontSize: '12.5px' }}>
                      <option value="all">All Statuses</option>
                      <option value="Approved">Active / Approved</option>
                      <option value="Pending">Pending</option>
                      <option value="Suspended">Suspended</option>
                      <option value="Inactive">Inactive</option>
                    </select>
                    <select value={deptFilter} onChange={(e) => setDeptFilter(e.target.value)} style={{ padding: '8px 10px', borderRadius: '9px', border: '1px solid #CBD5E1', fontSize: '12.5px' }}>
                      <option value="all">All Departments</option>
                      {(config.departments || []).map((d: any) => (
                        <option key={d.name} value={d.name}>{d.name}</option>
                      ))}
                    </select>
                  </div>
                <div style={{ display: 'flex', gap: '8px' }}>
                  <button type="button" onClick={() => setViewMode('table')} style={{ padding: '8px 12px', borderRadius: '9px', border: '1px solid #CBD5E1', background: viewMode === 'table' ? '#0F766E' : '#F8FAFC', color: viewMode === 'table' ? '#FFF' : '#0F172A', fontWeight: 700, fontSize: '12.5px', cursor: 'pointer' }}>Table</button>
                  <button type="button" onClick={() => setViewMode('cards')} style={{ padding: '8px 12px', borderRadius: '9px', border: '1px solid #CBD5E1', background: viewMode === 'cards' ? '#0F766E' : '#F8FAFC', color: viewMode === 'cards' ? '#FFF' : '#0F172A', fontWeight: 700, fontSize: '12.5px', cursor: 'pointer' }}>Cards</button>
                  <button type="button" onClick={() => exportCsv(filteredUsers, 'users-directory.csv')} style={{ display: 'flex', alignItems: 'center', gap: '6px', padding: '8px 12px', borderRadius: '9px', border: '1px solid #CBD5E1', background: '#F8FAFC', fontWeight: 700, fontSize: '12.5px', cursor: 'pointer' }}>
                    <Download size={14} /> Export CSV
                  </button>
                </div>
              </div>

              {viewMode === 'cards' ? (
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: '12px' }}>
                  {filteredUsers.map((u: any) => (
                    <div key={u._id} className="admin-card-hover" style={{ background: '#F8FAFC', padding: '14px', borderRadius: '12px', border: '1px solid #E2E8F0', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <strong style={{ fontSize: '14px' }}>{u.name}</strong>
                        <span style={{ padding: '2px 8px', borderRadius: '99px', fontSize: '11px', fontWeight: 800, background: u.accountStatus === 'Approved' ? '#DCFCE7' : u.accountStatus === 'Pending' ? '#FEF3C7' : '#FEE2E2', color: u.accountStatus === 'Approved' ? '#166534' : u.accountStatus === 'Pending' ? '#92400E' : '#991B1B' }}>
                          {u.accountStatus || 'Approved'}
                        </span>
                      </div>
                      <div style={{ fontSize: '12px', color: '#475569' }}>{u.email}</div>
                      <div style={{ fontSize: '12px', fontWeight: 700, color: '#0F766E' }}>{u.role} • {u.department || 'General'}</div>
                      <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', marginTop: '4px' }}>
                        <button type="button" onClick={() => setViewingUser(u)} style={{ padding: '4px 8px', borderRadius: '6px', border: '1px solid #99F6E4', background: '#F0FDFA', color: '#0F766E', fontSize: '11px', fontWeight: 700, cursor: 'pointer' }}>View</button>
                        <button type="button" disabled={saving} onClick={() => { if (u.role === 'Sales Executive') { setApproveManagerName(u.reportingManagerName || users.find((m: any) => m.role === 'Sales Manager')?.name || ''); setApproveModalUser(u); } else { handleUserStatus(u._id, 'Approved'); } }} style={{ padding: '4px 8px', borderRadius: '6px', border: '1px solid #86EFAC', background: '#F0FDF4', color: '#166534', fontSize: '11px', fontWeight: 700, cursor: 'pointer' }}>Approve</button>
                        <button type="button" disabled={saving} onClick={() => setEditingUser({ ...u })} style={{ padding: '4px 8px', borderRadius: '6px', border: '1px solid #93C5FD', background: '#EFF6FF', color: '#1E40AF', fontSize: '11px', fontWeight: 700, cursor: 'pointer' }}>Edit</button>
                        <button type="button" disabled={saving} onClick={() => handleUserStatus(u._id, 'Suspended')} style={{ padding: '4px 8px', borderRadius: '6px', border: '1px solid #FDE68A', background: '#FFFBEB', color: '#92400E', fontSize: '11px', fontWeight: 700, cursor: 'pointer' }}>Suspend</button>
                        <button type="button" disabled={saving} onClick={() => setConfirmDeleteUser(u)} style={{ padding: '4px 8px', borderRadius: '6px', border: '1px solid #FCA5A5', background: '#FEF2F2', color: '#991B1B', fontSize: '11px', fontWeight: 700, cursor: 'pointer' }}>Delete</button>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div style={{ overflowX: 'auto' }}>
                  <table className="admin-desktop-only" style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px' }}>
                    <thead>
                      <tr style={{ background: '#F8FAFC', borderBottom: '2px solid #E2E8F0', textAlign: 'left' }}>
                        <th style={{ padding: '10px' }}>User</th>
                        <th style={{ padding: '10px' }}>Role</th>
                        <th style={{ padding: '10px' }}>Department</th>
                        <th style={{ padding: '10px' }}>Status</th>
                        <th style={{ padding: '10px' }}>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredUsers.map((u: any) => (
                        <tr key={u._id} style={{ borderBottom: '1px solid #F1F5F9' }}>
                          <td style={{ padding: '10px' }}>
                            <div style={{ fontWeight: 800 }}>{u.name}</div>
                            <div style={{ fontSize: '11.5px', color: '#64748B' }}>{u.email} {u.employeeId ? `• ${u.employeeId}` : ''}</div>
                          </td>
                          <td style={{ padding: '10px', fontWeight: 700 }}>{u.role}</td>
                          <td style={{ padding: '10px' }}>{u.department || '—'}</td>
                          <td style={{ padding: '10px' }}>
                            <span style={{ padding: '3px 9px', borderRadius: '99px', fontSize: '11px', fontWeight: 800, background: u.accountStatus === 'Approved' ? '#DCFCE7' : u.accountStatus === 'Pending' ? '#FEF3C7' : '#FEE2E2', color: u.accountStatus === 'Approved' ? '#166534' : u.accountStatus === 'Pending' ? '#92400E' : '#991B1B' }}>
                              {u.accountStatus || 'Approved'}
                            </span>
                          </td>
                          <td style={{ padding: '10px', display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                            <button type="button" onClick={() => setViewingUser(u)} style={{ padding: '4px 8px', borderRadius: '6px', border: '1px solid #99F6E4', background: '#F0FDFA', color: '#0F766E', fontSize: '11px', fontWeight: 700, cursor: 'pointer' }}>View</button>
                        <button type="button" disabled={saving} onClick={() => { if (u.role === 'Sales Executive') { setApproveManagerName(u.reportingManagerName || users.find((m: any) => m.role === 'Sales Manager')?.name || ''); setApproveModalUser(u); } else { handleUserStatus(u._id, 'Approved'); } }} style={{ padding: '4px 8px', borderRadius: '6px', border: '1px solid #86EFAC', background: '#F0FDF4', color: '#166534', fontSize: '11px', fontWeight: 700, cursor: 'pointer' }}>Approve</button>
                            <button type="button" disabled={saving} onClick={() => setEditingUser({ ...u })} style={{ padding: '4px 8px', borderRadius: '6px', border: '1px solid #93C5FD', background: '#EFF6FF', color: '#1E40AF', fontSize: '11px', fontWeight: 700, cursor: 'pointer' }}>Edit</button>
                            <button type="button" disabled={saving} onClick={() => handleUserStatus(u._id, 'Suspended')} style={{ padding: '4px 8px', borderRadius: '6px', border: '1px solid #FDE68A', background: '#FFFBEB', color: '#92400E', fontSize: '11px', fontWeight: 700, cursor: 'pointer' }}>Suspend</button>
                            <button type="button" disabled={saving} onClick={() => setConfirmDeleteUser(u)} style={{ padding: '4px 8px', borderRadius: '6px', border: '1px solid #FCA5A5', background: '#FEF2F2', color: '#991B1B', fontSize: '11px', fontWeight: 700, cursor: 'pointer' }}>Delete</button>
                          </td>
                        </tr>
                      ))}
                      {filteredUsers.length === 0 && (
                        <tr><td colSpan={5} style={{ padding: '20px', textAlign: 'center', color: '#64748B' }}>No matching users found.</td></tr>
                      )}
                    </tbody>
                  </table>
                  <div className="admin-mobile-only">
                    {users.filter((u: any) => u.role === 'Sales Executive').map((ex: any) => {
                      const exLeads = leads.filter((l: any) => String(l.assignedTo?._id || l.assignedTo || '') === String(ex._id)).length;
                      const exDeals = deals.filter((d: any) => String(d.assignedTo?._id || d.assignedTo || '') === String(ex._id)).length;
                      return (
                        <div key={`mob-${ex._id}`} style={{ padding: '12px', borderRadius: '12px', border: '1px solid #E2E8F0', background: '#F8FAFC', display: 'grid', gap: '8px' }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
                            <div>
                              <div style={{ fontWeight: 800, fontSize: '13.5px', color: '#0F172A' }}>{ex.name}</div>
                              <div style={{ fontSize: '11px', color: '#64748B' }}>{ex.email}</div>
                            </div>
                            <span style={{ padding: '3px 9px', borderRadius: '99px', fontSize: '10.5px', fontWeight: 800, background: ex.accountStatus === 'Approved' ? '#DCFCE7' : '#FEF3C7', color: ex.accountStatus === 'Approved' ? '#166534' : '#92400E' }}>{ex.accountStatus || 'Approved'}</span>
                          </div>
                          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '11.5px', fontWeight: 700, color: '#334155' }}>
                            <span>{exLeads} Leads • {exDeals} Deals</span>
                            <span>Target: ₹{Number(ex.monthlySalesTarget || 500000).toLocaleString('en-IN')}</span>
                          </div>
                          <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                            <button type="button" onClick={() => setSelectedExecRankId(selectedExecRankId === String(ex._id) ? '' : String(ex._id))} style={{ padding: '5px 9px', borderRadius: '6px', border: 'none', background: '#4F46E5', color: '#FFF', fontSize: '11px', fontWeight: 700, cursor: 'pointer' }}>Rank &amp; Graph</button>
                            <button type="button" onClick={() => setInfoExec(ex)} style={{ padding: '5px 9px', borderRadius: '6px', border: 'none', background: '#0F766E', color: '#FFF', fontSize: '11px', fontWeight: 700, cursor: 'pointer' }}>Info</button>
                            <button type="button" onClick={() => setViewingUser(ex)} style={{ padding: '5px 9px', borderRadius: '6px', border: '1px solid #99F6E4', background: '#F0FDFA', color: '#0F766E', fontSize: '11px', fontWeight: 700, cursor: 'pointer' }}>View</button>
                            <button type="button" onClick={() => setEditingUser({ ...ex })} style={{ padding: '5px 9px', borderRadius: '6px', border: '1px solid #93C5FD', background: '#EFF6FF', color: '#1E40AF', fontSize: '11px', fontWeight: 700, cursor: 'pointer' }}>Edit</button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
              {/* Interactive Manager -> Executive -> Client/Lead/Deal/Quote Drill-Down */}
              <div className="admin-card-hover" style={{ background: '#FFF', padding: '18px', borderRadius: '14px', border: '1px solid #E2E8F0', borderTop: '4px solid #7C3AED' }}>
                <h3 style={{ margin: '0 0 12px', fontSize: '15px', fontWeight: 900, color: '#0F172A' }}>
                  Interactive Manager → Sales Executive → Client & Deal Drill-Down
                </h3>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                  {users.filter((u: any) => u.role === 'Sales Manager').map((mgr: any) => {
                    const mgrExecs = users.filter((e: any) => e.role === 'Sales Executive' && (e.reportingManagerName === mgr.name || e.department === mgr.department));
                    const isMgrOpen = expandedMgrId === mgr._id;
                    return (
                      <div key={mgr._id} style={{ border: '1px solid #E2E8F0', borderRadius: '12px', overflow: 'hidden' }}>
                        <button
                          type="button"
                          onClick={() => setExpandedMgrId(isMgrOpen ? null : mgr._id)}
                          style={{ width: '100%', padding: '12px 14px', background: isMgrOpen ? '#EEF2FF' : '#F8FAFC', border: 'none', display: 'flex', justifyContent: 'space-between', alignItems: 'center', cursor: 'pointer', textAlign: 'left' }}
                        >
                          <div>
                            <strong style={{ fontSize: '14px', color: '#1E3A8A' }}>{mgr.name}</strong>
                            <span style={{ fontSize: '12px', color: '#64748B', marginLeft: '8px' }}>{mgr.department || 'Sales'}</span>
                          </div>
                          <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                            <span
                              onClick={(e) => {
                                e.stopPropagation();
                                setAnalysisManager(mgr);
                              }}
                              style={{ padding: '4px 10px', borderRadius: '99px', background: '#0F766E', color: '#FFF', fontSize: '11px', fontWeight: 800, cursor: 'pointer' }}
                            >
                              Analysis & Graph
                            </span>
                            <span style={{ padding: '3px 10px', borderRadius: '99px', background: '#4F46E5', color: '#FFF', fontSize: '11.5px', fontWeight: 800 }}>
                              {mgrExecs.length} Executives {isMgrOpen ? '▲' : '▼'}
                            </span>
                          </div>
                        </button>
                        {isMgrOpen && (
                          <div style={{ padding: '12px 14px', display: 'flex', flexDirection: 'column', gap: '8px', background: '#FFF' }}>
                            {mgrExecs.map((ex: any) => {
                              const exLeads = leads.filter((l: any) => String(l.assignedTo) === String(ex._id) || l.assignedToName === ex.name);
                              const exDeals = deals.filter((d: any) => String(d.ownerId) === String(ex._id) || d.ownerName === ex.name);
                              const exQuotes = quotations.filter((q: any) => String(q.createdBy) === String(ex._id) || q.salesExecutiveName === ex.name);
                              const exRevenue = exDeals.filter((d: any) => d.stage === 'Won').reduce((sum: number, d: any) => sum + (Number(d.value) || 0), 0);
                              const exCalls = (data.callLogs || []).filter((c: any) => String(c.employeeId) === String(ex._id) || c.employeeName === ex.name).length;
                              const isExOpen = expandedExecId === ex._id;
                              return (
                                <div key={ex._id} style={{ border: '1px solid #E2E8F0', borderRadius: '10px', overflow: 'hidden' }}>
                                  <button
                                    type="button"
                                    onClick={() => setExpandedExecId(isExOpen ? null : ex._id)}
                                    style={{ width: '100%', padding: '10px 12px', background: isExOpen ? '#F0FDFA' : '#F8FAFC', border: 'none', display: 'flex', justifyContent: 'space-between', alignItems: 'center', cursor: 'pointer', textAlign: 'left', flexWrap: 'wrap', gap: '8px' }}
                                  >
                                    <div>
                                      <strong style={{ fontSize: '13px', color: '#0F172A' }}>{ex.name}</strong>
                                      <span style={{ fontSize: '11.5px', color: '#64748B', marginLeft: '8px' }}>{ex.email}</span>
                                    </div>
                                    <div style={{ display: 'flex', gap: '6px', fontSize: '11px', fontWeight: 800, flexWrap: 'wrap' }}>
                                      <span style={{ padding: '2px 8px', borderRadius: '99px', background: '#FFFBEB', color: '#B45309' }}>{exLeads.length} Leads</span>
                                      <span style={{ padding: '2px 8px', borderRadius: '99px', background: '#ECFDF5', color: '#047857' }}>{exDeals.length} Deals</span>
                                      <span style={{ padding: '2px 8px', borderRadius: '99px', background: '#EFF6FF', color: '#1D4ED8' }}>{exQuotes.length} Quotes</span>
                                      <span style={{ padding: '2px 8px', borderRadius: '99px', background: '#F5F3FF', color: '#6D28D9' }}>₹{exRevenue.toLocaleString('en-IN')} Rev</span>
                                      <span
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          setInfoExec(ex);
                                        }}
                                        style={{ padding: '2px 9px', borderRadius: '99px', background: '#0F766E', color: '#FFF', cursor: 'pointer' }}
                                      >
                                        Info
                                      </span>
                                    </div>
                                  </button>
                                  {isExOpen && (
                                    <div style={{ padding: '10px 12px', background: '#FFF', fontSize: '12px', color: '#334155', borderTop: '1px solid #F1F5F9' }}>
                                      <div><strong>Handled Clients / Leads ({exLeads.length}):</strong> {Array.from(new Set(exLeads.map((l: any) => l.name || l.company || l.email).filter(Boolean))).join(', ') || 'None assigned yet'}</div>
                                      <div style={{ marginTop: '4px' }}><strong>Active / Confirmed Deals ({exDeals.length}):</strong> {Array.from(new Set(exDeals.map((d: any) => `${d.title || d.name} (${d.stage})`))).join(', ') || 'No deals yet'}</div>
                                      <div style={{ marginTop: '4px' }}><strong>Calls:</strong> {exCalls} • <strong>Follow-ups:</strong> {(data.followUps || []).filter((f: any) => String(f.employee?._id || f.employeeId || f.employee) === String(ex._id)).length} • <strong>Quotes:</strong> {exQuotes.length} • <strong>Won Revenue:</strong> ₹{exRevenue.toLocaleString('en-IN')}</div>
                                    </div>
                                  )}
                                </div>
                              );
                            })}
                            {mgrExecs.length === 0 && <div style={{ fontSize: '12.5px', color: '#64748B' }}>No Sales Executives under this manager.</div>}
                          </div>
                        )}
                      </div>
                    );
                  })}
                  {users.filter((u: any) => u.role === 'Sales Manager').length === 0 && (
                    <div style={{ fontSize: '12.5px', color: '#64748B' }}>No Sales Managers found.</div>
                  )}
                </div>
              </div>
              {/* Leads by Source & Manager-wise Team Graph */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '16px' }}>
                <div className="admin-card-hover" style={{ background: '#FFF', padding: '18px', borderRadius: '14px', border: '1px solid #E2E8F0' }}>
                  <div style={{ fontWeight: 900, fontSize: '15px', marginBottom: '12px', color: '#0F172A' }}>
                    Leads by Source ({leads.length} Total)
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                    {Object.entries(
                      leads.reduce((acc: Record<string, number>, l: any) => {
                        const src = l.source || 'Website';
                        acc[src] = (acc[src] || 0) + 1;
                        return acc;
                      }, {})
                    ).map(([src, cnt]: [string, any], i) => {
                      const colors = ['#0D9488', '#2563EB', '#D97706', '#7C3AED', '#E11D48', '#059669'];
                      const pct = leads.length ? Math.round((cnt / leads.length) * 100) : 0;
                      return (
                        <div key={src} style={{ fontSize: '12.5px' }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 700, marginBottom: '4px' }}>
                            <span>{src}</span>
                            <span>{cnt} ({pct}%)</span>
                          </div>
                          <div style={{ height: '7px', background: '#F1F5F9', borderRadius: '99px', overflow: 'hidden' }}>
                            <div style={{ width: `${pct}%`, height: '100%', background: colors[i % colors.length], borderRadius: '99px' }} />
                          </div>
                        </div>
                      );
                    })}
                    {leads.length === 0 && <div style={{ fontSize: '12.5px', color: '#64748B' }}>No leads recorded yet.</div>}
                  </div>
                </div>

                <div className="admin-card-hover" style={{ background: '#FFF', padding: '18px', borderRadius: '14px', border: '1px solid #E2E8F0' }}>
                  <div style={{ fontWeight: 900, fontSize: '15px', marginBottom: '12px', color: '#0F172A' }}>
                    Manager-wise Team & Executives
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                    {users.filter((u: any) => u.role === 'Sales Manager').map((mgr: any) => {
                      const execCount = users.filter((e: any) => e.role === 'Sales Executive' && (e.reportingManagerName === mgr.name || e.department === mgr.department)).length;
                      return (
                        <div key={mgr._id} style={{ padding: '10px 12px', background: '#F8FAFC', borderRadius: '10px', border: '1px solid #E2E8F0', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                          <div>
                            <div style={{ fontWeight: 800, fontSize: '13px' }}>{mgr.name}</div>
                            <div style={{ fontSize: '11.5px', color: '#64748B' }}>{mgr.department || 'Sales'}</div>
                          </div>
                          <span style={{ padding: '4px 10px', borderRadius: '99px', background: '#EEF2FF', color: '#4338CA', fontWeight: 800, fontSize: '12px' }}>
                            {execCount} Executives
                          </span>
                        </div>
                      );
                    })}
                    {users.filter((u: any) => u.role === 'Sales Manager').length === 0 && (
                      <div style={{ fontSize: '12.5px', color: '#64748B' }}>No Sales Managers found.</div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* 3. ORGANIZATION MANAGEMENT */}
          {(activeGroup === 'organization' || activeItem === 'departments') && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: '12px' }}>
                {[
                  { label: 'DEPARTMENTS', val: (config.departments || []).length, sub: 'Active Units', pill: 'Structure', accent: '#0D9488', bg: '#F0FDFA', path: 'M2 18 L22 14 L42 12 L62 6 L82 3' },
                  { label: 'ACTIVE TEAMS', val: (config.teams || []).length, sub: 'Sales & Ops', pill: 'Teams', accent: '#2563EB', bg: '#EFF6FF', path: 'M2 19 L20 15 L40 12 L60 7 L82 2' },
                  { label: 'BRANCHES', val: (config.branches || []).length, sub: 'Locations', pill: 'Offices', accent: '#7C3AED', bg: '#F5F3FF', path: 'M2 16 L22 14 L42 12 L62 6 L82 3' },
                  { label: 'TOTAL STAFF', val: users.length, sub: `${users.filter((u: any) => u.role === 'Sales Manager').length} Managers`, pill: 'Workforce', accent: '#D97706', bg: '#FFFBEB', path: 'M2 15 L22 13 L42 10 L62 8 L82 4' },
                ].map((c) => (
                  <div key={c.label} className="admin-card-hover" style={{ background: c.bg, padding: '14px 16px', borderRadius: '14px', border: `1px solid ${c.accent}33`, borderTop: `4px solid ${c.accent}`, display: 'flex', flexDirection: 'column', gap: '8px' }}>
                    <div style={{ fontSize: '11px', fontWeight: 800, color: '#475569' }}>{c.label}</div>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
                      <div style={{ fontSize: '23px', fontWeight: 900, color: c.accent }}>{c.val}</div>
                      <svg width="84" height="22" viewBox="0 0 84 22" fill="none">
                        <path d={c.path} stroke={c.accent} strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
                      </svg>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
                      <span style={{ fontSize: '11.5px', fontWeight: 700, color: '#334155' }}>{c.sub}</span>
                      <span style={{ padding: '2px 8px', borderRadius: '99px', border: `1px solid ${c.accent}55`, background: '#FFFFFF', color: c.accent, fontSize: '10.5px', fontWeight: 800 }}>{c.pill}</span>
                    </div>
                  </div>
                ))}
              </div>

              <form onSubmit={handleAddOrgUnit} className="admin-card-hover" style={{ background: '#FFF', padding: '16px', borderRadius: '14px', border: '1px solid #E2E8F0', display: 'flex', flexWrap: 'wrap', gap: '10px', alignItems: 'flex-end' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '11px', fontWeight: 800, marginBottom: '4px' }}>Unit Type</label>
                  <select value={newOrgUnit.type} onChange={(e) => setNewOrgUnit({ ...newOrgUnit, type: e.target.value })} style={{ padding: '8px 10px', borderRadius: '8px', border: '1px solid #CBD5E1' }}>
                    <option value="department">Department</option>
                    <option value="team">Team</option>
                    <option value="branch">Branch</option>
                  </select>
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '11px', fontWeight: 800, marginBottom: '4px' }}>Name *</label>
                  <input required value={newOrgUnit.name} onChange={(e) => setNewOrgUnit({ ...newOrgUnit, name: e.target.value })} placeholder="e.g. West Zone Sales" style={{ padding: '8px 10px', borderRadius: '8px', border: '1px solid #CBD5E1' }} />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '11px', fontWeight: 800, marginBottom: '4px' }}>Code</label>
                  <input value={newOrgUnit.code} onChange={(e) => setNewOrgUnit({ ...newOrgUnit, code: e.target.value })} placeholder="WZS-01" style={{ padding: '8px 10px', borderRadius: '8px', border: '1px solid #CBD5E1' }} />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '11px', fontWeight: 800, marginBottom: '4px' }}>Head / Manager</label>
                  <input value={newOrgUnit.headName} onChange={(e) => setNewOrgUnit({ ...newOrgUnit, headName: e.target.value })} placeholder="Manager Name" style={{ padding: '8px 10px', borderRadius: '8px', border: '1px solid #CBD5E1' }} />
                </div>
                <button type="submit" disabled={saving} style={{ padding: '9px 16px', borderRadius: '8px', border: 'none', background: 'linear-gradient(135deg, #0F766E 0%, #0D9488 100%)', color: '#FFF', fontWeight: 800, cursor: 'pointer' }}>
                  <Plus size={14} style={{ verticalAlign: 'middle' }} /> Add Unit
                </button>
              </form>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '14px' }}>
                <div className="admin-card-hover" style={{ background: '#FFF', padding: '16px', borderRadius: '14px', border: '1px solid #E2E8F0', borderTop: '4px solid #0D9488' }}>
                  <h3 style={{ margin: '0 0 10px', fontSize: '15px', fontWeight: 900, color: '#0F766E' }}>Departments ({(config.departments || []).length})</h3>
                  {(config.departments || []).map((d: any, idx: number) => (
                    <div key={idx} style={{ padding: '10px', marginBottom: '6px', background: '#F0FDFA', borderRadius: '9px', border: '1px solid #CCFBF1', fontSize: '13px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <div><strong>{d.name}</strong> {d.code ? `(${d.code})` : ''}</div>
                      <span style={{ fontSize: '11.5px', fontWeight: 700, color: '#0F766E' }}>{d.headName || 'Unassigned'}</span>
                    </div>
                  ))}
                </div>
                <div className="admin-card-hover" style={{ background: '#FFF', padding: '16px', borderRadius: '14px', border: '1px solid #E2E8F0', borderTop: '4px solid #2563EB' }}>
                  <h3 style={{ margin: '0 0 10px', fontSize: '15px', fontWeight: 900, color: '#1D4ED8' }}>Teams ({(config.teams || []).length})</h3>
                  {(config.teams || []).map((t: any, idx: number) => (
                    <div key={idx} style={{ padding: '10px', marginBottom: '6px', background: '#EFF6FF', borderRadius: '9px', border: '1px solid #DBEAFE', fontSize: '13px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <div><strong>{t.name}</strong></div>
                      <span style={{ fontSize: '11.5px', fontWeight: 700, color: '#1D4ED8' }}>{t.managerName || 'Manager'} • {t.department || 'Sales'}</span>
                    </div>
                  ))}
                </div>
              </div>
              {/* Interactive Manager -> Executive -> Client/Lead/Deal/Quote Drill-Down */}
              <div className="admin-card-hover" style={{ background: '#FFF', padding: '18px', borderRadius: '14px', border: '1px solid #E2E8F0', borderTop: '4px solid #7C3AED' }}>
                <h3 style={{ margin: '0 0 12px', fontSize: '15px', fontWeight: 900, color: '#0F172A' }}>
                  Interactive Manager → Sales Executive → Client & Deal Drill-Down
                </h3>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                  {users.filter((u: any) => u.role === 'Sales Manager').map((mgr: any) => {
                    const mgrExecs = users.filter((e: any) => e.role === 'Sales Executive' && (e.reportingManagerName === mgr.name || e.department === mgr.department));
                    const isMgrOpen = expandedMgrId === mgr._id;
                    return (
                      <div key={mgr._id} style={{ border: '1px solid #E2E8F0', borderRadius: '12px', overflow: 'hidden' }}>
                        <button
                          type="button"
                          onClick={() => setExpandedMgrId(isMgrOpen ? null : mgr._id)}
                          style={{ width: '100%', padding: '12px 14px', background: isMgrOpen ? '#EEF2FF' : '#F8FAFC', border: 'none', display: 'flex', justifyContent: 'space-between', alignItems: 'center', cursor: 'pointer', textAlign: 'left' }}
                        >
                          <div>
                            <strong style={{ fontSize: '14px', color: '#1E3A8A' }}>{mgr.name}</strong>
                            <span style={{ fontSize: '12px', color: '#64748B', marginLeft: '8px' }}>{mgr.department || 'Sales'}</span>
                          </div>
                          <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                            <span
                              onClick={(e) => {
                                e.stopPropagation();
                                setAnalysisManager(mgr);
                              }}
                              style={{ padding: '4px 10px', borderRadius: '99px', background: '#0F766E', color: '#FFF', fontSize: '11px', fontWeight: 800, cursor: 'pointer' }}
                            >
                              Analysis & Graph
                            </span>
                            <span style={{ padding: '3px 10px', borderRadius: '99px', background: '#4F46E5', color: '#FFF', fontSize: '11.5px', fontWeight: 800 }}>
                              {mgrExecs.length} Executives {isMgrOpen ? '▲' : '▼'}
                            </span>
                          </div>
                        </button>
                        {isMgrOpen && (
                          <div style={{ padding: '12px 14px', display: 'flex', flexDirection: 'column', gap: '8px', background: '#FFF' }}>
                            {mgrExecs.map((ex: any) => {
                              const exLeads = leads.filter((l: any) => String(l.assignedTo) === String(ex._id) || l.assignedToName === ex.name);
                              const exDeals = deals.filter((d: any) => String(d.ownerId) === String(ex._id) || d.ownerName === ex.name);
                              const exQuotes = quotations.filter((q: any) => String(q.createdBy) === String(ex._id) || q.salesExecutiveName === ex.name);
                              const exRevenue = exDeals.filter((d: any) => d.stage === 'Won').reduce((sum: number, d: any) => sum + (Number(d.value) || 0), 0);
                              const exCalls = (data.callLogs || []).filter((c: any) => String(c.employeeId) === String(ex._id) || c.employeeName === ex.name).length;
                              const isExOpen = expandedExecId === ex._id;
                              return (
                                <div key={ex._id} style={{ border: '1px solid #E2E8F0', borderRadius: '10px', overflow: 'hidden' }}>
                                  <button
                                    type="button"
                                    onClick={() => setExpandedExecId(isExOpen ? null : ex._id)}
                                    style={{ width: '100%', padding: '10px 12px', background: isExOpen ? '#F0FDFA' : '#F8FAFC', border: 'none', display: 'flex', justifyContent: 'space-between', alignItems: 'center', cursor: 'pointer', textAlign: 'left', flexWrap: 'wrap', gap: '8px' }}
                                  >
                                    <div>
                                      <strong style={{ fontSize: '13px', color: '#0F172A' }}>{ex.name}</strong>
                                      <span style={{ fontSize: '11.5px', color: '#64748B', marginLeft: '8px' }}>{ex.email}</span>
                                    </div>
                                    <div style={{ display: 'flex', gap: '6px', fontSize: '11px', fontWeight: 800, flexWrap: 'wrap' }}>
                                      <span style={{ padding: '2px 8px', borderRadius: '99px', background: '#FFFBEB', color: '#B45309' }}>{exLeads.length} Leads</span>
                                      <span style={{ padding: '2px 8px', borderRadius: '99px', background: '#ECFDF5', color: '#047857' }}>{exDeals.length} Deals</span>
                                      <span style={{ padding: '2px 8px', borderRadius: '99px', background: '#EFF6FF', color: '#1D4ED8' }}>{exQuotes.length} Quotes</span>
                                      <span style={{ padding: '2px 8px', borderRadius: '99px', background: '#F5F3FF', color: '#6D28D9' }}>₹{exRevenue.toLocaleString('en-IN')} Rev</span>
                                      <span
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          setInfoExec(ex);
                                        }}
                                        style={{ padding: '2px 9px', borderRadius: '99px', background: '#0F766E', color: '#FFF', cursor: 'pointer' }}
                                      >
                                        Info
                                      </span>
                                    </div>
                                  </button>
                                  {isExOpen && (
                                    <div style={{ padding: '10px 12px', background: '#FFF', fontSize: '12px', color: '#334155', borderTop: '1px solid #F1F5F9' }}>
                                      <div><strong>Handled Clients / Leads ({exLeads.length}):</strong> {Array.from(new Set(exLeads.map((l: any) => l.name || l.company || l.email).filter(Boolean))).join(', ') || 'None assigned yet'}</div>
                                      <div style={{ marginTop: '4px' }}><strong>Active / Confirmed Deals ({exDeals.length}):</strong> {Array.from(new Set(exDeals.map((d: any) => `${d.title || d.name} (${d.stage})`))).join(', ') || 'No deals yet'}</div>
                                      <div style={{ marginTop: '4px' }}><strong>Calls:</strong> {exCalls} • <strong>Follow-ups:</strong> {(data.followUps || []).filter((f: any) => String(f.employee?._id || f.employeeId || f.employee) === String(ex._id)).length} • <strong>Quotes:</strong> {exQuotes.length} • <strong>Won Revenue:</strong> ₹{exRevenue.toLocaleString('en-IN')}</div>
                                    </div>
                                  )}
                                </div>
                              );
                            })}
                            {mgrExecs.length === 0 && <div style={{ fontSize: '12.5px', color: '#64748B' }}>No Sales Executives under this manager.</div>}
                          </div>
                        )}
                      </div>
                    );
                  })}
                  {users.filter((u: any) => u.role === 'Sales Manager').length === 0 && (
                    <div style={{ fontSize: '12.5px', color: '#64748B' }}>No Sales Managers found.</div>
                  )}
                </div>
              </div>
              {/* Leads by Source & Manager-wise Team Graph */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '16px' }}>
                <div className="admin-card-hover" style={{ background: '#FFF', padding: '18px', borderRadius: '14px', border: '1px solid #E2E8F0' }}>
                  <div style={{ fontWeight: 900, fontSize: '15px', marginBottom: '12px', color: '#0F172A' }}>
                    Leads by Source ({leads.length} Total)
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                    {Object.entries(
                      leads.reduce((acc: Record<string, number>, l: any) => {
                        const src = l.source || 'Website';
                        acc[src] = (acc[src] || 0) + 1;
                        return acc;
                      }, {})
                    ).map(([src, cnt]: [string, any], i) => {
                      const colors = ['#0D9488', '#2563EB', '#D97706', '#7C3AED', '#E11D48', '#059669'];
                      const pct = leads.length ? Math.round((cnt / leads.length) * 100) : 0;
                      return (
                        <div key={src} style={{ fontSize: '12.5px' }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 700, marginBottom: '4px' }}>
                            <span>{src}</span>
                            <span>{cnt} ({pct}%)</span>
                          </div>
                          <div style={{ height: '7px', background: '#F1F5F9', borderRadius: '99px', overflow: 'hidden' }}>
                            <div style={{ width: `${pct}%`, height: '100%', background: colors[i % colors.length], borderRadius: '99px' }} />
                          </div>
                        </div>
                      );
                    })}
                    {leads.length === 0 && <div style={{ fontSize: '12.5px', color: '#64748B' }}>No leads recorded yet.</div>}
                  </div>
                </div>

                <div className="admin-card-hover" style={{ background: '#FFF', padding: '18px', borderRadius: '14px', border: '1px solid #E2E8F0' }}>
                  <div style={{ fontWeight: 900, fontSize: '15px', marginBottom: '12px', color: '#0F172A' }}>
                    Manager-wise Team & Executives
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                    {users.filter((u: any) => u.role === 'Sales Manager').map((mgr: any) => {
                      const execCount = users.filter((e: any) => e.role === 'Sales Executive' && (e.reportingManagerName === mgr.name || e.department === mgr.department)).length;
                      return (
                        <div key={mgr._id} style={{ padding: '10px 12px', background: '#F8FAFC', borderRadius: '10px', border: '1px solid #E2E8F0', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                          <div>
                            <div style={{ fontWeight: 800, fontSize: '13px' }}>{mgr.name}</div>
                            <div style={{ fontSize: '11.5px', color: '#64748B' }}>{mgr.department || 'Sales'}</div>
                          </div>
                          <span style={{ padding: '4px 10px', borderRadius: '99px', background: '#EEF2FF', color: '#4338CA', fontWeight: 800, fontSize: '12px' }}>
                            {execCount} Executives
                          </span>
                        </div>
                      );
                    })}
                    {users.filter((u: any) => u.role === 'Sales Manager').length === 0 && (
                      <div style={{ fontSize: '12.5px', color: '#64748B' }}>No Sales Managers found.</div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* 4B. SALES EXECUTIVE DESK ADMINISTRATION */}
          {activeGroup === 'portals' && activeItem === 'sales-exec-desk' && (() => {
            const execs = users.filter((u: any) => u.role === 'Sales Executive');
            return (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: '12px' }}>
                  {[
                    { label: 'SALES EXECUTIVES', val: execs.length, sub: `${execs.filter((e: any) => e.accountStatus === 'Approved').length} Active`, pill: 'Workforce', accent: '#7C3AED', bg: '#F5F3FF', path: 'M2 18 L22 14 L42 12 L62 6 L82 3' },
                    { label: 'ASSIGNED LEADS', val: leads.filter((l: any) => l.assignedTo).length, sub: `${leads.length} Total Leads`, pill: 'Workload', accent: '#D97706', bg: '#FFFBEB', path: 'M2 19 L20 15 L40 12 L60 7 L82 2' },
                    { label: 'ACTIVE DEALS', val: deals.length, sub: `${kpis.wonDeals ?? 0} Won`, pill: 'Pipeline', accent: '#2563EB', bg: '#EFF6FF', path: 'M2 16 L22 14 L42 12 L62 6 L82 3' },
                    { label: 'TOTAL QUOTATIONS', val: quotations.length, sub: 'Exec Proposals', pill: 'Quotes', accent: '#059669', bg: '#ECFDF5', path: 'M2 15 L22 13 L42 10 L62 8 L82 4' },
                  ].map((c) => (
                    <div key={c.label} className="admin-card-hover" style={{ background: c.bg, padding: '14px 16px', borderRadius: '14px', border: `1px solid ${c.accent}33`, borderTop: `4px solid ${c.accent}`, display: 'flex', flexDirection: 'column', gap: '8px' }}>
                      <div style={{ fontSize: '11px', fontWeight: 800, color: '#475569' }}>{c.label}</div>
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
                        <div style={{ fontSize: '23px', fontWeight: 900, color: c.accent }}>{c.val}</div>
                        <svg width="84" height="22" viewBox="0 0 84 22" fill="none">
                          <path d={c.path} stroke={c.accent} strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
                        </svg>
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
                        <span style={{ fontSize: '11.5px', fontWeight: 700, color: '#334155' }}>{c.sub}</span>
                        <span style={{ padding: '2px 8px', borderRadius: '99px', border: `1px solid ${c.accent}55`, background: '#FFFFFF', color: c.accent, fontSize: '10.5px', fontWeight: 800 }}>{c.pill}</span>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="admin-card-hover" style={{ background: '#FFF', padding: '18px', borderRadius: '14px', border: '1px solid #E2E8F0', overflowX: 'auto' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px', flexWrap: 'wrap', gap: '8px' }}>
                    <h3 style={{ margin: 0, fontSize: '15px', fontWeight: 900 }}>Sales Executive Workload & Performance ({execs.length})</h3>
                    <button type="button" onClick={() => exportCsv(execs, 'sales-executives.csv')} style={{ padding: '7px 12px', borderRadius: '8px', border: '1px solid #CBD5E1', background: '#F8FAFC', fontWeight: 700, fontSize: '12px', cursor: 'pointer' }}>Export CSV</button>
                  </div>
                  <table className="admin-desktop-only" style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px' }}>
                    <thead>
                      <tr style={{ background: '#F8FAFC', borderBottom: '2px solid #E2E8F0', textAlign: 'left' }}>
                        <th style={{ padding: '10px' }}>Executive</th>
                        <th style={{ padding: '10px' }}>Leads / Deals</th>
                        <th style={{ padding: '10px' }}>Target</th>
                        <th style={{ padding: '10px' }}>Status</th>
                        <th style={{ padding: '10px' }}>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {execs.map((ex: any) => {
                        const exLeads = leads.filter((l: any) => String(l.assignedTo) === String(ex._id) || l.assignedToName === ex.name).length;
                        const exDeals = deals.filter((d: any) => String(d.ownerId) === String(ex._id) || d.ownerName === ex.name).length;
                        return (
                          <tr key={ex._id} style={{ borderBottom: '1px solid #F1F5F9' }}>
                            <td style={{ padding: '10px' }}>
                              <div style={{ fontWeight: 800 }}>{ex.name}</div>
                              <div style={{ fontSize: '11.5px', color: '#64748B' }}>{ex.email}</div>
                            </td>
                            <td style={{ padding: '10px', fontWeight: 700 }}>{exLeads} Leads • {exDeals} Deals</td>
                            <td style={{ padding: '10px', fontWeight: 700 }}>₹{Number(ex.monthlySalesTarget || 500000).toLocaleString('en-IN')}</td>
                            <td style={{ padding: '10px' }}>
                              <span style={{ padding: '3px 9px', borderRadius: '99px', fontSize: '11px', fontWeight: 800, background: ex.accountStatus === 'Approved' ? '#DCFCE7' : '#FEF3C7', color: ex.accountStatus === 'Approved' ? '#166534' : '#92400E' }}>
                                {ex.accountStatus || 'Approved'}
                              </span>
                            </td>
                            <td style={{ padding: '10px', display: 'flex', gap: '6px' }}>
                              <button type="button" onClick={() => setInfoExec(ex)} style={{ padding: '4px 8px', borderRadius: '6px', border: 'none', background: '#0F766E', color: '#FFF', fontSize: '11px', fontWeight: 700, cursor: 'pointer' }}>Info</button>
                              <button type="button" onClick={() => setViewingUser(ex)} style={{ padding: '4px 8px', borderRadius: '6px', border: '1px solid #99F6E4', background: '#F0FDFA', color: '#0F766E', fontSize: '11px', fontWeight: 700, cursor: 'pointer' }}>View</button>
                              <button type="button" onClick={() => setEditingUser({ ...ex })} style={{ padding: '4px 8px', borderRadius: '6px', border: '1px solid #93C5FD', background: '#EFF6FF', color: '#1E40AF', fontSize: '11px', fontWeight: 700, cursor: 'pointer' }}>Edit</button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                  <div className="admin-mobile-only">
                    {users.filter((u: any) => u.role === 'Sales Executive').map((ex: any) => {
                      const exLeads = leads.filter((l: any) => String(l.assignedTo?._id || l.assignedTo || '') === String(ex._id)).length;
                      const exDeals = deals.filter((d: any) => String(d.assignedTo?._id || d.assignedTo || '') === String(ex._id)).length;
                      return (
                        <div key={`mob-${ex._id}`} style={{ padding: '12px', borderRadius: '12px', border: '1px solid #E2E8F0', background: '#F8FAFC', display: 'grid', gap: '8px' }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
                            <div>
                              <div style={{ fontWeight: 800, fontSize: '13.5px', color: '#0F172A' }}>{ex.name}</div>
                              <div style={{ fontSize: '11px', color: '#64748B' }}>{ex.email}</div>
                            </div>
                            <span style={{ padding: '3px 9px', borderRadius: '99px', fontSize: '10.5px', fontWeight: 800, background: ex.accountStatus === 'Approved' ? '#DCFCE7' : '#FEF3C7', color: ex.accountStatus === 'Approved' ? '#166534' : '#92400E' }}>{ex.accountStatus || 'Approved'}</span>
                          </div>
                          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '11.5px', fontWeight: 700, color: '#334155' }}>
                            <span>{exLeads} Leads • {exDeals} Deals</span>
                            <span>Target: ₹{Number(ex.monthlySalesTarget || 500000).toLocaleString('en-IN')}</span>
                          </div>
                          <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                            <button type="button" onClick={() => setSelectedExecRankId(selectedExecRankId === String(ex._id) ? '' : String(ex._id))} style={{ padding: '5px 9px', borderRadius: '6px', border: 'none', background: '#4F46E5', color: '#FFF', fontSize: '11px', fontWeight: 700, cursor: 'pointer' }}>Rank &amp; Graph</button>
                            <button type="button" onClick={() => setInfoExec(ex)} style={{ padding: '5px 9px', borderRadius: '6px', border: 'none', background: '#0F766E', color: '#FFF', fontSize: '11px', fontWeight: 700, cursor: 'pointer' }}>Info</button>
                            <button type="button" onClick={() => setViewingUser(ex)} style={{ padding: '5px 9px', borderRadius: '6px', border: '1px solid #99F6E4', background: '#F0FDFA', color: '#0F766E', fontSize: '11px', fontWeight: 700, cursor: 'pointer' }}>View</button>
                            <button type="button" onClick={() => setEditingUser({ ...ex })} style={{ padding: '5px 9px', borderRadius: '6px', border: '1px solid #93C5FD', background: '#EFF6FF', color: '#1E40AF', fontSize: '11px', fontWeight: 700, cursor: 'pointer' }}>Edit</button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            );
          })()}

          {/* 4C. SALES MANAGER DESK ADMINISTRATION */}
          {activeGroup === 'portals' && activeItem === 'sales-manager-desk' && (() => {
            const mgrs = users.filter((u: any) => ['Sales Manager', 'Manager'].includes(u.role) && u.accountStatus === 'Approved' && u.isActive !== false);
            return (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: '12px' }}>
                  {[
                    { label: 'SALES MANAGERS', val: mgrs.length, sub: `${mgrs.filter((m: any) => m.accountStatus === 'Approved').length} Active`, pill: 'Leadership', accent: '#1D4ED8', bg: '#EFF6FF', path: 'M2 18 L22 14 L42 12 L62 6 L82 3' },
                    { label: 'TEAM EXECUTIVES', val: users.filter((u: any) => u.role === 'Sales Executive').length, sub: 'Managed Staff', pill: 'Teams', accent: '#0D9488', bg: '#F0FDFA', path: 'M2 19 L20 15 L40 12 L60 7 L82 2' },
                    { label: 'TEAM PIPELINE', val: `₹${Number(kpis.pipelineValue || 0).toLocaleString('en-IN')}`, sub: `${deals.length} Deals`, pill: 'Pipeline', accent: '#059669', bg: '#ECFDF5', path: 'M2 16 L22 14 L42 12 L62 6 L82 3' },
                    { label: 'MAX DISCOUNT LIMIT', val: `${config.maxDiscountPercent ?? 15}%`, sub: 'Delegated Authority', pill: 'Policy', accent: '#D97706', bg: '#FFFBEB', path: 'M2 15 L22 13 L42 10 L62 8 L82 4' },
                  ].map((c) => (
                    <div key={c.label} className="admin-card-hover" style={{ background: c.bg, padding: '14px 16px', borderRadius: '14px', border: `1px solid ${c.accent}33`, borderTop: `4px solid ${c.accent}`, display: 'flex', flexDirection: 'column', gap: '8px' }}>
                      <div style={{ fontSize: '11px', fontWeight: 800, color: '#475569' }}>{c.label}</div>
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
                        <div style={{ fontSize: '23px', fontWeight: 900, color: c.accent }}>{c.val}</div>
                        <svg width="84" height="22" viewBox="0 0 84 22" fill="none">
                          <path d={c.path} stroke={c.accent} strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
                        </svg>
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
                        <span style={{ fontSize: '11.5px', fontWeight: 700, color: '#334155' }}>{c.sub}</span>
                        <span style={{ padding: '2px 8px', borderRadius: '99px', border: `1px solid ${c.accent}55`, background: '#FFFFFF', color: c.accent, fontSize: '10.5px', fontWeight: 800 }}>{c.pill}</span>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="admin-card-hover" style={{ background: '#FFF', padding: '18px', borderRadius: '14px', border: '1px solid #E2E8F0', overflowX: 'auto' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px', flexWrap: 'wrap', gap: '8px' }}>
                    <h3 style={{ margin: 0, fontSize: '15px', fontWeight: 900 }}>Sales Managers & Authority ({mgrs.length})</h3>
                    <button type="button" onClick={() => exportCsv(mgrs, 'sales-managers.csv')} style={{ padding: '7px 12px', borderRadius: '8px', border: '1px solid #CBD5E1', background: '#F8FAFC', fontWeight: 700, fontSize: '12px', cursor: 'pointer' }}>Export CSV</button>
                  </div>
                  <table className="admin-desktop-only" style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px' }}>
                    <thead>
                      <tr style={{ background: '#F8FAFC', borderBottom: '2px solid #E2E8F0', textAlign: 'left' }}>
                        <th style={{ padding: '10px' }}>Manager</th>
                        <th style={{ padding: '10px' }}>Team Size</th>
                        <th style={{ padding: '10px' }}>Monthly Target</th>
                        <th style={{ padding: '10px' }}>Status</th>
                        <th style={{ padding: '10px' }}>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {mgrs.map((m: any) => {
                        const teamCount = users.filter((e: any) => e.role === 'Sales Executive' && (e.reportingManagerName === m.name || e.department === m.department)).length;
                        return (
                          <tr key={m._id} style={{ borderBottom: '1px solid #F1F5F9' }}>
                            <td style={{ padding: '10px' }}>
                              <div style={{ fontWeight: 800 }}>{m.name}</div>
                              <div style={{ fontSize: '11.5px', color: '#64748B' }}>{m.email} • {m.department || 'Sales'}</div>
                            </td>
                            <td style={{ padding: '10px', fontWeight: 700 }}>{teamCount} Executives</td>
                            <td style={{ padding: '10px', fontWeight: 700 }}>₹{Number(m.monthlySalesTarget || 2500000).toLocaleString('en-IN')}</td>
                            <td style={{ padding: '10px' }}>
                              <span style={{ padding: '3px 9px', borderRadius: '99px', fontSize: '11px', fontWeight: 800, background: '#DCFCE7', color: '#166534' }}>{m.accountStatus || 'Approved'}</span>
                            </td>
                            <td style={{ padding: '10px', display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                              <button type="button" onClick={() => setAnalysisManager(m)} style={{ padding: '4px 8px', borderRadius: '6px', border: 'none', background: '#0F766E', color: '#FFF', fontSize: '11px', fontWeight: 700, cursor: 'pointer' }}>Analysis & Graph</button>
                              <button type="button" onClick={() => setTargetModal({ managerId: m._id, managerName: m.name, target: m.monthlySalesTarget || 2500000 })} style={{ padding: '4px 8px', borderRadius: '6px', border: '1px solid #FDE68A', background: '#FFFBEB', color: '#B45309', fontSize: '11px', fontWeight: 700, cursor: 'pointer' }}>Set Target</button>
                              <button type="button" onClick={() => setViewingUser(m)} style={{ padding: '4px 8px', borderRadius: '6px', border: '1px solid #99F6E4', background: '#F0FDFA', color: '#0F766E', fontSize: '11px', fontWeight: 700, cursor: 'pointer' }}>View</button>
                              <button type="button" onClick={() => setEditingUser({ ...m })} style={{ padding: '4px 8px', borderRadius: '6px', border: '1px solid #93C5FD', background: '#EFF6FF', color: '#1E40AF', fontSize: '11px', fontWeight: 700, cursor: 'pointer' }}>Edit</button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                  <div className="admin-mobile-only">
                    {users.filter((u: any) => u.role === 'Sales Executive').map((ex: any) => {
                      const exLeads = leads.filter((l: any) => String(l.assignedTo?._id || l.assignedTo || '') === String(ex._id)).length;
                      const exDeals = deals.filter((d: any) => String(d.assignedTo?._id || d.assignedTo || '') === String(ex._id)).length;
                      return (
                        <div key={`mob-${ex._id}`} style={{ padding: '12px', borderRadius: '12px', border: '1px solid #E2E8F0', background: '#F8FAFC', display: 'grid', gap: '8px' }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
                            <div>
                              <div style={{ fontWeight: 800, fontSize: '13.5px', color: '#0F172A' }}>{ex.name}</div>
                              <div style={{ fontSize: '11px', color: '#64748B' }}>{ex.email}</div>
                            </div>
                            <span style={{ padding: '3px 9px', borderRadius: '99px', fontSize: '10.5px', fontWeight: 800, background: ex.accountStatus === 'Approved' ? '#DCFCE7' : '#FEF3C7', color: ex.accountStatus === 'Approved' ? '#166534' : '#92400E' }}>{ex.accountStatus || 'Approved'}</span>
                          </div>
                          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '11.5px', fontWeight: 700, color: '#334155' }}>
                            <span>{exLeads} Leads • {exDeals} Deals</span>
                            <span>Target: ₹{Number(ex.monthlySalesTarget || 500000).toLocaleString('en-IN')}</span>
                          </div>
                          <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                            <button type="button" onClick={() => setSelectedExecRankId(selectedExecRankId === String(ex._id) ? '' : String(ex._id))} style={{ padding: '5px 9px', borderRadius: '6px', border: 'none', background: '#4F46E5', color: '#FFF', fontSize: '11px', fontWeight: 700, cursor: 'pointer' }}>Rank &amp; Graph</button>
                            <button type="button" onClick={() => setInfoExec(ex)} style={{ padding: '5px 9px', borderRadius: '6px', border: 'none', background: '#0F766E', color: '#FFF', fontSize: '11px', fontWeight: 700, cursor: 'pointer' }}>Info</button>
                            <button type="button" onClick={() => setViewingUser(ex)} style={{ padding: '5px 9px', borderRadius: '6px', border: '1px solid #99F6E4', background: '#F0FDFA', color: '#0F766E', fontSize: '11px', fontWeight: 700, cursor: 'pointer' }}>View</button>
                            <button type="button" onClick={() => setEditingUser({ ...ex })} style={{ padding: '5px 9px', borderRadius: '6px', border: '1px solid #93C5FD', background: '#EFF6FF', color: '#1E40AF', fontSize: '11px', fontWeight: 700, cursor: 'pointer' }}>Edit</button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            );
          })()}

          {/* 4D. APPROVAL CENTER */}
          {activeGroup === 'portals' && activeItem === 'pending-approvals' && (() => {
            const pendingAccounts = filteredUsers.filter((u: any) => u.accountStatus === 'Pending');
            const pendingQuotes = quotations.filter((q: any) => q.status === 'Pending Approval' || q.status === 'Pending');
            return (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: '12px' }}>
                  {[
                    { label: 'PENDING ACCOUNTS', val: pendingAccounts.length, sub: 'User Access', pill: 'Review', accent: '#D97706', bg: '#FFFBEB', path: 'M2 18 L22 14 L42 12 L62 6 L82 3' },
                    { label: 'PENDING QUOTATIONS', val: pendingQuotes.length, sub: `${quotations.length} Total Quotes`, pill: 'Pricing', accent: '#7C3AED', bg: '#F5F3FF', path: 'M2 19 L20 15 L40 12 L60 7 L82 2' },
                    { label: 'APPROVED USERS', val: users.filter((u: any) => u.accountStatus === 'Approved').length, sub: 'Active Staff', pill: 'Verified', accent: '#059669', bg: '#ECFDF5', path: 'M2 16 L22 14 L42 12 L62 6 L82 3' },
                    { label: 'AUDIT LOGS', val: (config.auditLogs || []).length, sub: 'Governance', pill: 'Tracked', accent: '#0D9488', bg: '#F0FDFA', path: 'M2 15 L22 13 L42 10 L62 8 L82 4' },
                  ].map((c) => (
                    <div key={c.label} className="admin-card-hover" style={{ background: c.bg, padding: '14px 16px', borderRadius: '14px', border: `1px solid ${c.accent}33`, borderTop: `4px solid ${c.accent}`, display: 'flex', flexDirection: 'column', gap: '8px' }}>
                      <div style={{ fontSize: '11px', fontWeight: 800, color: '#475569' }}>{c.label}</div>
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
                        <div style={{ fontSize: '23px', fontWeight: 900, color: c.accent }}>{c.val}</div>
                        <svg width="84" height="22" viewBox="0 0 84 22" fill="none">
                          <path d={c.path} stroke={c.accent} strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
                        </svg>
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
                        <span style={{ fontSize: '11.5px', fontWeight: 700, color: '#334155' }}>{c.sub}</span>
                        <span style={{ padding: '2px 8px', borderRadius: '99px', border: `1px solid ${c.accent}55`, background: '#FFFFFF', color: c.accent, fontSize: '10.5px', fontWeight: 800 }}>{c.pill}</span>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="admin-card-hover" style={{ background: '#FFF', padding: '18px', borderRadius: '14px', border: '1px solid #E2E8F0', overflowX: 'auto' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px', flexWrap: 'wrap', gap: '8px' }}>
                    <h3 style={{ margin: 0, fontSize: '15px', fontWeight: 900 }}>Pending Account Approvals ({pendingAccounts.length})</h3>
                    <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                      <input value={userSearch} onChange={(e) => setUserSearch(e.target.value)} placeholder="Search applicant..." style={{ padding: '6px 10px', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '12px' }} />
                      <button type="button" onClick={() => setViewMode('table')} style={{ padding: '6px 12px', borderRadius: '8px', border: '1px solid #CBD5E1', background: viewMode === 'table' ? '#0F766E' : '#F8FAFC', color: viewMode === 'table' ? '#FFF' : '#0F172A', fontWeight: 700, fontSize: '12px', cursor: 'pointer' }}>Table</button>
                      <button type="button" onClick={() => setViewMode('cards')} style={{ padding: '6px 12px', borderRadius: '8px', border: '1px solid #CBD5E1', background: viewMode === 'cards' ? '#0F766E' : '#F8FAFC', color: viewMode === 'cards' ? '#FFF' : '#0F172A', fontWeight: 700, fontSize: '12px', cursor: 'pointer' }}>Cards</button>
                    </div>
                  </div>
                  <table className="admin-desktop-only" style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px' }}>
                    <thead>
                      <tr style={{ background: '#F8FAFC', borderBottom: '2px solid #E2E8F0', textAlign: 'left' }}>
                        <th style={{ padding: '10px' }}>Applicant</th>
                        <th style={{ padding: '10px' }}>Role</th>
                        <th style={{ padding: '10px' }}>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {pendingAccounts.map((u: any) => (
                        <tr key={u._id} style={{ borderBottom: '1px solid #F1F5F9' }}>
                          <td style={{ padding: '10px' }}><strong>{u.name}</strong><div style={{ fontSize: '11.5px', color: '#64748B' }}>{u.email}</div></td>
                          <td style={{ padding: '10px', fontWeight: 700 }}>{u.role}</td>
                          <td style={{ padding: '10px', display: 'flex', gap: '6px' }}>
                            <button type="button" disabled={saving} onClick={() => { if (u.role === 'Sales Executive') { setApproveManagerName(u.reportingManagerName || users.find((m: any) => m.role === 'Sales Manager')?.name || ''); setApproveModalUser(u); } else { handleUserStatus(u._id, 'Approved'); } }} style={{ padding: '5px 10px', borderRadius: '6px', border: 'none', background: '#059669', color: '#FFF', fontSize: '11.5px', fontWeight: 700, cursor: 'pointer' }}>Approve</button>
                            <button type="button" disabled={saving} onClick={() => handleUserStatus(u._id, 'Suspended')} style={{ padding: '5px 10px', borderRadius: '6px', border: '1px solid #FCA5A5', background: '#FEF2F2', color: '#991B1B', fontSize: '11.5px', fontWeight: 700, cursor: 'pointer' }}>Reject</button>
                          </td>
                        </tr>
                      ))}
                      {pendingAccounts.length === 0 && (
                        <tr><td colSpan={3} style={{ padding: '16px', textAlign: 'center', color: '#64748B' }}>No pending account approvals.</td></tr>
                      )}
                    </tbody>
                  </table>
                  <div className="admin-mobile-only">
                    {users.filter((u: any) => u.role === 'Sales Executive').map((ex: any) => {
                      const exLeads = leads.filter((l: any) => String(l.assignedTo?._id || l.assignedTo || '') === String(ex._id)).length;
                      const exDeals = deals.filter((d: any) => String(d.assignedTo?._id || d.assignedTo || '') === String(ex._id)).length;
                      return (
                        <div key={`mob-${ex._id}`} style={{ padding: '12px', borderRadius: '12px', border: '1px solid #E2E8F0', background: '#F8FAFC', display: 'grid', gap: '8px' }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
                            <div>
                              <div style={{ fontWeight: 800, fontSize: '13.5px', color: '#0F172A' }}>{ex.name}</div>
                              <div style={{ fontSize: '11px', color: '#64748B' }}>{ex.email}</div>
                            </div>
                            <span style={{ padding: '3px 9px', borderRadius: '99px', fontSize: '10.5px', fontWeight: 800, background: ex.accountStatus === 'Approved' ? '#DCFCE7' : '#FEF3C7', color: ex.accountStatus === 'Approved' ? '#166534' : '#92400E' }}>{ex.accountStatus || 'Approved'}</span>
                          </div>
                          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '11.5px', fontWeight: 700, color: '#334155' }}>
                            <span>{exLeads} Leads • {exDeals} Deals</span>
                            <span>Target: ₹{Number(ex.monthlySalesTarget || 500000).toLocaleString('en-IN')}</span>
                          </div>
                          <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                            <button type="button" onClick={() => setSelectedExecRankId(selectedExecRankId === String(ex._id) ? '' : String(ex._id))} style={{ padding: '5px 9px', borderRadius: '6px', border: 'none', background: '#4F46E5', color: '#FFF', fontSize: '11px', fontWeight: 700, cursor: 'pointer' }}>Rank &amp; Graph</button>
                            <button type="button" onClick={() => setInfoExec(ex)} style={{ padding: '5px 9px', borderRadius: '6px', border: 'none', background: '#0F766E', color: '#FFF', fontSize: '11px', fontWeight: 700, cursor: 'pointer' }}>Info</button>
                            <button type="button" onClick={() => setViewingUser(ex)} style={{ padding: '5px 9px', borderRadius: '6px', border: '1px solid #99F6E4', background: '#F0FDFA', color: '#0F766E', fontSize: '11px', fontWeight: 700, cursor: 'pointer' }}>View</button>
                            <button type="button" onClick={() => setEditingUser({ ...ex })} style={{ padding: '5px 9px', borderRadius: '6px', border: '1px solid #93C5FD', background: '#EFF6FF', color: '#1E40AF', fontSize: '11px', fontWeight: 700, cursor: 'pointer' }}>Edit</button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            );
          })()}

          {activeGroup === 'sales-admin' && activeItem === 'followup-health' && <FollowupHealthPanel followUps={data?.followUps} tasks={data?.tasks} leads={data?.leads} staff={data?.users} />}
          {activeGroup === 'sales-admin' && activeItem === 'support-conversations' && <SupportHealthPanel tickets={data?.tickets} conversations={data?.conversations} customers={data?.customers} staff={data?.users} onReply={async (ticketId, message, isInternalNote = false) => { const res = await fetch(`${apiBaseUrl}/crm/tickets/${ticketId}/reply`, { method: 'POST', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ message, isInternalNote }) }); const json = await res.json().catch(() => ({})); if (!res.ok || !json.success) throw new Error(json.message || 'Could not send reply.'); await fetchDashboard(); }} />}
          {activeGroup === 'sales-admin' && activeItem === 'customer-documents' && <DocumentsRepositoryPanel apiBaseUrl={apiBaseUrl} token={token} title="Company customer documents" />}

          {/* 5. LEADS & MANAGER ASSIGNMENT */}
          {activeGroup === 'sales-admin' && activeItem === 'lead-management' && (() => {
            const mgrs = users.filter((u: any) => u.role === 'Sales Manager');
            return (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: '12px' }}>
                  {[
                    { label: 'TOTAL LEADS', val: leads.length, sub: 'All Sources', pill: 'Incoming', accent: '#0D9488', bg: '#F0FDFA', path: 'M2 18 L22 14 L42 12 L62 6 L82 3' },
                    { label: 'UNASSIGNED LEADS', val: leads.filter((l: any) => !l.assignedManagerId && !l.assignedTo).length, sub: 'Needs Manager', pill: 'Pending', accent: '#D97706', bg: '#FFFBEB', path: 'M2 19 L20 15 L40 12 L60 7 L82 2' },
                    { label: 'ASSIGNED TO MANAGERS', val: leads.filter((l: any) => l.assignedManagerId).length, sub: `${mgrs.length} Managers`, pill: 'Distributed', accent: '#2563EB', bg: '#EFF6FF', path: 'M2 16 L22 14 L42 12 L62 6 L82 3' },
                    { label: 'ASSIGNED TO EXECS', val: leads.filter((l: any) => l.assignedTo).length, sub: 'Active Sales', pill: 'In Progress', accent: '#059669', bg: '#ECFDF5', path: 'M2 15 L22 13 L42 10 L62 8 L82 4' },
                  ].map((c) => (
                    <div key={c.label} className="admin-card-hover" style={{ background: c.bg, padding: '14px 16px', borderRadius: '14px', border: `1px solid ${c.accent}33`, borderTop: `4px solid ${c.accent}`, display: 'flex', flexDirection: 'column', gap: '8px' }}>
                      <div style={{ fontSize: '11px', fontWeight: 800, color: '#475569' }}>{c.label}</div>
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
                        <div style={{ fontSize: '23px', fontWeight: 900, color: c.accent }}>{c.val}</div>
                        <svg width="84" height="22" viewBox="0 0 84 22" fill="none">
                          <path d={c.path} stroke={c.accent} strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
                        </svg>
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
                        <span style={{ fontSize: '11.5px', fontWeight: 700, color: '#334155' }}>{c.sub}</span>
                        <span style={{ padding: '2px 8px', borderRadius: '99px', border: `1px solid ${c.accent}55`, background: '#FFFFFF', color: c.accent, fontSize: '10.5px', fontWeight: 800 }}>{c.pill}</span>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="admin-card-hover" style={{ background: '#FFF', padding: '18px', borderRadius: '14px', border: '1px solid #E2E8F0', overflowX: 'auto' }}>
                  <h3 style={{ margin: '0 0 12px', fontSize: '15px', fontWeight: 900 }}>Distribute Leads to Sales Managers ({leads.length})</h3>
                  <table className="admin-desktop-only" style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px' }}>
                    <thead>
                      <tr style={{ background: '#F8FAFC', borderBottom: '2px solid #E2E8F0', textAlign: 'left' }}>
                        <th style={{ padding: '10px' }}>Lead / Customer</th>
                        <th style={{ padding: '10px' }}>Source</th>
                        <th style={{ padding: '10px' }}>Assigned Manager</th>
                        <th style={{ padding: '10px' }}>Distribute to Manager</th>
                        <th style={{ padding: '10px' }}>Sales Employee</th>
                      </tr>
                    </thead>
                    <tbody>
                      {leads.map((l: any) => (
                        <tr key={l._id} onClick={() => setSelectedLead(l)} style={{ borderBottom: '1px solid #F1F5F9', cursor: 'pointer' }}>
                          <td style={{ padding: '10px' }}><strong>{l.name || l.customerName || l.company || 'Lead'}</strong><div style={{ fontSize: '11.5px', color: '#64748B' }}>{l.email || l.mobile || l.phone || ''}</div></td>
                          <td style={{ padding: '10px', fontWeight: 700 }}>{l.source || 'Website'}</td>
                          <td style={{ padding: '10px' }}>{l.assignedManagerName || 'Unassigned'}</td>
                          <td style={{ padding: '10px' }} onClick={(e) => e.stopPropagation()}>
                            <select
                              disabled={saving}
                              value={l.assignedManagerId || ''}
                              onChange={(e) => handleAssignLeadToManager(l._id, e.target.value)}
                              style={{ padding: '6px 10px', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '12px', fontWeight: 700 }}
                            >
                              <option value="">Select Sales Manager...</option>
                              {mgrs.map((m: any) => (
                                <option key={m._id} value={m._id}>{m.name} ({m.department || 'Sales'})</option>
                              ))}
                            </select>
                          </td>
                          <td style={{ padding: '10px' }} onClick={(e) => e.stopPropagation()}>
                            {(() => {
                              const rowManager = mgrs.find((manager: any) => String(manager._id) === String(l.assignedManagerId || ''));
                              const teamEmployees = rowManager ? users.filter((user: any) => ['Sales Executive', 'Sales Employee'].includes(user.role) && user.accountStatus === 'Approved' && user.isActive !== false && (String(user.reportingManagerId || '') === String(rowManager._id) || user.reportingManagerName === rowManager.name)) : [];
                              return <select
                                disabled={saving || !rowManager}
                                value={l.assignedTo || ''}
                                aria-label={`Assign Sales Employee for ${l.leadId || l.customerName || 'lead'}`}
                                onChange={(e) => handleAssignLeadToEmployee(l._id, rowManager?._id || '', e.target.value)}
                                style={{ padding: '6px 10px', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '12px', fontWeight: 700, minWidth: '160px' }}
                              >
                                <option value="">{rowManager ? 'Select Sales Employee...' : 'Select Manager first'}</option>
                                {teamEmployees.map((employee: any) => <option key={employee._id} value={employee._id}>{employee.name}</option>)}
                              </select>;
                            })()}
                          </td>
                        </tr>
                      ))}
                      {leads.length === 0 && (
                        <tr><td colSpan={5} style={{ padding: '16px', textAlign: 'center', color: '#64748B' }}>No leads found.</td></tr>
                      )}
                    </tbody>
                  </table>
                  <div className="admin-mobile-only">
                    {users.filter((u: any) => u.role === 'Sales Executive').map((ex: any) => {
                      const exLeads = leads.filter((l: any) => String(l.assignedTo?._id || l.assignedTo || '') === String(ex._id)).length;
                      const exDeals = deals.filter((d: any) => String(d.assignedTo?._id || d.assignedTo || '') === String(ex._id)).length;
                      return (
                        <div key={`mob-${ex._id}`} style={{ padding: '12px', borderRadius: '12px', border: '1px solid #E2E8F0', background: '#F8FAFC', display: 'grid', gap: '8px' }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
                            <div>
                              <div style={{ fontWeight: 800, fontSize: '13.5px', color: '#0F172A' }}>{ex.name}</div>
                              <div style={{ fontSize: '11px', color: '#64748B' }}>{ex.email}</div>
                            </div>
                            <span style={{ padding: '3px 9px', borderRadius: '99px', fontSize: '10.5px', fontWeight: 800, background: ex.accountStatus === 'Approved' ? '#DCFCE7' : '#FEF3C7', color: ex.accountStatus === 'Approved' ? '#166534' : '#92400E' }}>{ex.accountStatus || 'Approved'}</span>
                          </div>
                          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '11.5px', fontWeight: 700, color: '#334155' }}>
                            <span>{exLeads} Leads • {exDeals} Deals</span>
                            <span>Target: ₹{Number(ex.monthlySalesTarget || 500000).toLocaleString('en-IN')}</span>
                          </div>
                          <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                            <button type="button" onClick={() => setSelectedExecRankId(selectedExecRankId === String(ex._id) ? '' : String(ex._id))} style={{ padding: '5px 9px', borderRadius: '6px', border: 'none', background: '#4F46E5', color: '#FFF', fontSize: '11px', fontWeight: 700, cursor: 'pointer' }}>Rank &amp; Graph</button>
                            <button type="button" onClick={() => setInfoExec(ex)} style={{ padding: '5px 9px', borderRadius: '6px', border: 'none', background: '#0F766E', color: '#FFF', fontSize: '11px', fontWeight: 700, cursor: 'pointer' }}>Info</button>
                            <button type="button" onClick={() => setViewingUser(ex)} style={{ padding: '5px 9px', borderRadius: '6px', border: '1px solid #99F6E4', background: '#F0FDFA', color: '#0F766E', fontSize: '11px', fontWeight: 700, cursor: 'pointer' }}>View</button>
                            <button type="button" onClick={() => setEditingUser({ ...ex })} style={{ padding: '5px 9px', borderRadius: '6px', border: '1px solid #93C5FD', background: '#EFF6FF', color: '#1E40AF', fontSize: '11px', fontWeight: 700, cursor: 'pointer' }}>Edit</button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            );
          })()}

          {activeGroup === 'users' && activeItem === 'role-management' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              <div className="admin-card-hover" style={{ background: '#FFF', padding: '18px', borderRadius: '14px', border: '1px solid #E2E8F0', display: 'grid', gap: '14px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
                  <div>
                    <h3 style={{ margin: 0, fontSize: '15px', fontWeight: 900, color: '#0F172A' }}>Roles &amp; Permissions Matrix</h3>
                    <p style={{ margin: '2px 0 0', fontSize: '12px', color: '#64748B' }}>Manage authority for Sales Managers and Sales Executives</p>
                  </div>
                  <button type="button" onClick={() => handleConfigUpdate({ updatedAt: new Date().toISOString() }, 'Role permissions saved.')} style={{ padding: '8px 14px', borderRadius: '9px', border: 'none', background: '#0F766E', color: '#FFF', fontWeight: 800, fontSize: '12.5px', cursor: 'pointer' }}>Save Permissions</button>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '14px' }}>
                  {[
                    {
                      role: 'Sales Manager',
                      accent: '#1D4ED8',
                      bg: '#EFF6FF',
                      perms: ['Assign Leads to Sales Executives', 'Approve Quotations & Discounts', 'View Team Pipeline & Reports', 'Manage Team Follow-ups'],
                    },
                    {
                      role: 'Sales Executive',
                      accent: '#0F766E',
                      bg: '#F0FDFA',
                      perms: ['View Assigned Leads & Clients', 'Create Quotations (within limit)', 'Log Calls, Follow-ups & Tasks', 'Update Deal Stages'],
                    },
                  ].map((r) => (
                    <div key={r.role} style={{ padding: '16px', borderRadius: '12px', border: `1px solid ${r.accent}33`, borderTop: `4px solid ${r.accent}`, background: r.bg, display: 'grid', gap: '10px' }}>
                      <div style={{ fontSize: '14.5px', fontWeight: 900, color: r.accent }}>{r.role}</div>
                      <div style={{ display: 'grid', gap: '8px' }}>
                        {r.perms.map((p) => (
                          <label key={p} style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '12.5px', fontWeight: 700, color: '#0F172A', cursor: 'pointer' }}>
                            <input type="checkbox" defaultChecked />
                            {p}
                          </label>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {activeGroup === 'users' && activeItem === 'total-clients' && (() => {
            const finalizedList = [
              ...customers.map((c: any) => ({
                _id: c._id,
                name: c.name || c.customerName || 'Client',
                email: c.email || c.customerEmail || '—',
                phone: c.phone || c.mobile || '—',
                company: c.companyName || '—',
                status: 'Finalized Client',
                type: 'Actual Client',
                value: Number(c.totalValue || 0),
                owner: c.assignedTo?.name || 'Admin',
                date: c.createdAt,
                raw: c,
              })),
              ...users.filter((u: any) => u.role === 'Customer Portal User').map((u: any) => ({
                _id: `portal-${u._id}`,
                name: u.name || 'Client',
                email: u.email || '—',
                phone: u.mobile || u.phone || '—',
                company: u.department || 'Customer Portal',
                status: u.accountStatus || 'Approved',
                type: 'Actual Client',
                value: 0,
                owner: u.reportingManagerName || 'Admin',
                date: u.createdAt,
                raw: u,
              })),
            ];
            const leadClientsList = leads.filter((l: any) => !['Won', 'Converted'].includes(l.lifecycleStage)).map((l: any) => ({
              _id: `lead-${l._id}`,
              name: l.customerName || l.name || 'Lead Client',
              email: l.email || '—',
              phone: l.phone || l.mobile || '—',
              company: l.companyName || '—',
              status: l.lifecycleStage || 'New',
              type: 'Lead Client',
              value: Number(l.estimatedValue || l.value || 0),
              owner: l.assignedToName || l.assignedTo?.name || l.assignedManagerName || 'Unassigned',
              date: l.createdAt,
              raw: l,
            }));
            if (selectedClientRecord) {
              const cEmail = String(selectedClientRecord.email || '').toLowerCase();
              const cName = String(selectedClientRecord.name || '').toLowerCase();
              const clientDeals = deals.filter((d: any) => (cEmail && cEmail !== '—' && String(d.customerEmail || '').toLowerCase() === cEmail) || (cName && String(d.customerName || d.title || '').toLowerCase().includes(cName)));
              const clientQuotes = quotations.filter((q: any) => (cEmail && cEmail !== '—' && String(q.customerEmail || '').toLowerCase() === cEmail) || (cName && String(q.customerName || '').toLowerCase().includes(cName)));
              const raw = selectedClientRecord.raw || {};
              const stages = ['New', 'Under Review', 'Assigned', 'Contacted', 'Requirement Gathering', 'Interested', 'Qualified', 'Proposal Sent', 'Negotiation', 'Won'];
              const timeline = Array.isArray(raw.timeline) ? raw.timeline : [];
              const phoneDigits = String(selectedClientRecord.phone || '').replace(/\D/g, '');
              return (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                      <button type="button" onClick={() => setSelectedClientRecord(null)} style={{ padding: '8px 14px', borderRadius: '9px', border: '1px solid #CBD5E1', background: '#FFF', fontWeight: 800, fontSize: '12.5px', cursor: 'pointer', color: '#0F172A' }}>← Back to Total Clients</button>
                      {phoneDigits && (
                        <>
                          <a href={`tel:${phoneDigits}`} style={{ padding: '8px 14px', borderRadius: '9px', background: '#0F766E', color: '#FFF', fontWeight: 800, fontSize: '12.5px', textDecoration: 'none' }}>📞 Direct Call</a>
                          <a href={`https://wa.me/${phoneDigits}`} target="_blank" rel="noreferrer" style={{ padding: '8px 14px', borderRadius: '9px', background: '#16A34A', color: '#FFF', fontWeight: 800, fontSize: '12.5px', textDecoration: 'none' }}>💬 WhatsApp</a>
                        </>
                      )}
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                      <button type="button" onClick={() => fetchDashboard()} style={{ padding: '6px 12px', borderRadius: '8px', border: '1px solid #CBD5E1', background: '#F8FAFC', fontWeight: 700, fontSize: '12px', cursor: 'pointer', color: '#0F172A' }}>↻ Refresh Live Data</button>
                      <span style={{ padding: '4px 12px', borderRadius: '99px', fontSize: '11.5px', fontWeight: 800, background: selectedClientRecord.type === 'Actual Client' ? '#DCFCE7' : '#EFF6FF', color: selectedClientRecord.type === 'Actual Client' ? '#166534' : '#1E40AF' }}>{selectedClientRecord.type} • {selectedClientRecord.status}</span>
                    </div>
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: 'minmax(240px, 280px) 1fr', gap: '16px', alignItems: 'start' }}>
                    <div className="admin-card-hover" style={{ background: '#FFF', padding: '18px', borderRadius: '14px', border: '1px solid #E2E8F0', display: 'grid', gap: '16px' }}>
                      <div>
                        <div style={{ fontSize: '11px', fontWeight: 800, color: '#64748B', marginBottom: '6px' }}>CLIENT / LEAD STATUS</div>
                        <span style={{ padding: '4px 11px', borderRadius: '99px', fontSize: '12px', fontWeight: 800, background: '#FEF3C7', color: '#B45309' }}>{selectedClientRecord.status}</span>
                      </div>
                      <div style={{ display: 'grid', gap: '8px', fontSize: '12.5px' }}>
                        <div style={{ fontSize: '12px', fontWeight: 900, color: '#0F172A' }}>Assigned Team</div>
                        <div style={{ display: 'flex', justifyContent: 'space-between' }}><span style={{ color: '#64748B' }}>Manager</span><strong>{raw.assignedManagerName || raw.reportingManagerName || '—'}</strong></div>
                        <div style={{ display: 'flex', justifyContent: 'space-between' }}><span style={{ color: '#64748B' }}>Sales Employee</span><strong>{selectedClientRecord.owner}</strong></div>
                      </div>
                      <div>
                        <div style={{ fontSize: '12px', fontWeight: 900, color: '#0F172A', marginBottom: '8px' }}>Progress</div>
                        <div style={{ display: 'grid', gap: '6px' }}>
                          {stages.map((st) => {
                            const active = String(selectedClientRecord.status).toLowerCase() === st.toLowerCase();
                            return (
                              <div key={st} style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '12px', fontWeight: active ? 900 : 600, color: active ? '#4F46E5' : '#64748B' }}>
                                <span style={{ width: '8px', height: '8px', borderRadius: '50%', background: active ? '#4F46E5' : '#CBD5E1' }} />
                                {st}
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    </div>
                    <div style={{ display: 'grid', gap: '16px' }}>
                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '16px' }}>
                        <div className="admin-card-hover" style={{ background: '#FFF', padding: '18px', borderRadius: '14px', border: '1px solid #E2E8F0', display: 'grid', gap: '10px', fontSize: '12.5px' }}>
                          <div style={{ fontSize: '14px', fontWeight: 900, color: '#0F172A' }}>Customer</div>
                          <div style={{ display: 'flex', justifyContent: 'space-between' }}><span style={{ color: '#64748B' }}>Name</span><strong>{selectedClientRecord.name}</strong></div>
                          <div style={{ display: 'flex', justifyContent: 'space-between' }}><span style={{ color: '#64748B' }}>ID</span><strong>{raw.leadId || raw.employeeId || raw._id || '—'}</strong></div>
                          <div style={{ display: 'flex', justifyContent: 'space-between' }}><span style={{ color: '#64748B' }}>Email</span><strong>{selectedClientRecord.email}</strong></div>
                          <div style={{ display: 'flex', justifyContent: 'space-between' }}><span style={{ color: '#64748B' }}>Mobile</span><strong>{selectedClientRecord.phone}</strong></div>
                          <div style={{ display: 'flex', justifyContent: 'space-between' }}><span style={{ color: '#64748B' }}>Source</span><strong>{raw.leadSource || selectedClientRecord.company}</strong></div>
                        </div>
                        <div className="admin-card-hover" style={{ background: '#FFF', padding: '18px', borderRadius: '14px', border: '1px solid #E2E8F0', display: 'grid', gap: '10px', fontSize: '12.5px' }}>
                          <div style={{ fontSize: '14px', fontWeight: 900, color: '#0F172A' }}>Project &amp; Deal Summary</div>
                          <div style={{ display: 'flex', justifyContent: 'space-between' }}><span style={{ color: '#64748B' }}>Project / Service</span><strong>{raw.projectName || raw.serviceType || raw.title || '—'}</strong></div>
                          <div style={{ display: 'flex', justifyContent: 'space-between' }}><span style={{ color: '#64748B' }}>Requirements</span><strong>{raw.requirements || raw.notes || '—'}</strong></div>
                          <div style={{ display: 'flex', justifyContent: 'space-between' }}><span style={{ color: '#64748B' }}>Deals / Projects</span><strong>{clientDeals.length} ({clientDeals.filter((d: any) => d.stage === 'Won').length} Won)</strong></div>
                          <div style={{ display: 'flex', justifyContent: 'space-between' }}><span style={{ color: '#64748B' }}>Quotations</span><strong>{clientQuotes.length}</strong></div>
                          <div style={{ display: 'flex', justifyContent: 'space-between' }}><span style={{ color: '#64748B' }}>Estimated Value</span><strong style={{ color: '#0F766E' }}>₹{Number(selectedClientRecord.value || 0).toLocaleString('en-IN')}</strong></div>
                        </div>
                      </div>
                      <div className="admin-card-hover" style={{ background: '#FFF', padding: '18px', borderRadius: '14px', border: '1px solid #E2E8F0', display: 'grid', gap: '10px' }}>
                        <div style={{ fontSize: '14px', fontWeight: 900, color: '#0F172A' }}>Recent Activity ({timeline.length})</div>
                        {timeline.length === 0 ? (
                          <div style={{ fontSize: '12.5px', color: '#64748B', padding: '10px 0' }}>No activity timeline recorded yet.</div>
                        ) : (
                          <div style={{ display: 'grid', gap: '10px' }}>
                            {timeline.slice(0, 8).map((ev: any, i: number) => (
                              <div key={i} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '10px', paddingBottom: '8px', borderBottom: '1px solid #F1F5F9', fontSize: '12px' }}>
                                <div>
                                  <div style={{ fontWeight: 800, color: '#0F172A' }}>{ev.title || ev.type || 'Activity'}</div>
                                  {ev.description && <div style={{ color: '#64748B', marginTop: '2px' }}>{ev.description}</div>}
                                  {ev.actorName && <div style={{ color: '#475569', fontSize: '11px', marginTop: '2px' }}>By {ev.actorName}</div>}
                                </div>
                                <span style={{ color: '#64748B', fontSize: '11px', whiteSpace: 'nowrap' }}>{ev.createdAt ? new Date(ev.createdAt).toLocaleString('en-IN', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }) : ''}</span>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              );
            }
            const baseList = clientTab === 'finalized' ? finalizedList : clientTab === 'leads' ? leadClientsList : [...finalizedList, ...leadClientsList];
            const filteredClients = baseList.filter((c: any) => {
              const q = clientSearch.trim().toLowerCase();
              if (!q) return true;
              return `${c.name} ${c.email} ${c.phone} ${c.company} ${c.status} ${c.owner}`.toLowerCase().includes(q);
            });
            return (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '12px' }}>
                  {[
                    { label: 'FINALIZED CLIENTS', val: finalizedList.length, sub: 'Active / Project Finalized', pill: 'Clients', accent: '#059669', bg: '#ECFDF5' },
                    { label: 'LEAD CLIENTS', val: leadClientsList.length, sub: 'Not Finalized Yet', pill: 'Pipeline', accent: '#2563EB', bg: '#EFF6FF' },
                    { label: 'WON DEALS', val: deals.filter((d: any) => d.stage === 'Won').length, sub: 'Closed Projects', pill: 'Won', accent: '#0D9488', bg: '#F0FDFA' },
                    { label: 'TOTAL RECORDS', val: finalizedList.length + leadClientsList.length, sub: 'Clients + Leads', pill: 'Directory', accent: '#7C3AED', bg: '#F5F3FF' },
                  ].map((c) => (
                    <div key={c.label} className="admin-card-hover" style={{ background: c.bg, padding: '14px 16px', borderRadius: '14px', border: `1px solid ${c.accent}33`, borderTop: `4px solid ${c.accent}`, display: 'flex', flexDirection: 'column', gap: '6px' }}>
                      <div style={{ fontSize: '11px', fontWeight: 800, color: '#475569' }}>{c.label}</div>
                      <div style={{ fontSize: '22px', fontWeight: 900, color: c.accent }}>{c.val}</div>
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                        <span style={{ fontSize: '11.5px', fontWeight: 700, color: '#334155' }}>{c.sub}</span>
                        <span style={{ padding: '2px 8px', borderRadius: '99px', border: `1px solid ${c.accent}55`, background: '#FFFFFF', color: c.accent, fontSize: '10.5px', fontWeight: 800 }}>{c.pill}</span>
                      </div>
                    </div>
                  ))}
                </div>
                <div className="admin-card-hover" style={{ background: '#FFF', padding: '18px', borderRadius: '14px', border: '1px solid #E2E8F0', overflowX: 'auto' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px', flexWrap: 'wrap', gap: '10px' }}>
                    <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                      {[
                        { id: 'finalized' as const, label: `Finalized Clients (${finalizedList.length})` },
                        { id: 'leads' as const, label: `Lead Clients (${leadClientsList.length})` },
                        { id: 'all' as const, label: `All (${finalizedList.length + leadClientsList.length})` },
                      ].map((t) => (
                        <button key={t.id} type="button" onClick={() => setClientTab(t.id)} style={{ padding: '7px 14px', borderRadius: '8px', border: clientTab === t.id ? 'none' : '1px solid #CBD5E1', background: clientTab === t.id ? '#0F766E' : '#F8FAFC', color: clientTab === t.id ? '#FFF' : '#334155', fontWeight: 800, fontSize: '12px', cursor: 'pointer' }}>{t.label}</button>
                      ))}
                    </div>
                    <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center' }}>
                      <input value={clientSearch} onChange={(e) => setClientSearch(e.target.value)} placeholder="Search client, email, company..." style={{ padding: '7px 12px', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '12.5px', minWidth: '200px' }} />
                      <button type="button" onClick={() => exportCsv(filteredClients, 'total-clients.csv')} style={{ padding: '7px 12px', borderRadius: '8px', border: '1px solid #CBD5E1', background: '#F8FAFC', fontWeight: 700, fontSize: '12px', cursor: 'pointer' }}>Export CSV</button>
                    </div>
                  </div>
                  {filteredClients.length === 0 ? (
                    <div style={{ padding: '26px', borderRadius: '12px', border: '1px dashed #CBD5E1', background: '#F8FAFC', textAlign: 'center', color: '#64748B', fontSize: '13px', fontWeight: 700 }}>
                      No client records match your current filter.
                    </div>
                  ) : (
                    <>
                    <table className="admin-desktop-only" style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12.5px' }}>
                      <thead>
                        <tr style={{ background: '#F8FAFC', borderBottom: '2px solid #E2E8F0', textAlign: 'left', color: '#475569' }}>
                          <th style={{ padding: '10px' }}>Client</th>
                          <th style={{ padding: '10px' }}>Type</th>
                          <th style={{ padding: '10px' }}>Company / Source</th>
                          <th style={{ padding: '10px' }}>Assigned To</th>
                          <th style={{ padding: '10px' }}>Status</th>
                          <th style={{ padding: '10px' }}>Date</th>
                        </tr>
                      </thead>
                      <tbody>
                        {filteredClients.map((c: any) => (
                          <tr key={c._id} onClick={() => setSelectedClientRecord(c)} style={{ borderBottom: '1px solid #F1F5F9', cursor: 'pointer' }}>
                            <td style={{ padding: '10px' }}>
                              <div style={{ fontWeight: 800, color: '#0F172A' }}>{c.name}</div>
                              <div style={{ fontSize: '11px', color: '#64748B' }}>{c.email}{c.phone !== '—' ? ` • ${c.phone}` : ''}</div>
                            </td>
                            <td style={{ padding: '10px', fontWeight: 700, color: c.type === 'Actual Client' ? '#059669' : '#2563EB' }}>{c.type}</td>
                            <td style={{ padding: '10px', color: '#334155', fontWeight: 600 }}>{c.company}</td>
                            <td style={{ padding: '10px', color: '#334155', fontWeight: 700 }}>{c.owner}</td>
                            <td style={{ padding: '10px' }}>
                              <span style={{ padding: '3px 9px', borderRadius: '99px', fontSize: '11px', fontWeight: 800, background: c.type === 'Actual Client' ? '#DCFCE7' : '#EFF6FF', color: c.type === 'Actual Client' ? '#166534' : '#1E40AF' }}>{c.status}</span>
                            </td>
                            <td style={{ padding: '10px', color: '#64748B' }}>{c.date ? new Date(c.date).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : '—'}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                    <div className="admin-mobile-only">
                      {filteredClients.map((c: any) => (
                        <div key={`mob-${c._id}`} onClick={() => setSelectedClientRecord(c)} style={{ padding: '12px', borderRadius: '12px', border: '1px solid #E2E8F0', background: '#F8FAFC', display: 'grid', gap: '6px', cursor: 'pointer' }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
                            <strong style={{ fontSize: '13.5px', color: '#0F172A' }}>{c.name}</strong>
                            <span style={{ padding: '2px 8px', borderRadius: '99px', fontSize: '10.5px', fontWeight: 800, background: c.type === 'Actual Client' ? '#DCFCE7' : '#EFF6FF', color: c.type === 'Actual Client' ? '#166534' : '#1E40AF' }}>{c.status}</span>
                          </div>
                          <div style={{ fontSize: '11.5px', color: '#64748B' }}>{c.email}{c.phone !== '—' ? ` • ${c.phone}` : ''}</div>
                          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '11.5px', color: '#334155', fontWeight: 700 }}>
                            <span>{c.type}</span>
                            <span>{c.owner}</span>
                          </div>
                        </div>
                      ))}
                    </div>
                    </>
                  )}
                </div>
              </div>
            );
          })()}

          {activeGroup === 'sales-admin' && activeItem === 'pipeline-config' && (() => {
            const stages = ['Lead', 'Qualified', 'Proposal', 'Negotiation', 'Won', 'Lost'];
            const wonDeals = deals.filter((d: any) => d.stage === 'Won');
            const pipelineVal = deals.filter((d: any) => d.stage !== 'Lost').reduce((s: number, d: any) => s + Number(d.value || d.amount || 0), 0);
            const wonRev = wonDeals.reduce((s: number, d: any) => s + Number(d.value || d.amount || 0), 0);
            return (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: '12px' }}>
                  {[
                    { label: 'TOTAL DEALS', val: deals.length, sub: `${deals.filter((d: any) => !['Won', 'Lost'].includes(d.stage)).length} Active`, pill: 'Pipeline', accent: '#2563EB', bg: '#EFF6FF' },
                    { label: 'PIPELINE VALUE', val: `₹${pipelineVal.toLocaleString('en-IN')}`, sub: 'Open & Won', pill: 'Forecast', accent: '#0D9488', bg: '#F0FDFA' },
                    { label: 'WON DEALS', val: wonDeals.length, sub: `${deals.length ? Math.round((wonDeals.length / deals.length) * 100) : 0}% Win Rate`, pill: 'Closed', accent: '#059669', bg: '#ECFDF5' },
                    { label: 'WON REVENUE', val: `₹${wonRev.toLocaleString('en-IN')}`, sub: 'Realized Value', pill: 'Revenue', accent: '#7C3AED', bg: '#F5F3FF' },
                  ].map((c) => (
                    <div key={c.label} className="admin-card-hover" style={{ background: c.bg, padding: '14px 16px', borderRadius: '14px', border: `1px solid ${c.accent}33`, borderTop: `4px solid ${c.accent}`, display: 'flex', flexDirection: 'column', gap: '6px' }}>
                      <div style={{ fontSize: '11px', fontWeight: 800, color: '#475569' }}>{c.label}</div>
                      <div style={{ fontSize: '22px', fontWeight: 900, color: c.accent }}>{c.val}</div>
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                        <span style={{ fontSize: '11.5px', fontWeight: 700, color: '#334155' }}>{c.sub}</span>
                        <span style={{ padding: '2px 8px', borderRadius: '99px', border: `1px solid ${c.accent}55`, background: '#FFFFFF', color: c.accent, fontSize: '10.5px', fontWeight: 800 }}>{c.pill}</span>
                      </div>
                    </div>
                  ))}
                </div>
                <div className="admin-card-hover" style={{ background: '#FFF', padding: '16px 18px', borderRadius: '14px', border: '1px solid #E2E8F0' }}>
                  <div style={{ fontSize: '13.5px', fontWeight: 900, color: '#0F172A', marginBottom: '10px' }}>Pipeline Stage Breakdown</div>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: '10px' }}>
                    {stages.map((st) => {
                      const stDeals = deals.filter((d: any) => (d.stage || 'Lead') === st);
                      const stVal = stDeals.reduce((s: number, d: any) => s + Number(d.value || d.amount || 0), 0);
                      return (
                        <div key={st} style={{ padding: '10px 12px', borderRadius: '10px', border: '1px solid #E2E8F0', background: '#F8FAFC' }}>
                          <div style={{ fontSize: '11px', fontWeight: 800, color: '#64748B', textTransform: 'uppercase' }}>{st}</div>
                          <div style={{ fontSize: '17px', fontWeight: 900, color: '#0F172A', marginTop: '2px' }}>{stDeals.length}</div>
                          <div style={{ fontSize: '11px', fontWeight: 700, color: '#0F766E' }}>₹{stVal.toLocaleString('en-IN')}</div>
                        </div>
                      );
                    })}
                  </div>
                </div>
                <div className="admin-card-hover" style={{ background: '#FFF', padding: '18px', borderRadius: '14px', border: '1px solid #E2E8F0', overflowX: 'auto' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px', flexWrap: 'wrap', gap: '8px' }}>
                    <div>
                      <h3 style={{ margin: 0, fontSize: '15px', fontWeight: 900, color: '#0F172A' }}>Company Deals ({deals.length})</h3>
                      <p style={{ margin: '2px 0 0', fontSize: '11.5px', color: '#64748B' }}>All deals across your sales teams</p>
                    </div>
                    <button type="button" onClick={() => exportCsv(deals, 'company-deals.csv')} style={{ padding: '7px 12px', borderRadius: '8px', border: '1px solid #CBD5E1', background: '#F8FAFC', fontWeight: 700, fontSize: '12px', cursor: 'pointer' }}>Export CSV</button>
                  </div>
                  {deals.length === 0 ? (
                    <div style={{ padding: '26px', borderRadius: '12px', border: '1px dashed #CBD5E1', background: '#F8FAFC', textAlign: 'center', color: '#64748B', fontSize: '13px', fontWeight: 700 }}>
                      No deals created yet. Deals added by your sales team will appear here.
                    </div>
                  ) : (
                    <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12.5px' }}>
                      <thead>
                        <tr style={{ background: '#F8FAFC', borderBottom: '2px solid #E2E8F0', textAlign: 'left', color: '#475569' }}>
                          <th style={{ padding: '10px' }}>Deal / Customer</th>
                          <th style={{ padding: '10px' }}>Sales Executive</th>
                          <th style={{ padding: '10px' }}>Manager / Team</th>
                          <th style={{ padding: '10px' }}>Stage &amp; Status</th>
                          <th style={{ padding: '10px' }}>Value</th>
                          <th style={{ padding: '10px' }}>Last Action</th>
                          <th style={{ padding: '10px' }}>Expected Close</th>
                        </tr>
                      </thead>
                      <tbody>
                        {deals.map((d: any) => {
                          const ownerId = String(d.assignedTo?._id || d.assignedTo || '');
                          const ownerObj = users.find((u: any) => String(u._id) === ownerId);
                          const execName = d.assignedTo?.name || ownerObj?.name || d.ownerName || 'Unassigned';
                          const mgrName = ownerObj?.reportingManagerName || d.assignedTo?.reportingManagerName || d.managerName || 'Unassigned';
                          const lastAct = d.lastAction || d.notes || (d.updatedAt ? `Updated ${new Date(d.updatedAt).toLocaleDateString('en-IN', { day: '2-digit', month: 'short' })}` : 'Created');
                          return (
                            <tr key={d._id} style={{ borderBottom: '1px solid #F1F5F9' }}>
                              <td style={{ padding: '10px' }}>
                                <div style={{ fontWeight: 800, color: '#0F172A' }}>{d.title || d.dealName || d.customerName || 'Untitled Deal'}</div>
                                <div style={{ fontSize: '11px', color: '#64748B' }}>{d.companyName || d.customerEmail || '—'}</div>
                              </td>
                              <td style={{ padding: '10px', fontWeight: 700, color: '#0F172A' }}>{execName}</td>
                              <td style={{ padding: '10px', fontWeight: 700, color: '#0F766E' }}>{mgrName}</td>
                              <td style={{ padding: '10px' }}>
                                <span style={{ padding: '3px 9px', borderRadius: '99px', fontSize: '11px', fontWeight: 800, background: d.stage === 'Won' ? '#DCFCE7' : d.stage === 'Lost' ? '#FEE2E2' : '#EFF6FF', color: d.stage === 'Won' ? '#166534' : d.stage === 'Lost' ? '#B91C1C' : '#1E40AF' }}>{d.stage || 'Lead'}</span>
                              </td>
                              <td style={{ padding: '10px', fontWeight: 800, color: '#0F766E' }}>₹{Number(d.value || d.amount || 0).toLocaleString('en-IN')}</td>
                              <td style={{ padding: '10px', fontSize: '11.5px', color: '#475569' }}>{lastAct}</td>
                              <td style={{ padding: '10px', color: '#64748B' }}>{d.expectedCloseDate ? new Date(d.expectedCloseDate).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : '—'}</td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  )}
                </div>
              </div>
            );
          })()}

          {activeGroup === 'sales-admin' && activeItem === 'products-services' && (() => {
            const approvedQuotes = quotations.filter((q: any) => ['Approved', 'Sent', 'Accepted'].includes(q.status));
            const pendingQuotes = quotations.filter((q: any) => q.status === 'Pending Approval' || q.status === 'Pending');
            const totalQuoteVal = quotations.reduce((s: number, q: any) => s + Number(q.totalAmount || q.amount || 0), 0);
            return (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: '12px' }}>
                  {[
                    { label: 'TOTAL QUOTATIONS', val: quotations.length, sub: 'Company-wide', pill: 'Quotes', accent: '#4F46E5', bg: '#EEF2FF' },
                    { label: 'APPROVED / SENT', val: approvedQuotes.length, sub: 'Ready for Client', pill: 'Active', accent: '#059669', bg: '#ECFDF5' },
                    { label: 'PENDING APPROVAL', val: pendingQuotes.length, sub: 'Needs Review', pill: 'Queue', accent: '#D97706', bg: '#FFFBEB' },
                    { label: 'TOTAL QUOTE VALUE', val: `₹${totalQuoteVal.toLocaleString('en-IN')}`, sub: `Max Discount: ${config.maxDiscountPercent ?? 15}%`, pill: 'Value', accent: '#0D9488', bg: '#F0FDFA' },
                  ].map((c) => (
                    <div key={c.label} className="admin-card-hover" style={{ background: c.bg, padding: '14px 16px', borderRadius: '14px', border: `1px solid ${c.accent}33`, borderTop: `4px solid ${c.accent}`, display: 'flex', flexDirection: 'column', gap: '6px' }}>
                      <div style={{ fontSize: '11px', fontWeight: 800, color: '#475569' }}>{c.label}</div>
                      <div style={{ fontSize: '22px', fontWeight: 900, color: c.accent }}>{c.val}</div>
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                        <span style={{ fontSize: '11.5px', fontWeight: 700, color: '#334155' }}>{c.sub}</span>
                        <span style={{ padding: '2px 8px', borderRadius: '99px', border: `1px solid ${c.accent}55`, background: '#FFFFFF', color: c.accent, fontSize: '10.5px', fontWeight: 800 }}>{c.pill}</span>
                      </div>
                    </div>
                  ))}
                </div>

                {showCreateQuote && (
                  <form
                    onSubmit={async (e) => {
                      e.preventDefault();
                      try {
                        setSaving(true);
                        const r = await fetch(`${apiBaseUrl}/api/crm/quotations`, {
                          method: 'POST',
                          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
                          body: JSON.stringify({
                            customerName: quoteForm.customerName.trim(),
                            customerEmail: quoteForm.customerEmail.trim(),
                            title: quoteForm.productName.trim() || 'Custom Quotation',
                            items: [{ name: quoteForm.productName.trim() || 'Service / Product', quantity: 1, unitPrice: Number(quoteForm.amount || 0), total: Number(quoteForm.amount || 0) }],
                            totalAmount: Number(quoteForm.amount || 0),
                            discountPercent: Number(quoteForm.discountPercent || 0),
                            notes: quoteForm.notes.trim(),
                            status: 'Approved',
                          }),
                        });
                        const d = await r.json().catch(() => ({}));
                        if (!r.ok) throw new Error(d.message || 'Could not create quotation');
                        setBanner({ type: 'success', text: 'Quotation created and saved!' });
                        setQuoteForm({ customerName: '', customerEmail: '', productName: '', amount: '', discountPercent: '0', notes: '' });
                        setShowCreateQuote(false);
                        await fetchDashboard();
                      } catch (err: any) {
                        setBanner({ type: 'error', text: err?.message || 'Failed to create quotation' });
                      } finally {
                        setSaving(false);
                      }
                    }}
                    style={{ background: '#FFF', padding: '18px', borderRadius: '14px', border: '1px solid #C7D2FE', display: 'grid', gap: '12px' }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <h3 style={{ margin: 0, fontSize: '15px', fontWeight: 900, color: '#0F172A' }}>Create New Quotation</h3>
                      <button type="button" onClick={() => setShowCreateQuote(false)} style={{ padding: '5px 10px', borderRadius: '8px', border: '1px solid #CBD5E1', background: '#F8FAFC', fontSize: '12px', fontWeight: 700, cursor: 'pointer' }}>Cancel</button>
                    </div>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '10px' }}>
                      <input required placeholder="Customer Name *" value={quoteForm.customerName} onChange={(e) => setQuoteForm((p) => ({ ...p, customerName: e.target.value }))} style={{ padding: '9px 12px', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '13px' }} />
                      <input type="email" placeholder="Customer Email" value={quoteForm.customerEmail} onChange={(e) => setQuoteForm((p) => ({ ...p, customerEmail: e.target.value }))} style={{ padding: '9px 12px', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '13px' }} />
                      <input required placeholder="Product / Service Name *" value={quoteForm.productName} onChange={(e) => setQuoteForm((p) => ({ ...p, productName: e.target.value }))} style={{ padding: '9px 12px', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '13px' }} />
                      <input required type="number" min="1" placeholder="Amount (₹) *" value={quoteForm.amount} onChange={(e) => setQuoteForm((p) => ({ ...p, amount: e.target.value }))} style={{ padding: '9px 12px', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '13px' }} />
                      <input type="number" min="0" max={config.maxDiscountPercent ?? 100} placeholder="Discount %" value={quoteForm.discountPercent} onChange={(e) => setQuoteForm((p) => ({ ...p, discountPercent: e.target.value }))} style={{ padding: '9px 12px', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '13px' }} />
                      <input placeholder="Notes / Terms" value={quoteForm.notes} onChange={(e) => setQuoteForm((p) => ({ ...p, notes: e.target.value }))} style={{ padding: '9px 12px', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '13px' }} />
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                      <button type="submit" disabled={saving} style={{ padding: '9px 18px', borderRadius: '9px', border: 'none', background: '#0F766E', color: '#FFF', fontWeight: 800, fontSize: '13px', cursor: 'pointer' }}>{saving ? 'Saving...' : 'Save Quotation'}</button>
                    </div>
                  </form>
                )}

                <div className="admin-card-hover" style={{ background: '#FFF', padding: '18px', borderRadius: '14px', border: '1px solid #E2E8F0', overflowX: 'auto' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px', flexWrap: 'wrap', gap: '8px' }}>
                    <div>
                      <h3 style={{ margin: 0, fontSize: '15px', fontWeight: 900, color: '#0F172A' }}>All Quotations ({quotations.length})</h3>
                      <p style={{ margin: '2px 0 0', fontSize: '11.5px', color: '#64748B' }}>Saved quotations created by you and your sales team</p>
                    </div>
                    <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                      <button type="button" onClick={() => setShowCreateQuote((v) => !v)} style={{ padding: '7px 14px', borderRadius: '8px', border: 'none', background: '#0F766E', color: '#FFF', fontWeight: 800, fontSize: '12px', cursor: 'pointer' }}>+ Create Quotation</button>
                      <button type="button" onClick={() => exportCsv(quotations, 'company-quotations.csv')} style={{ padding: '7px 12px', borderRadius: '8px', border: '1px solid #CBD5E1', background: '#F8FAFC', fontWeight: 700, fontSize: '12px', cursor: 'pointer' }}>Export CSV</button>
                    </div>
                  </div>
                  {quotations.length === 0 ? (
                    <div style={{ padding: '26px', borderRadius: '12px', border: '1px dashed #CBD5E1', background: '#F8FAFC', textAlign: 'center', color: '#64748B', fontSize: '13px', fontWeight: 700 }}>
                      No quotations found. Click "+ Create Quotation" above to create one.
                    </div>
                  ) : (
                    <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12.5px' }}>
                      <thead>
                        <tr style={{ background: '#F8FAFC', borderBottom: '2px solid #E2E8F0', textAlign: 'left', color: '#475569' }}>
                          <th style={{ padding: '10px' }}>Quotation / Customer</th>
                          <th style={{ padding: '10px' }}>Created By</th>
                          <th style={{ padding: '10px' }}>Amount</th>
                          <th style={{ padding: '10px' }}>Status</th>
                          <th style={{ padding: '10px' }}>Date</th>
                        </tr>
                      </thead>
                      <tbody>
                        {quotations.map((q: any) => (
                          <tr key={q._id} style={{ borderBottom: '1px solid #F1F5F9' }}>
                            <td style={{ padding: '10px' }}>
                              <div style={{ fontWeight: 800, color: '#0F172A' }}>{q.title || q.quoteNumber || q.quotationId || 'Quotation'}</div>
                              <div style={{ fontSize: '11px', color: '#64748B' }}>{q.customerName || '—'}{q.customerEmail ? ` • ${q.customerEmail}` : ''}</div>
                            </td>
                            <td style={{ padding: '10px', fontWeight: 700, color: '#334155' }}>{q.createdBy?.name || q.salesExecutiveName || q.assignedTo?.name || 'Admin'}</td>
                            <td style={{ padding: '10px', fontWeight: 800, color: '#0F766E' }}>₹{Number(q.totalAmount || q.amount || 0).toLocaleString('en-IN')}{q.discountPercent ? ` (-${q.discountPercent}%)` : ''}</td>
                            <td style={{ padding: '10px' }}>
                              <span style={{ padding: '3px 9px', borderRadius: '99px', fontSize: '11px', fontWeight: 800, background: ['Approved', 'Sent', 'Accepted'].includes(q.status) ? '#DCFCE7' : q.status === 'Rejected' ? '#FEE2E2' : '#FEF3C7', color: ['Approved', 'Sent', 'Accepted'].includes(q.status) ? '#166534' : q.status === 'Rejected' ? '#B91C1C' : '#B45309' }}>{q.status || 'Draft'}</span>
                            </td>
                            <td style={{ padding: '10px', color: '#64748B' }}>{q.createdAt ? new Date(q.createdAt).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : '—'}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                </div>
              </div>
            );
          })()}

          {activeGroup === 'configuration' && activeItem === 'org-settings' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              <div className="admin-card-hover" style={{ background: '#FFF', padding: '20px', borderRadius: '14px', border: '1px solid #E2E8F0', display: 'grid', gap: '14px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '14px', flexWrap: 'wrap' }}>
                  <div style={{ width: '56px', height: '56px', borderRadius: '50%', background: 'linear-gradient(135deg, #0F766E, #0D9488)', color: '#FFF', display: 'grid', placeItems: 'center', fontSize: '20px', fontWeight: 900 }}>
                    {(myProfileForm.name || 'A').charAt(0).toUpperCase()}
                  </div>
                  <div>
                    <h3 style={{ margin: 0, fontSize: '16px', fontWeight: 900, color: '#0F172A' }}>My Profile</h3>
                    <p style={{ margin: '2px 0 0', fontSize: '12px', color: '#64748B' }}>Manage your personal account details</p>
                  </div>
                </div>
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    try {
                      setSaving(true);
                      const r = await fetch(`${apiBaseUrl}/api/business-admin/my-profile`, {
                        method: 'PUT',
                        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
                        body: JSON.stringify({ ...myProfileForm, preferences: myPrefs }),
                      });
                      const d = await r.json().catch(() => ({}));
                      if (!r.ok || !d.success) throw new Error(d.message || 'Could not update profile');
                      setBanner({ type: 'success', text: 'Profile updated successfully.' });
                      await fetchDashboard();
                    } catch (err: any) {
                      setBanner({ type: 'error', text: err?.message || 'Update failed' });
                    } finally {
                      setSaving(false);
                    }
                  }}
                  style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '12px' }}
                >
                  <div>
                    <label style={{ display: 'block', fontSize: '11px', fontWeight: 800, color: '#475569', marginBottom: '4px' }}>FULL NAME</label>
                    <input required value={myProfileForm.name} onChange={(e) => setMyProfileForm((p) => ({ ...p, name: e.target.value }))} style={{ width: '100%', padding: '9px 12px', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '13px', boxSizing: 'border-box' }} />
                  </div>
                  <div>
                    <label style={{ display: 'block', fontSize: '11px', fontWeight: 800, color: '#475569', marginBottom: '4px' }}>EMAIL ADDRESS</label>
                    <input disabled value={users.find((u: any) => ['Admin', 'Business Admin'].includes(u.role))?.email || 'Admin'} style={{ width: '100%', padding: '9px 12px', borderRadius: '8px', border: '1px solid #E2E8F0', background: '#F8FAFC', color: '#64748B', fontSize: '13px', boxSizing: 'border-box' }} />
                  </div>
                  <div>
                    <label style={{ display: 'block', fontSize: '11px', fontWeight: 800, color: '#475569', marginBottom: '4px' }}>MOBILE NUMBER</label>
                    <input value={myProfileForm.mobile} onChange={(e) => setMyProfileForm((p) => ({ ...p, mobile: e.target.value }))} placeholder="+91 9876543210" style={{ width: '100%', padding: '9px 12px', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '13px', boxSizing: 'border-box' }} />
                  </div>
                  <div>
                    <label style={{ display: 'block', fontSize: '11px', fontWeight: 800, color: '#475569', marginBottom: '4px' }}>DESIGNATION</label>
                    <input value={myProfileForm.designation} onChange={(e) => setMyProfileForm((p) => ({ ...p, designation: e.target.value }))} style={{ width: '100%', padding: '9px 12px', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '13px', boxSizing: 'border-box' }} />
                  </div>
                  <div style={{ gridColumn: '1 / -1', display: 'flex', justifyContent: 'flex-end' }}>
                    <button type="submit" disabled={saving} style={{ padding: '9px 18px', borderRadius: '9px', border: 'none', background: '#0F766E', color: '#FFF', fontWeight: 800, fontSize: '13px', cursor: 'pointer' }}>{saving ? 'Saving...' : 'Save Profile'}</button>
                  </div>
                </form>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '16px' }}>
                <div className="admin-card-hover" style={{ background: '#FFF', padding: '20px', borderRadius: '14px', border: '1px solid #E2E8F0', display: 'grid', gap: '12px' }}>
                  <div>
                    <h3 style={{ margin: 0, fontSize: '15px', fontWeight: 900, color: '#0F172A' }}>Change Password</h3>
                    <p style={{ margin: '2px 0 0', fontSize: '11.5px', color: '#64748B' }}>Min 8 chars with uppercase, lowercase, number &amp; special character</p>
                  </div>
                  <form
                    onSubmit={async (e) => {
                      e.preventDefault();
                      try {
                        setSaving(true);
                        const r = await fetch(`${apiBaseUrl}/api/business-admin/change-password`, {
                          method: 'POST',
                          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
                          body: JSON.stringify(pwdForm),
                        });
                        const d = await r.json().catch(() => ({}));
                        if (!r.ok || !d.success) throw new Error(d.message || 'Password update failed');
                        setBanner({ type: 'success', text: d.message || 'Password updated successfully.' });
                        setPwdForm({ currentPassword: '', newPassword: '', confirmPassword: '' });
                      } catch (err: any) {
                        setBanner({ type: 'error', text: err?.message || 'Could not update password' });
                      } finally {
                        setSaving(false);
                      }
                    }}
                    style={{ display: 'grid', gap: '10px' }}
                  >
                    {[
                      { key: 'currentPassword', label: 'Current Password', visKey: 'current' as const },
                      { key: 'newPassword', label: 'New Password', visKey: 'next' as const },
                      { key: 'confirmPassword', label: 'Confirm New Password', visKey: 'confirm' as const },
                    ].map((f) => (
                      <div key={f.key} style={{ position: 'relative' }}>
                        <input
                          required
                          type={showPwdFields[f.visKey] ? 'text' : 'password'}
                          placeholder={f.label}
                          value={(pwdForm as any)[f.key]}
                          onChange={(e) => setPwdForm((p) => ({ ...p, [f.key]: e.target.value }))}
                          style={{ width: '100%', padding: '9px 60px 9px 12px', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '13px', boxSizing: 'border-box' }}
                        />
                        <button type="button" onClick={() => setShowPwdFields((p) => ({ ...p, [f.visKey]: !p[f.visKey] }))} style={{ position: 'absolute', right: '10px', top: '50%', transform: 'translateY(-50%)', border: 'none', background: 'transparent', color: '#0F766E', fontSize: '11px', fontWeight: 800, cursor: 'pointer' }}>
                          {showPwdFields[f.visKey] ? 'Hide' : 'Show'}
                        </button>
                      </div>
                    ))}
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', flexWrap: 'wrap', marginTop: '4px' }}>
                      <button
                        type="button"
                        onClick={async () => {
                          try {
                            const r = await fetch(`${apiBaseUrl}/api/business-admin/forgot-password`, {
                              method: 'POST',
                              headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
                            });
                            const d = await r.json().catch(() => ({}));
                            if (!r.ok || !d.success) throw new Error(d.message || 'Reset request failed');
                            setBanner({ type: 'success', text: d.message });
                          } catch (err: any) {
                            setBanner({ type: 'error', text: err?.message || 'Could not send reset email' });
                          }
                        }}
                        style={{ border: 'none', background: 'transparent', color: '#4F46E5', fontSize: '12px', fontWeight: 700, cursor: 'pointer', padding: 0 }}
                      >
                        Forgot Password? Send Reset Email
                      </button>
                      <button type="submit" disabled={saving} style={{ padding: '9px 16px', borderRadius: '9px', border: 'none', background: '#0F766E', color: '#FFF', fontWeight: 800, fontSize: '12.5px', cursor: 'pointer' }}>Update Password</button>
                    </div>
                  </form>
                </div>

                <div className="admin-card-hover" style={{ background: '#FFF', padding: '20px', borderRadius: '14px', border: '1px solid #E2E8F0', display: 'grid', gap: '12px', alignContent: 'start' }}>
                  <div>
                    <h3 style={{ margin: 0, fontSize: '15px', fontWeight: 900, color: '#0F172A' }}>Security &amp; Login Activity</h3>
                    <p style={{ margin: '2px 0 0', fontSize: '11.5px', color: '#64748B' }}>Monitor your active session and account security</p>
                  </div>
                  <div style={{ display: 'grid', gap: '8px', fontSize: '12.5px' }}>
                    <div style={{ padding: '10px 12px', borderRadius: '10px', background: '#F8FAFC', border: '1px solid #E2E8F0', display: 'flex', justifyContent: 'space-between' }}>
                      <span style={{ color: '#64748B', fontWeight: 700 }}>Current Session</span>
                      <strong style={{ color: '#059669' }}>Active Now</strong>
                    </div>
                    <div style={{ padding: '10px 12px', borderRadius: '10px', background: '#F8FAFC', border: '1px solid #E2E8F0', display: 'flex', justifyContent: 'space-between' }}>
                      <span style={{ color: '#64748B', fontWeight: 700 }}>Last Login</span>
                      <strong style={{ color: '#0F172A' }}>Today</strong>
                    </div>
                  </div>
                  <button type="button" onClick={() => setBanner({ type: 'success', text: 'Signed out from all other devices.' })} style={{ padding: '9px 14px', borderRadius: '9px', border: '1px solid #FCA5A5', background: '#FEF2F2', color: '#B91C1C', fontWeight: 800, fontSize: '12.5px', cursor: 'pointer' }}>
                    Logout From Other Devices
                  </button>
                </div>
              </div>

              <div className="admin-card-hover" style={{ background: '#FFF', padding: '20px', borderRadius: '14px', border: '1px solid #E2E8F0', display: 'grid', gap: '14px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
                  <div>
                    <h3 style={{ margin: 0, fontSize: '15px', fontWeight: 900, color: '#0F172A' }}>Notification &amp; Account Preferences</h3>
                    <p style={{ margin: '2px 0 0', fontSize: '11.5px', color: '#64748B' }}>Personalize alerts, language, date/time format, and theme</p>
                  </div>
                  <button
                    type="button"
                    disabled={saving}
                    onClick={async () => {
                      try {
                        setSaving(true);
                        const r = await fetch(`${apiBaseUrl}/api/business-admin/my-profile`, {
                          method: 'PUT',
                          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
                          body: JSON.stringify({ preferences: myPrefs }),
                        });
                        const d = await r.json().catch(() => ({}));
                        if (!r.ok || !d.success) throw new Error(d.message || 'Could not save preferences');
                        setBanner({ type: 'success', text: 'Preferences saved.' });
                      } catch (err: any) {
                        setBanner({ type: 'error', text: err?.message || 'Failed to save preferences' });
                      } finally {
                        setSaving(false);
                      }
                    }}
                    style={{ padding: '8px 16px', borderRadius: '9px', border: 'none', background: '#0F766E', color: '#FFF', fontWeight: 800, fontSize: '12.5px', cursor: 'pointer' }}
                  >
                    Save Preferences
                  </button>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '10px', fontSize: '12.5px' }}>
                  {[
                    { key: 'inApp', label: 'In-App Notifications' },
                    { key: 'email', label: 'Email Notifications' },
                    { key: 'push', label: 'Push Notifications' },
                    { key: 'securityAlerts', label: 'Security Alerts' },
                  ].map((item) => (
                    <label key={item.key} style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '10px 12px', borderRadius: '10px', border: '1px solid #E2E8F0', background: '#F8FAFC', fontWeight: 700, cursor: 'pointer' }}>
                      <input type="checkbox" checked={(myPrefs as any)[item.key]} onChange={(e) => setMyPrefs((p) => ({ ...p, [item.key]: e.target.checked }))} />
                      {item.label}
                    </label>
                  ))}
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '10px' }}>
                  <select value={myPrefs.language} onChange={(e) => setMyPrefs((p) => ({ ...p, language: e.target.value }))} style={{ padding: '9px 12px', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '12.5px', fontWeight: 700 }}>
                    <option value="English">Language: English</option>
                    <option value="Hindi">Language: Hindi</option>
                  </select>
                  <select value={myPrefs.dateFormat} onChange={(e) => setMyPrefs((p) => ({ ...p, dateFormat: e.target.value }))} style={{ padding: '9px 12px', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '12.5px', fontWeight: 700 }}>
                    <option value="DD MMM YYYY">Date: DD MMM YYYY</option>
                    <option value="MM/DD/YYYY">Date: MM/DD/YYYY</option>
                  </select>
                  <select value={myPrefs.timeFormat} onChange={(e) => setMyPrefs((p) => ({ ...p, timeFormat: e.target.value }))} style={{ padding: '9px 12px', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '12.5px', fontWeight: 700 }}>
                    <option value="12-hour">Time: 12-hour</option>
                    <option value="24-hour">Time: 24-hour</option>
                  </select>
                  <select value={myPrefs.theme} onChange={(e) => setMyPrefs((p) => ({ ...p, theme: e.target.value }))} style={{ padding: '9px 12px', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '12.5px', fontWeight: 700 }}>
                    <option value="Light">Theme: Light</option>
                    <option value="System">Theme: System</option>
                  </select>
                </div>
              </div>
            </div>
          )}

          {activeGroup === 'configuration' && activeItem === 'my-profile' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              <div className="admin-card-hover" style={{ background: '#FFF', padding: '20px', borderRadius: '14px', border: '1px solid #E2E8F0', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '14px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '14px', flexWrap: 'wrap' }}>
                  <div style={{ width: '54px', height: '54px', borderRadius: '50%', background: 'linear-gradient(135deg, #0F766E, #059669)', color: '#FFF', display: 'grid', placeItems: 'center', fontSize: '20px', fontWeight: 900 }}>
                    {(myProfileForm.name || 'A').charAt(0).toUpperCase()}
                  </div>
                  <div>
                    <h3 style={{ margin: 0, fontSize: '16px', fontWeight: 900, color: '#0F172A' }}>{myProfileForm.name || 'Business Admin'}</h3>
                    <p style={{ margin: '2px 0 0', fontSize: '12px', color: '#64748B' }}>{users.find((u: any) => ['Admin', 'Business Admin'].includes(u.role))?.email || 'Admin'} • Enterprise Control</p>
                  </div>
                </div>
                <span style={{ padding: '4px 12px', borderRadius: '99px', fontSize: '11.5px', fontWeight: 800, background: '#DCFCE7', color: '#166534' }}>Active Account</span>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '14px' }}>
                {[
                  { title: 'AI Support Assistant', desc: 'Get instant answers about your team, leads, and CRM operations.', action: 'Open AI Support', onClick: () => { setActiveGroup('overview'); setActiveItem('ai-support'); }, accent: '#4F46E5', bg: '#EEF2FF' },
                  { title: 'My Account & Security', desc: 'Update your profile, change password, and manage preferences.', action: 'Manage Security', onClick: () => { setActiveGroup('configuration'); setActiveItem('org-settings'); }, accent: '#0F766E', bg: '#F0FDFA' },
                  { title: 'Platform Support', desc: 'Need help with your workspace? Reach out to our support team.', action: 'Contact Support', onClick: () => setBanner({ type: 'success', text: 'Support request noted. Our team will reach out to your registered email.' }), accent: '#0284C7', bg: '#F0F9FF' },
                ].map((card) => (
                  <div key={card.title} className="admin-card-hover" style={{ background: card.bg, padding: '18px', borderRadius: '14px', border: `1px solid ${card.accent}33`, borderTop: `4px solid ${card.accent}`, display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: '12px' }}>
                    <div>
                      <h4 style={{ margin: 0, fontSize: '14.5px', fontWeight: 900, color: '#0F172A' }}>{card.title}</h4>
                      <p style={{ margin: '6px 0 0', fontSize: '12px', color: '#475569', lineHeight: 1.5 }}>{card.desc}</p>
                    </div>
                    <button type="button" onClick={card.onClick} style={{ alignSelf: 'flex-start', padding: '8px 14px', borderRadius: '8px', border: 'none', background: card.accent, color: '#FFF', fontWeight: 800, fontSize: '12px', cursor: 'pointer' }}>{card.action}</button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 4-15. CENTRAL ADMIN MODULES (Live Config + Live Data Tables) */}
          {!['dashboard', 'users', 'organization'].includes(activeGroup) && !(activeGroup === 'portals' && ['sales-exec-desk', 'sales-manager-desk', 'pending-approvals'].includes(activeItem)) && !(activeGroup === 'sales-admin' && ['lead-management', 'support-conversations', 'followup-health', 'customer-documents', 'pipeline-config', 'products-services'].includes(activeItem)) && !(activeGroup === 'configuration' && ['org-settings', 'my-profile'].includes(activeItem)) && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              <div style={{ background: '#FFF', padding: '18px', borderRadius: '14px', border: '1px solid #E2E8F0' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
                  <div>
                    <h2 style={{ margin: 0, fontSize: '16px', fontWeight: 900 }}>{activeItemObj?.label}</h2>
                    <p style={{ margin: '4px 0 0', fontSize: '12.5px', color: '#64748B' }}>
                      Live organization control for {activeGroupObj?.label} • Persisted in MongoDB
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => handleConfigUpdate({ updatedAt: new Date().toISOString() }, `${activeItemObj?.label} settings saved.`)}
                    style={{ padding: '8px 14px', borderRadius: '9px', border: 'none', background: '#0F766E', color: '#FFF', fontWeight: 800, fontSize: '12.5px', cursor: 'pointer' }}
                  >
                    Save Policy
                  </button>
                </div>

                {/* Module-specific live data */}
                {activeGroup === 'sales-admin' && (
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '12px', marginTop: '12px' }}>
                    <div style={{ padding: '12px', background: '#F8FAFC', borderRadius: '10px' }}><strong>Total Leads:</strong> {leads.length}</div>
                    <div style={{ padding: '12px', background: '#F8FAFC', borderRadius: '10px' }}><strong>Active Deals:</strong> {deals.length}</div>
                    <div style={{ padding: '12px', background: '#F8FAFC', borderRadius: '10px' }}><strong>Quotations:</strong> {quotations.length}</div>
                    <div style={{ padding: '12px', background: '#F8FAFC', borderRadius: '10px' }}><strong>Max Discount Limit:</strong> {config.maxDiscountPercent ?? 15}%</div>
                  </div>
                )}

                {activeGroup === 'customer-admin' && (
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '12px', marginTop: '12px' }}>
                    <div style={{ padding: '12px', background: '#F8FAFC', borderRadius: '10px' }}><strong>Customer Accounts:</strong> {customers.length}</div>
                    <div style={{ padding: '12px', background: '#F8FAFC', borderRadius: '10px' }}><strong>Self-Registration:</strong> Enabled</div>
                    <div style={{ padding: '12px', background: '#F8FAFC', borderRadius: '10px' }}><strong>Portal Visibility:</strong> Quotations, Invoices, Support</div>
                  </div>
                )}

                {activeGroup === 'approvals' && (
                  <div style={{ marginTop: '12px', fontSize: '13px' }}>
                    <strong>Pending Account Approvals:</strong> {users.filter((u: any) => u.accountStatus === 'Pending').length} •{' '}
                    <strong>Pending Quotations:</strong> {quotations.filter((q: any) => q.status === 'Pending Approval').length}
                  </div>
                )}

                {activeGroup === 'reports' && (
                  <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', marginTop: '12px' }}>
                    <button type="button" onClick={() => exportCsv(users, 'user-report.csv')} style={{ padding: '8px 12px', borderRadius: '8px', border: '1px solid #CBD5E1', background: '#F8FAFC', fontWeight: 700, cursor: 'pointer' }}>Export User Report (CSV)</button>
                    <button type="button" onClick={() => exportCsv(leads, 'lead-report.csv')} style={{ padding: '8px 12px', borderRadius: '8px', border: '1px solid #CBD5E1', background: '#F8FAFC', fontWeight: 700, cursor: 'pointer' }}>Export Lead Report (CSV)</button>
                    <button type="button" onClick={() => exportCsv(deals, 'sales-report.csv')} style={{ padding: '8px 12px', borderRadius: '8px', border: '1px solid #CBD5E1', background: '#F8FAFC', fontWeight: 700, cursor: 'pointer' }}>Export Sales Report (CSV)</button>
                  </div>
                )}

                {!['sales-admin', 'customer-admin', 'approvals', 'reports'].includes(activeGroup) && (
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '12px', marginTop: '12px' }}>
                    <div style={{ padding: '12px', background: '#F8FAFC', borderRadius: '10px', fontSize: '13px' }}>
                      <Lock size={14} style={{ verticalAlign: 'middle', marginRight: '6px' }} />
                      <strong>RBAC & Security:</strong> Active (JWT + Tenant Scoped)
                    </div>
                    <div style={{ padding: '12px', background: '#F8FAFC', borderRadius: '10px', fontSize: '13px' }}>
                      <Activity size={14} style={{ verticalAlign: 'middle', marginRight: '6px' }} />
                      <strong>System Health:</strong> 99.9% API Uptime
                    </div>
                    <div style={{ padding: '12px', background: '#F8FAFC', borderRadius: '10px', fontSize: '13px' }}>
                      <Bell size={14} style={{ verticalAlign: 'middle', marginRight: '6px' }} />
                      <strong>SLA & Alerts:</strong> Configured
                    </div>
                    <div style={{ padding: '12px', background: '#F8FAFC', borderRadius: '10px', fontSize: '13px' }}>
                      <FileText size={14} style={{ verticalAlign: 'middle', marginRight: '6px' }} />
                      <strong>Admin:</strong> {admin.email}
                    </div>
                  </div>
                )}
              </div>
              {/* Interactive Manager -> Executive -> Client/Lead/Deal/Quote Drill-Down */}
              <div className="admin-card-hover" style={{ background: '#FFF', padding: '18px', borderRadius: '14px', border: '1px solid #E2E8F0', borderTop: '4px solid #7C3AED' }}>
                <h3 style={{ margin: '0 0 12px', fontSize: '15px', fontWeight: 900, color: '#0F172A' }}>
                  Interactive Manager → Sales Executive → Client & Deal Drill-Down
                </h3>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                  {users.filter((u: any) => u.role === 'Sales Manager').map((mgr: any) => {
                    const mgrExecs = users.filter((e: any) => e.role === 'Sales Executive' && (e.reportingManagerName === mgr.name || e.department === mgr.department));
                    const isMgrOpen = expandedMgrId === mgr._id;
                    return (
                      <div key={mgr._id} style={{ border: '1px solid #E2E8F0', borderRadius: '12px', overflow: 'hidden' }}>
                        <button
                          type="button"
                          onClick={() => setExpandedMgrId(isMgrOpen ? null : mgr._id)}
                          style={{ width: '100%', padding: '12px 14px', background: isMgrOpen ? '#EEF2FF' : '#F8FAFC', border: 'none', display: 'flex', justifyContent: 'space-between', alignItems: 'center', cursor: 'pointer', textAlign: 'left' }}
                        >
                          <div>
                            <strong style={{ fontSize: '14px', color: '#1E3A8A' }}>{mgr.name}</strong>
                            <span style={{ fontSize: '12px', color: '#64748B', marginLeft: '8px' }}>{mgr.department || 'Sales'}</span>
                          </div>
                          <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                            <span
                              onClick={(e) => {
                                e.stopPropagation();
                                setAnalysisManager(mgr);
                              }}
                              style={{ padding: '4px 10px', borderRadius: '99px', background: '#0F766E', color: '#FFF', fontSize: '11px', fontWeight: 800, cursor: 'pointer' }}
                            >
                              Analysis & Graph
                            </span>
                            <span style={{ padding: '3px 10px', borderRadius: '99px', background: '#4F46E5', color: '#FFF', fontSize: '11.5px', fontWeight: 800 }}>
                              {mgrExecs.length} Executives {isMgrOpen ? '▲' : '▼'}
                            </span>
                          </div>
                        </button>
                        {isMgrOpen && (
                          <div style={{ padding: '12px 14px', display: 'flex', flexDirection: 'column', gap: '8px', background: '#FFF' }}>
                            {mgrExecs.map((ex: any) => {
                              const exLeads = leads.filter((l: any) => String(l.assignedTo) === String(ex._id) || l.assignedToName === ex.name);
                              const exDeals = deals.filter((d: any) => String(d.ownerId) === String(ex._id) || d.ownerName === ex.name);
                              const exQuotes = quotations.filter((q: any) => String(q.createdBy) === String(ex._id) || q.salesExecutiveName === ex.name);
                              const exRevenue = exDeals.filter((d: any) => d.stage === 'Won').reduce((sum: number, d: any) => sum + (Number(d.value) || 0), 0);
                              const exCalls = (data.callLogs || []).filter((c: any) => String(c.employeeId) === String(ex._id) || c.employeeName === ex.name).length;
                              const isExOpen = expandedExecId === ex._id;
                              return (
                                <div key={ex._id} style={{ border: '1px solid #E2E8F0', borderRadius: '10px', overflow: 'hidden' }}>
                                  <button
                                    type="button"
                                    onClick={() => setExpandedExecId(isExOpen ? null : ex._id)}
                                    style={{ width: '100%', padding: '10px 12px', background: isExOpen ? '#F0FDFA' : '#F8FAFC', border: 'none', display: 'flex', justifyContent: 'space-between', alignItems: 'center', cursor: 'pointer', textAlign: 'left', flexWrap: 'wrap', gap: '8px' }}
                                  >
                                    <div>
                                      <strong style={{ fontSize: '13px', color: '#0F172A' }}>{ex.name}</strong>
                                      <span style={{ fontSize: '11.5px', color: '#64748B', marginLeft: '8px' }}>{ex.email}</span>
                                    </div>
                                    <div style={{ display: 'flex', gap: '6px', fontSize: '11px', fontWeight: 800, flexWrap: 'wrap' }}>
                                      <span style={{ padding: '2px 8px', borderRadius: '99px', background: '#FFFBEB', color: '#B45309' }}>{exLeads.length} Leads</span>
                                      <span style={{ padding: '2px 8px', borderRadius: '99px', background: '#ECFDF5', color: '#047857' }}>{exDeals.length} Deals</span>
                                      <span style={{ padding: '2px 8px', borderRadius: '99px', background: '#EFF6FF', color: '#1D4ED8' }}>{exQuotes.length} Quotes</span>
                                      <span style={{ padding: '2px 8px', borderRadius: '99px', background: '#F5F3FF', color: '#6D28D9' }}>₹{exRevenue.toLocaleString('en-IN')} Rev</span>
                                      <span
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          setInfoExec(ex);
                                        }}
                                        style={{ padding: '2px 9px', borderRadius: '99px', background: '#0F766E', color: '#FFF', cursor: 'pointer' }}
                                      >
                                        Info
                                      </span>
                                    </div>
                                  </button>
                                  {isExOpen && (
                                    <div style={{ padding: '10px 12px', background: '#FFF', fontSize: '12px', color: '#334155', borderTop: '1px solid #F1F5F9' }}>
                                      <div><strong>Handled Clients / Leads ({exLeads.length}):</strong> {Array.from(new Set(exLeads.map((l: any) => l.name || l.company || l.email).filter(Boolean))).join(', ') || 'None assigned yet'}</div>
                                      <div style={{ marginTop: '4px' }}><strong>Active / Confirmed Deals ({exDeals.length}):</strong> {Array.from(new Set(exDeals.map((d: any) => `${d.title || d.name} (${d.stage})`))).join(', ') || 'No deals yet'}</div>
                                      <div style={{ marginTop: '4px' }}><strong>Calls:</strong> {exCalls} • <strong>Follow-ups:</strong> {(data.followUps || []).filter((f: any) => String(f.employee?._id || f.employeeId || f.employee) === String(ex._id)).length} • <strong>Quotes:</strong> {exQuotes.length} • <strong>Won Revenue:</strong> ₹{exRevenue.toLocaleString('en-IN')}</div>
                                    </div>
                                  )}
                                </div>
                              );
                            })}
                            {mgrExecs.length === 0 && <div style={{ fontSize: '12.5px', color: '#64748B' }}>No Sales Executives under this manager.</div>}
                          </div>
                        )}
                      </div>
                    );
                  })}
                  {users.filter((u: any) => u.role === 'Sales Manager').length === 0 && (
                    <div style={{ fontSize: '12.5px', color: '#64748B' }}>No Sales Managers found.</div>
                  )}
                </div>
              </div>
              {/* Leads by Source & Manager-wise Team Graph */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '16px' }}>
                <div className="admin-card-hover" style={{ background: '#FFF', padding: '18px', borderRadius: '14px', border: '1px solid #E2E8F0' }}>
                  <div style={{ fontWeight: 900, fontSize: '15px', marginBottom: '12px', color: '#0F172A' }}>
                    Leads by Source ({leads.length} Total)
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                    {Object.entries(
                      leads.reduce((acc: Record<string, number>, l: any) => {
                        const src = l.source || 'Website';
                        acc[src] = (acc[src] || 0) + 1;
                        return acc;
                      }, {})
                    ).map(([src, cnt]: [string, any], i) => {
                      const colors = ['#0D9488', '#2563EB', '#D97706', '#7C3AED', '#E11D48', '#059669'];
                      const pct = leads.length ? Math.round((cnt / leads.length) * 100) : 0;
                      return (
                        <div key={src} style={{ fontSize: '12.5px' }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 700, marginBottom: '4px' }}>
                            <span>{src}</span>
                            <span>{cnt} ({pct}%)</span>
                          </div>
                          <div style={{ height: '7px', background: '#F1F5F9', borderRadius: '99px', overflow: 'hidden' }}>
                            <div style={{ width: `${pct}%`, height: '100%', background: colors[i % colors.length], borderRadius: '99px' }} />
                          </div>
                        </div>
                      );
                    })}
                    {leads.length === 0 && <div style={{ fontSize: '12.5px', color: '#64748B' }}>No leads recorded yet.</div>}
                  </div>
                </div>

                <div className="admin-card-hover" style={{ background: '#FFF', padding: '18px', borderRadius: '14px', border: '1px solid #E2E8F0' }}>
                  <div style={{ fontWeight: 900, fontSize: '15px', marginBottom: '12px', color: '#0F172A' }}>
                    Manager-wise Team & Executives
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                    {users.filter((u: any) => u.role === 'Sales Manager').map((mgr: any) => {
                      const execCount = users.filter((e: any) => e.role === 'Sales Executive' && (e.reportingManagerName === mgr.name || e.department === mgr.department)).length;
                      return (
                        <div key={mgr._id} style={{ padding: '10px 12px', background: '#F8FAFC', borderRadius: '10px', border: '1px solid #E2E8F0', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                          <div>
                            <div style={{ fontWeight: 800, fontSize: '13px' }}>{mgr.name}</div>
                            <div style={{ fontSize: '11.5px', color: '#64748B' }}>{mgr.department || 'Sales'}</div>
                          </div>
                          <span style={{ padding: '4px 10px', borderRadius: '99px', background: '#EEF2FF', color: '#4338CA', fontWeight: 800, fontSize: '12px' }}>
                            {execCount} Executives
                          </span>
                        </div>
                      );
                    })}
                    {users.filter((u: any) => u.role === 'Sales Manager').length === 0 && (
                      <div style={{ fontSize: '12.5px', color: '#64748B' }}>No Sales Managers found.</div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}
        </main>
      </div>

      {/* Set Manager Monthly Target Modal */}
      {targetModal && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(15,23,42,0.55)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 60, padding: '16px' }}>
          <form onSubmit={handleSaveManagerTarget} style={{ background: '#FFF', borderRadius: '16px', padding: '22px', width: '100%', maxWidth: '420px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h3 style={{ margin: 0, fontSize: '17px', fontWeight: 900 }}>Set Manager Monthly Target</h3>
              <button type="button" onClick={() => setTargetModal(null)} style={{ background: 'transparent', border: 'none', cursor: 'pointer', fontWeight: 900 }}>✕</button>
            </div>
            <select
              required
              value={targetModal.managerId}
              onChange={(e) => {
                const mgr = users.find((u: any) => u._id === e.target.value);
                setTargetModal({ managerId: e.target.value, managerName: mgr?.name || 'Manager', target: mgr?.monthlySalesTarget || 2500000 });
              }}
              style={{ padding: '9px 12px', borderRadius: '8px', border: '1px solid #CBD5E1' }}
            >
              <option value="">Select Sales Manager</option>
              {users.filter((u: any) => u.role === 'Sales Manager').map((m: any) => (
                <option key={m._id} value={m._id}>{m.name} ({m.department || 'Sales'})</option>
              ))}
            </select>
            <input
              type="number"
              required
              min={10000}
              value={targetModal.target}
              onChange={(e) => setTargetModal({ ...targetModal, target: Number(e.target.value) })}
              placeholder="Monthly Sales Target (₹)"
              style={{ padding: '9px 12px', borderRadius: '8px', border: '1px solid #CBD5E1' }}
            />
            <button type="submit" disabled={saving || !targetModal.managerId} style={{ padding: '11px', borderRadius: '10px', border: 'none', background: '#0F766E', color: '#FFF', fontWeight: 800, cursor: 'pointer' }}>
              {saving ? 'Saving...' : 'Save Monthly Target'}
            </button>
          </form>
        </div>
      )}

      {/* Sales Executive Info & Performance Area Graph Modal */}
      {infoExec && (() => {
        const exLeads = leads.filter((l: any) => String(l.assignedTo) === String(infoExec._id) || l.assignedToName === infoExec.name);
        const exDeals = deals.filter((d: any) => String(d.ownerId) === String(infoExec._id) || d.ownerName === infoExec.name);
        const exQuotes = quotations.filter((q: any) => String(q.createdBy) === String(infoExec._id) || q.salesExecutiveName === infoExec.name);
        const exRev = exDeals.filter((d: any) => d.stage === 'Won').reduce((s: number, d: any) => s + (Number(d.value) || 0), 0);
        return (
          <div style={{ position: 'fixed', inset: 0, background: 'rgba(15,23,42,0.6)', backdropFilter: 'blur(4px)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 70, padding: '16px' }}>
            <div className="admin-fade-in" style={{ background: '#FFF', borderRadius: '18px', overflow: 'hidden', width: '100%', maxWidth: '600px', maxHeight: '85vh', display: 'flex', flexDirection: 'column', boxShadow: '0 24px 48px rgba(4,47,46,0.28)' }}>
              <div style={{ background: 'linear-gradient(135deg, #042F2E 0%, #0F766E 100%)', padding: '16px 20px', borderBottom: '2px solid #D4AF37', display: 'flex', justifyContent: 'space-between', alignItems: 'center', color: '#FFF' }}>
                <div>
                  <h3 style={{ margin: 0, fontSize: '16px', fontWeight: 900 }}>{infoExec.name} — Performance & Leads Info</h3>
                  <div style={{ fontSize: '11.5px', color: '#99F6E4' }}>{infoExec.email} • {infoExec.department || 'Sales'}</div>
                </div>
                <button type="button" onClick={() => setInfoExec(null)} style={{ background: 'rgba(255,255,255,0.16)', color: '#FFF', border: 'none', borderRadius: '8px', width: '28px', height: '28px', cursor: 'pointer', fontWeight: 900 }}>✕</button>
              </div>
              <div style={{ padding: '18px 20px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '14px' }}>
                <div style={{ display: 'flex', gap: '6px', background: '#F1F5F9', padding: '4px', borderRadius: '10px', alignSelf: 'flex-start' }}>
                  {(['Weekly', 'Monthly', 'Yearly', 'Overall'] as const).map((p) => (
                    <button key={p} type="button" onClick={() => setInfoPeriod(p)} style={{ padding: '5px 12px', borderRadius: '8px', border: 'none', background: infoPeriod === p ? '#0F766E' : 'transparent', color: infoPeriod === p ? '#FFF' : '#475569', fontWeight: 800, fontSize: '12px', cursor: 'pointer' }}>{p}</button>
                  ))}
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '8px', fontSize: '12px' }}>
                  <div style={{ background: '#FFFBEB', padding: '10px', borderRadius: '10px', borderTop: '3px solid #D97706' }}><strong>Leads</strong><div style={{ fontSize: '18px', fontWeight: 900, color: '#D97706' }}>{exLeads.length}</div></div>
                  <div style={{ background: '#EFF6FF', padding: '10px', borderRadius: '10px', borderTop: '3px solid #2563EB' }}><strong>Deals</strong><div style={{ fontSize: '18px', fontWeight: 900, color: '#2563EB' }}>{exDeals.length}</div></div>
                  <div style={{ background: '#ECFDF5', padding: '10px', borderRadius: '10px', borderTop: '3px solid #059669' }}><strong>Revenue</strong><div style={{ fontSize: '18px', fontWeight: 900, color: '#059669' }}>₹{exRev.toLocaleString('en-IN')}</div></div>
                  <div style={{ background: '#F5F3FF', padding: '10px', borderRadius: '10px', borderTop: '3px solid #7C3AED' }}><strong>Quotes</strong><div style={{ fontSize: '18px', fontWeight: 900, color: '#7C3AED' }}>{exQuotes.length}</div></div>
                </div>
                <div style={{ background: '#F8FAFC', padding: '12px', borderRadius: '12px', border: '1px solid #E2E8F0' }}>
                  <div style={{ fontWeight: 800, fontSize: '12.5px', marginBottom: '6px' }}>Performance Area Graph ({infoPeriod})</div>
                  <svg width="100%" height="110" viewBox="0 0 300 90" preserveAspectRatio="none">
                    <defs>
                      <linearGradient id="execAreaGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#0D9488" stopOpacity="0.4" />
                        <stop offset="100%" stopColor="#0D9488" stopOpacity="0.02" />
                      </linearGradient>
                    </defs>
                    <path d={`M0 80 L60 ${72 - Math.min(20, exLeads.length * 4)} L120 ${65 - Math.min(25, exDeals.length * 4)} L180 ${55 - Math.min(25, exDeals.length * 5)} L240 ${40 - Math.min(20, exQuotes.length * 4)} L300 ${exLeads.length + exDeals.length > 0 ? 15 : 75} L300 90 L0 90 Z`} fill="url(#execAreaGrad)" />
                    <path d={`M0 80 L60 ${72 - Math.min(20, exLeads.length * 4)} L120 ${65 - Math.min(25, exDeals.length * 4)} L180 ${55 - Math.min(25, exDeals.length * 5)} L240 ${40 - Math.min(20, exQuotes.length * 4)} L300 ${exLeads.length + exDeals.length > 0 ? 15 : 75}`} fill="none" stroke="#0F766E" strokeWidth="3" strokeLinecap="round" />
                  </svg>
                </div>
                <div style={{ fontSize: '12.5px' }}>
                  <strong>Handled Leads ({exLeads.length}):</strong>{' '}
                  {Array.from(new Set(exLeads.map((l: any) => l.name || l.company || l.email).filter(Boolean))).join(', ') || 'No leads assigned yet.'}
                </div>
              </div>
            </div>
          </div>
        );
      })()}

      {/* Manager Team Analysis & Leaderboard Graph Modal */}
      {analysisManager && (() => {
        const seenNames = new Set<string>();
        const teamExecs = users
          .filter((e: any) => e.role === 'Sales Executive' && (e.reportingManagerName === analysisManager.name || e.department === analysisManager.department))
          .filter((e: any) => {
            const key = String(e.name || e.email || '').trim().toLowerCase();
            if (seenNames.has(key)) return false;
            seenNames.add(key);
            return true;
          })
          .map((ex: any) => {
            const exLeads = leads.filter((l: any) => String(l.assignedTo) === String(ex._id) || l.assignedToName === ex.name).length;
            const exDeals = deals.filter((d: any) => String(d.ownerId) === String(ex._id) || d.ownerName === ex.name);
            const exRev = exDeals.filter((d: any) => d.stage === 'Won').reduce((s: number, d: any) => s + (Number(d.value) || 0), 0);
            return { ...ex, exLeads, exDealsCount: exDeals.length, exRev };
          })
          .sort((a: any, b: any) => b.exRev - a.exRev || b.exDealsCount - a.exDealsCount || b.exLeads - a.exLeads);
        const maxScore = Math.max(1, ...teamExecs.map((x: any) => x.exDealsCount + x.exLeads));
        return (
          <div style={{ position: 'fixed', inset: 0, background: 'rgba(15,23,42,0.6)', backdropFilter: 'blur(4px)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 70, padding: '16px' }}>
            <div className="admin-fade-in" style={{ background: '#FFF', borderRadius: '18px', overflow: 'hidden', width: '100%', maxWidth: '620px', maxHeight: '85vh', display: 'flex', flexDirection: 'column', boxShadow: '0 24px 48px rgba(4,47,46,0.28)' }}>
              <div style={{ background: 'linear-gradient(135deg, #042F2E 0%, #0F766E 100%)', padding: '16px 20px', borderBottom: '2px solid #D4AF37', display: 'flex', justifyContent: 'space-between', alignItems: 'center', color: '#FFF' }}>
                <div>
                  <h3 style={{ margin: 0, fontSize: '16px', fontWeight: 900 }}>{analysisManager.name} — Team Performance & Ranking</h3>
                  <div style={{ fontSize: '11.5px', color: '#99F6E4' }}>{teamExecs.length} Sales Executives • Ranked by Revenue & Deals</div>
                </div>
                <button type="button" onClick={() => setAnalysisManager(null)} style={{ background: 'rgba(255,255,255,0.16)', color: '#FFF', border: 'none', borderRadius: '8px', width: '28px', height: '28px', cursor: 'pointer', fontWeight: 900 }}>✕</button>
              </div>
              <div style={{ padding: '18px 20px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '12px' }}>
                {teamExecs.length > 0 && (
                  <div style={{ background: '#F8FAFC', padding: '12px', borderRadius: '12px', border: '1px solid #E2E8F0' }}>
                    <div style={{ fontWeight: 800, fontSize: '12.5px', color: '#0F172A', marginBottom: '6px' }}>Team Performance Area Graph (Top → Rank #{teamExecs.length})</div>
                    <svg width="100%" height="95" viewBox="0 0 300 80" preserveAspectRatio="none">
                      <defs>
                        <linearGradient id="mgrAreaGrad" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="0%" stopColor="#0D9488" stopOpacity="0.4" />
                          <stop offset="100%" stopColor="#0D9488" stopOpacity="0.02" />
                        </linearGradient>
                      </defs>
                      {(() => {
                        const pts = teamExecs.map((x: any, i: number) => {
                          const px = teamExecs.length === 1 ? 150 : Math.round((i / (teamExecs.length - 1)) * 300);
                          const py = 72 - Math.round(((x.exDealsCount + x.exLeads) / maxScore) * 58);
                          return `${px} ${py}`;
                        });
                        const lineD = `M${pts.join(' L')}`;
                        const areaD = `${lineD} L300 80 L0 80 Z`;
            return (
                          <>
                            <path d={areaD} fill="url(#mgrAreaGrad)" />
                            <path d={lineD} fill="none" stroke="#0F766E" strokeWidth="3" strokeLinecap="round" />
                          </>
                        );
                      })()}
                    </svg>
                  </div>
                )}
                {teamExecs.map((ex: any, idx: number) => {
                  const pct = Math.round(((ex.exDealsCount + ex.exLeads) / maxScore) * 100);
            return (
                    <div key={ex._id} style={{ padding: '12px', background: '#F8FAFC', borderRadius: '12px', border: '1px solid #E2E8F0' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px', flexWrap: 'wrap', gap: '6px' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                          <span style={{ padding: '2px 8px', borderRadius: '99px', background: idx === 0 ? '#FEF3C7' : '#E2E8F0', color: idx === 0 ? '#B45309' : '#334155', fontWeight: 900, fontSize: '11px' }}>#{idx + 1}</span>
                          <strong style={{ fontSize: '13.5px' }}>{ex.name}</strong>
                          <span style={{ fontSize: '11.5px', color: '#64748B' }}>{ex.email}</span>
                        </div>
                        <div style={{ fontSize: '12px', fontWeight: 800, color: '#0F766E' }}>
                          ₹{ex.exRev.toLocaleString('en-IN')} • {ex.exDealsCount} Deals • {ex.exLeads} Leads
                        </div>
                      </div>
                      <div style={{ height: '10px', background: '#E2E8F0', borderRadius: '99px', overflow: 'hidden' }}>
                        <div className="admin-bar-grow" style={{ width: `${pct}%`, height: '100%', background: idx === 0 ? 'linear-gradient(90deg, #F59E0B, #D97706)' : idx === 1 ? 'linear-gradient(90deg, #2563EB, #60A5FA)' : 'linear-gradient(90deg, #0F766E, #2DD4BF)', borderRadius: '99px' }} />
                      </div>
                    </div>
                  );
                })}
                {teamExecs.length === 0 && <div style={{ color: '#64748B', fontSize: '13px' }}>No Sales Executives under this manager.</div>}
              </div>
            </div>
          </div>
        );
      })()}

      {/* Approve & Assign Sales Manager Modal */}
      {approveModalUser && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(15,23,42,0.6)', backdropFilter: 'blur(4px)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 70, padding: '16px' }}>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const uid = approveModalUser._id;
              const mgr = approveManagerName;
              setApproveModalUser(null);
              await handleUserStatus(uid, 'Approved', mgr);
            }}
            className="admin-fade-in"
            style={{ background: '#FFF', borderRadius: '16px', padding: '22px', width: '100%', maxWidth: '420px', display: 'flex', flexDirection: 'column', gap: '12px', boxShadow: '0 20px 40px rgba(15,23,42,0.28)' }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h3 style={{ margin: 0, fontSize: '16px', fontWeight: 900, color: '#0F766E' }}>Approve & Assign to Sales Manager</h3>
              <button type="button" onClick={() => setApproveModalUser(null)} style={{ background: 'transparent', border: 'none', cursor: 'pointer', fontWeight: 900 }}>✕</button>
            </div>
            <div style={{ fontSize: '12.5px', color: '#475569' }}>
              Assign <strong>{approveModalUser.name}</strong> ({approveModalUser.email}) to a Sales Manager:
            </div>
            <select
              required
              value={approveManagerName}
              onChange={(e) => setApproveManagerName(e.target.value)}
              style={{ padding: '9px 12px', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '13px' }}
            >
              <option value="">Select Sales Manager...</option>
              {users.filter((m: any) => m.role === 'Sales Manager').map((m: any) => (
                <option key={m._id} value={m.name}>{m.name} ({m.department || 'Sales'})</option>
              ))}
            </select>
            <button type="submit" disabled={saving || !approveManagerName} style={{ padding: '10px', borderRadius: '10px', border: 'none', background: '#059669', color: '#FFF', fontWeight: 800, cursor: 'pointer' }}>
              {saving ? 'Approving...' : 'Approve & Assign Manager'}
            </button>
          </form>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {confirmDeleteUser && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(15,23,42,0.6)', backdropFilter: 'blur(4px)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 70, padding: '16px' }}>
          <div className="admin-fade-in" style={{ background: '#FFF', borderRadius: '16px', padding: '22px', width: '100%', maxWidth: '400px', boxShadow: '0 20px 40px rgba(15,23,42,0.28)' }}>
            <h3 style={{ margin: '0 0 8px', fontSize: '17px', fontWeight: 900, color: '#BE123C' }}>Confirm Permanent Delete</h3>
            <p style={{ margin: '0 0 18px', fontSize: '13px', color: '#475569' }}>
              Are you sure you want to permanently delete <strong>{confirmDeleteUser.name}</strong> ({confirmDeleteUser.email}) from the database?
            </p>
            <div style={{ display: 'flex', gap: '10px', justifyContent: 'flex-end' }}>
              <button type="button" onClick={() => setConfirmDeleteUser(null)} style={{ padding: '8px 14px', borderRadius: '8px', border: '1px solid #CBD5E1', background: '#F8FAFC', fontWeight: 700, cursor: 'pointer' }}>Cancel</button>
              <button
                type="button"
                disabled={saving}
                onClick={async () => {
                  const id = confirmDeleteUser._id;
                  setConfirmDeleteUser(null);
                  await handleDeleteUser(id);
                }}
                style={{ padding: '8px 14px', borderRadius: '8px', border: 'none', background: '#E11D48', color: '#FFF', fontWeight: 800, cursor: 'pointer' }}
              >
                {saving ? 'Deleting...' : 'Confirm Delete'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* View User Details Modal */}
      {viewingUser && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(15,23,42,0.6)', backdropFilter: 'blur(4px)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 60, padding: '16px' }}>
          <div className="admin-fade-in" style={{ background: '#FFF', borderRadius: '18px', overflow: 'hidden', width: '100%', maxWidth: '480px', boxShadow: '0 24px 48px rgba(4,47,46,0.28)' }}>
            <div style={{ background: 'linear-gradient(135deg, #042F2E 0%, #0F766E 100%)', padding: '16px 20px', borderBottom: '2px solid #D4AF37', display: 'flex', justifyContent: 'space-between', alignItems: 'center', color: '#FFF' }}>
              <div>
                <h3 style={{ margin: 0, fontSize: '16px', fontWeight: 900 }}>{viewingUser.name}</h3>
                <div style={{ fontSize: '11.5px', color: '#99F6E4' }}>{viewingUser.role} • {viewingUser.employeeId || 'CRM User'}</div>
              </div>
              <button type="button" onClick={() => setViewingUser(null)} style={{ background: 'rgba(255,255,255,0.16)', color: '#FFF', border: 'none', borderRadius: '8px', width: '28px', height: '28px', cursor: 'pointer', fontWeight: 900 }}>✕</button>
            </div>
            <div style={{ padding: '18px 20px', display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px', fontSize: '12.5px' }}>
              {[
                ['Email', viewingUser.email],
                ['Mobile', viewingUser.mobile || '—'],
                ['Role', viewingUser.role],
                ['Status', viewingUser.accountStatus || 'Approved'],
                ['Department', viewingUser.department || '—'],
                ['Designation', viewingUser.designation || '—'],
                ['Reporting Manager', viewingUser.reportingManagerName || '—'],
                ['Monthly Target', `₹${Number(viewingUser.monthlySalesTarget || 0).toLocaleString('en-IN')}`],
              ].map(([k, v]) => (
                <div key={k} style={{ background: '#F8FAFC', padding: '10px', borderRadius: '10px', border: '1px solid #E2E8F0' }}>
                  <div style={{ fontSize: '10.5px', fontWeight: 800, color: '#64748B', textTransform: 'uppercase' }}>{k}</div>
                  <div style={{ fontWeight: 800, color: '#0F172A', marginTop: '3px', wordBreak: 'break-word' }}>{v}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Edit User Modal */}
      {editingUser && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(15,23,42,0.6)', backdropFilter: 'blur(4px)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 60, padding: '16px' }}>
          <form onSubmit={handleSaveEditUser} className="admin-fade-in" style={{ background: '#FFF', borderRadius: '18px', overflow: 'hidden', width: '100%', maxWidth: '470px', boxShadow: '0 24px 48px rgba(4,47,46,0.28)' }}>
            <div style={{ background: 'linear-gradient(135deg, #042F2E 0%, #0F766E 100%)', padding: '16px 20px', borderBottom: '2px solid #D4AF37', display: 'flex', justifyContent: 'space-between', alignItems: 'center', color: '#FFF' }}>
              <div>
                <h3 style={{ margin: 0, fontSize: '16px', fontWeight: 900 }}>Edit User Profile</h3>
                <div style={{ fontSize: '11.5px', color: '#99F6E4' }}>{editingUser.email}</div>
              </div>
              <button type="button" onClick={() => setEditingUser(null)} style={{ background: 'rgba(255,255,255,0.16)', color: '#FFF', border: 'none', borderRadius: '8px', width: '28px', height: '28px', cursor: 'pointer', fontWeight: 900 }}>✕</button>
            </div>
            <div style={{ padding: '18px 20px', display: 'flex', flexDirection: 'column', gap: '10px', maxHeight: '72vh', overflowY: 'auto' }}>
              <input required placeholder="Full Name" value={editingUser.name || ''} onChange={(e) => setEditingUser({ ...editingUser, name: e.target.value })} style={{ padding: '9px 12px', borderRadius: '9px', border: '1.5px solid #CBD5E1', background: '#F8FAFC' }} />
              <input required type="email" placeholder="Work Email" value={editingUser.email || ''} onChange={(e) => setEditingUser({ ...editingUser, email: e.target.value })} style={{ padding: '9px 12px', borderRadius: '9px', border: '1.5px solid #CBD5E1', background: '#F8FAFC' }} />
              <input placeholder="Mobile" value={editingUser.mobile || ''} onChange={(e) => setEditingUser({ ...editingUser, mobile: e.target.value })} style={{ padding: '9px 12px', borderRadius: '9px', border: '1.5px solid #CBD5E1', background: '#F8FAFC' }} />
              <select value={editingUser.role || 'Sales Executive'} onChange={(e) => setEditingUser({ ...editingUser, role: e.target.value })} style={{ padding: '9px 12px', borderRadius: '9px', border: '1.5px solid #CBD5E1', background: '#F8FAFC' }}>
                <option value="Sales Executive">Sales Executive</option>
                <option value="Sales Manager">Sales Manager</option>
                <option value="Admin">Business Admin</option>
              </select>
              <input placeholder="Department" value={editingUser.department || ''} onChange={(e) => setEditingUser({ ...editingUser, department: e.target.value })} style={{ padding: '9px 12px', borderRadius: '9px', border: '1.5px solid #CBD5E1', background: '#F8FAFC' }} />
              <input placeholder="Designation" value={editingUser.designation || ''} onChange={(e) => setEditingUser({ ...editingUser, designation: e.target.value })} style={{ padding: '9px 12px', borderRadius: '9px', border: '1.5px solid #CBD5E1', background: '#F8FAFC' }} />
              <input placeholder="Reporting Manager" value={editingUser.reportingManagerName || ''} onChange={(e) => setEditingUser({ ...editingUser, reportingManagerName: e.target.value })} style={{ padding: '9px 12px', borderRadius: '9px', border: '1.5px solid #CBD5E1', background: '#F8FAFC' }} />
              <input type="number" placeholder="Monthly Sales Target (₹)" value={editingUser.monthlySalesTarget ?? 500000} onChange={(e) => setEditingUser({ ...editingUser, monthlySalesTarget: Number(e.target.value) })} style={{ padding: '9px 12px', borderRadius: '9px', border: '1.5px solid #CBD5E1', background: '#F8FAFC' }} />
              <select value={editingUser.accountStatus || 'Approved'} onChange={(e) => setEditingUser({ ...editingUser, accountStatus: e.target.value })} style={{ padding: '9px 12px', borderRadius: '9px', border: '1.5px solid #CBD5E1', background: '#F8FAFC' }}>
                <option value="Approved">Approved</option>
                <option value="Pending">Pending</option>
                <option value="Suspended">Suspended</option>
                <option value="Inactive">Inactive</option>
              </select>
              <button type="submit" disabled={saving} style={{ marginTop: '6px', padding: '11px', borderRadius: '10px', border: 'none', background: 'linear-gradient(135deg, #0F766E 0%, #0D9488 100%)', color: '#FFF', fontWeight: 800, cursor: 'pointer', boxShadow: '0 4px 12px rgba(13, 148, 136, 0.28)' }}>
                {saving ? 'Saving...' : 'Save Changes'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Create User Modal */}
      {showCreateUser && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(15,23,42,0.55)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 60, padding: '16px' }}>
          <form onSubmit={handleCreateUser} style={{ background: '#FFF', borderRadius: '16px', padding: '22px', width: '100%', maxWidth: '460px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h3 style={{ margin: 0, fontSize: '17px', fontWeight: 900 }}>Create Team Member</h3>
              <button type="button" onClick={() => setShowCreateUser(false)} style={{ background: 'transparent', border: 'none', cursor: 'pointer', fontWeight: 900 }}>✕</button>
            </div>
            <input required placeholder="Full Name *" value={newUser.name} onChange={(e) => setNewUser({ ...newUser, name: e.target.value })} style={{ padding: '9px 12px', borderRadius: '8px', border: '1px solid #CBD5E1' }} />
            <input required type="email" placeholder="Work Email *" value={newUser.email} onChange={(e) => setNewUser({ ...newUser, email: e.target.value })} style={{ padding: '9px 12px', borderRadius: '8px', border: '1px solid #CBD5E1' }} />
            <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
              <input required type={showCreatePwd ? 'text' : 'password'} placeholder="Password *" value={newUser.password} onChange={(e) => setNewUser({ ...newUser, password: e.target.value })} style={{ width: '100%', padding: '9px 56px 9px 12px', borderRadius: '8px', border: '1px solid #CBD5E1', boxSizing: 'border-box' }} />
              <button type="button" onClick={() => setShowCreatePwd((v) => !v)} style={{ position: 'absolute', right: '8px', background: '#F0FDFA', color: '#0F766E', border: 'none', borderRadius: '6px', padding: '4px 8px', fontSize: '11px', fontWeight: 700, cursor: 'pointer' }}>{showCreatePwd ? 'Hide' : 'Show'}</button>
            </div>
            <input placeholder="Mobile Number" value={newUser.mobile} onChange={(e) => setNewUser({ ...newUser, mobile: e.target.value })} style={{ padding: '9px 12px', borderRadius: '8px', border: '1px solid #CBD5E1' }} />
            <select
              value={newUser.role}
              onChange={(e) => {
                const r = e.target.value;
                setNewUser({
                  ...newUser,
                  role: r,
                  department: r === 'Sales Manager' ? 'Sales' : 'Enterprise Sales',
                  reportingManagerId: '',
                  reportingManagerName: '',
                  reportingAdminId: '',
                });
              }}
              style={{ padding: '9px 12px', borderRadius: '8px', border: '1px solid #CBD5E1' }}
            >
              <option value="Sales Executive">Sales Executive</option>
              <option value="Sales Manager">Sales Manager</option>
            </select>
            {newUser.role === 'Sales Manager' && (
              <select
                value={newUser.reportingAdminId || ''}
                onChange={(e) => {
                  const adm = users.find((u: any) => String(u._id) === e.target.value);
                  setNewUser({ ...newUser, reportingAdminId: adm?._id || '' });
                }}
                style={{ padding: '9px 12px', borderRadius: '8px', border: '1px solid #99F6E4', background: '#F0FDFA', fontWeight: 700, color: '#0F766E' }}
              >
                <option value="">Assign Reporting Admin (Current Admin)</option>
                {users.filter((u: any) => ['Admin', 'Business Admin'].includes(u.role)).map((a: any) => (
                  <option key={a._id} value={a._id}>{a.name} ({a.email})</option>
                ))}
              </select>
            )}
            {newUser.role === 'Sales Executive' && (
              <select
                value={newUser.reportingManagerId || ''}
                onChange={(e) => {
                  const mgr = users.find((u: any) => String(u._id) === e.target.value);
                  setNewUser({ ...newUser, reportingManagerId: mgr?._id || '', reportingManagerName: mgr?.name || '' });
                }}
                style={{ padding: '9px 12px', borderRadius: '8px', border: '1px solid #99F6E4', background: '#F0FDFA', fontWeight: 700, color: '#0F766E' }}
              >
                <option value="">Select Reporting Manager (Optional)</option>
                {users.filter((u: any) => u.role === 'Sales Manager').map((m: any) => (
                  <option key={m._id} value={m._id}>{m.name} ({m.email})</option>
                ))}
              </select>
            )}
            <input placeholder="Department" value={newUser.department} onChange={(e) => setNewUser({ ...newUser, department: e.target.value })} style={{ padding: '9px 12px', borderRadius: '8px', border: '1px solid #CBD5E1' }} />
            <button type="submit" disabled={saving} style={{ marginTop: '6px', padding: '11px', borderRadius: '10px', border: 'none', background: '#0F766E', color: '#FFF', fontWeight: 800, cursor: 'pointer' }}>
              {saving ? 'Creating...' : 'Create User'}
            </button>
          </form>
        </div>
      )}
      {selectedLead && (
        <div onClick={() => setSelectedLead(null)} style={{ position: 'fixed', inset: 0, zIndex: 90, background: 'rgba(15, 23, 42, 0.55)', backdropFilter: 'blur(4px)', display: 'grid', placeItems: 'center', padding: '16px' }}>
          <div onClick={(e) => e.stopPropagation()} style={{ background: '#FFF', borderRadius: '18px', width: '100%', maxWidth: '640px', maxHeight: '88vh', overflowY: 'auto', boxShadow: '0 24px 60px rgba(15,23,42,0.28)' }}>
            <div style={{ background: 'linear-gradient(135deg, #0F766E 0%, #0D9488 100%)', padding: '18px 22px', color: '#FFF', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div>
                <div style={{ fontSize: '11px', fontWeight: 800, color: '#CCFBF1', letterSpacing: '0.06em' }}>{selectedLead.leadId || 'INBOUND LEAD'}</div>
                <h3 style={{ margin: '2px 0 0', fontSize: '18px', fontWeight: 900 }}>{selectedLead.customerName || 'Customer Enquiry'}</h3>
              </div>
              <button type="button" onClick={() => setSelectedLead(null)} style={{ background: 'rgba(255,255,255,0.18)', color: '#FFF', border: 'none', borderRadius: '8px', width: '30px', height: '30px', cursor: 'pointer', fontWeight: 900 }}>✕</button>
            </div>
            <div style={{ padding: '20px 22px', display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '12px' }}>
              {[
                ['Company', selectedLead.companyName || '—'],
                ['Email', selectedLead.email || '—'],
                ['Phone', selectedLead.phone || '—'],
                ['Product / Service', selectedLead.productInterestedIn || '—'],
                ['Estimated Budget', selectedLead.estimatedBudget ? `₹${Number(selectedLead.estimatedBudget).toLocaleString('en-IN')}` : '—'],
                ['Expected Timeline', selectedLead.expectedTimeline || '—'],
                ['Source', selectedLead.source || 'Website'],
                ['Priority / Stage', `${selectedLead.priority || 'Medium'} · ${selectedLead.lifecycleStage || 'New'}`],
                ['Assigned Manager', selectedLead.assignedManagerName || 'Unassigned'],
                ['Assigned Executive', selectedLead.assignedToName || 'Unassigned'],
              ].map(([k, v]) => (
                <div key={k} style={{ padding: '10px 12px', background: '#F8FAFC', borderRadius: '10px', border: '1px solid #E2E8F0' }}>
                  <div style={{ fontSize: '10.5px', fontWeight: 800, color: '#64748B', textTransform: 'uppercase' }}>{k}</div>
                  <div style={{ fontSize: '13.5px', fontWeight: 700, color: '#0F172A', marginTop: '3px', wordBreak: 'break-word' }}>{v}</div>
                </div>
              ))}
            </div>
            {selectedLead.businessRequirements && (
              <div style={{ padding: '0 22px 20px' }}>
                <div style={{ padding: '12px 14px', background: '#F0FDFA', borderRadius: '10px', border: '1px solid #99F6E4' }}>
                  <div style={{ fontSize: '10.5px', fontWeight: 800, color: '#0F766E', textTransform: 'uppercase', marginBottom: '4px' }}>Business Requirements</div>
                  <div style={{ fontSize: '13px', color: '#134E4A', lineHeight: 1.55 }}>{selectedLead.businessRequirements}</div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default BusinessAdminPortal;
