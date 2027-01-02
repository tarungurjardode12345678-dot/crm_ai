import React, { useCallback, useEffect, useRef, useState } from 'react';
import FollowupHealthPanel from './FollowupHealthPanel';
import CustomerRetentionPanel from './CustomerRetentionPanel';
import SupportHealthPanel from './SupportHealthPanel';
import FinanceHealthPanel from './FinanceHealthPanel';
import TargetPerformancePanel from './TargetPerformancePanel';
import ApprovalCenterPanel from './ApprovalCenterPanel';
import SubscriptionBillingPanel from './SubscriptionBillingPanel';
import SecurityAuditPanel from './SecurityAuditPanel';
import OwnerInsightsPanel from './OwnerInsightsPanel';
import DocumentsRepositoryPanel from './DocumentsRepositoryPanel';
import OwnerLeadManagement, { type OwnerLeadPage } from './OwnerLeadManagement';
import OwnerSettingsPanel from './OwnerSettingsPanel';
import OwnerRolePermissionsPanel from './OwnerRolePermissionsPanel';
import OwnerCompanyManagement from './OwnerCompanyManagement';
import {
  Activity,
  BarChart3,
  AlertTriangle,
  Bell,
  Building2,
  CheckCircle2,
  ChevronRight,
  Clock3,
  Crown,
  Download,
  Eye,
  EyeOff,
  FileText,
  FileWarning,
  GitBranch,
  IndianRupee,
  LayoutDashboard,
  LayoutGrid,
  KeyRound,
  LogOut,
  Settings,
  Sparkles,
  Target,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Shield,
  Table2,
  TrendingUp,
  Users,
} from 'lucide-react';

interface BusinessOwnerPortalProps {
  apiBaseUrl: string;
  token: string;
  onLogout: () => void;
}

const OWNER_NAV = [
  {
    id: 'business-owner',
    label: 'Business Owner Panel',
    icon: <BarChart3 size={16} />,
    items: [
      { id: 'company-overview', label: 'Dashboard' },
      { id: 'lead-all', label: 'Lead Management' },
      { id: 'employee-oversight', label: 'Team Management' },
      { id: 'roles-authority', label: 'Role & Permission Management' },
      { id: 'assignment-management', label: 'Assignment Management' },
      { id: 'all-quotations', label: 'All Quotations' },
      { id: 'company-customers', label: 'Company Customers' },
      { id: 'all-followups', label: 'All Follow-ups' },
      { id: 'reports-bi', label: 'Reports & Analytics' },
      { id: 'activity-monitoring', label: 'Activity Monitoring' },
      { id: 'company-profile', label: 'Company Management' },
      { id: 'ai-support', label: 'AI Support' },
      { id: 'owner-settings', label: 'Settings' },
    ],
  },
];

const readOwnerRoute = (pathname: string) => {
  const parts = pathname.split('/').filter(Boolean).slice(1).map((part) => decodeURIComponent(part));
  if (parts[0] === 'leads') {
    const leadPages: Record<string, string> = { new: 'lead-new', pending: 'lead-pending', assigned: 'lead-assigned', managers: 'lead-managers', activity: 'lead-activity', reports: 'lead-reports' };
    if (!parts[1]) return { group: 'business-owner', item: 'lead-all', leadId: '' };
    if (leadPages[parts[1]]) return { group: 'business-owner', item: leadPages[parts[1]], leadId: '' };
    return { group: 'business-owner', item: 'lead-details', leadId: parts.slice(1).join('/') };
  }
  if (parts[0] === 'assignments') return { group: 'business-owner', item: 'assignment-management', leadId: '' };
  if (parts[0] === 'quotations') return { group: 'business-owner', item: 'all-quotations', leadId: '' };
  if (parts[0] === 'customers') return { group: 'business-owner', item: 'company-customers', leadId: '' };
  if (parts[0] === 'followups') return { group: 'business-owner', item: 'all-followups', leadId: '' };
  if (parts[0] === 'team') {
    const teamPages: Record<string, string> = { admins: 'admin-directory', managers: 'manager-management', sales: 'sales-management' };
    if (parts[1] === 'admins' && parts[2]) return { group: 'business-owner', item: 'admin-details', leadId: parts[2] };
    if (parts[1] === 'managers' && parts[2]) return { group: 'business-owner', item: 'manager-details', leadId: parts[2] };
    return { group: 'business-owner', item: teamPages[parts[1] || 'admins'] || 'admin-directory', leadId: '' };
  }
  if (parts[0] === 'roles') return { group: 'business-owner', item: 'roles-authority', leadId: '' };
  if (parts[0] === 'reports') return { group: 'business-owner', item: 'reports-bi', leadId: '' };
  if (parts[0] === 'activity') return { group: 'business-owner', item: 'activity-monitoring', leadId: '' };
  if (parts[0] === 'company') return { group: 'business-owner', item: 'company-profile', leadId: '' };
  if (parts[0] === 'ai-support') return { group: 'business-owner', item: 'ai-support', leadId: '' };
  if (parts[0] === 'settings') return { group: 'business-owner', item: 'owner-settings', leadId: '' };
  const item = OWNER_NAV.flatMap((group) => group.items.map((entry) => ({ group: group.id, item: entry.id }))).find((entry) => entry.item === parts[0]);
  return item ? { ...item, leadId: '' } : { group: 'business-owner', item: 'company-overview', leadId: '' };
};

const ownerPathFor = (item: string, leadId?: string) => {
  const leadPaths: Record<string, string> = { 'lead-all': 'leads', 'lead-new': 'leads/new', 'lead-pending': 'leads/pending', 'lead-assigned': 'leads/assigned', 'lead-managers': 'leads/managers', 'lead-activity': 'leads/activity', 'lead-reports': 'leads/reports' };
  if (item === 'lead-details' && leadId) return `/businessowner/leads/${encodeURIComponent(leadId)}`;
  if (item === 'admin-details' && leadId) return `/businessowner/team/admins/${encodeURIComponent(leadId)}`;
  if (item === 'manager-details' && leadId) return `/businessowner/team/managers/${encodeURIComponent(leadId)}`;
  if (leadPaths[item]) return `/businessowner/${leadPaths[item]}`;
  const ownerPaths: Record<string, string> = {
    'company-overview': '/businessowner', 'employee-oversight': '/businessowner/team/admins', 'admin-directory': '/businessowner/team/admins',
    'manager-management': '/businessowner/team/managers', 'sales-management': '/businessowner/team/sales',
    'roles-authority': '/businessowner/roles', 'assignment-management': '/businessowner/assignments', 'all-quotations': '/businessowner/quotations', 'company-customers': '/businessowner/customers', 'all-followups': '/businessowner/followups', 'reports-bi': '/businessowner/reports',
    'activity-monitoring': '/businessowner/activity', 'company-profile': '/businessowner/company', 'ai-support': '/businessowner/ai-support', 'owner-settings': '/businessowner/settings',
  };
  return ownerPaths[item] || '/businessowner';
};

const OWNER_PAGE_TITLES: Record<string, string> = {
  'company-overview': 'Business Overview', 'lead-all': 'Lead Management', 'lead-new': 'Lead Management', 'lead-assigned': 'Lead Management', 'lead-pending': 'Lead Management',
  'lead-managers': 'Lead Management', 'lead-activity': 'Lead Management', 'lead-reports': 'Lead Management', 'lead-details': 'Lead Details',
  'assignment-management': 'Assignment Management', 'all-quotations': 'All Quotations', 'company-customers': 'Company Customers', 'all-followups': 'All Follow-ups', 'employee-oversight': 'Team Management', 'admin-directory': 'Team Management', 'admin-details': 'Admin Details', 'manager-details': 'Manager Details', 'manager-management': 'Team Management', 'sales-management': 'Team Management',
  'roles-authority': 'Role & Permission Management', 'reports-bi': 'Reports & Analytics', 'activity-monitoring': 'Activity Monitoring',
  'company-profile': 'Company Management', 'branches-depts': 'Company Management', 'ai-support': 'AI Support', 'owner-settings': 'Settings',
};

export const BusinessOwnerPortal: React.FC<BusinessOwnerPortalProps> = ({ apiBaseUrl, token, onLogout }) => {
  const [initialRoute] = useState(() => readOwnerRoute(window.location.pathname));
  const [activeItem, setActiveItem] = useState(initialRoute.item);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [createdCreds, setCreatedCreds] = useState<{ name: string; email: string; password: string; role: string } | null>(null);
  const [expandedQuoteId, setExpandedQuoteId] = useState<string | null>(null);
  const [expandedCustomerId, setExpandedCustomerId] = useState<string | null>(null);
  const [customerSearch, setCustomerSearch] = useState('');
  const [quoteSearch, setQuoteSearch] = useState('');
  const [sendingEmail, setSendingEmail] = useState(false);
  const [seenNotifs, setSeenNotifs] = useState<Record<string, number>>({});
  const [activeLeadId, setActiveLeadId] = useState(initialRoute.leadId);
  const [activeAdminId, setActiveAdminId] = useState(initialRoute.item === 'admin-details' ? initialRoute.leadId : '');
  const [activeManagerId, setActiveManagerId] = useState(initialRoute.item === 'manager-details' ? initialRoute.leadId : '');
  const [expandedAdminManagerId, setExpandedAdminManagerId] = useState('');
  const [adminAssignmentManagerIds, setAdminAssignmentManagerIds] = useState<Record<string, string>>({});
  const [ownerAiMsgs, setOwnerAiMsgs] = useState<{ from: 'ai' | 'user'; text: string; time: string }[]>(() => {
    try {
      const saved = localStorage.getItem('owner_ai_chat_history');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch { /* ignore */ }
    return [{ from: 'ai', text: 'Hello Owner! Main aapka Business Owner AI Assistant hoon. Aap mujhse company ke revenue, pipeline, workforce, admins, managers, ya governance ke baare mein pooch sakte hain.', time: 'Now' }];
  });
  useEffect(() => {
    try { localStorage.setItem('owner_ai_chat_history', JSON.stringify(ownerAiMsgs.slice(-100))); } catch { /* ignore */ }
  }, [ownerAiMsgs]);
  const [ownerAiInput, setOwnerAiInput] = useState('');
  const [ownerAiBusy, setOwnerAiBusy] = useState(false);
  const [ownerVoiceActive, setOwnerVoiceActive] = useState(false);

  const askOwnerAi = async (txt: string) => {
    const q = txt.trim();
    if (!q || ownerAiBusy) return;
    const now = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    setOwnerAiMsgs(prev => [...prev, { from: 'user', text: q, time: now }]);
    setOwnerAiBusy(true);
    try {
      const r = await fetch(`${apiBaseUrl}/crm/ai-chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          message: q,
          customerName: data?.tenant?.name || 'Business Owner',
          ticketTitle: 'Business Owner AI Support',
          enquiriesCount: data?.staff?.length || 0,
          context: `Role: Business Owner | Company: ${data?.tenant?.name || 'Company'} | Staff: ${data?.staff?.length || 0} | Leads: ${data?.leads?.length || 0} | Deals: ${data?.deals?.length || 0} | Won Revenue: Ã¢â€šÂ¹${data?.kpis?.wonRevenue || 0} | Active Pipeline: Ã¢â€šÂ¹${data?.kpis?.activePipeline || 0}`
        })
      });
      const d = await r.json();
      setOwnerAiMsgs(prev => [...prev, { from: 'ai', text: d.reply || d.message || 'AI response unavailable.', time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) }]);
    } catch {
      setOwnerAiMsgs(prev => [...prev, { from: 'ai', text: 'Network error. Please try again.', time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) }]);
    } finally {
      setOwnerAiBusy(false);
    }
  };

  const sendOwnerAi = async () => {
    const txt = ownerAiInput.trim();
    if (!txt || ownerAiBusy) return;
    setOwnerAiInput('');
    await askOwnerAi(txt);
  };

  const toggleOwnerVoice = () => {
    const SR = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SR) { alert('Voice recognition is not supported in this browser. Please use Chrome/Edge.'); return; }
    if (ownerVoiceActive) { setOwnerVoiceActive(false); return; }
    const rec = new SR();
    rec.lang = 'en-IN';
    rec.interimResults = false;
    setOwnerVoiceActive(true);
    rec.onresult = (ev: any) => {
      const spoken = ev.results?.[0]?.[0]?.transcript || '';
      setOwnerVoiceActive(false);
      if (spoken.trim()) askOwnerAi(spoken);
    };
    rec.onerror = () => setOwnerVoiceActive(false);
    rec.onend = () => setOwnerVoiceActive(false);
    rec.start();
  };
  const [loading, setLoading] = useState(true);
  const [lastSyncedAt, setLastSyncedAt] = useState<Date | null>(null);
  const [saving, setSaving] = useState(false);
  const [banner, setBanner] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [data, setData] = useState<any>(null);
  const [dateFilter, setDateFilter] = useState('This Month');
  const [reportDateFrom, setReportDateFrom] = useState('');
  const [reportDateTo, setReportDateTo] = useState('');
  const [dashboardDateFilter, setDashboardDateFilter] = useState('This Month');
  const [showDealBalanceBreakdown, setShowDealBalanceBreakdown] = useState(false);
  const [customDateFrom, setCustomDateFrom] = useState('');
  const [customDateTo, setCustomDateTo] = useState('');
  const [recordSearch, setRecordSearch] = useState('');
  const [managerStatusFilter, setManagerStatusFilter] = useState('All statuses');
  const [managerAdminFilter, setManagerAdminFilter] = useState('All admins');
  const [managerJoinMonth, setManagerJoinMonth] = useState('');
  const [managerSort, setManagerSort] = useState('Newest joining date');
  const [managerPage, setManagerPage] = useState(1);
  const [managerPageSize, setManagerPageSize] = useState(10);
  const [salesStatusFilter, setSalesStatusFilter] = useState('All statuses');
  const [salesAdminFilter, setSalesAdminFilter] = useState('All admins');
  const [salesManagerFilter, setSalesManagerFilter] = useState('All managers');
  const [salesDepartmentFilter, setSalesDepartmentFilter] = useState('All departments');
  const [salesJoinMonth, setSalesJoinMonth] = useState('');
  const [salesSort, setSalesSort] = useState('Newest joining date');
  const [salesPage, setSalesPage] = useState(1);
  const [salesPageSize, setSalesPageSize] = useState(10);
  const [selectedSalesEmployeeId, setSelectedSalesEmployeeId] = useState('');
  const [salesFiltersOpen, setSalesFiltersOpen] = useState(false);
  const [assignManagerForEmployeeId, setAssignManagerForEmployeeId] = useState('');
  const [assignmentManagerId, setAssignmentManagerId] = useState('');
  const [ownerDataDisplayMode, setOwnerDataDisplayMode] = useState<'table' | 'cards'>('table');
  const [teamDisplayMode, setTeamDisplayMode] = useState<'table' | 'cards'>('table');
  const [alertFilter, setAlertFilter] = useState('All alerts');
  const [showAddAdmin, setShowAddAdmin] = useState(false);
  const [showStaffPwd, setShowStaffPwd] = useState(false);
  const [adminSearch, setAdminSearch] = useState('');
  const [adminStatusFilter, setAdminStatusFilter] = useState('All statuses');
  const [adminPage, setAdminPage] = useState(1);
  const [adminPageSize, setAdminPageSize] = useState(10);
  const [adminDepartmentFilter, setAdminDepartmentFilter] = useState('All departments');
  const [adminJoiningMonth, setAdminJoiningMonth] = useState('');
  const [adminSort, setAdminSort] = useState('Newest joining date');
  const [invitationLink, setInvitationLink] = useState('');
  const [editingAdmin, setEditingAdmin] = useState<any>(null);
  const [adminEditForm, setAdminEditForm] = useState<any>({ name: '', mobile: '', department: '', designation: '', joiningDate: '' });
  const [editingStaff, setEditingStaff] = useState<any>(null);
  const [staffEditForm, setStaffEditForm] = useState<any>({});
  const [staffDetails, setStaffDetails] = useState<any>(null);
  const [managerQuickView, setManagerQuickView] = useState<any>(null);
  const [confirmStaffUpdate, setConfirmStaffUpdate] = useState(false);
  const [staffAccessChange, setStaffAccessChange] = useState<any>(null);
  const [adminDeactivateReason, setAdminDeactivateReason] = useState('');
  const [replacementAdminId, setReplacementAdminId] = useState('');
  const [deleteStaffTarget, setDeleteStaffTarget] = useState<any>(null);
  const [deleteStaffEmail, setDeleteStaffEmail] = useState('');
  const [salesEditor, setSalesEditor] = useState<any>(null);
  const [salesForm, setSalesForm] = useState<any>({});
  const [salesUpdatePending, setSalesUpdatePending] = useState(false);
  const [salesDetails, setSalesDetails] = useState<any>(null);
  const [salesDeleteTarget, setSalesDeleteTarget] = useState<any>(null);
  const [salesDeleteConfirm, setSalesDeleteConfirm] = useState('');
  const [resetTarget, setResetTarget] = useState<any>(null);
  const [resetPassword, setResetPassword] = useState('');
  const [confirmResetPassword, setConfirmResetPassword] = useState('');
  const [showMasterKey, setShowMasterKey] = useState(false);
  const [masterKey, setMasterKey] = useState('');
  const [newAdmin, setNewAdmin] = useState<any>({ name: '', email: '', password: '', mobile: '', department: 'Administration', designation: 'Business Administrator', joiningDate: new Date().toISOString().slice(0, 10), role: 'Admin' });
  const [companyForm, setCompanyForm] = useState({ name: '', legalStructure: '', industry: '', gstin: '', pan: '', registrationNumber: '', address: '', city: '', state: '', postalCode: '', country: 'India', officialEmail: '', officialMobile: '', website: '', currency: 'INR', timezone: 'Asia/Kolkata' });
  const ownerMainRef = useRef<HTMLDivElement>(null);

  const fetchDashboard = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const res = await fetch(`${apiBaseUrl}/business-owner/dashboard`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.success) {
        setBanner({ type: 'error', text: json.message || 'Unable to load Business Owner dashboard.' });
        return;
      }
      setData(json.data);
      setLastSyncedAt(new Date());
      if (json.data?.tenant) {
        setMasterKey(json.data.tenant.masterKey || '');
        setCompanyForm({
          name: json.data.tenant.name || '',
          legalStructure: json.data.tenant.legalStructure || '',
          industry: json.data.tenant.industry || '',
          gstin: json.data.tenant.gstin || '',
          pan: json.data.tenant.pan || '',
          registrationNumber: json.data.tenant.registrationNumber || '',
          address: json.data.tenant.address || '',
          city: json.data.tenant.city || '',
          state: json.data.tenant.state || '',
          postalCode: json.data.tenant.postalCode || '',
          country: json.data.tenant.country || 'India',
          officialEmail: json.data.tenant.officialEmail || '',
          officialMobile: json.data.tenant.officialMobile || '',
          website: json.data.tenant.website || '',
          currency: json.data.tenant.settings?.currency || 'INR',
          timezone: json.data.tenant.settings?.timezone || 'Asia/Kolkata',
        });
      }
    } catch (err: any) {
      setBanner({ type: 'error', text: err.message || 'Network error loading Owner dashboard.' });
    } finally {
      if (!silent) setLoading(false);
    }
  }, [apiBaseUrl, token]);

  const navigateOwner = (_group: string, item: string, leadId?: string) => {
    const ownerPageAliases: Record<string, string> = {
      'sales-overview': 'lead-all', 'financial-overview': 'reports-bi', 'support-reputation': 'activity-monitoring',
      'business-alerts': 'activity-monitoring', 'approval-center': 'roles-authority', 'targets-okrs': 'reports-bi',
      'branches-depts': 'company-profile', 'ownership-control': 'company-profile', 'subscription-billing': 'company-profile',
      'security-audit': 'activity-monitoring', 'ai-insights': 'reports-bi', 'sales-followups': 'activity-monitoring',
      'customer-documents': 'company-profile', 'customer-overview': 'reports-bi', 'employee-oversight': 'admin-directory',
    };
    const resolvedItem = ownerPageAliases[item] || item;
    const nextPath = ownerPathFor(resolvedItem, leadId);
    if (window.location.pathname !== nextPath) window.history.pushState({ ownerPortal: true }, '', nextPath);
    setActiveItem(resolvedItem);
    setActiveLeadId(resolvedItem === 'lead-details' ? leadId || '' : '');
    setActiveAdminId(resolvedItem === 'admin-details' ? leadId || '' : '');
    setActiveManagerId(resolvedItem === 'manager-details' ? leadId || '' : '');
    setExpandedAdminManagerId('');
  };

  useEffect(() => {
    fetchDashboard();
  }, [fetchDashboard]);

  useEffect(() => {
    const syncOwnerRoute = () => {
      const route = readOwnerRoute(window.location.pathname);
      setActiveItem(route.item);
      setActiveLeadId(route.leadId);
      setActiveAdminId(route.item === 'admin-details' ? route.leadId : '');
      setActiveManagerId(route.item === 'manager-details' ? route.leadId : '');
      setExpandedAdminManagerId('');
    };
    window.addEventListener('popstate', syncOwnerRoute);
    return () => window.removeEventListener('popstate', syncOwnerRoute);
  }, []);

  useEffect(() => {
    ownerMainRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
    setRecordSearch('');
    if (activeItem === 'admin-details' || activeItem === 'manager-details') void fetchDashboard(true);
  }, [activeItem, fetchDashboard]);

  useEffect(() => {
    const refresh = () => { if (document.visibilityState === 'visible') void fetchDashboard(true); };
    const timer = window.setInterval(refresh, 60_000);
    window.addEventListener('focus', refresh);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('focus', refresh);
    };
  }, [fetchDashboard]);

  useEffect(() => {
    if (!banner) return;
    const t = window.setTimeout(() => setBanner(null), 4000);
    return () => window.clearTimeout(t);
  }, [banner]);

  const handleAppointAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch(`${apiBaseUrl}/business-owner/admins`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify(newAdmin),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.success) {
        setBanner({ type: 'error', text: json.message || 'Failed to appoint Business Admin.' });
        return;
      }
      if (['Admin', 'Sales Executive'].includes(newAdmin.role) && json.data?.invitationToken) {
        const inviteUrl = `${window.location.origin}/accept-admin-invitation?token=${encodeURIComponent(json.data.invitationToken)}`;
        setInvitationLink(inviteUrl);
        setBanner({ type: 'success', text: `${newAdmin.role} invitation created for ${newAdmin.name}. Copy the secure link; it expires in 48 hours.` });
      } else {
        setBanner({ type: 'success', text: `${newAdmin.role} account created for ${newAdmin.name}. Sending credentials email...` });
        fetch(`${apiBaseUrl}/business-owner/send-credentials-email`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
          body: JSON.stringify({ name: newAdmin.name, email: newAdmin.email, password: newAdmin.password, role: newAdmin.role, companyName: tenant?.name, masterKey: tenant?.masterKey }),
        }).then((r) => r.json()).then((d) => {
          if (d?.success) setBanner({ type: 'success', text: `${newAdmin.role} account created & credentials emailed to ${newAdmin.email}.` });
          else setBanner({ type: 'error', text: d?.message || 'Account created, but email failed to send.' });
        }).catch((err) => {
          setBanner({ type: 'error', text: err?.message || 'Account created, but email request failed.' });
        });
      }
      setShowAddAdmin(false);
      setNewAdmin({ name: '', email: '', password: '', mobile: '', department: 'Administration', designation: 'Business Administrator', joiningDate: new Date().toISOString().slice(0, 10), role: 'Admin' });
      await fetchDashboard(true);
    } catch (err: any) {
      setBanner({ type: 'error', text: err.message || 'Error appointing admin.' });
    } finally {
      setSaving(false);
    }
  };

  const handleResetStaffPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (resetPassword !== confirmResetPassword) {
      setBanner({ type: 'error', text: 'The passwords do not match.' });
      return;
    }
    setSaving(true);
    try {
      const res = await fetch(`${apiBaseUrl}/business-owner/admins/${resetTarget._id}/password`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ password: resetPassword }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.success) {
        setBanner({ type: 'error', text: json.message || 'Unable to reset this staff password.' });
        return;
      }
      setResetTarget(null);
      setResetPassword('');
      setConfirmResetPassword('');
      setBanner({ type: 'success', text: `Password reset for ${resetTarget.name}. Sign in with the new password and current company key.` });
    } catch (err: any) {
      setBanner({ type: 'error', text: err.message || 'Unable to reset this staff password.' });
    } finally {
      setSaving(false);
    }
  };

  const handleResendAdminInvitation = async (admin: any) => {
    setSaving(true);
    try {
      const response = await fetch(`${apiBaseUrl}/business-owner/admins/${admin._id}/invitation/resend`, { method: 'POST', headers: { Authorization: `Bearer ${token}` } });
      const result = await response.json().catch(() => ({}));
      if (!response.ok || !result.success || !result.data?.invitationToken) throw new Error(result.message || 'Could not create a new invitation.');
      setInvitationLink(`${window.location.origin}/accept-admin-invitation?token=${encodeURIComponent(result.data.invitationToken)}`);
      setBanner({ type: 'success', text: `A fresh 48-hour, single-use invitation link is ready for ${admin.email}.` });
      await fetchDashboard(true);
    } catch (error: any) {
      setBanner({ type: 'error', text: error.message || 'Could not resend the invitation.' });
    } finally {
      setSaving(false);
    }
  };

  const handleCreateAdminPasswordReset = async (admin: any) => {
    setSaving(true);
    try {
      const response = await fetch(`${apiBaseUrl}/business-owner/admins/${admin._id}/password-reset`, { method: 'POST', headers: { Authorization: `Bearer ${token}` } });
      const result = await response.json().catch(() => ({}));
      if (!response.ok || !result.success || !result.data?.passwordResetToken) throw new Error(result.message || 'Could not create a password reset link.');
      setInvitationLink(`${window.location.origin}/accept-admin-invitation?mode=reset&token=${encodeURIComponent(result.data.passwordResetToken)}`);
      setBanner({ type: 'success', text: `A one-hour, single-use password reset link is ready for ${admin.email}.` });
    } catch (error: any) {
      setBanner({ type: 'error', text: error.message || 'Could not create the password reset link.' });
    } finally {
      setSaving(false);
    }
  };

  const handleAdminActive = async (userId: string, isActive: boolean, reason = '', reassignManagerToAdminId = '') => {
    setSaving(true);
    try {
      const res = await fetch(`${apiBaseUrl}/business-owner/admins/${userId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ isActive, ...(isActive ? { accountStatus: 'Approved' } : { reason, reassignManagerToAdminId }) }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.success) {
        setBanner({ type: 'error', text: json.message || 'Unable to change this staff account access.' });
        return;
      }
      setStaffAccessChange(null);
      setAdminDeactivateReason('');
      setReplacementAdminId('');
      setBanner({ type: 'success', text: `Account access ${isActive ? 'activated' : 'deactivated'}.` });
      await fetchDashboard();
    } catch (err: any) {
      setBanner({ type: 'error', text: err.message || 'Unable to change this staff account access.' });
    } finally {
      setSaving(false);
    }
  };

  const handleManagerActive = async (userId: string, isActive: boolean, reason = '') => {
    setSaving(true);
    try {
      const response = await fetch(`${apiBaseUrl}/business-owner/staff/${userId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ isActive, accountStatus: 'Approved', reason }),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok || !result.success) throw new Error(result.message || 'Unable to update Manager access.');
      setStaffAccessChange(null);
      setAdminDeactivateReason('');
      await fetchDashboard(true);
      setBanner({ type: 'success', text: `Manager access ${isActive ? 'activated' : 'deactivated'}; team records and lead history were retained.` });
    } catch (error: any) {
      setBanner({ type: 'error', text: error.message || 'Unable to update Manager access.' });
    } finally {
      setSaving(false);
    }
  };

  const handleSalesEmployeeActive = async (userId: string, isActive: boolean, reason = '') => {
    setSaving(true);
    try {
      const response = await fetch(`${apiBaseUrl}/business-owner/staff/${userId}`, {
        method: 'PATCH', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ isActive, accountStatus: 'Approved', reason }),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok || !result.success) throw new Error(result.message || 'Unable to update Sales Employee access.');
      setStaffAccessChange(null);
      setAdminDeactivateReason('');
      await fetchDashboard(true);
      setBanner({ type: 'success', text: `Sales Employee access ${isActive ? 'activated' : 'deactivated'}; lead records and history were retained.` });
    } catch (error: any) {
      setBanner({ type: 'error', text: error.message || 'Unable to update Sales Employee access.' });
    } finally { setSaving(false); }
  };

  const handleSaveAdminProfile = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!editingAdmin) return;
    setSaving(true);
    try {
      const res = await fetch(`${apiBaseUrl}/business-owner/admins/${editingAdmin._id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify(adminEditForm),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.success) {
        setBanner({ type: 'error', text: json.message || 'Unable to update admin profile.' });
        return;
      }
      setEditingAdmin(null);
      setBanner({ type: 'success', text: `Admin profile updated for ${editingAdmin.name}.` });
      await fetchDashboard();
    } catch (err: any) {
      setBanner({ type: 'error', text: err.message || 'Unable to update admin profile.' });
    } finally {
      setSaving(false);
    }
  };

  const getStaffDepartment = (user: any) => {
    const department = String(user?.department || '').trim();
    const isSalesRole = ['Sales Manager', 'Sales Executive'].includes(String(user?.role || ''));
    return isSalesRole && (!department || department.toLowerCase() === 'administration') ? 'Sales' : department;
  };

  const openStaffEditor = (user: any) => {
    setEditingStaff(user);
    setStaffEditForm({
      name: user.name || '', email: user.email || '', mobile: user.mobile || '', employeeId: user.employeeId || '', avatar: user.avatar || '',
      role: user.role || 'Sales Executive', department: getStaffDepartment(user), designation: user.designation && !['Admin', 'Business Administrator'].includes(user.designation) ? user.designation : (user.role || 'Sales Executive'),
      reportingManagerName: user.reportingManagerName || '', reportingManagerId: String(user.reportingManagerId?._id || user.reportingManagerId || ''), reportingAdminId: String(user.reportingAdminId?._id || user.reportingAdminId || ''), monthlySalesTarget: Number(user.monthlySalesTarget || 0),
      joiningDate: user.joiningDate ? new Date(user.joiningDate).toISOString().slice(0, 10) : '',
      availabilityStatus: user.availabilityStatus || 'Available', accountStatus: user.accountStatus || 'Approved',
      isActive: user.isActive !== false, permissions: Array.isArray(user.permissions) ? [...user.permissions] : [],
    });
    setConfirmStaffUpdate(false);
  };

  const handleUpdateStaff = async () => {
    if (!editingStaff) return;
    setSaving(true);
    try {
      const updatePayload = { ...staffEditForm };
      if (!String(updatePayload.joiningDate || '').trim()) delete updatePayload.joiningDate;
      const res = await fetch(`${apiBaseUrl}/business-owner/staff/${editingStaff._id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify(updatePayload),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.success) {
        setBanner({ type: 'error', text: json.message || 'Unable to update this staff profile.' });
        setConfirmStaffUpdate(false);
        return;
      }
      const updatedName = staffEditForm.name;
      setConfirmStaffUpdate(false);
      setEditingStaff(null);
      await fetchDashboard();
      setBanner({ type: 'success', text: `Staff profile for ${updatedName} was updated in the company database.` });
    } catch (err: any) {
      setBanner({ type: 'error', text: err.message || 'Unable to update this staff profile.' });
      setConfirmStaffUpdate(false);
    } finally {
      setSaving(false);
    }
  };

  const assignSalesEmployeeToManager = async (employee: any) => {
    const manager = salesManagers.find((item: any) => String(item._id) === String(assignmentManagerId));
    const adminId = String(manager?.reportingAdminId?._id || manager?.reportingAdminId || '');
    if (!manager || !adminId) {
      setBanner({ type: 'error', text: 'Choose a manager linked to an active company admin.' });
      return;
    }
    setSaving(true);
    try {
      const response = await fetch(`${apiBaseUrl}/business-owner/staff/${employee._id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ reportingAdminId: adminId, reportingManagerId: String(manager._id) }),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok || !result.success) throw new Error(result.message || 'Unable to assign this employee.');
      setAssignManagerForEmployeeId('');
      setAssignmentManagerId('');
      await fetchDashboard(true);
      setBanner({ type: 'success', text: `${employee.name || 'Sales employee'} was assigned to ${manager.name}.` });
    } catch (error: any) {
      setBanner({ type: 'error', text: error.message || 'Unable to assign this employee.' });
    } finally {
      setSaving(false);
    }
  };

  const handleAssignManagerToAdmin = async (admin: any, manager: any) => {
    if (!admin?._id || !manager?._id || adminStatusOf(admin) !== 'Active' || manager.isActive === false) return;
    setSaving(true);
    try {
      const res = await fetch(`${apiBaseUrl}/business-owner/staff/${manager._id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ reportingAdminId: String(admin._id) }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.success) throw new Error(json.message || 'Unable to assign this manager.');
      await fetchDashboard(true);
      setBanner({ type: 'success', text: `${manager.name} now reports to ${admin.name}.` });
    } catch (err: any) {
      setBanner({ type: 'error', text: err.message || 'Unable to assign this manager.' });
    } finally {
      setSaving(false);
    }
  };

  const handleAssignSalesEmployeeForAdmin = async (admin: any, employee: any, managerId: string) => {
    if (!admin?._id || !employee?._id || adminStatusOf(admin) !== 'Active') return;
    setSaving(true);
    try {
      const res = await fetch(`${apiBaseUrl}/business-owner/staff/${employee._id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ reportingAdminId: String(admin._id), reportingManagerId: managerId || null }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.success) throw new Error(json.message || 'Unable to update this employee reporting line.');
      setAdminAssignmentManagerIds((current) => ({ ...current, [String(employee._id)]: '' }));
      await fetchDashboard(true);
      setBanner({ type: 'success', text: managerId ? `${employee.name} was assigned to the selected manager and Admin.` : `${employee.name} now reports directly to ${admin.name}.` });
    } catch (err: any) {
      setBanner({ type: 'error', text: err.message || 'Unable to update this employee reporting line.' });
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteStaff = async () => {
    if (!deleteStaffTarget) return;
    setSaving(true);
    try {
      const res = await fetch(`${apiBaseUrl}/business-owner/staff/${deleteStaffTarget._id}`, {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ confirmationEmail: deleteStaffEmail }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.success) {
        setBanner({ type: 'error', text: json.message || 'Unable to delete this staff account.' });
        return;
      }
      const deletedName = deleteStaffTarget.name;
      setDeleteStaffTarget(null);
      setDeleteStaffEmail('');
      await fetchDashboard();
      setBanner({ type: 'success', text: `${deletedName}'s staff account was permanently deleted.` });
    } catch (err: any) {
      setBanner({ type: 'error', text: err.message || 'Unable to delete this staff account.' });
    } finally {
      setSaving(false);
    }
  };

  const openSalesEditor = (recordType: 'lead' | 'deal', record?: any) => {
    setSalesForm(record ? { ...record, expectedClosingDate: record.expectedClosingDate ? new Date(record.expectedClosingDate).toISOString().slice(0, 10) : '', nextFollowUpAt: record.nextFollowUpAt ? new Date(record.nextFollowUpAt).toISOString().slice(0, 10) : '' } : recordType === 'lead'
      ? { customerName: '', companyName: '', phone: '', email: '', source: 'Manual Entry', productInterestedIn: '', estimatedBudget: 0, priority: 'Medium', lifecycleStage: 'New' }
      : { dealName: '', customerName: '', companyName: '', productService: '', dealValue: 0, stage: 'New Opportunity', expectedClosingDate: '', nextAction: '' });
    setSalesEditor({ recordType, record: record || null });
  };

  const persistSalesRecord = async () => {
    if (!salesEditor) return;
    setSaving(true);
    try {
      const editing = Boolean(salesEditor.record?._id);
      const res = await fetch(`${apiBaseUrl}/business-owner/sales-records${editing ? `/${salesEditor.record._id}` : ''}`, {
        method: editing ? 'PATCH' : 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ ...salesForm, recordType: salesEditor.recordType }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.success) throw new Error(json.message || 'Unable to save this sales record.');
      setSalesEditor(null);
      setSalesUpdatePending(false);
      await fetchDashboard();
      setBanner({ type: 'success', text: `${salesEditor.recordType === 'lead' ? 'Lead' : 'Deal'} ${editing ? 'updated' : 'created'} in the company database.` });
    } catch (err: any) {
      setBanner({ type: 'error', text: err.message || 'Unable to save this sales record.' });
    } finally { setSaving(false); }
  };

  const handleSaveSalesRecord = async (event: React.FormEvent) => {
    event.preventDefault();
    if (salesEditor?.record) { setSalesUpdatePending(true); return; }
    await persistSalesRecord();
  };

  const handleDeleteSalesRecord = async () => {
    if (!salesDeleteTarget || salesDeleteConfirm !== 'DELETE') return;
    setSaving(true);
    try {
      const res = await fetch(`${apiBaseUrl}/business-owner/sales-records/${salesDeleteTarget._id}`, {
        method: 'DELETE', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ recordType: salesDeleteTarget.recordType, confirmation: salesDeleteConfirm }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.success) throw new Error(json.message || 'Unable to delete this sales record.');
      const label = salesDeleteTarget.name;
      setSalesDeleteTarget(null); setSalesDeleteConfirm('');
      await fetchDashboard();
      setBanner({ type: 'success', text: `${label} was removed from the company database.` });
    } catch (err: any) {
      setBanner({ type: 'error', text: err.message || 'Unable to delete this sales record.' });
    } finally { setSaving(false); }
  };

  const handleOwnerApproval = async (record: any, decision: 'approve' | 'reject', reason?: string) => {
    setSaving(true);
    try {
      let res: Response;
      if (record.Type === 'Quotation') {
        if (decision === 'reject' && !reason?.trim()) {
          setBanner({ type: 'error', text: 'Please enter a rejection reason. No changes were saved.' });
          return false;
        }
        res = await fetch(`${apiBaseUrl}/crm/quotations/${record._id}/status`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
          body: JSON.stringify({ status: decision === 'approve' ? 'Approved' : 'Rejected', ...(reason ? { rejectionReason: reason.trim() } : {}) }),
        });
      } else {
        const isAdmin = ['Admin', 'Business Admin'].includes(record.Role);
        res = await fetch(`${apiBaseUrl}/business-owner/${isAdmin ? 'admins' : 'staff'}/${record._id}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
          body: JSON.stringify({ accountStatus: decision === 'approve' ? 'Approved' : 'Rejected', ...(decision === 'approve' ? { isActive: true } : {}) }),
        });
      }
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.success) {
        setBanner({ type: 'error', text: json.message || 'Unable to update this approval.' });
        return false;
      }
      setBanner({ type: 'success', text: `${record.Type === 'Quotation' ? 'Quotation' : 'Staff account'} ${decision === 'approve' ? 'approved' : 'rejected'}.` });
      await fetchDashboard();
      return true;
    } catch (err: any) {
      setBanner({ type: 'error', text: err.message || 'Unable to update this approval.' });
      return false;
    } finally {
      setSaving(false);
    }
  };

  const handleSaveCompany = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch(`${apiBaseUrl}/business-owner/company`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify(companyForm),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.success) {
        setBanner({ type: 'error', text: json.message || 'Failed to update company profile.' });
        return;
      }
      setBanner({ type: 'success', text: 'Company profile updated successfully.' });
      fetchDashboard();
    } catch (err: any) {
      setBanner({ type: 'error', text: err.message || 'Error updating company profile.' });
    } finally {
      setSaving(false);
    }
  };

  const handleSaveMasterKey = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch(`${apiBaseUrl}/business-owner/company`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ masterKey }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.success) {
        setBanner({ type: 'error', text: json.message || 'Failed to update Company Master Key.' });
        return;
      }
      setMasterKey(json.data?.masterKey || masterKey.trim());
      setBanner({ type: 'success', text: 'Company Master Key updated. Staff must use the new key at login.' });
      fetchDashboard();
    } catch (err: any) {
      setBanner({ type: 'error', text: err.message || 'Error updating Company Master Key.' });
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
    const csv = [headers.join(','), ...rows.map((r) => headers.map((h) => `"${String(r[h] ?? '').replace(/"/g, '""')}"`).join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
    setBanner({ type: 'success', text: `Exported ${rows.length} records to ${filename}.` });
  };

  const exportCompanyData = (dashboardData: any) => {
    const { masterKey: _masterKey, ...safeTenant } = dashboardData.tenant || {};
    const backup = {
      exportedAt: new Date().toISOString(),
      company: safeTenant,
      owner: dashboardData.owner,
      kpis: dashboardData.kpis,
      staff: dashboardData.users,
      customers: dashboardData.customers,
      leads: dashboardData.leads,
      deals: dashboardData.deals,
      quotations: dashboardData.quotations,
      invoices: dashboardData.invoices,
      payments: dashboardData.payments,
      supportTickets: dashboardData.tickets,
      companySettings: dashboardData.config,
    };
    const url = URL.createObjectURL(new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = `${String(safeTenant.slug || 'company').replace(/[^a-z0-9-]/gi, '-')}-backup.json`;
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    setBanner({ type: 'success', text: 'Downloaded current company-scoped dashboard data as JSON.' });
  };

  if (loading && !data) {
    return (
      <div aria-busy="true" aria-label="Loading Business Owner dashboard" className="owner-loading-shell">
        <style>{`
          @keyframes ownerSkeletonShimmer { 100% { transform: translateX(110%); } }
          .owner-loading-shell { min-height: 100vh; height: 100vh; overflow: hidden; display: flex; color: #1E1B4B; background: linear-gradient(135deg,#F8FAFC 0%,#EEF2FF 55%,#FDF8EE 100%); font-family: Inter,system-ui,sans-serif; }
          .owner-loading-sidebar { width: 272px; flex-shrink: 0; display: flex; flex-direction: column; height: 100vh; background: linear-gradient(180deg,#FFF,#EEF2FF); border-right: 1px solid #C7D2FE; }
          .owner-loading-main { flex: 1; min-width: 0; height: 100vh; overflow-y: auto; }
          .owner-loading-header { min-height: 60px; position: sticky; top: 0; z-index: 2; display: flex; align-items: center; justify-content: space-between; gap: 15px; padding: 13px 24px; background: linear-gradient(135deg,#1E1B4B,#312E81 55%,#4F46E5); border-bottom: 2px solid #D4AF37; }
          .owner-loading-content { display: grid; gap: 16px; padding: 23px 24px; }
          .owner-skeleton-block { position: relative; overflow: hidden; background: #E8EAF5; border-radius: 10px; }
          .owner-skeleton-block::after { content: ''; position: absolute; inset: 0; width: 65%; transform: translateX(-120%); background: linear-gradient(90deg,transparent,rgba(255,255,255,.84),transparent); animation: ownerSkeletonShimmer 1.3s ease-in-out infinite; }
          .owner-skeleton-card { padding: 18px; border: 1px solid #E5E7F2; border-radius: 17px; background: linear-gradient(145deg,#FFF,#F9FAFF); box-shadow: 0 8px 22px rgba(30,41,59,.04); }
          @media (max-width:760px) { .owner-loading-shell { flex-direction: column !important; } .owner-loading-sidebar { width: auto !important; height: 190px !important; } .owner-loading-grid { grid-template-columns: repeat(2,minmax(0,1fr)) !important; } }
          @media (prefers-reduced-motion: reduce) { .owner-skeleton-block::after { animation-duration: 3s; } }
        `}</style>
        <aside className="owner-loading-sidebar">
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px', padding: '19px 16px', borderBottom: '1px solid #E8EAF2' }}><div className="owner-skeleton-block" style={{ width: 42, height: 42, borderRadius: 13 }} /><div style={{ flex: 1 }}><div className="owner-skeleton-block" style={{ width: '68%', height: 13, marginBottom: 8 }} /><div className="owner-skeleton-block" style={{ width: '43%', height: 9 }} /></div></div>
          <div className="owner-skeleton-block" style={{ height: 40, margin: '13px 14px 16px' }} />
          <div style={{ display: 'grid', gap: 15, padding: '4px 15px' }}>{Array.from({ length: 6 }, (_, i) => <div key={i}><div className="owner-skeleton-block" style={{ width: `${72 + (i % 3) * 7}%`, height: 14, marginBottom: 10 }} />{i < 3 && <div className="owner-skeleton-block" style={{ width: '57%', height: 10, margin: '0 0 8px 21px' }} />}</div>)}</div>
          <div className="owner-skeleton-block" style={{ height: 40, margin: 'auto 14px 14px' }} />
        </aside>
        <div className="owner-loading-main">
          <header className="owner-loading-header"><div><div className="owner-skeleton-block" style={{ width: 94, height: 9, marginBottom: 9 }} /><div className="owner-skeleton-block" style={{ width: 230, height: 19 }} /></div><div style={{ display: 'flex', gap: 9 }}><div className="owner-skeleton-block" style={{ width: 80, height: 38 }} /><div className="owner-skeleton-block" style={{ width: 130, height: 38 }} /></div></header>
          <main className="owner-loading-content">
            <div className="owner-skeleton-card"><div className="owner-skeleton-block" style={{ width: '38%', height: 22, marginBottom: 12 }} /><div className="owner-skeleton-block" style={{ width: '72%', height: 11, marginBottom: 22 }} /><div className="owner-loading-grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(4,minmax(0,1fr))', gap: 12 }}>{Array.from({ length: 4 }, (_, i) => <div className="owner-skeleton-block" key={i} style={{ height: 72 }} />)}</div></div>
            <div className="owner-loading-grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(3,minmax(0,1fr))', gap: 14 }}>{Array.from({ length: 6 }, (_, i) => <div className="owner-skeleton-card" key={i}><div className="owner-skeleton-block" style={{ width: '54%', height: 14, marginBottom: 12 }} /><div className="owner-skeleton-block" style={{ width: '76%', height: 9, marginBottom: 22 }} /><div className="owner-skeleton-block" style={{ height: 118, borderRadius: 12 }} /></div>)}</div>
          </main>
        </div>
      </div>
    );
  }

  if (!data) {
    return (
      <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '12px', background: '#F8FAFC' }}>
        <div style={{ fontWeight: 900, fontSize: '16px', color: '#312E81' }}>{banner?.text || 'Access denied or session expired.'}</div>
        <button type="button" onClick={onLogout} style={{ background: '#4338CA', color: '#FFF', border: 'none', padding: '10px 18px', borderRadius: '10px', fontWeight: 800, cursor: 'pointer' }}>Return to Login</button>
      </div>
    );
  }

  const { owner = {}, tenant = {}, kpis = {}, users = [], customers = [], leads = [], deals = [], quotations = [], invoices = [], payments = [], tickets = [], overdueTasks = [], teamTasks = [], followUps = [], config = {} } = data;
  const admins = users.filter((u: any) => u.role === 'Admin' || u.role === 'Business Admin');
  const adminStatusOf = (user: any) => user.accountStatus === 'Pending' ? 'Pending' : user.accountStatus === 'Rejected' ? 'Inactive' : user.isActive === false ? 'Inactive' : 'Active';
  const staffForAdmin = users.filter((u: any) => !['Owner', 'Business Owner', 'Super Admin', 'Admin', 'Business Admin'].includes(u.role));
  const managersForAdmin = (admin: any) => staffForAdmin.filter((member: any) => ['Sales Manager', 'Manager'].includes(member.role) && ((member.reportingAdminId && String(member.reportingAdminId?._id || member.reportingAdminId) === String(admin._id)) || String(member.reportingAdminName || member.reportingManagerName || '').trim().toLowerCase() === String(admin.name || '').trim().toLowerCase()));
  const salesForAdmin = (admin: any) => {
    const managerIds = new Set(managersForAdmin(admin).map((manager: any) => String(manager._id)));
    const managerNames = new Set(managersForAdmin(admin).map((manager: any) => String(manager.name || '').trim().toLowerCase()));
    return staffForAdmin.filter((member: any) => ['Sales Executive', 'Sales Employee', 'Sales'].includes(member.role) && (String(member.reportingAdminId?._id || member.reportingAdminId || '') === String(admin._id) || (member.reportingManagerId && managerIds.has(String(member.reportingManagerId?._id || member.reportingManagerId))) || (member.managerId && managerIds.has(String(member.managerId?._id || member.managerId))) || (member.reportingTo && managerIds.has(String(member.reportingTo?._id || member.reportingTo))) || managerNames.has(String(member.reportingManagerName || '').trim().toLowerCase())));
  };
  const adminDepartments: string[] = [...new Set<string>(admins.map((admin: any): string => admin.department || 'Administration'))];
  const adminActivity: any[] = (data as any).adminActivity || [];
  const selectedAdmin = admins.find((admin: any) => String(admin._id) === String(activeAdminId));
  const selectedAdminManagers = selectedAdmin ? managersForAdmin(selectedAdmin) : [];
  const selectedAdminSales = selectedAdmin ? salesForAdmin(selectedAdmin) : [];
  const reportingManagerIds = new Set(admins.flatMap((admin: any) => managersForAdmin(admin).map((manager: any) => String(manager._id))));
  const companyUnassignedManagers = users.filter((user: any) => ['Sales Manager', 'Manager'].includes(user.role) && !reportingManagerIds.has(String(user._id)));
  const filteredAdmins = admins.filter((user: any) => {
    const query = adminSearch.trim().toLowerCase();
    const matchesSearch = !query || `${user.name} ${user.employeeId || ''} ${user.email} ${user.mobile || ''}`.toLowerCase().includes(query);
    const joined = user.joiningDate ? new Date(user.joiningDate) : null;
    const matchesMonth = !adminJoiningMonth || (joined && `${joined.getFullYear()}-${String(joined.getMonth() + 1).padStart(2, '0')}` === adminJoiningMonth);
    return matchesSearch && matchesMonth && (adminStatusFilter === 'All statuses' || adminStatusOf(user) === adminStatusFilter) && (adminDepartmentFilter === 'All departments' || (user.department || 'Administration') === adminDepartmentFilter);
  }).sort((a: any, b: any) => {
    if (adminSort === 'Oldest joining date') return new Date(a.joiningDate || a.createdAt || 0).getTime() - new Date(b.joiningDate || b.createdAt || 0).getTime();
    if (adminSort === 'Name Aâ€“Z') return String(a.name).localeCompare(String(b.name));
    if (adminSort === 'Name Zâ€“A') return String(b.name).localeCompare(String(a.name));
    return new Date(b.joiningDate || b.createdAt || 0).getTime() - new Date(a.joiningDate || a.createdAt || 0).getTime();
  });
  const adminPageCount = Math.max(1, Math.ceil(filteredAdmins.length / adminPageSize));
  const visibleAdmins = filteredAdmins.slice((Math.min(adminPage, adminPageCount) - 1) * adminPageSize, Math.min(adminPage, adminPageCount) * adminPageSize);
  const activeAdminsCount = admins.filter((user: any) => adminStatusOf(user) === 'Active').length;
  const inactiveAdminsCount = admins.filter((user: any) => adminStatusOf(user) === 'Inactive').length;
  const pendingAdminsCount = admins.filter((user: any) => user.invitationStatus === 'Pending' || (user.accountStatus === 'Pending' && user.invitationStatus !== 'Accepted')).length;
  const staff = users.filter((u: any) => !['Owner', 'Business Owner', 'Super Admin'].includes(u.role));
  const isTeamSubpage = ['admin-directory', 'admin-details', 'manager-details', 'employee-oversight', 'manager-management', 'sales-management'].includes(activeItem);
  const teamRoleStaff = activeItem === 'manager-management'
    ? staff.filter((user: any) => user.role === 'Sales Manager' || user.role === 'Manager')
    : activeItem === 'sales-management'
      ? staff.filter((user: any) => ['Sales Executive', 'Sales Employee', 'Sales'].includes(user.role))
      : staff.filter((user: any) => ['Admin', 'Business Admin'].includes(user.role));
  const activeStaff = staff.filter((u: any) => u.accountStatus === 'Approved' && u.isActive !== false);
  const salesManagers = staff.filter((user: any) => ['Sales Manager', 'Manager'].includes(user.role));
  const salesExecutives = staff.filter((user: any) => ['Sales Executive', 'Sales Employee', 'Sales'].includes(user.role));
  const normalizedManagerName = (value: any) => String(value || '').trim().toLocaleLowerCase().replace(/\s+/g, ' ');
  const managerTeams = salesManagers.map((manager: any) => {
    const managerId = String(manager._id || '');
    const executives = salesExecutives.filter((executive: any) => {
      const relationshipId = executive.reportingManagerId || executive.managerId || executive.reportingTo;
      const relationshipManagerId = relationshipId && typeof relationshipId === 'object' ? relationshipId._id : relationshipId;
      return (relationshipManagerId && String(relationshipManagerId) === managerId) || normalizedManagerName(executive.reportingManagerName) === normalizedManagerName(manager.name);
    });
    return { manager, executives };
  });
  const filteredManagers = [...teamRoleStaff].filter((manager: any) => {
    const query = recordSearch.trim().toLowerCase();
    const matchesSearch = !query || `${manager.name || ''} ${manager.employeeId || ''} ${manager.email || ''} ${manager.mobile || ''}`.toLowerCase().includes(query);
    const status = manager.isActive === false ? 'Inactive' : manager.accountStatus === 'Pending' || manager.invitationStatus === 'Pending' ? 'Pending' : 'Active';
    const reportedAdminId = String(manager.reportingAdminId?._id || manager.reportingAdminId || '');
    const joined = manager.joiningDate || manager.createdAt;
    const month = joined ? new Date(joined) : null;
    const matchesMonth = !managerJoinMonth || (!!month && `${month.getFullYear()}-${String(month.getMonth() + 1).padStart(2, '0')}` === managerJoinMonth);
    return matchesSearch && matchesMonth && (managerStatusFilter === 'All statuses' || status === managerStatusFilter) && (managerAdminFilter === 'All admins' || reportedAdminId === managerAdminFilter);
  }).sort((a: any, b: any) => {
    if (managerSort === 'Oldest joining date') return new Date(a.joiningDate || a.createdAt || 0).getTime() - new Date(b.joiningDate || b.createdAt || 0).getTime();
    if (managerSort === 'Name Aâ€“Z') return String(a.name || '').localeCompare(String(b.name || ''));
    if (managerSort === 'Name Zâ€“A') return String(b.name || '').localeCompare(String(a.name || ''));
    if (managerSort === 'Most sales employees') return (managerTeams.find((team: any) => String(team.manager._id) === String(b._id))?.executives.length || 0) - (managerTeams.find((team: any) => String(team.manager._id) === String(a._id))?.executives.length || 0);
    return new Date(b.joiningDate || b.createdAt || 0).getTime() - new Date(a.joiningDate || a.createdAt || 0).getTime();
  });
  const managerPageCount = Math.max(1, Math.ceil(filteredManagers.length / managerPageSize));
  const visibleManagers = filteredManagers.slice((Math.min(managerPage, managerPageCount) - 1) * managerPageSize, Math.min(managerPage, managerPageCount) * managerPageSize);
  const managerActiveCount = teamRoleStaff.filter((user: any) => user.isActive !== false && !['Pending', 'Inactive', 'Suspended', 'Rejected'].includes(String(user.accountStatus || ''))).length;
  const managerInactiveCount = teamRoleStaff.filter((user: any) => user.isActive === false || ['Inactive', 'Suspended', 'Rejected'].includes(String(user.accountStatus || ''))).length;
  const managerPendingCount = teamRoleStaff.filter((user: any) => user.isActive !== false && (user.accountStatus === 'Pending' || user.invitationStatus === 'Pending')).length;
  const salesEmployeeStats = new Map<string, any>(salesExecutives.map((employee: any) => {
    const managerId = String(employee.reportingManagerId?._id || employee.reportingManagerId || employee.managerId || employee.reportingTo || '');
    const manager = salesManagers.find((item: any) => String(item._id) === managerId) || salesManagers.find((item: any) => normalizedManagerName(item.name) === normalizedManagerName(employee.reportingManagerName));
    const adminId = String(employee.reportingAdminId?._id || employee.reportingAdminId || manager?.reportingAdminId?._id || manager?.reportingAdminId || '');
    const assigned = leads.filter((lead: any) => String(lead.assignedTo?._id || lead.assignedTo || '') === String(employee._id));
    const won = assigned.filter((lead: any) => String(lead.lifecycleStage || '').toLowerCase() === 'won').length;
    return [String(employee._id), { manager, admin: admins.find((admin: any) => String(admin._id) === adminId), assigned, won, active: assigned.filter((lead: any) => !['won', 'lost'].includes(String(lead.lifecycleStage || '').toLowerCase())).length, fresh: assigned.filter((lead: any) => String(lead.lifecycleStage || '').toLowerCase() === 'new').length, lost: assigned.filter((lead: any) => String(lead.lifecycleStage || '').toLowerCase() === 'lost').length, pendingFollowUps: assigned.filter((lead: any) => lead.nextFollowUpAt && !['won', 'lost'].includes(String(lead.lifecycleStage || '').toLowerCase())).length } as any] as [string, any];
  }));
  const selectedManager = staffForAdmin.find((member: any) => String(member._id) === String(activeManagerId) && ['Sales Manager', 'Manager'].includes(member.role));
  const selectedManagerTeam = selectedManager ? managerTeams.find((team: any) => String(team.manager._id) === String(selectedManager._id)) : undefined;
  const selectedManagerEmployees = selectedManagerTeam?.executives || [];
  const salesEmployeeStatus = (employee: any) => employee.isActive === false ? 'Inactive' : employee.accountStatus === 'Pending' || employee.invitationStatus === 'Pending' ? 'Pending' : 'Active';
  const salesUnmanagedCount = salesExecutives.filter((employee: any) => !salesEmployeeStats.get(String(employee._id))?.manager).length;
  const filteredSalesEmployees = [...salesExecutives].filter((employee: any) => {
    const stats = salesEmployeeStats.get(String(employee._id));
    const query = recordSearch.trim().toLowerCase();
    const matchesSearch = !query || `${employee.name || ''} ${employee.employeeId || ''} ${employee.email || ''} ${employee.mobile || ''}`.toLowerCase().includes(query);
    const joined = employee.joiningDate || employee.createdAt;
    const joinDate = joined ? new Date(joined) : null;
    const matchesMonth = !salesJoinMonth || (!!joinDate && `${joinDate.getFullYear()}-${String(joinDate.getMonth() + 1).padStart(2, '0')}` === salesJoinMonth);
    return matchesSearch && matchesMonth && (salesStatusFilter === 'All statuses' || salesEmployeeStatus(employee) === salesStatusFilter) && (salesAdminFilter === 'All admins' || String(stats?.admin?._id || '') === salesAdminFilter) && (salesManagerFilter === 'All managers' || String(stats?.manager?._id || '') === salesManagerFilter) && (salesDepartmentFilter === 'All departments' || String(getStaffDepartment(employee) || 'Sales') === salesDepartmentFilter);
  }).sort((a: any, b: any) => {
    const aStats = salesEmployeeStats.get(String(a._id));
    const bStats = salesEmployeeStats.get(String(b._id));
    if (salesSort === 'Oldest joining date') return new Date(a.joiningDate || a.createdAt || 0).getTime() - new Date(b.joiningDate || b.createdAt || 0).getTime();
    if (salesSort === 'Name A-Z') return String(a.name || '').localeCompare(String(b.name || ''));
    if (salesSort === 'Name Z-A') return String(b.name || '').localeCompare(String(a.name || ''));
    if (salesSort === 'Highest assigned leads') return (bStats?.assigned.length || 0) - (aStats?.assigned.length || 0);
    if (salesSort === 'Highest won projects') return (bStats?.won || 0) - (aStats?.won || 0);
    return new Date(b.joiningDate || b.createdAt || 0).getTime() - new Date(a.joiningDate || a.createdAt || 0).getTime();
  });
  const salesPageCount = Math.max(1, Math.ceil(filteredSalesEmployees.length / salesPageSize));
  const visibleSalesEmployees = filteredSalesEmployees.slice((Math.min(salesPage, salesPageCount) - 1) * salesPageSize, Math.min(salesPage, salesPageCount) * salesPageSize);
  const assignedExecutiveIds = new Set(managerTeams.flatMap((team: any) => team.executives.map((executive: any) => String(executive._id))));
  const unassignedSalesExecutives = salesExecutives.filter((executive: any) => !assignedExecutiveIds.has(String(executive._id)));
  const pendingStaff = staff.filter((u: any) => u.accountStatus === 'Pending');
  const pendingQuotes = quotations.filter((q: any) => ['Pending Approval', 'Pending'].includes(q.status));
  const periodStart = (() => {
    const d = new Date();
    if (dateFilter === 'Today') d.setHours(0, 0, 0, 0);
    else if (dateFilter === 'This Week') { const weekday = d.getDay() || 7; d.setDate(d.getDate() - weekday + 1); }
    else if (dateFilter === 'Last 7 Days') d.setDate(d.getDate() - 6);
    else if (dateFilter === 'Last 30 Days') d.setDate(d.getDate() - 29);
    else if (dateFilter === 'This Month') d.setDate(1);
    else if (dateFilter === 'This Quarter') d.setMonth(Math.floor(d.getMonth() / 3) * 3, 1);
    else if (dateFilter === 'This Year') d.setMonth(0, 1);
    else if (dateFilter === 'Custom Range') return reportDateFrom ? new Date(`${reportDateFrom}T00:00:00`) : new Date(Number.NaN);
    else return new Date(0);
    d.setHours(0, 0, 0, 0);
    return d;
  })();
  const reportPeriodEnd = dateFilter === 'Custom Range' ? (reportDateTo ? new Date(`${reportDateTo}T23:59:59.999`) : new Date(Number.NaN)) : new Date();
  const inSelectedPeriod = (value: any) => {
    const date = value ? new Date(value) : null;
    return !!date && !Number.isNaN(date.getTime()) && !Number.isNaN(periodStart.getTime()) && !Number.isNaN(reportPeriodEnd.getTime()) && reportPeriodEnd >= periodStart && date >= periodStart && date <= reportPeriodEnd;
  };
  const dashboardPeriodStart = (() => { const date = new Date(); if (dashboardDateFilter === 'Today') date.setHours(0, 0, 0, 0); else if (dashboardDateFilter === 'This Week') { const weekday = date.getDay() || 7; date.setDate(date.getDate() - weekday + 1); } else if (dashboardDateFilter === 'This Month') date.setDate(1); else if (dashboardDateFilter === 'This Year') date.setMonth(0, 1); else if (dashboardDateFilter === 'Custom Range' && customDateFrom) return new Date(`${customDateFrom}T00:00:00`); else if (dashboardDateFilter === 'Custom Range') return new Date(); else return new Date(0); date.setHours(0, 0, 0, 0); return date; })();
  const dashboardPeriodEnd = dashboardDateFilter === 'Custom Range' && customDateTo ? new Date(`${customDateTo}T23:59:59.999`) : new Date();
  const inDashboardPeriod = (value: any) => { if (dashboardDateFilter === 'Custom Range' && (!customDateFrom || !customDateTo || dashboardPeriodEnd < dashboardPeriodStart)) return false; const date = value ? new Date(value) : null; return !!date && !Number.isNaN(date.getTime()) && date >= dashboardPeriodStart && date <= dashboardPeriodEnd; };
  const dashboardLeads = [...leads].sort((a: any, b: any) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime());
  const previousPeriodDays = Math.max(1, Math.ceil((dashboardPeriodEnd.getTime() - dashboardPeriodStart.getTime()) / 86_400_000));
  const previousPeriodStart = new Date(dashboardPeriodStart.getTime() - previousPeriodDays * 86_400_000);
  const isInPreviousPeriod = (value: any) => { const date = value ? new Date(value) : null; return !!date && !Number.isNaN(date.getTime()) && date >= previousPeriodStart && date < dashboardPeriodStart; };
  const previousEnquiries = dashboardLeads.filter((lead: any) => isInPreviousPeriod(lead.createdAt)).length;
  const previousWon = dashboardLeads.filter((lead: any) => lead.lifecycleStage === 'Won' && isInPreviousPeriod(lead.updatedAt || lead.createdAt)).length;
  const percentageChange = (current: number, previous: number) => previous ? Math.round((current - previous) / previous * 100) : current ? 100 : 0;
  const activeLeads = dashboardLeads.filter((lead: any) => !['Won', 'Lost'].includes(lead.lifecycleStage));
  const enquiryStatus = [
    { label: 'New', count: 0, color: '#4F46E5' }, { label: 'Pending', count: 0, color: '#312E81' },
    { label: 'Assigned', count: 0, color: '#0EA5E9' }, { label: 'In progress', count: 0, color: '#8B5CF6' },
    { label: 'Won', count: 0, color: '#312E81' }, { label: 'Lost', count: 0, color: '#F43F5E' },
  ];
  dashboardLeads.filter((lead: any) => inDashboardPeriod(lead.createdAt)).forEach((lead: any) => {
    const stage = String(lead.lifecycleStage || 'New');
    const bucket = stage === 'Won' ? 'Won' : stage === 'Lost' ? 'Lost' : !lead.assignedManagerId && !lead.assignedManagerName ? 'Pending' : stage === 'New' ? 'New' : stage === 'Assigned' ? 'Assigned' : 'In progress';
    const row = enquiryStatus.find((item) => item.label === bucket); if (row) row.count += 1;
  });
  const dashboardPeriodCount = enquiryStatus.reduce((total, item) => total + item.count, 0);
  const inactiveStaff = staff.filter((member: any) => member.isActive === false || member.accountStatus === 'Rejected');
  const dashboardRoleCounts = [
    { label: 'Admins', count: staff.filter((member: any) => ['Admin', 'Business Admin'].includes(member.role)).length, active: activeStaff.filter((member: any) => ['Admin', 'Business Admin'].includes(member.role)).length, inactive: inactiveStaff.filter((member: any) => ['Admin', 'Business Admin'].includes(member.role)).length, color: '#6366F1' },
    { label: 'Managers', count: staff.filter((member: any) => member.role === 'Sales Manager').length, active: activeStaff.filter((member: any) => member.role === 'Sales Manager').length, inactive: inactiveStaff.filter((member: any) => member.role === 'Sales Manager').length, color: '#06B6D4' },
    { label: 'Sales employees', count: staff.filter((member: any) => ['Sales Executive', 'Sales Employee'].includes(member.role)).length, active: activeStaff.filter((member: any) => ['Sales Executive', 'Sales Employee'].includes(member.role)).length, inactive: inactiveStaff.filter((member: any) => ['Sales Executive', 'Sales Employee'].includes(member.role)).length, color: '#8B5CF6' },
    { label: 'Other team', count: staff.filter((member: any) => !['Admin', 'Business Admin', 'Sales Manager', 'Sales Executive', 'Sales Employee'].includes(member.role)).length, active: activeStaff.filter((member: any) => !['Admin', 'Business Admin', 'Sales Manager', 'Sales Executive', 'Sales Employee'].includes(member.role)).length, inactive: inactiveStaff.filter((member: any) => !['Admin', 'Business Admin', 'Sales Manager', 'Sales Executive', 'Sales Employee'].includes(member.role)).length, color: '#312E81' },
  ];
  const splitRequirement = (value: any) => (Array.isArray(value) ? value : String(value || '').split(/[,/&+|]/)).map((item: any) => String(item).trim()).filter(Boolean);
  const platformNames = ['Web application', 'Android application', 'iOS application', 'Desktop application', 'Custom software'];
  const platformDistribution = platformNames.map((name, index) => ({ label: name, count: dashboardLeads.filter((lead: any) => inDashboardPeriod(lead.createdAt) && splitRequirement(lead.sourcePlatform || lead.platform).some((platform: string) => platform.toLowerCase().includes(name.split(' ')[0].toLowerCase()))).length, color: ['#4F46E5', '#0EA5E9', '#8B5CF6', '#312E81', '#312E81'][index] }));
  const projectTypes = ['Website development', 'Web application', 'Mobile application', 'CRM development', 'ERP development', 'E-commerce', 'Custom software', 'Other'];
  const projectDistribution = projectTypes.map((name, index) => ({ label: name, count: dashboardLeads.filter((lead: any) => inDashboardPeriod(lead.createdAt) && String(lead.productInterestedIn || '').toLowerCase().includes(name.split(' ')[0].toLowerCase())).length, color: ['#4F46E5', '#0EA5E9', '#8B5CF6', '#312E81', '#312E81', '#EC4899', '#312E81', '#64748B'][index] }));
  const dashboardBuckets: Array<{ label: string; start: Date; end: Date }> = (() => {
    if (dashboardDateFilter === 'This Week') return Array.from({ length: 7 }, (_, index) => { const date = new Date(dashboardPeriodStart); date.setDate(date.getDate() + index); return { label: date.toLocaleDateString('en-IN', { weekday: 'short' }), start: date, end: new Date(date.getFullYear(), date.getMonth(), date.getDate() + 1) }; });
    if (dashboardDateFilter === 'This Year') return Array.from({ length: 12 }, (_, index) => { const date = new Date(dashboardPeriodStart.getFullYear(), index, 1); return { label: date.toLocaleDateString('en-IN', { month: 'short' }), start: date, end: new Date(date.getFullYear(), date.getMonth() + 1, 1) }; });
    if (dashboardDateFilter === 'Custom Range' && customDateFrom && customDateTo) { const days = Math.ceil((dashboardPeriodEnd.getTime() - dashboardPeriodStart.getTime()) / 86_400_000); const step = days > 90 ? Math.ceil(days / 12) : days > 28 ? 7 : 1; return Array.from({ length: Math.max(1, Math.ceil(days / step)) }, (_, index) => { const start = new Date(dashboardPeriodStart); start.setDate(start.getDate() + index * step); const end = new Date(start); end.setDate(end.getDate() + step); return { label: start.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }), start, end }; }); }
    if (dashboardDateFilter === 'Today') return Array.from({ length: 8 }, (_, index) => { const start = new Date(dashboardPeriodStart); start.setHours(index * 3); const end = new Date(start); end.setHours(end.getHours() + 3); return { label: `${String(index * 3).padStart(2, '0')}:00`, start, end }; });
    const weeks = Array.from({ length: 5 }, (_, index) => { const start = new Date(dashboardPeriodStart); start.setDate(start.getDate() + index * 7); const end = new Date(start); end.setDate(end.getDate() + 7); return { label: `Week ${index + 1}`, start, end }; });
    if (dashboardDateFilter === 'Last 7 Days' || dashboardDateFilter === 'Last 30 Days') { const count = dashboardDateFilter === 'Last 7 Days' ? 7 : 10; const step = dashboardDateFilter === 'Last 7 Days' ? 1 : 3; return Array.from({ length: count }, (_, index) => { const start = new Date(dashboardPeriodEnd); start.setDate(start.getDate() - (count - index) * step); const end = new Date(start); end.setDate(end.getDate() + step); return { label: start.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }), start, end }; }); }
    return weeks;
  })();
  const enquiryTrend = dashboardBuckets.map((bucket) => ({ ...bucket, count: dashboardLeads.filter((lead: any) => { const createdAt = new Date(lead.createdAt || 0); return createdAt >= bucket.start && createdAt < bucket.end && createdAt >= dashboardPeriodStart && createdAt <= dashboardPeriodEnd; }).length }));
  const recentEnquiries = dashboardLeads.filter((lead: any) => inDashboardPeriod(lead.createdAt)).slice(0, 5);
  const dashboardActivities = dashboardLeads.flatMap((lead: any) => [
    ...(lead.timeline || []).map((event: any) => ({ title: event.title || event.type || 'Lead activity', actor: event.actorName || 'Team member', leadId: lead.leadId, createdAt: event.createdAt, customerName: lead.customerName })),
    ...(lead.assignmentHistory || []).map((event: any) => ({ title: `Lead assignment Ã‚Â· ${event.toManager || event.toEmployee || 'Owner updated'}`, actor: event.assignedBy || 'Team member', leadId: lead.leadId, createdAt: event.timestamp, customerName: lead.customerName })),
    ...(!lead.timeline?.length ? [{ title: 'New customer enquiry received', actor: 'Customer', leadId: lead.leadId, createdAt: lead.createdAt, customerName: lead.customerName }] : []),
  ]).concat((config.auditLogs || []).map((event: any) => ({ title: `${event.action || 'Business activity'} Â· ${event.details || event.target || ''}`, actor: event.actorName || 'Team member', leadId: event.target || '', createdAt: event.createdAt, customerName: '' }))).filter((event: any) => inDashboardPeriod(event.createdAt)).sort((a: any, b: any) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime()).slice(0, 5);
  const periodDeals = deals.filter((d: any) => inSelectedPeriod(d.createdAt));
  const openDeals = deals.filter((d: any) => !['Won', 'Lost'].includes(d.stage));
  const periodLeads = leads.filter((l: any) => inSelectedPeriod(l.createdAt));
  const periodInvoices = invoices.filter((i: any) => inSelectedPeriod(i.invoiceDate || i.createdAt));
  const periodPayments = payments.filter((p: any) => inSelectedPeriod(p.paymentDate || p.createdAt));
  const periodWonDeals = deals.filter((d: any) => d.stage === 'Won' && inSelectedPeriod(d.wonAt || d.updatedAt || d.createdAt));
  const periodWonRevenue = periodWonDeals.reduce((sum: number, d: any) => sum + (Number(d.dealValue ?? d.value) || 0), 0);
  const activePipelineValue = openDeals.reduce((sum: number, d: any) => sum + (Number(d.dealValue ?? d.value) || 0), 0);
  const dealPaidAmount = (deal: any) => Math.max(
    0,
    Number(deal.paidAmount) || 0,
    ...(Array.isArray(deal.paymentHistory) ? [deal.paymentHistory.reduce((paymentSum: number, payment: any) => paymentSum + Math.max(0, Number(payment.amount) || 0), 0)] : []),
  );
  const totalDealValue = deals.reduce((sum: number, deal: any) => sum + Math.max(0, Number(deal.dealValue ?? deal.value) || 0), 0);
  const totalReceivedFromDeals = deals.reduce((sum: number, deal: any) => sum + dealPaidAmount(deal), 0);
  const remainingDealBalance = deals.reduce((sum: number, deal: any) => {
    const dealValue = Math.max(0, Number(deal.dealValue ?? deal.value) || 0);
    return sum + Math.max(0, dealValue - dealPaidAmount(deal));
  }, 0);
  const periodCollected = periodPayments.filter((p: any) => ['Verified', 'Completed', 'Paid'].includes(p.status)).reduce((sum: number, p: any) => sum + (Number(p.amount) || 0), 0);
  const periodInvoiced = periodInvoices.reduce((sum: number, i: any) => sum + (Number(i.totalAmount || i.amount) || 0), 0);
  const periodOutstanding = periodInvoices.reduce((sum: number, invoice: any) => sum + Math.max(0, Number(invoice.balanceDue) || 0), 0);
  const periodWonLeads = periodLeads.filter((lead: any) => String(lead.lifecycleStage || '').toLowerCase() === 'won').length;
  const periodLostLeads = periodLeads.filter((lead: any) => String(lead.lifecycleStage || '').toLowerCase() === 'lost').length;
  const periodQualifiedLeads = periodLeads.filter((lead: any) => ['qualified', 'proposal sent', 'negotiation', 'won'].includes(String(lead.lifecycleStage || '').toLowerCase())).length;
  const eligiblePeriodLeads = Math.max(0, periodLeads.length - periodLostLeads);
  const periodConversionRate = eligiblePeriodLeads ? Math.round(periodWonLeads / eligiblePeriodLeads * 100) : 0;
  const trendMonths = Array.from({ length: 6 }, (_, index) => {
    const date = new Date();
    date.setDate(1);
    date.setMonth(date.getMonth() - (5 - index));
    const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
    const inMonth = (value: any) => {
      if (!value) return false;
      const d = new Date(value);
      return !Number.isNaN(d.getTime()) && `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}` === key;
    };
    return {
      label: date.toLocaleDateString('en-IN', { month: 'short' }),
      invoiced: invoices.filter((invoice: any) => inMonth(invoice.invoiceDate || invoice.createdAt)).reduce((sum: number, invoice: any) => sum + Number(invoice.totalAmount || invoice.amount || 0), 0),
      collected: payments.filter((payment: any) => inMonth(payment.paymentDate || payment.createdAt) && ['Verified', 'Completed', 'Paid'].includes(payment.status)).reduce((sum: number, payment: any) => sum + Number(payment.amount || 0), 0),
      leads: leads.filter((lead: any) => inMonth(lead.createdAt)).length,
      customers: customers.filter((customer: any) => inMonth(customer.createdAt)).length,
      deals: deals.filter((deal: any) => inMonth(deal.createdAt)).length,
    };
  });
  const trendMax = Math.max(1, ...trendMonths.flatMap((month) => [month.invoiced, month.collected]));
  const stageCounts = [...new Set(periodDeals.map((deal: any) => deal.stage || 'Unstaged'))].map((stage: any) => {
    const stageDeals = periodDeals.filter((deal: any) => (deal.stage || 'Unstaged') === stage);
    return { stage, count: stageDeals.length, value: stageDeals.reduce((sum: number, deal: any) => sum + (Number(deal.dealValue) || 0), 0) };
  });
  const pipelineStages = [...new Set(openDeals.map((deal: any) => deal.stage || 'Unstaged'))].map((stage: any) => {
    const stageDeals = openDeals.filter((deal: any) => (deal.stage || 'Unstaged') === stage);
    return { stage, count: stageDeals.length, value: stageDeals.reduce((sum: number, deal: any) => sum + (Number(deal.dealValue ?? deal.value) || 0), 0) };
  });
  const maxPipelineStageValue = Math.max(1, ...pipelineStages.map((item) => item.value));
  const maxStageCount = Math.max(1, ...stageCounts.map((item) => item.count));
  const leadLifecycleCounts = [...new Set(periodLeads.map((lead: any) => lead.lifecycleStage || 'New'))].map((stage: any) => {
    const stageLeads = periodLeads.filter((lead: any) => (lead.lifecycleStage || 'New') === stage);
    return { stage, count: stageLeads.length, value: stageLeads.reduce((sum: number, lead: any) => sum + (Number(lead.estimatedBudget) || 0), 0) };
  });
  const paymentStatusCounts = [...new Set(periodPayments.map((payment: any) => payment.status || 'Pending'))].map((status: any) => {
    const statusPayments = periodPayments.filter((payment: any) => (payment.status || 'Pending') === status);
    return { status, count: statusPayments.length, value: statusPayments.reduce((sum: number, payment: any) => sum + (Number(payment.amount) || 0), 0) };
  });
  const invoiceStatusCounts = [...new Set(invoices.map((invoice: any) => invoice.status || 'Issued'))].map((status: any) => {
    const statusInvoices = invoices.filter((invoice: any) => (invoice.status || 'Issued') === status);
    return { status, count: statusInvoices.length, total: statusInvoices.reduce((sum: number, invoice: any) => sum + (Number(invoice.totalAmount || invoice.amount) || 0), 0), balance: statusInvoices.reduce((sum: number, invoice: any) => sum + Math.max(0, Number(invoice.balanceDue) || 0), 0) };
  });
  const periodTickets = tickets.filter((ticket: any) => inSelectedPeriod(ticket.createdAt));
  const ticketStatusCounts = [...new Set(periodTickets.map((ticket: any) => ticket.status || 'Open'))].map((status: any) => {
    const statusTickets = periodTickets.filter((ticket: any) => (ticket.status || 'Open') === status);
    return { status, count: statusTickets.length, highPriority: statusTickets.filter((ticket: any) => ['Critical', 'High'].includes(ticket.priority)).length };
  });
  const leadSources = [...new Set(periodLeads.map((lead: any) => lead.source || 'Other'))].map((source: any) => { const sourceLeads = periodLeads.filter((lead: any) => (lead.source || 'Other') === source); const won = sourceLeads.filter((lead: any) => String(lead.lifecycleStage || '').toLowerCase() === 'won').length; return { source, count: sourceLeads.length, won, conversion: sourceLeads.length ? Math.round(won / sourceLeads.length * 100) : 0 }; });
  const reportEmployeePerformance = salesExecutives.map((employee: any) => {
    const employeeLeads = periodLeads.filter((lead: any) => String(lead.assignedTo?._id || lead.assignedTo || '') === String(employee._id));
    const won = employeeLeads.filter((lead: any) => String(lead.lifecycleStage || '').toLowerCase() === 'won').length;
    return { employee, assigned: employeeLeads.length, won, lost: employeeLeads.filter((lead: any) => String(lead.lifecycleStage || '').toLowerCase() === 'lost').length, conversion: employeeLeads.length ? Math.round(won / employeeLeads.length * 100) : 0 };
  }).filter((row: any) => row.assigned > 0).sort((a: any, b: any) => b.won - a.won || b.conversion - a.conversion || b.assigned - a.assigned).slice(0, 8);
  const reportProjectTypes = [...new Set(periodLeads.map((lead: any) => lead.projectType || lead.productInterestedIn || lead.projectName || 'Not specified'))].map((type: any) => {
    const typeLeads = periodLeads.filter((lead: any) => (lead.projectType || lead.productInterestedIn || lead.projectName || 'Not specified') === type);
    return { type, total: typeLeads.length, won: typeLeads.filter((lead: any) => String(lead.lifecycleStage || '').toLowerCase() === 'won').length, estimatedValue: typeLeads.reduce((sum: number, lead: any) => sum + (Number(lead.estimatedBudget) || 0), 0) };
  }).sort((a: any, b: any) => b.total - a.total).slice(0, 8);
  const growthMax = Math.max(1, ...trendMonths.flatMap((month) => [month.leads, month.customers, month.deals]));
  const roleCounts = [
    { role: 'Admins', count: activeStaff.filter((u: any) => ['Admin', 'Business Admin'].includes(u.role)).length, color: '#35477B' },
    { role: 'Managers', count: activeStaff.filter((u: any) => u.role === 'Sales Manager').length, color: '#312E81' },
    { role: 'Sales executives', count: activeStaff.filter((u: any) => u.role === 'Sales Executive').length, color: '#60749A' },
    { role: 'Other staff', count: activeStaff.filter((u: any) => !['Admin', 'Business Admin', 'Sales Manager', 'Sales Executive'].includes(u.role)).length, color: '#75A99A' },
  ];
  const roleTotal = roleCounts.reduce((sum, item) => sum + item.count, 0);
  let roleOffset = 0;
  const roleGradient = roleTotal ? `conic-gradient(${roleCounts.filter((item) => item.count).map((item) => {
    const start = roleOffset;
    roleOffset += item.count / roleTotal * 100;
    return `${item.color} ${start}% ${roleOffset}%`;
  }).join(', ')})` : '#E2E8F0';
 const overviewCharts = (
 <section className="owner-report-chart-grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: '14px' }}>
 <article className="owner-chart" style={{ color: '#4F46E5', background: 'linear-gradient(145deg, #FFFFFF 0%, #F5F3FF 100%)', border: '1px solid #DDD6FE', borderTop: '4px solid #4F46E5', borderRadius: '16px', padding: '17px', boxShadow: '0 8px 24px rgba(49,46,129,.06)' }}>
 <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'start', gap: '8px' }}><div><h3 style={{ margin: 0, color: '#1E1B4B', fontSize: '14px', fontWeight: 900 }}>Revenue trend</h3><p style={{ margin: '4px 0 0', color: '#64748B', fontSize: '11px' }}>Monthly invoiced and collected | last 6 months</p></div><span style={{ borderRadius: '99px', padding: '4px 8px', background: '#EEF2FF', color: '#4338CA', fontSize: '10px', fontWeight: 800 }}>LIVE DATA</span></div>
 {trendMonths.some((month) => month.invoiced > 0 || month.collected > 0) ? <svg viewBox="0 0 620 220" role="img" aria-label="Six month company revenue trend" style={{ width: '100%', display: 'block', marginTop: '8px' }}>
 {[30, 75, 120, 165].map((y) => <line key={y} x1="38" y1={y} x2="600" y2={y} stroke="#E2E8F0" strokeDasharray="4 5" />)}
 {trendMonths.map((month, index) => <text key={`${month.label}-${index}`} x={44 + index * 108} y="204" fill="#64748B" fontSize="11">{month.label}</text>)}
 {(['invoiced', 'collected'] as const).map((series) => {
 const points = trendMonths.map((month, index) => `${44 + index * 108},${172 - month[series] / trendMax * 130}`).join(' ');
 const color = series === 'invoiced' ? '#4F46E5' : '#312E81';
 return <g key={series}><polyline points={points} fill="none" stroke={color} strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />{trendMonths.map((month, index) => <circle key={`${month.label}-${index}`} cx={44 + index * 108} cy={172 - month[series] / trendMax * 130} r="4.5" fill="#FFF" stroke={color} strokeWidth="3"><title>{`${month.label}: INR ${Number(month[series]).toLocaleString('en-IN')}`}</title></circle>)}</g>;
 })}
 </svg> : <div className="owner-empty owner-report-empty" style={{ minHeight: '72px', marginTop: '10px', padding: '12px' }}><strong style={{ color: '#312E81', fontSize: '12px' }}>No revenue records for the last 6 months</strong><span style={{ marginTop: '4px', color: '#64748B', fontSize: '11px' }}>Revenue data appears when invoices or payments are recorded.</span></div>}
 {trendMonths.some((month) => month.invoiced > 0 || month.collected > 0) && (<div aria-label="Monthly revenue chart data" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(95px,1fr))', gap: '6px', margin: '9px 0' }}>{trendMonths.map((month, index) => <div key={`${month.label}-data-${index}`} style={{ padding: '7px 8px', borderRadius: '9px', background: '#FFFFFFB8', border: '1px solid #E9E5FF' }}><div style={{ marginBottom: '5px', color: '#475569', fontSize: '9px', fontWeight: 900 }}>{month.label}</div><div style={{ color: '#4F46E5', fontSize: '9px', fontWeight: 800 }}>Invoiced: INR {Number(month.invoiced).toLocaleString('en-IN')}</div><div style={{ marginTop: '3px', color: '#312E81', fontSize: '9px', fontWeight: 800 }}>Collected: INR {Number(month.collected).toLocaleString('en-IN')}</div></div>)}</div>)}
 <div style={{ display: 'flex', gap: '14px', flexWrap: 'wrap', fontSize: '10.5px', fontWeight: 800 }}><span style={{ color: '#4F46E5' }}> Invoiced: INR {Number(periodInvoiced).toLocaleString('en-IN')} ({dateFilter})</span><span style={{ color: '#312E81' }}> Collected: INR {Number(periodCollected).toLocaleString('en-IN')} ({dateFilter})</span></div>
 </article>
 <article className="owner-chart" style={{ color: '#2563EB', background: 'linear-gradient(145deg, #FFFFFF 0%, #EFF6FF 100%)', border: '1px solid #BFDBFE', borderTop: '4px solid #2563EB', borderRadius: '16px', padding: '17px', boxShadow: '0 8px 24px rgba(37,99,235,.06)' }}>
 <h3 style={{ margin: 0, color: '#172554', fontSize: '14px', fontWeight: 900 }}>Deals by stage</h3><p style={{ margin: '4px 0 12px', color: '#64748B', fontSize: '11px' }}>{dateFilter} {periodDeals.length} deals</p>
 {stageCounts.length ? <div style={{ display: 'flex', flexDirection: 'column', gap: '11px', maxHeight: '205px', overflowY: 'auto' }}>{stageCounts.map((item, index) => {
 const colors = ['#35477B', '#312E81', '#60749A', '#75A99A'];
 const color = colors[index % colors.length];
 return <div key={item.stage}><div style={{ display: 'flex', justifyContent: 'space-between', gap: '8px', fontSize: '10.5px', color: '#334155', fontWeight: 800, marginBottom: '4px' }}><span>{item.stage}: {item.count} ({Math.round(item.count / Math.max(1, periodDeals.length) * 100)}%)</span><span style={{ color }}>INR {Number(item.value).toLocaleString('en-IN')}</span></div><div style={{ height: '8px', background: '#E2E8F0', borderRadius: '99px', overflow: 'hidden' }}><div title={`${item.stage}: ${item.count} deals, INR ${Number(item.value).toLocaleString('en-IN')}`} style={{ width: `${Math.max(4, item.count / maxStageCount * 100)}%`, height: '100%', background: `linear-gradient(90deg, ${color}, ${color}99)`, borderRadius: '99px', transition: 'width .65s ease' }} /></div></div>;
 })}</div> : <div className="owner-empty owner-report-empty" style={{ minHeight: '72px', padding: '12px' }}><strong style={{ color: '#1E3A8A', fontSize: '12px' }}>No deals in this period</strong><span style={{ marginTop: '4px', color: '#64748B', fontSize: '11px' }}>Stage breakdown appears when deals are recorded.</span></div>}
 <div className="owner-report-pipeline-total" style={{ marginTop: '12px', padding: '10px 12px', borderRadius: '10px', background: '#DBEAFE', color: '#1D4ED8', fontSize: '11px', fontWeight: 800 }}>Current active pipeline: INR {Number(activePipelineValue).toLocaleString('en-IN')}</div>
 </article>
 <article className="owner-chart" style={{ color: '#312E81', background: 'linear-gradient(145deg, #FFFFFF 0%, #ECFDF5 100%)', border: '1px solid #A7F3D0', borderTop: '4px solid #312E81', borderRadius: '16px', padding: '17px', boxShadow: '0 8px 24px rgba(5,150,105,.06)' }}>
 <h3 style={{ margin: 0, color: '#064E3B', fontSize: '14px', fontWeight: 900 }}>Workforce mix</h3><p style={{ margin: '4px 0 0', color: '#64748B', fontSize: '11px' }}>Company staff by role {roleTotal} staff</p>
 <div style={{ display: 'flex', justifyContent: 'center', padding: '12px 0 8px' }}><div role="img" aria-label={`${roleTotal} company staff split by role`} style={{ width: '142px', height: '142px', borderRadius: '50%', background: roleGradient, display: 'grid', placeItems: 'center', boxShadow: '0 8px 18px rgba(15,23,42,.12)' }}><div style={{ width: '91px', height: '91px', borderRadius: '50%', background: '#FFF', display: 'grid', placeContent: 'center', textAlign: 'center' }}><strong style={{ color: '#1E1B4B', fontSize: '24px' }}>{roleTotal}</strong><span style={{ fontSize: '9px', color: '#64748B', fontWeight: 900 }}>STAFF</span></div></div></div>
 <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>{roleCounts.map((item) => <div key={item.role} style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '10.5px', color: '#334155', fontWeight: 800 }}><span style={{ width: '9px', height: '9px', flexShrink: 0, borderRadius: '50%', background: item.color }} />{item.role}: {item.count}</div>)}</div>
 <div style={{ display: 'flex', gap: '7px', flexWrap: 'wrap', marginTop: '12px' }}>{[{ label: 'Active', value: activeStaff.length, bg: '#DCFCE7', color: '#312E81' }, { label: 'Pending', value: pendingStaff.length, bg: '#FEF3C7', color: '#92400E' }, { label: 'Inactive', value: staff.filter((user: any) => user.isActive === false || user.accountStatus === 'Rejected').length, bg: '#FFE4E6', color: '#312E81' }].map((item) => <span key={item.label} style={{ padding: '5px 8px', borderRadius: '99px', background: item.bg, color: item.color, fontSize: '9px', fontWeight: 900 }}>{item.label}: {item.value}</span>)}</div>
 </article>
 <article className="owner-chart" style={{ background: 'linear-gradient(145deg, #FFFFFF 0%, #F8FAFC 100%)', border: '1px solid #E2E8F0', borderTop: '4px solid #312E81', borderRadius: '16px', padding: '17px', boxShadow: '0 8px 24px rgba(15,23,42,.05)' }}>
   <h3 style={{ margin: 0, color: '#0F172A', fontSize: '14px', fontWeight: 900 }}>Lead Stage Bar Chart</h3>
   <p style={{ margin: '4px 0 10px', color: '#64748B', fontSize: '11px' }}>Live lead distribution ({periodLeads.length} leads)</p>
   {(() => {
     const stages = ['New', 'Assigned', 'Contacted', 'Qualified', 'Proposal Sent', 'Won', 'Lost'];
     const counts = stages.map((st) => ({ st, count: periodLeads.filter((l: any) => (l.lifecycleStage || 'New') === st).length }));
     const maxC = Math.max(1, ...counts.map((c) => c.count));
     return (
       <svg viewBox="0 0 420 175" style={{ width: '100%', display: 'block' }}>
         {[25, 65, 105, 140].map((y) => <line key={y} x1="10" y1={y} x2="410" y2={y} stroke="#E2E8F0" strokeDasharray="3 4" />)}
         {counts.map((c, idx) => {
           const h = Math.max(4, Math.round((c.count / maxC) * 110));
           const x = 18 + idx * 56;
           const y = 140 - h;
           return (
             <g key={c.st}>
               <rect x={x} y={y} width="32" height={h} rx="6" fill="#312E81" opacity="0.9" />
               <text x={x + 16} y={y - 5} textAnchor="middle" fontSize="10" fontWeight="800" fill="#312E81">{c.count}</text>
               <text x={x + 16} y="160" textAnchor="middle" fontSize="9" fontWeight="700" fill="#64748B">{c.st.slice(0, 7)}</text>
             </g>
           );
         })}
       </svg>
     );
   })()}
 </article>
 <article className="owner-chart" style={{ background: 'linear-gradient(145deg, #FFFFFF 0%, #F8FAFC 100%)', border: '1px solid #E2E8F0', borderTop: '4px solid #312E81', borderRadius: '16px', padding: '17px', boxShadow: '0 8px 24px rgba(15,23,42,.05)' }}>
   <h3 style={{ margin: 0, color: '#0F172A', fontSize: '14px', fontWeight: 900 }}>Quotation Value Area Chart</h3>
   <p style={{ margin: '4px 0 10px', color: '#64748B', fontSize: '11px' }}>Recent company quotations ({(data?.quotations || []).length} total)</p>
   {(() => {
     const qs = (Array.isArray(data?.quotations) ? data.quotations : []).slice(0, 6).reverse();
     if (!qs.length) return <div style={{ padding: 24, textAlign: 'center', color: '#64748B', fontSize: 12 }}>No quotations yet</div>;
     const maxQ = Math.max(1, ...qs.map((q: any) => Number(q.totalAmount || 0)));
     const pts = qs.map((q: any, i: number) => `${30 + i * (360 / Math.max(1, qs.length - 1))},${135 - Math.round((Number(q.totalAmount || 0) / maxQ) * 100)}`);
     const areaPts = `30,135 ${pts.join(' ')} ${30 + (qs.length - 1) * (360 / Math.max(1, qs.length - 1))},135`;
     return (
       <svg viewBox="0 0 420 175" style={{ width: '100%', display: 'block' }}>
         {[25, 60, 95, 135].map((y) => <line key={y} x1="20" y1={y} x2="400" y2={y} stroke="#E2E8F0" strokeDasharray="3 4" />)}
         <polygon points={areaPts} fill="#312E81" opacity="0.16" />
         <polyline points={pts.join(' ')} fill="none" stroke="#312E81" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
         {qs.map((q: any, i: number) => {
           const cx = 30 + i * (360 / Math.max(1, qs.length - 1));
           const cy = 135 - Math.round((Number(q.totalAmount || 0) / maxQ) * 100);
           return (
             <g key={q._id || i}>
               <circle cx={cx} cy={cy} r="4" fill="#FFF" stroke="#312E81" strokeWidth="2.5" />
               <text x={cx} y="158" textAnchor="middle" fontSize="9" fontWeight="700" fill="#64748B">{q.quotationNumber || `Q${i + 1}`}</text>
             </g>
           );
         })}
       </svg>
     );
   })()}
 </article>
 </section>
 );
  const ownerViews: Record<string, { title: string; rows: any[] }> = {
    'business-alerts': { title: 'Business Alerts', rows: [
      ...pendingStaff.map((u: any) => ({ Type: 'Staff access request', Item: u.name, Detail: `${u.role} Ã‚Â· ${u.email}`, Status: u.accountStatus, Date: u.createdAt })),
      ...tickets.filter((t: any) => ['Critical', 'High'].includes(t.priority) && !['Resolved', 'Closed'].includes(t.status)).map((t: any) => ({ Type: `${t.priority} support ticket`, Item: t.title, Detail: t.ticketId, Status: t.status, Date: t.createdAt })),
      ...invoices.filter((i: any) => i.status === 'Overdue').map((i: any) => ({ Type: 'Overdue invoice', Item: i.invoiceNumber, Detail: `Ã¢â€šÂ¹${Number(i.balanceDue || 0).toLocaleString('en-IN')} due`, Status: i.status, Date: i.dueDate })),
    ] },
    'roles-authority': { title: 'Roles & Authority', rows: staff.map((u: any) => ({ _id: u._id, Name: u.name, 'Employee ID': u.employeeId || 'Ã¢â‚¬â€', Role: u.role, Department: u.department || 'Ã¢â‚¬â€', Permissions: (u.permissions || []).join(', ') || 'Role defaults', Status: u.accountStatus || 'Approved' })) },
    'branches-depts': { title: 'Branches, Departments & Teams', rows: [
      ...(config.branches || []).map((b: any) => ({ Type: 'Branch', Name: b.name, Detail: b.city || 'Ã¢â‚¬â€', Owner: (!b.managerName || b.managerName === 'Vikram Mehta') ? (owner?.name || 'Company Owner') : b.managerName, Status: b.status || 'Active' })),
      ...(config.departments || []).map((d: any) => ({ Type: 'Department', Name: d.name, Detail: `Code: ${d.code || 'Ã¢â‚¬â€'}`, Owner: (!d.headName || d.headName === 'Vikram Mehta') ? (owner?.name || 'Company Owner') : d.headName, Status: d.status || 'Active' })),
      ...(config.teams || []).map((t: any) => ({ Type: 'Team', Name: t.name, Detail: `${t.department || 'Ã¢â‚¬â€'} Ã‚Â· Capacity ${t.capacity ?? 'Ã¢â‚¬â€'}`, Owner: (!t.managerName || t.managerName === 'Vikram Mehta') ? (owner?.name || 'Company Owner') : t.managerName, Status: t.status || 'Active' })),
      ...(!(config.departments || []).length ? [...new Set(staff.map((u: any) => u.department).filter(Boolean))].map((name: any) => ({ Type: 'Department', Name: name, Detail: `${staff.filter((u: any) => u.department === name).length} staff member(s)`, Owner: 'Ã¢â‚¬â€', Status: 'Assigned staff data' })) : []),
    ] },
    'employee-oversight': { title: 'Admin Management', rows: teamRoleStaff.map((u: any) => ({ _id: u._id, Name: u.name, 'Employee ID': u.employeeId || 'â€”', Email: u.email, Mobile: u.mobile || 'â€”', Role: u.role, Department: u.department || 'â€”', Designation: u.designation || 'â€”', 'Reporting manager': u.reportingManagerName || 'â€”', 'Monthly target': Number(u.monthlySalesTarget || 0), Availability: u.availabilityStatus || 'Offline', Permissions: (u.permissions || []).join(', ') || 'Role defaults', Status: u.isActive === false ? 'Suspended' : u.accountStatus || 'Approved', 'Joined On': u.joiningDate || u.createdAt, 'Last login': u.lastLogin || 'Never' })) },
    'manager-management': { title: 'Manager Management', rows: teamRoleStaff.map((u: any) => ({ _id: u._id, Name: u.name, 'Employee ID': u.employeeId || 'â€”', Email: u.email, Mobile: u.mobile || 'â€”', Role: u.role, Department: u.department || 'Sales', Designation: u.designation || 'â€”', 'Team members': managerTeams.find((team: any) => String(team.manager._id) === String(u._id))?.executives.length || 0, Status: u.isActive === false ? 'Suspended' : u.accountStatus || 'Approved', 'Joined On': u.joiningDate || u.createdAt, 'Last login': u.lastLogin || 'Never' })) },
    'sales-management': { title: 'Sales Management', rows: teamRoleStaff.map((u: any) => ({ _id: u._id, Name: u.name, 'Employee ID': u.employeeId || 'â€”', Email: u.email, Mobile: u.mobile || 'â€”', Role: u.role, Department: u.department || 'Sales', Designation: u.designation || 'â€”', 'Reporting manager': u.reportingManagerName || 'â€”', 'Monthly target': Number(u.monthlySalesTarget || 0), Availability: u.availabilityStatus || 'Offline', Status: u.isActive === false ? 'Suspended' : u.accountStatus || 'Approved', 'Joined On': u.joiningDate || u.createdAt, 'Last login': u.lastLogin || 'Never' })) },
    'sales-overview': { title: 'Sales & Pipeline', rows: [
      ...leads.map((l: any) => ({ _id: l._id, recordType: 'lead', sourceRecord: l, Type: 'Lead', Name: l.customerName || l.companyName || 'Lead', Company: l.companyName || 'Ã¢â‚¬â€', Contact: l.email || l.phone || 'Ã¢â‚¬â€', Product: l.productInterestedIn || 'Ã¢â‚¬â€', Stage: l.lifecycleStage || 'New', Priority: l.priority || 'Medium', Value: l.estimatedBudget || 0, Owner: l.assignedToName || 'Unassigned', Date: l.createdAt })),
      ...deals.map((d: any) => ({ _id: d._id, recordType: 'deal', sourceRecord: d, Type: 'Deal', Name: d.dealName || d.customerName || 'Deal', Company: d.companyName || d.customerName || 'Ã¢â‚¬â€', Contact: d.productService || 'Ã¢â‚¬â€', Product: d.productService || 'Ã¢â‚¬â€', Stage: d.stage || 'New Opportunity', Priority: 'Ã¢â‚¬â€', Value: d.dealValue || 0, Owner: d.ownerName || 'Ã¢â‚¬â€', Date: d.createdAt })),
    ] },
    'sales-followups': { title: 'Overdue Follow-ups & Team Tasks', rows: [
      ...leads.filter((l: any) => l.nextFollowUpAt && new Date(l.nextFollowUpAt) < new Date() && !['Won', 'Lost'].includes(l.lifecycleStage)).map((l: any) => ({ Type: 'Lead follow-up', Reference: l.leadId || 'Ã¢â‚¬â€', Item: l.customerName || l.companyName || 'Lead', 'Assigned To': l.assignedToName || 'Unassigned', Priority: l.priority || 'Medium', 'Due Date': l.nextFollowUpAt, Status: l.lifecycleStage || 'Open' })),
      ...overdueTasks.map((task: any) => ({ Type: task.taskType || 'Team task', Reference: task.taskId || 'Ã¢â‚¬â€', Item: task.title, 'Assigned To': staff.find((user: any) => String(user._id) === String(task.assignedTo))?.name || 'Unassigned', Priority: task.priority || 'Medium', 'Due Date': task.dueDate, Status: task.status })),
    ] },
    'customer-overview': { title: 'Customers', rows: customers.map((c: any) => ({ Name: c.name || c.companyName || 'Ã¢â‚¬â€', Email: c.email || 'Ã¢â‚¬â€', Phone: c.mobile || c.phone || 'Ã¢â‚¬â€', Status: c.status || c.accountStatus || 'Active', Industry: c.industry || 'Ã¢â‚¬â€', 'Created On': c.createdAt })) },
    'support-reputation': { title: 'Support & Customer Feedback', rows: tickets.map((t: any) => ({ Ticket: t.ticketId, Subject: t.title, Category: t.category, Priority: t.priority, Status: t.status, Rating: t.customerRating || 'Ã¢â‚¬â€', 'Created On': t.createdAt })) },
    'financial-overview': { title: 'Invoices & Payments', rows: [
      ...invoices.map((i: any) => ({ Type: 'Invoice', Reference: i.invoiceNumber, Amount: i.totalAmount, Balance: i.balanceDue, Status: i.status, Date: i.invoiceDate })),
      ...payments.map((p: any) => ({ Type: 'Payment', Reference: p.receiptNumber, Amount: p.amount, Balance: 'Ã¢â‚¬â€', Status: p.status, Date: p.paymentDate })),
    ] },
    'targets-okrs': { title: 'Team Targets & Performance', rows: staff.map((u: any) => ({ Name: u.name, Role: u.role, Department: u.department || 'Ã¢â‚¬â€', 'Monthly Sales Target': u.monthlySalesTarget ?? 'Not set', Status: u.accountStatus || 'Approved' })) },
    'approval-center': { title: 'Pending Reviews', rows: [
      ...pendingQuotes.map((q: any) => ({ _id: q._id, Type: 'Quotation', Reference: q.quotationNumber, Title: q.title || q.customerName || 'Quotation review', Amount: q.totalAmount, Status: q.status, Date: q.createdAt })),
      ...pendingStaff.map((u: any) => ({ _id: u._id, Type: 'Staff account', Reference: u.employeeId || 'Ã¢â‚¬â€', Title: u.name, Role: u.role, Email: u.email, Department: u.department, Amount: 'Ã¢â‚¬â€', Status: u.accountStatus, Date: u.createdAt })),
    ] },
    'subscription-billing': { title: 'Subscription & Company Plan', rows: [{ Company: tenant.name, 'Company ID': tenant.slug || tenant._id, Plan: tenant.plan || 'Ã¢â‚¬â€', Status: tenant.status || tenant.accountStatus || 'Active', 'Created On': tenant.createdAt, 'Official Email': tenant.officialEmail || 'Ã¢â‚¬â€' }] },
    'security-audit': { title: 'Company Security & Audit Activity', rows: (config.auditLogs || []).map((a: any) => ({ Actor: a.actorName || 'Ã¢â‚¬â€', Action: a.action || 'Ã¢â‚¬â€', Target: a.target || 'Ã¢â‚¬â€', Details: a.details || 'Ã¢â‚¬â€', Date: a.createdAt })) },
    'ai-insights': { title: 'Business Insights', rows: [
      { Insight: 'Sales pipeline', Finding: `${deals.length} deals worth Ã¢â€šÂ¹${Number(kpis.pipelineValue || 0).toLocaleString('en-IN')}`, 'Suggested action': deals.length ? 'Review deal stages and follow-up dates' : 'Add and assign leads to start building the pipeline' },
      { Insight: 'Team access', Finding: `${pendingStaff.length} pending staff account(s)`, 'Suggested action': pendingStaff.length ? 'Review pending access requests' : 'Staff access is up to date' },
      { Insight: 'Customer support', Finding: `${kpis.openTickets || 0} open ticket(s)`, 'Suggested action': kpis.openTickets ? 'Review open tickets and high-priority cases' : 'No open support backlog' },
      { Insight: 'Collections', Finding: `Ã¢â€šÂ¹${Number(kpis.collectedAmount || 0).toLocaleString('en-IN')} collected of Ã¢â€šÂ¹${Number(kpis.invoicedAmount || 0).toLocaleString('en-IN')} invoiced`, 'Suggested action': 'Review outstanding invoice balances' },
    ] },
    'owner-settings': { title: 'Owner Profile & Settings', rows: [{ Owner: owner.name, Email: owner.email, Company: tenant.name, 'Company ID': tenant.slug || tenant._id, Role: owner.role || 'Business Owner' }] },
  };
  const currentOwnerView = ownerViews[activeItem];
  const ownerColumns = Object.keys(currentOwnerView?.rows[0] || (activeItem === 'sales-overview' ? { Type: '', Name: '', Company: '', Contact: '', Product: '', Stage: '', Priority: '', Value: '', Owner: '', Date: '' } : { Info: 'No records' })).filter((key) => !key.startsWith('_') && !['recordType', 'sourceRecord'].includes(key));
  const visibleOwnerRows = (currentOwnerView?.rows || []).filter((row: any) => !recordSearch || Object.values(row).some((value: any) => String(value ?? '').toLowerCase().includes(recordSearch.toLowerCase())));
  const alerts: any[] = [
    ...pendingStaff.map((user: any) => ({ id: `staff-${user._id}`, category: 'People', severity: 'High', title: 'Staff access needs review', description: `${user.name} Ã‚Â· ${user.role} Ã‚Â· ${user.email}`, date: user.createdAt, target: 'employee-oversight', action: 'Review staff' })),
    ...pendingQuotes.map((quote: any) => ({ id: `quote-${quote._id}`, category: 'Finance', severity: 'High', title: 'Quotation awaiting approval', description: `${quote.quotationNumber || quote.title || 'Quotation'} Ã‚Â· Ã¢â€šÂ¹${Number(quote.totalAmount || 0).toLocaleString('en-IN')}`, date: quote.createdAt, target: 'approval-center', action: 'Review approval' })),
    ...invoices.filter((invoice: any) => Number(invoice.balanceDue || 0) > 0 && !['Cancelled', 'Credited', 'Paid'].includes(invoice.status) && (invoice.status === 'Overdue' || (invoice.dueDate && new Date(invoice.dueDate) < new Date()))).map((invoice: any) => ({ id: `invoice-${invoice._id}`, category: 'Finance', severity: 'High', title: 'Invoice payment is overdue', description: `${invoice.invoiceNumber} Ã‚Â· Ã¢â€šÂ¹${Number(invoice.balanceDue || 0).toLocaleString('en-IN')} outstanding`, date: invoice.dueDate, target: 'financial-overview', action: 'View invoice' })),
    ...leads.filter((lead: any) => !lead.assignedTo && !['Won', 'Lost'].includes(lead.lifecycleStage)).map((lead: any) => ({ id: `lead-unassigned-${lead._id}`, category: 'Sales', severity: lead.priority === 'Urgent' || lead.priority === 'High' ? 'High' : 'Medium', title: 'Lead is not assigned', description: `${lead.customerName || lead.companyName || lead.leadId} Ã‚Â· ${lead.priority || 'Normal'} priority`, date: lead.createdAt, target: 'sales-overview', action: 'View sales' })),
    ...leads.filter((lead: any) => lead.nextFollowUpAt && new Date(lead.nextFollowUpAt) < new Date() && !['Won', 'Lost'].includes(lead.lifecycleStage)).map((lead: any) => ({ id: `lead-followup-${lead._id}`, category: 'Sales', severity: 'High', title: 'Lead follow-up is overdue', description: `${lead.customerName || lead.companyName || lead.leadId} Ã‚Â· due ${new Date(lead.nextFollowUpAt).toLocaleDateString('en-IN')}`, date: lead.nextFollowUpAt, target: 'sales-followups', action: 'Review follow-up' })),
    ...overdueTasks.map((task: any) => {
      const assignedUser = staff.find((user: any) => String(user._id) === String(task.assignedTo));
      const customer = customers.find((item: any) => String(item._id) === String(task.customer));
      return { id: `task-${task._id}`, category: 'Sales', severity: ['Urgent', 'High'].includes(task.priority) ? 'High' : 'Medium', title: 'Team task is overdue', description: `${task.title} Ã‚Â· ${assignedUser?.name || 'Unassigned'}${customer?.name ? ` Ã‚Â· ${customer.name}` : ''}`, date: task.dueDate, target: 'sales-followups', action: 'Review task' };
    }),
    ...tickets.filter((ticket: any) => ['Critical', 'High'].includes(ticket.priority) && !['Resolved', 'Closed'].includes(ticket.status)).map((ticket: any) => ({ id: `ticket-${ticket._id}`, category: 'Support', severity: ticket.priority === 'Critical' ? 'Critical' : 'High', title: `${ticket.priority} support ticket is open`, description: `${ticket.ticketId} Ã‚Â· ${ticket.title} Ã‚Â· ${ticket.status}`, date: ticket.createdAt, target: 'support-reputation', action: 'View ticket' })),
  ].sort((a, b) => ({ Critical: 0, High: 1, Medium: 2, Low: 3 }[a.severity as 'Critical' | 'High' | 'Medium' | 'Low'] - ({ Critical: 0, High: 1, Medium: 2, Low: 3 }[b.severity as 'Critical' | 'High' | 'Medium' | 'Low'])) || new Date(a.date || 0).getTime() - new Date(b.date || 0).getTime());
  const filteredAlerts = alerts.filter((alert) => {
    const categoryMatch = alertFilter === 'All alerts' || (alertFilter === 'Urgent' ? alert.severity === 'Critical' : alert.category === alertFilter);
    const searchMatch = !recordSearch || `${alert.title} ${alert.description} ${alert.category} ${alert.severity}`.toLowerCase().includes(recordSearch.toLowerCase());
    return categoryMatch && searchMatch;
  });
  const alertCenterView = (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      <style>{`
        @keyframes ownerAlertEnter { from { opacity: 0; transform: translateY(12px); } to { opacity: 1; transform: translateY(0); } }
        .owner-alert-enter { animation: ownerAlertEnter .42s cubic-bezier(.2,.75,.25,1) both; }
        .owner-alert-enter:nth-of-type(2) { animation-delay: 45ms; }
        .owner-alert-enter:nth-of-type(3) { animation-delay: 90ms; }
        .owner-alert-enter:nth-of-type(4) { animation-delay: 135ms; }
        .owner-alert-enter:nth-of-type(5) { animation-delay: 180ms; }
        @media (prefers-reduced-motion: reduce) { .owner-alert-enter { animation: none; } }
      `}</style>
      <section style={{ padding: '20px 22px', borderRadius: '17px', color: '#FFF', background: 'linear-gradient(120deg, #1E1B4B 0%, #3730A3 58%, #4F46E5 100%)', boxShadow: '0 12px 28px rgba(49,46,129,.16)', display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: '16px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '13px' }}><div style={{ width: '44px', height: '44px', borderRadius: '13px', background: 'rgba(255,255,255,.14)', display: 'grid', placeItems: 'center', color: '#FDE68A' }}><Bell size={22} /></div><div><div style={{ color: '#C7D2FE', fontSize: '10px', fontWeight: 900, letterSpacing: '.12em' }}>COMPANY OPERATIONS</div><h2 style={{ margin: '3px 0 0', fontSize: '20px', fontWeight: 900 }}>Business Alert Center</h2><div style={{ marginTop: '4px', color: '#E0E7FF', fontSize: '11px' }}>{tenant.name || 'Your company'} Ã‚Â· alerts from your company data only</div></div></div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '9px', flexWrap: 'wrap' }}><span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', padding: '7px 10px', border: '1px solid rgba(255,255,255,.2)', borderRadius: '99px', background: 'rgba(255,255,255,.1)', fontSize: '10.5px', fontWeight: 800 }}><span style={{ width: '7px', height: '7px', background: '#6EE7B7', borderRadius: '50%' }} />Database synced {lastSyncedAt ? lastSyncedAt.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }) : 'now'}</span><span style={{ padding: '8px 12px', borderRadius: '10px', background: alerts.length ? '#FDE68A' : '#A7F3D0', color: alerts.length ? '#92400E' : '#065F46', fontSize: '12px', fontWeight: 900 }}>{alerts.length ? `${alerts.length} needs attention` : 'All clear'}</span></div>
      </section>

      <section style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(155px, 1fr))', gap: '11px' }}>
        {[
          { label: 'Critical', count: alerts.filter((a) => a.severity === 'Critical').length, color: '#312E81', bg: '#FFF1F2', icon: <AlertTriangle size={17} /> },
          { label: 'High priority', count: alerts.filter((a) => a.severity === 'High').length, color: '#C2410C', bg: '#FFF7ED', icon: <FileWarning size={17} /> },
          { label: 'Sales follow-ups', count: alerts.filter((a) => a.category === 'Sales').length, color: '#1D4ED8', bg: '#EFF6FF', icon: <TrendingUp size={17} /> },
          { label: 'Finance', count: alerts.filter((a) => a.category === 'Finance').length, color: '#6D28D9', bg: '#F5F3FF', icon: <Download size={17} /> },
          { label: 'People & support', count: alerts.filter((a) => ['People', 'Support'].includes(a.category)).length, color: '#312E81', bg: '#F0FDFA', icon: <Users size={17} /> },
        ].map((item, index) => <article key={item.label} className="owner-alert-enter" style={{ animationDelay: `${index * 45}ms`, padding: '13px 14px', background: item.bg, border: `1px solid ${item.color}22`, borderLeft: `4px solid ${item.color}`, borderRadius: '13px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', boxShadow: '0 5px 15px rgba(15,23,42,.035)' }}><div><div style={{ color: '#64748B', fontSize: '10px', fontWeight: 900, textTransform: 'uppercase' }}>{item.label}</div><div style={{ marginTop: '4px', color: item.color, fontSize: '24px', lineHeight: 1, fontWeight: 900 }}>{item.count}</div></div><div style={{ color: item.color, opacity: .9 }}>{item.icon}</div></article>)}
      </section>

      <section style={{ background: '#FFF', border: '1px solid #E2E8F0', borderRadius: '16px', padding: '17px', boxShadow: '0 8px 24px rgba(30,41,59,.045)' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}><div><h3 style={{ margin: 0, color: '#1E1B4B', fontSize: '15px', fontWeight: 900 }}>Priority queue <span style={{ color: '#64748B', fontSize: '12px' }}>({filteredAlerts.length})</span></h3><p style={{ margin: '4px 0 0', color: '#64748B', fontSize: '11px' }}>Review important company items, sorted by urgency.</p></div><div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}><div style={{ display: 'flex', alignItems: 'center', gap: '7px', padding: '8px 10px', border: '1px solid #CBD5E1', borderRadius: '9px', background: '#F8FAFC' }}><Search size={14} color="#64748B" /><input aria-label="Search business alerts" value={recordSearch} onChange={(e) => setRecordSearch(e.target.value)} placeholder="Search alerts..." style={{ width: '150px', border: 0, outline: 0, background: 'transparent', fontSize: '12px' }} /></div><button type="button" onClick={() => exportCsv(filteredAlerts.map(({ id: _id, ...row }) => row), 'company-business-alerts.csv')} style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', padding: '8px 10px', borderRadius: '9px', border: '1px solid #C7D2FE', background: '#EEF2FF', color: '#3730A3', fontWeight: 800, fontSize: '11px', cursor: 'pointer' }}><Download size={13} />Export</button></div></div>
        <div style={{ display: 'flex', gap: '7px', flexWrap: 'wrap', margin: '14px 0' }}>{['All alerts', 'Urgent', 'Finance', 'Sales', 'People', 'Support'].map((filter) => <button key={filter} type="button" onClick={() => setAlertFilter(filter)} style={{ padding: '6px 10px', borderRadius: '99px', border: `1px solid ${alertFilter === filter ? '#4338CA' : '#E2E8F0'}`, background: alertFilter === filter ? '#4338CA' : '#FFF', color: alertFilter === filter ? '#FFF' : '#475569', fontSize: '10.5px', fontWeight: 800, cursor: 'pointer' }}>{filter}{filter === 'All alerts' ? ` Ã‚Â· ${alerts.length}` : ` Ã‚Â· ${filter === 'Urgent' ? alerts.filter((a) => a.severity === 'Critical').length : alerts.filter((a) => a.category === filter).length}`}</button>)}</div>
        {filteredAlerts.length ? <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '10px' }}>{filteredAlerts.map((alert, index) => {
          const tones: Record<string, { color: string; bg: string; border: string }> = { Critical: { color: '#312E81', bg: '#FFF1F2', border: '#FDA4AF' }, High: { color: '#C2410C', bg: '#FFF7ED', border: '#FDBA74' }, Medium: { color: '#1D4ED8', bg: '#EFF6FF', border: '#93C5FD' }, Low: { color: '#475569', bg: '#F8FAFC', border: '#CBD5E1' } };
          const tone = tones[alert.severity] || tones.Medium;
          const targetGroup = OWNER_NAV.find((group) => group.items.some((item) => item.id === alert.target));
          return <article key={alert.id} className="owner-alert-enter" style={{ animationDelay: `${Math.min(index, 6) * 35}ms`, background: 'linear-gradient(145deg, #FFFFFF 0%, #FBFCFF 100%)', border: `1px solid ${tone.border}`, borderLeft: `4px solid ${tone.color}`, borderRadius: '12px', padding: '13px 14px', boxShadow: '0 5px 15px rgba(15,23,42,.04)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}><span style={{ padding: '4px 8px', borderRadius: '99px', background: tone.bg, color: tone.color, fontSize: '9.5px', fontWeight: 900, textTransform: 'uppercase' }}>{alert.severity}</span><span style={{ color: '#64748B', fontSize: '10px', fontWeight: 800 }}>{alert.category}</span></div>
            <h4 style={{ margin: '10px 0 4px', color: '#1E293B', fontSize: '13px', fontWeight: 900 }}>{alert.title}</h4><p style={{ minHeight: '32px', margin: 0, color: '#64748B', fontSize: '11px', lineHeight: 1.5, overflowWrap: 'anywhere' }}>{alert.description}</p>
            <div style={{ marginTop: '10px', paddingTop: '9px', borderTop: '1px solid #F1F5F9', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}><span style={{ display: 'flex', alignItems: 'center', gap: '5px', color: '#64748B', fontSize: '10px' }}><Clock3 size={12} />{alert.date ? new Date(alert.date).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : 'Date unavailable'}</span>{targetGroup && <button type="button" onClick={() => { navigateOwner(targetGroup.id, alert.target); setRecordSearch(''); }} style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', padding: '6px 9px', border: 0, borderRadius: '8px', background: '#EEF2FF', color: '#3730A3', fontWeight: 800, fontSize: '10px', cursor: 'pointer' }}>{alert.action}<ChevronRight size={12} /></button>}</div>
          </article>;
        })}</div> : <div style={{ marginTop: '8px', padding: '28px 16px', borderRadius: '13px', border: '1px dashed #CBD5E1', background: alerts.length ? '#F8FAFC' : 'linear-gradient(120deg, #F0FDF4, #EFF6FF)', textAlign: 'center' }}><div style={{ width: '46px', height: '46px', margin: '0 auto 10px', display: 'grid', placeItems: 'center', borderRadius: '50%', background: alerts.length ? '#E2E8F0' : '#DCFCE7', color: alerts.length ? '#64748B' : '#312E81' }}>{alerts.length ? <Search size={22} /> : <CheckCircle2 size={23} />}</div><h4 style={{ margin: 0, color: '#1E293B', fontSize: '14px', fontWeight: 900 }}>{alerts.length ? 'No matching alerts' : 'Your company is all caught up'}</h4><p style={{ maxWidth: '470px', margin: '6px auto 0', color: '#64748B', fontSize: '11px', lineHeight: 1.6 }}>{alerts.length ? 'Try another category or clear the search to see more.' : 'We checked pending staff access, approvals, unassigned leads, overdue invoices and follow-ups, and urgent support tickets. New items will appear here after Sync.'}</p>{alerts.length > 0 && <button type="button" onClick={() => { setAlertFilter('All alerts'); setRecordSearch(''); }} style={{ marginTop: '12px', padding: '7px 11px', border: '1px solid #C7D2FE', borderRadius: '8px', background: '#FFF', color: '#3730A3', fontWeight: 800, fontSize: '11px', cursor: 'pointer' }}>Clear filters</button>}</div>}
        <div style={{ marginTop: '11px', color: '#64748B', fontSize: '10px' }}>Alert data is restricted to {tenant.name || 'this company'} and refreshed from the database when you Sync.</div>
      </section>
    </div>
  );
  const activeGroupObj = { label: 'Business Owner Panel' };
  const activeItemObj = { label: OWNER_PAGE_TITLES[activeItem] || 'Dashboard' };
  const profileCompletionFields = [companyForm.name, companyForm.legalStructure, companyForm.industry, companyForm.gstin, companyForm.pan, companyForm.registrationNumber, companyForm.officialEmail, companyForm.officialMobile, companyForm.address, companyForm.city, companyForm.state, companyForm.postalCode, companyForm.country, companyForm.website];
  const profileCompletionCount = profileCompletionFields.filter((value) => String(value || '').trim()).length;
  const profileCompletion = Math.round(profileCompletionCount / profileCompletionFields.length * 100);
  const profileDirty = Boolean(tenant._id) && JSON.stringify(companyForm) !== JSON.stringify({ name: tenant.name || '', legalStructure: tenant.legalStructure || '', industry: tenant.industry || '', gstin: tenant.gstin || '', pan: tenant.pan || '', registrationNumber: tenant.registrationNumber || '', address: tenant.address || '', city: tenant.city || '', state: tenant.state || '', postalCode: tenant.postalCode || '', country: tenant.country || 'India', officialEmail: tenant.officialEmail || '', officialMobile: tenant.officialMobile || '', website: tenant.website || '', currency: tenant.settings?.currency || 'INR', timezone: tenant.settings?.timezone || 'Asia/Kolkata' });
  const updateCompanyField = (field: keyof typeof companyForm, value: string) => setCompanyForm((current) => ({ ...current, [field]: value }));

  return (
    <div className="owner-dashboard" style={{ height: '100vh', overflow: 'hidden', display: 'flex', background: 'linear-gradient(135deg, #F8FAFC 0%, #EEF2FF 50%, #FDF8EE 100%)', color: '#0F172A', fontFamily: 'Inter, system-ui, sans-serif' }}>
      <style>{`
        @keyframes ownerFadeUp { from { opacity: 0; transform: translateY(12px); } to { opacity: 1; transform: translateY(0); } }
        @keyframes ownerPulse { 50% { box-shadow: 0 12px 30px rgba(67,56,202,.14); } }
        @keyframes ownerSpin { to { transform: rotate(360deg); } }
        @keyframes ownerSyncProgress { from { transform: translateX(-100%); } to { transform: translateX(250%); } }
        @keyframes ownerDonutReveal { from { opacity: .3; transform: scale(.8) rotate(-35deg); } to { opacity: 1; transform: scale(1) rotate(0); } }
        .owner-sync-spin { animation: ownerSpin .8s linear infinite; }
        .owner-refresh-progress { position: relative; height: 3px; overflow: hidden; border-radius: 99px; background: #E0E7FF; }
        .owner-refresh-progress::after { content: ''; position: absolute; inset: 0 auto 0 0; width: 38%; border-radius: inherit; background: linear-gradient(90deg,#4F46E5,#06B6D4,#312E81); animation: ownerSyncProgress 1.25s ease-in-out infinite; }
        .owner-dashboard main > * { animation: ownerFadeUp .38s cubic-bezier(.2,.75,.25,1) both; }
        .owner-dashboard main > *:nth-child(2) { animation-delay: 45ms; }
        .owner-dashboard main > *:nth-child(3) { animation-delay: 90ms; }
        .owner-dashboard main > *:nth-child(4) { animation-delay: 135ms; }
        .owner-main { background: radial-gradient(ellipse at 84% 2%,rgba(224,231,255,.55),transparent 32%), linear-gradient(180deg,#F8FAFF 0%,#F6F7FC 58%,#FCFAF5 100%); }
        .owner-dashboard main > section, .owner-dashboard main > form { border-radius: 16px !important; box-shadow: 0 8px 24px rgba(30,41,59,.045); }
        .owner-dashboard input:not([type="checkbox"]), .owner-dashboard select, .owner-dashboard textarea { transition: border-color .18s ease, box-shadow .18s ease, background .18s ease; }
        .owner-dashboard input:focus, .owner-dashboard select:focus, .owner-dashboard textarea:focus { border-color: #818CF8 !important; box-shadow: 0 0 0 3px rgba(99,102,241,.14); outline: none; }
        .owner-dashboard tbody tr { transition: background .16s ease, box-shadow .16s ease; }
        .owner-dashboard tbody tr:hover { background: #F5F7FF !important; box-shadow: inset 3px 0 #6366F1; }
        .owner-dashboard th { position: sticky; top: 0; z-index: 1; }
        .owner-dashboard button { transition: transform .18s ease, box-shadow .18s ease, filter .18s ease; }
        .owner-dashboard button:hover:not(:disabled) { filter: brightness(1.035); transform: translateY(-1px); }
        .owner-dashboard article, .owner-dashboard main section { transition: box-shadow .2s ease, transform .2s ease; }
        .owner-dashboard .owner-chart { position: relative; overflow: hidden; }
        .owner-dashboard .owner-chart::after { content: ''; position: absolute; width: 140px; height: 140px; border-radius: 50%; right: -75px; top: -75px; background: currentColor; opacity: .035; pointer-events: none; }
        .owner-dashboard .owner-chart:hover { transform: translateY(-2px); box-shadow: 0 14px 30px rgba(49,46,129,.11) !important; }
        .owner-dashboard .owner-empty { min-height: 150px; display: flex; flex-direction: column; justify-content: center; align-items: center; text-align: center; border: 1px dashed #CBD5E1; border-radius: 13px; background: linear-gradient(145deg,rgba(255,255,255,.86),rgba(248,250,252,.9)); padding: 16px; box-sizing: border-box; }
        .owner-dashboard .owner-empty-icon { width: 42px; height: 42px; border-radius: 13px; display: grid; place-items: center; margin-bottom: 9px; box-shadow: 0 5px 14px rgba(49,46,129,.08); }
        .owner-dashboard .owner-empty button { margin-top: 10px; padding: 7px 11px; border: 1px solid #C7D2FE; border-radius: 8px; color: #3730A3; background: #FFF; font-size: 11px; font-weight: 800; cursor: pointer; }
        .owner-dashboard .owner-kpi:hover { animation: ownerPulse .8s ease; }
        .owner-dashboard { font-size: 14px; -webkit-font-smoothing: antialiased; text-rendering: optimizeLegibility; }
        .owner-sidebar nav button { font-size: 13px !important; }
        .owner-sidebar input { font-size: 13px !important; }
        .owner-admin-console { font-size: 15px; }
        .owner-company-profile-layout { display: grid; grid-template-columns: minmax(0,1fr) 280px; gap: 18px; align-items: start; }
        .owner-company-profile-layout > form > section { position: relative; overflow: hidden; transition: transform .22s ease, box-shadow .22s ease, border-color .22s ease; }
        .owner-company-profile-layout > form > section:hover { transform: translateY(-2px); box-shadow: 0 16px 34px rgba(30,41,59,.09) !important; }
        .owner-company-profile-layout > aside > div:not(:first-child):not(:last-child) { transition: transform .18s ease, box-shadow .18s ease; }
        .owner-company-profile-layout > aside > div:not(:first-child):not(:last-child):hover { transform: translateX(-3px); box-shadow: 0 8px 18px rgba(30,41,59,.08); }
        .owner-admin-console h2 { font-size: 25px !important; line-height: 1.25; }
        .owner-admin-console h3 { font-size: 20px !important; line-height: 1.3; }
        .owner-admin-console p { font-size: 14px !important; line-height: 1.55; }
        .owner-admin-console th { font-size: 12px !important; }
        .owner-admin-console tbody td { font-size: 14px !important; line-height: 1.5; }
        .owner-admin-console tbody td span { font-size: 12px !important; }
        .owner-admin-console tbody td strong { font-size: 14px !important; }
        .owner-admin-console button { font-size: 13px !important; }
        .owner-admin-console input, .owner-admin-console select { font-size: 14px !important; }
        .owner-admin-console .owner-kpi span { font-size: 12px !important; }
        .owner-admin-console .owner-kpi div:first-child { font-size: 11px !important; }
        .owner-admin-console .owner-kpi div:last-child { font-size: 13px !important; }
        .owner-admin-summary { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 12px; }
        .owner-admin-summary-card { min-width: 0; padding: 15px 17px; border: 1px solid #E2E8F0; border-top: 3px solid #4F46E5; border-radius: 12px; background: linear-gradient(145deg,#FFF,#F7F7FF); box-shadow: 0 5px 16px rgba(30,41,59,.045); transition: transform .18s ease, box-shadow .18s ease; }
        .owner-admin-summary-card:hover { transform: translateY(-2px); box-shadow: 0 9px 20px rgba(49,46,129,.09); }
        .owner-admin-summary-card.tone-active { border-top-color: #0F9F78; background: linear-gradient(145deg,#FFF,#F8FAFC); }
        .owner-admin-summary-card.tone-inactive { border-top-color: #64748B; background: linear-gradient(145deg,#FFF,#F6F8FB); }
        .owner-admin-summary-card.tone-pending { border-top-color: #D99A22; background: linear-gradient(145deg,#FFF,#F8FAFC); }
        .owner-admin-summary-card span { display: block; color: #64748B; font-size: 12px; font-weight: 750; }
        .owner-admin-summary-card strong { display: block; margin-top: 5px; color: #312E81; font-size: 25px; line-height: 1.1; font-weight: 850; }
        .owner-admin-summary-card.tone-active strong { color: #312E81; }
        .owner-admin-summary-card.tone-inactive strong { color: #475569; }
        .owner-admin-summary-card.tone-pending strong { color: #A66B08; }
        .owner-admin-console tbody td:last-child > div > button { border: 1px solid #DCE4F3 !important; border-radius: 7px !important; color: #3730A3 !important; background: #F8FAFC !important; }
        .owner-admin-console tbody td:last-child > div > button:hover:not(:disabled) { background: #EEF2FF !important; border-color: #C7D2FE !important; }
        @media (max-width: 900px) { .owner-admin-summary { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
        @media (max-width: 520px) { .owner-admin-summary-card { padding: 12px; } .owner-admin-summary-card span { font-size: 11px; } .owner-admin-summary-card strong { font-size: 22px; } }
        .owner-data-console { font-size: 15px; }
        .owner-data-console > div[style*="overflow-x: auto"] { border-color: #D5DDF0 !important; border-radius: 13px !important; box-shadow: 0 8px 22px rgba(30,41,59,.055) !important; }
        .owner-data-console table { font-size: 14px !important; }
        .owner-data-console th { padding: 14px 15px !important; color: #3730A3 !important; background: linear-gradient(90deg,#EDE9FE,#EFF6FF) !important; font-size: 11px !important; }
        .owner-data-console tbody td { padding: 14px 15px !important; color: #26324B !important; font-size: 14px !important; line-height: 1.55; }
        .owner-data-console tbody tr:nth-child(even) { background: #F8FAFF !important; }
        .owner-employee-table-wrap { width: 100%; max-width: 100%; min-width: 0; overflow: hidden; border: 1px solid #DCE4F3; border-radius: 13px; background: #FFF; box-shadow: 0 8px 22px rgba(30,41,59,.055); }
        .owner-employee-table { width: 100%; max-width: 100%; min-width: 0; table-layout: fixed; border-collapse: collapse; font-size: 13px; }
        .owner-employee-table th { padding: 13px 11px; color: #3730A3; background: linear-gradient(90deg,#EDE9FE,#EFF6FF); font-size: 10px; font-weight: 900; text-align: left; text-transform: uppercase; letter-spacing: .04em; }
        .owner-employee-table th:nth-child(1) { width: 14%; } .owner-employee-table th:nth-child(2) { width: 17%; } .owner-employee-table th:nth-child(3) { width: 20%; } .owner-employee-table th:nth-child(4) { width: 11%; } .owner-employee-table th:nth-child(5) { width: 22%; } .owner-employee-table th:nth-child(6) { width: 16%; }
        .owner-employee-table td { padding: 13px 11px; color: #26324B; vertical-align: top; overflow-wrap: anywhere; border-top: 1px solid #E7EAF3; line-height: 1.45; }
        .owner-employee-table tbody tr:nth-child(even) { background: #F8FAFF; }
        .owner-employee-table tbody tr:hover { background: #F1F3FF; }
        .owner-employee-table td strong { display: block; color: #1E1B4B; font-size: 12px; font-weight: 850; overflow-wrap: anywhere; }
        .owner-employee-table .employee-primary-text { font-size: 14px; }
        .owner-employee-table .employee-secondary-text { display: block; margin-top: 4px; color: #64748B; font-size: 11px; font-weight: 600; overflow-wrap: anywhere; }
        .owner-employee-table .employee-permissions { color: #51458E; }
        .employee-status-pill { display: inline-flex; padding: 5px 8px; border-radius: 99px; font-size: 10px; font-weight: 900; }
        .employee-status-pill.is-approved { color: #312E81; background: #D1FAE5; } .employee-status-pill.is-paused { color: #312E81; background: #FFE4E6; } .employee-status-pill.is-pending { color: #312E81; background: #FEF3C7; }
        .employee-action-button { padding: 6px 8px; border: 1px solid; border-radius: 7px; font-size: 10px; font-weight: 900; cursor: pointer; }
        .employee-action-button.view { color: #3730A3; border-color: #C7D2FE; background: #EEF2FF; } .employee-action-button.edit { color: #075985; border-color: #BAE6FD; background: #F0F9FF; } .employee-action-button.delete { color: #312E81; border-color: #FDA4AF; background: #FFF1F2; } .employee-action-button.access { color: #92400E; border-color: #FDE68A; background: #FFFBEB; }
        .owner-sales-actions { display: grid; grid-template-columns: repeat(2,minmax(104px,max-content)); justify-content: start; gap: 6px; }
        .owner-sales-actions .employee-action-button { min-height: 36px; padding: 8px 11px; border-radius: 9px; font-size: 11px; line-height: 1.15; white-space: nowrap; transition: background .16s ease,border-color .16s ease,transform .16s ease,box-shadow .16s ease; }
        .owner-sales-actions .employee-action-button:hover:not(:disabled) { transform: translateY(-1px); box-shadow: 0 3px 8px rgba(30,41,59,.09); }
        .owner-sales-actions .employee-action-button:focus-visible { outline: 3px solid #A5B4FC; outline-offset: 2px; }
        .owner-sales-actions .employee-action-button:disabled { opacity: .55; cursor: not-allowed; }
        .employee-empty-cell { padding: 30px !important; color: #64748B !important; text-align: center; }
        .owner-sales-table-wrap { width: 100%; max-width: 100%; min-width: 0; overflow: hidden; border: 1px solid #DCE4F3; border-radius: 14px; background: #FFF; box-shadow: 0 8px 22px rgba(30,41,59,.055); }
        .owner-sales-table { width: 100%; max-width: 100%; table-layout: fixed; border-collapse: collapse; font-size: 13px; }
        .owner-sales-table th { padding: 13px 12px; color: #3730A3; background: linear-gradient(90deg,#EDE9FE,#EFF6FF); font-size: 10px; font-weight: 900; text-align: left; text-transform: uppercase; letter-spacing: .045em; }
        .owner-sales-table th:nth-child(1) { width: 18%; } .owner-sales-table th:nth-child(2) { width: 17%; } .owner-sales-table th:nth-child(3) { width: 15%; } .owner-sales-table th:nth-child(4) { width: 14%; } .owner-sales-table th:nth-child(5) { width: 17%; } .owner-sales-table th:nth-child(6) { width: 19%; }
        .owner-sales-table td { padding: 13px 12px; color: #26324B; vertical-align: top; overflow-wrap: anywhere; border-top: 1px solid #E7EAF3; line-height: 1.45; }
        .owner-sales-table tbody tr:nth-child(even) { background: #F8FAFF; } .owner-sales-table tbody tr:hover { background: #F1F3FF; }
        .owner-sales-table tbody tr:not(.owner-sales-detail-row) { cursor: pointer; }
        .owner-sales-table td strong { display: block; color: #1E1B4B; font-size: 13px; font-weight: 850; overflow-wrap: anywhere; }
        .owner-sales-table td small { display: block; margin-top: 4px; color: #64748B; font-size: 11px; font-weight: 600; overflow-wrap: anywhere; }
        .owner-sales-kind { display: inline-flex; margin-bottom: 6px; padding: 4px 8px; border-radius: 99px; font-size: 10px; font-weight: 900; text-transform: uppercase; } .owner-sales-kind.lead { color: #312E81; background: #FEF3C7; } .owner-sales-kind.deal { color: #1D4ED8; background: #DBEAFE; }
        .owner-sales-stage { display: inline-flex; padding: 5px 8px; border: 1px solid #C7D2FE; border-radius: 99px; color: #3730A3; background: #EEF2FF; font-size: 11px; font-weight: 850; }
        .owner-sales-table .owner-sales-value { color: #312E81; font-size: 14px; } .owner-sales-actions { gap: 6px; }
        .owner-sales-filter-toggle { display: inline-flex; align-items: center; min-height: 36px; padding: 8px 12px; border: 1px solid #C7D2FE; border-radius: 9px; color: #3730A3; background: #EEF2FF; font-size: 12px; font-weight: 850; cursor: pointer; }
        .owner-sales-filter-toggle:hover { background: #E0E7FF; }
        .owner-sales-employee-name { display: grid; gap: 3px; padding: 0; border: 0; color: inherit; background: transparent; text-align: left; cursor: pointer; }
        .owner-sales-employee-name:hover strong { color: #4F46E5; text-decoration: underline; text-underline-offset: 3px; }
        .owner-sales-detail-row > td { padding: 0 !important; background: #F8FAFF; }
        .owner-sales-detail-panel { display: grid; grid-template-columns: minmax(0,1.15fr) minmax(280px,.85fr); align-items: start; gap: 5px 8px; padding: 7px 12px; border-top: 1px solid #DCE4F3; background: #F8FAFF; }
        .owner-sales-detail-heading { display: flex; align-items: flex-start; justify-content: space-between; gap: 12px; }
        .owner-sales-detail-heading, .owner-sales-detail-meta, .owner-sales-detail-kpis, .owner-sales-manager-assign { grid-column: 1 / -1; }
        .owner-sales-detail-heading > div > span { color: #5B55C7; font-size: 10px; font-weight: 900; letter-spacing: .08em; }
        .owner-sales-detail-heading h3 { margin: 2px 0 1px; color: #1E1B4B; font-size: 16px; }
        .owner-sales-detail-heading p { margin: 0; color: #64748B; font-size: 12px; }
        .owner-sales-detail-heading > button { width: 28px; height: 28px; flex: 0 0 28px; border: 1px solid #DCE4F3; border-radius: 8px; color: #475569; background: #FFF; font-size: 18px; line-height: 1; cursor: pointer; }
        .owner-sales-detail-meta { display: grid; grid-template-columns: repeat(5,minmax(0,1fr)); gap: 0 10px; margin-top: 0; padding: 1px 10px; border: 1px solid #E3E8F4; border-radius: 9px; background: #FFF; }
        .owner-sales-detail-meta > div { min-width: 0; padding: 4px 3px; border-bottom: 1px solid #EEF2F7; }
        .owner-sales-detail-meta > div:nth-last-child(-n+5) { border-bottom: 0; }
        .owner-sales-detail-kpis > div { min-width: 0; padding: 3px 8px; border: 0; border-left: 1px solid #E3E8F4; border-radius: 0; background: transparent; }
        .owner-sales-detail-meta small, .owner-sales-detail-kpis small { display: block; margin-bottom: 2px; color: #74829A; font-size: 9px; font-weight: 800; }
        .owner-sales-detail-meta strong { display: block; color: #25304A; font-size: 12px; overflow-wrap: anywhere; }
        .owner-sales-detail-kpis { display: grid; grid-template-columns: repeat(5,minmax(0,1fr)); gap: 0; margin-top: 0; padding: 1px 5px; border: 1px solid #E3E8F4; border-radius: 8px; background: #FFF; }
        .owner-sales-detail-kpis > div:first-child { border-left: 0; }
        .owner-sales-detail-kpis strong { color: #3730A3; font-size: 15px; }
        .owner-sales-detail-tasks { margin-top: 0; padding: 6px 9px; border: 1px solid #E3E8F4; border-radius: 8px; background: #FFF; }
        .owner-sales-detail-tasks h4 { display: flex; align-items: center; gap: 8px; margin: 0 0 3px; color: #25304A; font-size: 12px; }
        .owner-sales-detail-tasks h4 span { padding: 2px 7px; border-radius: 20px; color: #3730A3; background: #EEF2FF; font-size: 11px; }
        .owner-sales-detail-tasks > div { display: flex; justify-content: space-between; gap: 12px; padding: 8px 0; border-top: 1px solid #EEF2F7; font-size: 12px; }
        .owner-sales-detail-tasks > div strong { color: #25304A; }
        .owner-sales-detail-tasks > div span, .owner-sales-detail-tasks > p { margin: 0; color: #64748B; }
        .owner-sales-detail-leads { margin-top: 0; overflow: hidden; border: 1px solid #E3E8F4; border-radius: 10px; background: #FFF; }
        .owner-sales-detail-leads h4 { display: flex; align-items: center; gap: 8px; margin: 0; padding: 6px 9px; color: #25304A; font-size: 12px; }
        .owner-sales-detail-leads h4 span { padding: 2px 7px; border-radius: 20px; color: #3730A3; background: #EEF2FF; font-size: 11px; }
        .owner-sales-detail-leads table { width: 100%; border-collapse: collapse; font-size: 12px; }
        .owner-sales-detail-leads th, .owner-sales-detail-leads td { padding: 4px 9px; border-top: 1px solid #EEF2F7; text-align: left; }
        .owner-sales-detail-leads th { color: #64748B; background: #F8FAFC; font-size: 10px; text-transform: uppercase; }
        .owner-sales-manager-assign { display: flex; align-items: end; gap: 8px; flex-wrap: wrap; margin-top: 12px; padding: 12px; border: 1px solid #C7D2FE; border-radius: 10px; background: #F5F7FF; }
        .owner-sales-manager-assign label { display: grid; gap: 5px; min-width: min(260px,100%); color: #475569; font-size: 11px; font-weight: 800; }
        .owner-sales-manager-assign select { min-height: 36px; padding: 7px 10px; border: 1px solid #CBD5E1; border-radius: 8px; color: #25304A; background: #FFF; }
        .owner-sales-manager-assign button { min-height: 36px; padding: 8px 13px; border: 0; border-radius: 8px; color: #FFF; background: #3730A3; font-size: 12px; font-weight: 850; cursor: pointer; }
        .owner-sales-manager-assign button:disabled { opacity: .55; cursor: not-allowed; }
        @media (max-width: 1100px) {
          .owner-sales-table-wrap { border: 0; background: transparent; box-shadow: none; }
          .owner-sales-table, .owner-sales-table tbody { display: block; width: 100%; }
          .owner-sales-table thead { display: none; }
          .owner-sales-table tbody tr { display: grid; grid-template-columns: repeat(2,minmax(0,1fr)); margin-bottom: 12px; overflow: hidden; border: 1px solid #DCE4F3; border-radius: 14px; background: #FFF !important; box-shadow: 0 7px 19px rgba(30,41,59,.06); }
          .owner-sales-table tbody td { display: block; min-width: 0; padding: 12px !important; border-top: 0; border-bottom: 1px solid #EEF2F7; }
          .owner-sales-table tbody td::before { content: attr(data-label); display: block; margin-bottom: 6px; color: #64748B; font-size: 9px; font-weight: 900; text-transform: uppercase; letter-spacing: .04em; }
          .owner-sales-table tbody td:last-child { grid-column: 1 / -1; border-bottom: 0; background: #F8FAFF; }
          .owner-sales-table tbody tr.owner-sales-detail-row { display: block; margin: -12px 0 12px; overflow: visible; border: 1px solid #DCE4F3; border-top: 0; border-radius: 0 0 14px 14px; box-shadow: 0 7px 19px rgba(30,41,59,.06); }
          .owner-sales-actions { grid-template-columns: repeat(2,minmax(110px,1fr)); }
          .owner-sales-table tbody tr.owner-sales-detail-row td { display: block; padding: 0 !important; border: 0; }
          .owner-sales-detail-panel { grid-template-columns: minmax(0,1fr); padding: 14px; }
          .owner-sales-detail-heading, .owner-sales-detail-meta, .owner-sales-detail-kpis, .owner-sales-manager-assign { grid-column: auto; }
          .owner-sales-detail-meta { grid-template-columns: repeat(2,minmax(0,1fr)); }
          .owner-sales-detail-meta > div:nth-last-child(-n+3) { border-bottom: 1px solid #EEF2F7; }
          .owner-sales-detail-meta > div:nth-last-child(-n+2) { border-bottom: 0; }
          .owner-sales-detail-kpis { grid-template-columns: repeat(3,minmax(0,1fr)); }
          .owner-sales-detail-tasks > div { flex-direction: column; gap: 3px; }
          .owner-sales-detail-leads { overflow-x: auto; }
          .owner-sales-detail-leads table { min-width: 560px; }
        }
        @media (max-width: 1150px) {
          .owner-employee-table-wrap { border: 0; background: transparent; box-shadow: none; }
          .owner-employee-table, .owner-employee-table tbody { display: block; width: 100%; }
          .owner-employee-table thead { display: none; }
          .owner-employee-table tbody tr { display: grid; grid-template-columns: repeat(2,minmax(0,1fr)); margin-bottom: 12px; overflow: hidden; border: 1px solid #DCE4F3; border-radius: 13px; background: #FFF !important; box-shadow: 0 6px 17px rgba(30,41,59,.06); }
          .owner-employee-table tbody td { display: block; min-width: 0; padding: 11px !important; border-top: 0; border-bottom: 1px solid #EEF2F7; }
          .owner-employee-table tbody td::before { content: attr(data-label); display: block; margin-bottom: 5px; color: #64748B; font-size: 9px; font-weight: 900; text-transform: uppercase; letter-spacing: .04em; }
          .owner-employee-table tbody td:last-child { grid-column: 1 / -1; border-bottom: 0; background: #F8FAFF; }
          .owner-employee-table tbody td:last-child::before { margin-bottom: 8px; }
          .employee-action-button { padding: 8px 9px; }
        }
        .owner-record-card { animation: ownerFadeUp .35s ease both; transition: transform .2s ease, box-shadow .2s ease; }
        .owner-record-card:hover { transform: translateY(-3px); box-shadow: 0 14px 28px rgba(49,46,129,.12) !important; }
        .owner-overview-pair, .owner-overview-lower { display: grid; grid-template-columns: minmax(0,1fr) minmax(0,1.2fr); gap: 15px; }
        .owner-overview-lower { grid-template-columns: minmax(0,1fr) minmax(0,1fr); }
        .owner-overview-recent { grid-template-columns: minmax(0,1.45fr) minmax(280px,.85fr); }
        .owner-project-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; }
        .owner-business-overview { gap: 16px !important; }
        .owner-business-overview > .owner-overview-pair:not(.owner-overview-recent) { grid-template-columns: minmax(0, .92fr) minmax(0, 1.08fr); gap: 16px; }
        .owner-business-overview > .owner-overview-pair:not(.owner-overview-recent) > article,
        .owner-business-overview > .owner-overview-lower > article { min-width: 0; padding: 20px !important; border: 1px solid #DCE4F0 !important; border-top: 3px solid #46588A !important; border-radius: 16px !important; background: #FFF !important; box-shadow: 0 7px 20px rgba(31,42,82,.045); }
        .owner-business-overview > .owner-overview-pair:not(.owner-overview-recent) > article:first-child { border-top-color: #4F46A5 !important; }
        .owner-business-overview > .owner-overview-pair:not(.owner-overview-recent) > article:last-child { border-top-color: #16866D !important; }
        .owner-business-overview > .owner-overview-lower > article:first-child { border-top-color: #16866D !important; }
        .owner-business-overview > .owner-overview-lower > article:last-child { border-top-color: #46588A !important; }
        .owner-business-overview > .owner-overview-pair:not(.owner-overview-recent) h3,
        .owner-business-overview > .owner-overview-lower h3 { color: #202B49 !important; font-size: 16px !important; letter-spacing: -.01em; }
        .owner-business-overview > .owner-overview-pair:not(.owner-overview-recent) p,
        .owner-business-overview > .owner-overview-lower article > div:first-child p { color: #6B7891 !important; line-height: 1.5; }
        .owner-business-overview > .owner-overview-pair:not(.owner-overview-recent) > article:first-child > div:nth-child(2) { grid-template-columns: minmax(110px, 136px) minmax(0,1fr) !important; gap: 18px !important; }
        .owner-business-overview > .owner-overview-pair:not(.owner-overview-recent) > article:first-child > div:nth-child(2) > div:first-child { width: 132px !important; height: 132px !important; box-shadow: 0 8px 20px rgba(49,71,123,.12); }
        .owner-business-overview > .owner-overview-pair:not(.owner-overview-recent) > article:first-child > div:nth-child(2) > div:first-child > div { width: 86px !important; height: 86px !important; }
        .owner-business-overview > .owner-overview-pair:not(.owner-overview-recent) > article:last-child svg { display: block; height: clamp(170px, 18vw, 210px) !important; }
        .owner-business-overview > .owner-overview-pair:not(.owner-overview-recent) > article:last-child svg line { stroke: #E6EAF2; }
        .owner-business-overview > .owner-overview-pair:not(.owner-overview-recent) > article:last-child svg polyline { filter: drop-shadow(0 3px 4px rgba(79,70,165,.16)); }
        .owner-business-overview > .owner-overview-lower { grid-template-columns: repeat(2,minmax(0,1fr)); gap: 16px; }
        .owner-business-overview > .owner-overview-lower article > div:nth-child(2) > div { min-width: 0; }
        .owner-business-overview > .owner-overview-lower article > div:nth-child(2) > div > div:first-child { overflow-wrap: anywhere; }
        @media (max-width: 900px) {
          .owner-business-overview > .owner-overview-pair:not(.owner-overview-recent),
          .owner-business-overview > .owner-overview-lower { grid-template-columns: minmax(0,1fr) !important; }
          .owner-business-overview > .owner-overview-pair:not(.owner-overview-recent) > article:last-child svg { height: 190px !important; }
        }
        @media (max-width: 600px) {
          .owner-business-overview > .owner-overview-pair:not(.owner-overview-recent) > article,
          .owner-business-overview > .owner-overview-lower > article { padding: 15px !important; border-radius: 14px !important; }
          .owner-business-overview > .owner-overview-pair:not(.owner-overview-recent) > article:first-child > div:nth-child(2) { grid-template-columns: minmax(0,1fr) !important; justify-items: center; gap: 14px !important; }
          .owner-business-overview > .owner-overview-pair:not(.owner-overview-recent) > article:first-child > div:nth-child(2) > div:last-child { width: 100%; }
          .owner-business-overview > .owner-overview-pair:not(.owner-overview-recent) > article:last-child svg { height: 165px !important; }
          .owner-business-overview > .owner-overview-lower .owner-project-grid { grid-template-columns: minmax(0,1fr); gap: 13px; }
        }
        @media (max-width: 900px) { .owner-overview-pair, .owner-overview-lower, .owner-overview-recent { grid-template-columns: minmax(0,1fr) !important; } }
        @media (max-width: 600px) { .owner-project-grid { grid-template-columns: minmax(0,1fr); } }
        @media (max-width: 1100px) { .owner-company-profile-layout { grid-template-columns: minmax(0,1fr); } .owner-company-profile-layout > aside { position: static !important; grid-row: 1; } }
        .owner-dashboard .owner-report-kpis { grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)) !important; }
        .owner-dashboard .owner-report-chart-grid { grid-template-columns: repeat(2, minmax(0, 1fr)) !important; }
        .owner-reports-page { display: grid; gap: 16px; min-width: 0; }
        .owner-reports-heading { display: flex; justify-content: space-between; align-items: center; gap: 18px; flex-wrap: wrap; padding: 19px 21px; border: 1px solid #DCE4F3; border-radius: 17px; background: linear-gradient(120deg,#FFFFFF 0%,#F7F8FF 65%,#F2FBF9 100%); box-shadow: 0 8px 22px rgba(30,41,59,.045); }
        .owner-reports-heading-copy { min-width: 220px; flex: 1; }
        .owner-reports-heading-copy > span { color: #635BDB; font-size: 9px; font-weight: 900; letter-spacing: .12em; }
        .owner-reports-heading-copy h2 { margin: 5px 0 4px; color: #202641; font-size: 21px; line-height: 1.2; letter-spacing: -.025em; }
        .owner-reports-heading-copy p { margin: 0; color: #68758E; font-size: 12px; line-height: 1.5; }
        .owner-reports-controls { display: flex; align-items: end; gap: 8px; flex-wrap: wrap; }
        .owner-reports-controls label { display: grid; gap: 5px; color: #68758E; font-size: 9px; font-weight: 800; }
        .owner-reports-controls select,.owner-reports-controls input { height: 38px; min-width: 142px; padding: 0 11px; border: 1px solid #D7DEEB; border-radius: 10px; color: #26324B; background: #FFF; font: inherit; font-size: 11px; }
        .owner-reports-controls input { min-width: 132px; }
        .owner-reports-sync { display: inline-flex; align-items: center; gap: 7px; height: 38px; padding: 0 11px; border: 1px solid #BCE8D8; border-radius: 10px; color: #08785D; background: #F0FBF6; font-size: 10px; font-weight: 800; white-space: nowrap; }
        .owner-reports-sync i { width: 7px; height: 7px; border-radius: 50%; background: #12A47A; box-shadow: 0 0 0 3px #D4F3E5; }
        .owner-reports-page .owner-report-kpis .owner-kpi { min-width: 0; padding: 15px 16px !important; border-radius: 15px !important; background: #FFF !important; box-shadow: 0 6px 18px rgba(31,42,82,.045) !important; transition: transform .18s ease, box-shadow .18s ease; }
        .owner-reports-page .owner-report-kpis .owner-kpi:hover { transform: translateY(-2px); box-shadow: 0 11px 24px rgba(31,42,82,.085) !important; }
        .owner-reports-page .owner-report-kpis .owner-kpi > div:first-child { letter-spacing: .065em !important; }
        .owner-reports-page .owner-report-kpis .owner-kpi { border: 1px solid #E1E7F0 !important; border-top: 3px solid #35477B !important; }
        .owner-reports-page .owner-report-kpis .owner-kpi > div:first-child { color: #60708C !important; }
        .owner-reports-page .owner-report-kpis .owner-kpi > div:nth-child(2) { color: #27365F !important; }
        .owner-reports-page .owner-report-kpis .owner-kpi > div:nth-child(3) { color: #64748B !important; }
        .owner-reports-page .owner-report-kpis .owner-kpi:nth-child(3) > div:nth-child(2), .owner-reports-page .owner-report-kpis .owner-kpi:nth-child(5) > div:nth-child(2), .owner-reports-page .owner-report-kpis .owner-kpi:nth-child(8) > div:nth-child(2) { color: #08785D !important; }
        .owner-reports-page .owner-report-kpis .owner-kpi:nth-child(4) > div:nth-child(2) { color: #B42336 !important; }
        .owner-reports-page .owner-report-chart-grid { align-items: stretch; }
        .owner-reports-page .owner-chart { min-width: 0; border: 1px solid #E1E7F0 !important; border-top: 3px solid #35477B !important; border-radius: 16px !important; background: #FFF !important; box-shadow: 0 7px 20px rgba(31,42,82,.045) !important; }
        .owner-reports-page .owner-chart h3 { color: #202B49 !important; }
        .owner-reports-page .owner-chart .owner-report-empty { border-color: #DFE5EF !important; background: #F8FAFD !important; }
        .owner-reports-page .owner-chart .owner-report-empty strong { color: #34415F !important; }
        .owner-reports-page .owner-chart .owner-report-empty::before { background: #7080A2; box-shadow: 0 0 0 5px rgba(112,128,162,.1); animation: none; }
        .owner-reports-page .owner-chart > div[aria-label="Monthly revenue chart data"] > div { border-color: #E2E7F0 !important; }
        .owner-reports-page .owner-chart > div[aria-label="Monthly revenue chart data"] > div > div:not(:first-child) { color: #35477B !important; }
        .owner-reports-page .owner-chart > div[aria-label="Monthly revenue chart data"] > div > div:last-child { color: #08785D !important; }
        .owner-reports-page .owner-chart .owner-report-pipeline-total { background: #EEF2F8 !important; color: #35477B !important; }
        .owner-reports-page .owner-report-more { box-shadow: 0 7px 20px rgba(31,42,82,.04); }
        .owner-reports-page .owner-report-more > summary { list-style: none; }
        .owner-reports-page .owner-report-more > summary::-webkit-details-marker { display: none; }
        .owner-reports-page .owner-report-more > summary::after { content: '+'; float: right; color: #5146B5; font-size: 18px; line-height: 14px; }
        .owner-reports-page .owner-report-more[open] > summary::after { content: '−'; }
        .owner-dashboard .owner-report-empty { position: relative; overflow: hidden; animation: reportEmptyIn .45s ease-out both; }
        .owner-dashboard .owner-report-empty::before { content: ''; width: 8px; height: 8px; margin-bottom: 7px; border-radius: 50%; background: linear-gradient(135deg,#6366F1,#A78BFA); box-shadow: 0 0 0 5px rgba(99,102,241,.09); animation: reportEmptyPulse 1.8s ease-in-out infinite; }
        @keyframes reportEmptyIn { from { opacity: 0; transform: translateY(5px); } to { opacity: 1; transform: translateY(0); } }
        @keyframes reportEmptyPulse { 0%, 100% { transform: scale(.9); box-shadow: 0 0 0 5px rgba(99,102,241,.09); } 50% { transform: scale(1.15); box-shadow: 0 0 0 8px rgba(99,102,241,.04); } }
        @media (prefers-reduced-motion: reduce) { .owner-dashboard *, .owner-dashboard *::before, .owner-dashboard *::after { animation-duration: .01ms !important; animation-iteration-count: 1 !important; scroll-behavior: auto !important; transition-duration: .01ms !important; } }
        @media (max-width: 1050px) { .owner-dashboard .owner-report-kpis { grid-template-columns: repeat(2, minmax(0, 1fr)) !important; } .owner-dashboard .owner-report-kpis .owner-kpi > div:nth-child(2) { font-size: clamp(16px, 4vw, 21px) !important; overflow-wrap: anywhere; } }
        @media (max-width: 760px) {
          .owner-reports-heading { align-items: stretch; padding: 16px; }
          .owner-reports-heading-copy h2 { font-size: 18px; }
          .owner-reports-controls { width: 100%; align-items: stretch; }
          .owner-reports-controls label { flex: 1 1 140px; }
          .owner-reports-controls select,.owner-reports-controls input { width: 100%; min-width: 0; }
          .owner-reports-sync { flex: 1 1 100%; justify-content: center; }
          .owner-reports-page .owner-report-kpis .owner-kpi { padding: 13px !important; }
          .owner-reports-page .owner-report-kpis .owner-kpi > div:nth-child(2) { font-size: clamp(15px, 4vw, 20px) !important; }
          .owner-reports-page .owner-report-chart-grid { grid-template-columns: minmax(0,1fr) !important; }
          .owner-dashboard .owner-report-kpis { grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)) !important; }
          .owner-dashboard .owner-report-chart-grid { grid-template-columns: minmax(0, 1fr) !important; }
          .owner-dashboard { height: auto !important; min-height: 100vh; overflow: visible !important; flex-direction: column; }
          html, body, #root { height: auto !important; min-height: 100% !important; max-width: 100vw !important; overflow-x: hidden !important; overflow-y: auto !important; }
          .owner-dashboard { height: auto !important; min-height: 100dvh !important; max-width: 100vw !important; overflow-x: hidden !important; overflow-y: visible !important; display: block !important; }
          .owner-main { height: auto !important; min-height: 100dvh !important; max-width: 100vw !important; overflow: visible !important; }
          .owner-content { padding: 14px !important; max-width: 100% !important; }
          .owner-sidebar { position: fixed !important; left: 0; top: 0; bottom: 0; z-index: 60; width: 272px !important; height: 100dvh !important; max-height: none !important; overflow-y: auto !important; transform: translateX(-105%); transition: transform .22s ease; box-shadow: 12px 0 32px rgba(15,23,42,.24); }
          .owner-sidebar.open { transform: translateX(0); }
          .owner-mobile-menu-btn { display: inline-flex !important; }
          .owner-main { height: auto !important; min-height: 58vh; overflow: visible !important; }
          .owner-topbar { padding: 12px 14px !important; gap: 10px; flex-wrap: wrap; }
          .owner-topbar h1 { font-size: 17px !important; }
          .owner-content { padding: 14px !important; }
          .owner-data-console { padding: 15px !important; }
          .owner-data-console > div:first-child { align-items: stretch !important; }
          .owner-data-console > div:first-child > div:last-child { width: 100%; }
          .owner-data-console input[aria-label="Search company records"] { width: 100% !important; min-width: 0; }
          .owner-record-grid { grid-template-columns: minmax(0,1fr) !important; }
          .owner-company-profile-layout > form > section { padding: 17px !important; }
          .owner-dashboard .owner-chart { grid-template-columns: minmax(0,1fr) !important; }
          .owner-control-grid { grid-template-columns: minmax(0,1fr) !important; }
          .owner-control-kpis { grid-template-columns: repeat(2,minmax(0,1fr)) !important; }
        }
        @media (max-width: 480px) { .owner-topbar > div:last-child { width: 100%; justify-content: flex-start !important; flex-wrap: wrap; } .owner-topbar > div:last-child > div:last-child { display: none; } .owner-content { padding: 10px !important; } .owner-data-console { padding: 12px !important; border-radius: 13px !important; } .owner-data-console th, .owner-data-console tbody td { padding: 11px 12px !important; } .owner-company-profile-layout > form > section > div:first-child h2 { font-size: 23px !important; } .owner-employee-table tbody tr, .owner-sales-table tbody tr { grid-template-columns: minmax(0,1fr); } .owner-employee-table tbody td:last-child, .owner-sales-table tbody td:last-child { grid-column: auto; } }
      `}</style>
      {mobileNavOpen && <div onClick={() => setMobileNavOpen(false)} style={{ position: 'fixed', inset: 0, zIndex: 55, background: 'rgba(15,23,42,0.45)', backdropFilter: 'blur(2px)' }} />}
      <aside className={`owner-sidebar ${mobileNavOpen ? 'open' : ''}`} style={{ width: '272px', flexShrink: 0, background: 'linear-gradient(180deg, #FFFFFF 0%, #EEF2FF 100%)', borderRight: '1px solid #C7D2FE', display: 'flex', flexDirection: 'column', height: '100vh' }}>
        <div style={{ padding: '18px 16px', borderBottom: '1px solid #E2E8F0', display: 'flex', alignItems: 'center', gap: '10px' }}>
          <div style={{ width: '38px', height: '38px', borderRadius: '11px', background: 'linear-gradient(135deg, #312E81 0%, #4F46E5 100%)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            {tenant?.logo ? <img src={tenant.logo} alt="Company Logo" style={{ width: '100%', height: '100%', objectFit: 'cover', borderRadius: '11px' }} /> : <Crown size={20} color="#FDE68A" />}
          </div>
          <div>
            <div style={{ fontWeight: 900, fontSize: '14.5px', color: '#1E1B4B' }}>Business Owner</div>
            <div style={{ fontSize: '11px', fontWeight: 700, color: '#4F46E5' }}>{tenant.name || 'Company Suite'}</div>
          </div>
        </div>

        <nav style={{ flex: 1, overflowY: 'auto', padding: '12px 10px 16px', display: 'flex', flexDirection: 'column', gap: '5px' }}>
          {OWNER_NAV[0].items.map((item) => {
            const selected = item.id === activeItem || (item.id === 'lead-all' && activeItem.startsWith('lead-')) || (item.id === 'employee-oversight' && isTeamSubpage);
            const rawNotif = item.id === 'lead-all' ? (data?.leads?.filter((l: any) => !l.assignedManagerId && !l.assignedTo).length || 0)
              : item.id === 'assignment-management' ? (data?.leads?.filter((l: any) => !l.assignedTo).length || 0)
              : item.id === 'admin-directory' ? (data?.staff?.filter((u: any) => /pending|invited/i.test(`${u.accountStatus || ''} ${u.invitationStatus || ''}`)).length || 0)
              : item.id === 'activity-monitoring' ? (data?.alerts?.length || 0)
              : 0;
            const unreadNotif = Math.max(0, rawNotif - (seenNotifs[item.id] || 0));
            const NavIcon = item.id === 'company-overview' ? LayoutDashboard
              : item.id === 'lead-all' ? Target
              : item.id === 'employee-oversight' ? Users
              : item.id === 'roles-authority' ? Shield
              : item.id === 'assignment-management' ? GitBranch
              : item.id === 'all-quotations' ? FileText
              : item.id === 'company-customers' ? Users
              : item.id === 'all-followups' ? Clock3
              : item.id === 'reports-bi' ? BarChart3
              : item.id === 'activity-monitoring' ? Activity
              : item.id === 'company-profile' ? Building2
              : item.id === 'ai-support' ? Sparkles
              : Settings;
            return <button key={item.id} type="button" aria-current={selected ? 'page' : undefined} onClick={() => { if (rawNotif > 0) setSeenNotifs(prev => ({ ...prev, [item.id]: rawNotif })); navigateOwner('business-owner', item.id); setMobileNavOpen(false); }} style={{ width: '100%', textAlign: 'left', padding: '11px 12px', borderRadius: '10px', border: selected ? '1px solid #C7D2FE' : '1px solid transparent', background: selected ? 'linear-gradient(110deg,#EEF2FF,#F5F3FF)' : 'transparent', color: selected ? '#3730A3' : '#475569', fontWeight: selected ? 850 : 700, fontSize: '12.5px', cursor: 'pointer', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', transition: 'all 0.22s cubic-bezier(0.4, 0, 0.2, 1)' }}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '9px' }}>
                <NavIcon size={16} strokeWidth={selected ? 2.4 : 2} />
                <span>{item.label}</span>
              </span>
              {unreadNotif > 0 && <span style={{ padding: '2px 7px', borderRadius: '999px', background: '#EF4444', color: '#FFFFFF', fontSize: '10.5px', fontWeight: 900, lineHeight: 1.2 }}>{unreadNotif}</span>}
            </button>;
          })}
        </nav>

        <div style={{ padding: '12px', borderTop: '1px solid #E2E8F0' }}>
          <button type="button" onClick={onLogout} style={{ width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px', padding: '9px', borderRadius: '9px', border: '1px solid #FECDD3', background: '#FFF1F2', color: '#312E81', fontWeight: 800, fontSize: '12.5px', cursor: 'pointer' }}>
            <LogOut size={15} /> Sign Out
          </button>
        </div>
      </aside>

      <div ref={ownerMainRef} className="owner-main" style={{ flex: 1, display: 'flex', flexDirection: 'column', minWidth: 0, height: '100vh', overflowY: 'auto' }}>
        <header className="owner-topbar" style={{ background: 'linear-gradient(135deg, #1E1B4B 0%, #312E81 55%, #4F46E5 100%)', borderBottom: '2px solid #D4AF37', padding: '14px 24px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', position: 'sticky', top: 0, zIndex: 20 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <button type="button" className="owner-mobile-menu-btn" onClick={() => setMobileNavOpen((v) => !v)} aria-label="Toggle navigation menu" style={{ display: 'none', alignItems: 'center', justifyContent: 'center', width: '36px', height: '36px', borderRadius: '9px', border: '1px solid rgba(255,255,255,0.28)', background: 'rgba(255,255,255,0.14)', color: '#FFFFFF', fontSize: '18px', fontWeight: 900, cursor: 'pointer' }}>☰</button>
            <div>
              <div style={{ fontSize: '11px', fontWeight: 800, color: '#C7D2FE', textTransform: 'uppercase' }}>{activeGroupObj?.label}</div>
              <h1 style={{ margin: 0, fontSize: '20px', fontWeight: 900, color: '#FFFFFF' }}>{activeItemObj.label}</h1>
            </div>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <button type="button" onClick={() => { setNewAdmin({ name: '', email: '', password: '', mobile: '', department: 'Sales', designation: 'Team Member', joiningDate: new Date().toISOString().slice(0, 10), role: 'Sales Executive' }); setShowAddAdmin(true); }} style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', background: '#EEF2FF', color: '#312E81', border: '1px solid #C7D2FE', padding: '7px 13px', borderRadius: '9px', fontWeight: 900, fontSize: '12px', cursor: 'pointer' }}>
              <Plus size={14} /> Add Teams
            </button>
            <div title={tenant.name || 'Company name not set'} style={{ maxWidth: '260px', overflow: 'hidden', padding: '6px 12px', borderRadius: '10px', background: 'rgba(255,255,255,0.16)', border: '1px solid rgba(253, 230, 138, 0.45)', fontSize: '12px', fontWeight: 800, color: '#FDE68A', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {tenant.name || 'Company name not set'}
            </div>
          </div>
        </header>

        <main className="owner-content" style={{ padding: '22px 24px', flex: 1, display: 'flex', flexDirection: 'column', gap: '16px' }}>
          {loading && data && <div className="owner-refresh-progress" role="status" aria-label="Syncing latest company data" />}
          {banner && (
            <div style={{ padding: '12px 16px', borderRadius: '10px', background: banner.type === 'success' ? '#ECFDF5' : '#FFF1F2', border: `1px solid ${banner.type === 'success' ? '#6EE7B7' : '#FECDD3'}`, color: banner.type === 'success' ? '#065F46' : '#312E81', fontWeight: 700, fontSize: '13px', display: 'flex', justifyContent: 'space-between' }}>
              <span>{banner.text}</span>
              <button type="button" onClick={() => setBanner(null)} style={{ background: 'transparent', border: 'none', cursor: 'pointer', fontWeight: 900 }}>×</button>
            </div>
          )}

          {(activeItem.startsWith('lead-') || activeItem === 'assignment-management') && (
            <OwnerLeadManagement
              apiBaseUrl={apiBaseUrl}
              token={token}
              page={activeItem === 'assignment-management' ? 'assignment-management' : activeItem === 'activity-monitoring' ? 'lead-activity' : activeItem as OwnerLeadPage}
              leadId={activeLeadId || undefined}
              onNavigate={(page, leadId) => navigateOwner('lead-management', page, leadId)}
            />
          )}
          {activeItem === 'all-quotations' && (() => {
            const quotes = (Array.isArray(data?.quotations) ? data.quotations : []).filter((q: any) => {
              const s = quoteSearch.trim().toLowerCase();
              if (!s) return true;
              return `${q.quotationNumber || ''} ${q.title || ''} ${q.customerName || ''} ${q.createdBy?.name || ''} ${q.createdBy?.reportingManagerId?.name || ''} ${q.status || ''}`.toLowerCase().includes(s);
            });
            const totalVal = quotes.reduce((s: number, q: any) => s + Number(q.totalAmount || q.amount || 0), 0);
            const approvedCount = quotes.filter((q: any) => ['Approved', 'Sent', 'Accepted'].includes(q.status)).length;
            const pendingCount = quotes.filter((q: any) => q.status === 'Pending Approval').length;
            return (
              <div style={{ display: 'grid', gap: 16 }}>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: 12 }}>
                  <div style={{ background: '#EEF2FF', padding: '18px 20px', borderRadius: 14, border: '1px solid #C7D2FE', boxShadow: '0 4px 12px rgba(15, 23, 42, 0.04)', minHeight: 96, display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
                    <div style={{ fontSize: 11, fontWeight: 800, color: '#4338CA', textTransform: 'uppercase' }}>Total Quotations</div>
                    <div style={{ fontSize: 'clamp(22px, 2.2vw, 26px)', fontWeight: 900, color: '#3730A3', marginTop: 4 }}>{quotes.length}</div>
                  </div>
                  <div style={{ background: '#ECFDF5', padding: '18px 20px', borderRadius: 14, border: '1px solid #A7F3D0', boxShadow: '0 4px 12px rgba(15, 23, 42, 0.04)', minHeight: 96, display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
                    <div style={{ fontSize: 11, fontWeight: 800, color: '#047857', textTransform: 'uppercase' }}>Approved / Sent</div>
                    <div style={{ fontSize: 'clamp(22px, 2.2vw, 26px)', fontWeight: 900, color: '#065F46', marginTop: 4 }}>{approvedCount}</div>
                  </div>
                  <div style={{ background: '#FFFBEB', padding: '18px 20px', borderRadius: 14, border: '1px solid #FDE68A', boxShadow: '0 4px 12px rgba(15, 23, 42, 0.04)', minHeight: 96, display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
                    <div style={{ fontSize: 11, fontWeight: 800, color: '#B45309', textTransform: 'uppercase' }}>Pending Approval</div>
                    <div style={{ fontSize: 'clamp(22px, 2.2vw, 26px)', fontWeight: 900, color: '#92400E', marginTop: 4 }}>{pendingCount}</div>
                  </div>
                  <div style={{ background: '#F0F9FF', padding: '18px 20px', borderRadius: 14, border: '1px solid #BAE6FD', boxShadow: '0 4px 12px rgba(15, 23, 42, 0.04)', minHeight: 96, display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
                    <div style={{ fontSize: 11, fontWeight: 800, color: '#0369A1', textTransform: 'uppercase' }}>Total Quote Value</div>
                    <div style={{ fontSize: 'clamp(22px, 2.2vw, 26px)', fontWeight: 900, color: '#075985', marginTop: 4 }}>INR {totalVal.toLocaleString('en-IN')}</div>
                  </div>
                </div>
                <div style={{ background: '#FFF', padding: 18, borderRadius: 14, border: '1px solid #E2E8F0', overflowX: 'auto' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10, marginBottom: 14 }}>
                    <div>
                      <h3 style={{ margin: 0, fontSize: 16, fontWeight: 900, color: '#0F172A' }}>Company Quotations ({quotes.length})</h3>
                      <p style={{ margin: '2px 0 0', fontSize: 12.5, color: '#64748B' }}>All quotations created across your managers and sales executives</p>
                    </div>
                    <input
                      type="text"
                      value={quoteSearch}
                      onChange={(e) => setQuoteSearch(e.target.value)}
                      placeholder="Search quotation #, client, employee, manager..."
                      style={{ padding: '8px 14px', borderRadius: 10, border: '1px solid #CBD5E1', fontSize: 13, minWidth: 260, outline: 'none' }}
                    />
                  </div>
                  {quotes.length === 0 ? (
                    <div style={{ padding: 24, borderRadius: 12, border: '1px dashed #CBD5E1', background: '#F8FAFC', textAlign: 'center', color: '#64748B', fontSize: 13, fontWeight: 700 }}>
                      No quotations created yet.
                    </div>
                  ) : (
                    <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12.5 }}>
                      <thead>
                        <tr style={{ background: '#F8FAFC', borderBottom: '2px solid #E2E8F0', textAlign: 'left', color: '#475569' }}>
                          <th style={{ padding: 10 }}>Quotation &amp; Client</th>
                          <th style={{ padding: 10 }}>Sales Employee</th>
                          <th style={{ padding: 10 }}>Reporting Manager</th>
                          <th style={{ padding: 10 }}>Amount</th>
                          <th style={{ padding: 10 }}>Status</th>
                          <th style={{ padding: 10 }}>Date</th>
                          <th style={{ padding: 10 }}>PDF</th>
                        </tr>
                      </thead>
                      <tbody>
                        {quotes.map((q: any) => {
                          const isExp = expandedQuoteId === String(q._id);
                          const linkedLead = (data?.leads || []).find((l: any) => String(l._id) === String(q.salesLead || q.lead) || (q.customerName && String(l.customerName || '').toLowerCase() === String(q.customerName).toLowerCase()));
                          const phone = q.customerPhone || linkedLead?.phone || '';
                          const digits = String(phone).replace(/\D/g, '');
                          const waNum = digits.length === 10 ? `91${digits}` : digits;
                          return (
                            <React.Fragment key={q._id}>
                              <tr onClick={() => setExpandedQuoteId(isExp ? null : String(q._id))} style={{ borderBottom: '1px solid #F1F5F9', cursor: 'pointer', background: isExp ? '#F8FAFC' : 'transparent' }}>
                                <td style={{ padding: 10 }}>
                                  <div style={{ fontWeight: 800, color: '#3730A3' }}>{q.quotationNumber ? `${q.quotationNumber} - ` : ''}{q.title || 'Quotation'}</div>
                                  <div style={{ fontSize: 11, color: '#64748B' }}>Client: <strong style={{ color: '#334155' }}>{q.customerName || 'Client Account'}</strong></div>
                                </td>
                                <td style={{ padding: 10, fontWeight: 700, color: '#0369A1' }}>{q.createdBy?.name || 'Sales Executive'}</td>
                                <td style={{ padding: 10, fontWeight: 700, color: '#6D28D9' }}>{q.createdBy?.reportingManagerId?.name || 'Unassigned'}</td>
                                <td style={{ padding: 10, fontWeight: 800, color: '#065F46' }}>INR {Number(q.totalAmount || q.amount || 0).toLocaleString('en-IN')}</td>
                                <td style={{ padding: 10 }}>
                                  <span style={{ padding: '4px 10px', borderRadius: 99, fontSize: 11, fontWeight: 800, background: ['Approved', 'Sent', 'Accepted'].includes(q.status) ? '#DCFCE7' : q.status === 'Rejected' ? '#FEE2E2' : '#FEF3C7', color: ['Approved', 'Sent', 'Accepted'].includes(q.status) ? '#15803D' : q.status === 'Rejected' ? '#B91C1C' : '#92400E' }}>
                                    {q.status || 'Draft'}
                                  </span>
                                </td>
                                <td style={{ padding: 10, color: '#64748B' }}>{q.createdAt ? new Date(q.createdAt).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : '-'}</td>
                                <td style={{ padding: 10 }} onClick={(e) => e.stopPropagation()}>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      const lines = [
                                        'COMMERCIAL QUOTATION',
                                        `Quotation #: ${q.quotationNumber || ''}   Status: ${q.status || 'Draft'}`,
                                        `Title: ${q.title || ''}`,
                                        `Client: ${q.customerName || 'Client Account'}`,
                                        `Sales Employee: ${q.createdBy?.name || 'Sales Executive'}`,
                                        `Reporting Manager: ${q.createdBy?.reportingManagerId?.name || 'Unassigned'}`,
                                        `Date: ${new Date(q.createdAt || Date.now()).toLocaleDateString('en-IN')}`,
                                        '--------------------------------------------------',
                                        `GRAND TOTAL (incl. GST): INR ${Number(q.totalAmount || q.amount || 0).toLocaleString('en-IN')}`,
                                      ];
                                      const blob = new Blob([lines.join('\n')], { type: 'application/pdf' });
                                      const url = URL.createObjectURL(blob);
                                      const a = document.createElement('a');
                                      a.href = url;
                                      a.download = `${q.quotationNumber || 'Quotation'}.pdf`;
                                      a.click();
                                      URL.revokeObjectURL(url);
                                    }}
                                    style={{ padding: '4px 9px', borderRadius: 6, border: '1px solid #CBD5E1', background: '#F8FAFC', color: '#0F172A', fontSize: 11, fontWeight: 700, cursor: 'pointer' }}
                                  >
                                    PDF
                                  </button>
                                </td>
                              </tr>
                              {isExp && (
                                <tr style={{ background: '#F8FAFC', borderBottom: '1px solid #E2E8F0' }}>
                                  <td colSpan={7} style={{ padding: '14px 16px' }}>
                                    <div style={{ background: '#FFFFFF', border: '1px solid #E2E8F0', borderRadius: 12, padding: '14px 16px', display: 'grid', gap: 12 }}>
                                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
                                        <div style={{ fontSize: 13, fontWeight: 900, color: '#0F172A' }}>
                                          {q.quotationNumber || 'Quotation'} — {q.title || 'Proposal'}
                                        </div>
                                        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                                          {phone && (
                                            <a href={`tel:${phone}`} style={{ padding: '5px 11px', borderRadius: 7, border: '1px solid #86EFAC', background: '#DCFCE7', color: '#15803D', fontSize: 11.5, fontWeight: 800, textDecoration: 'none' }}>
                                              Direct Call
                                            </a>
                                          )}
                                          {waNum && (
                                            <a
                                              href={`https://wa.me/${waNum}?text=${encodeURIComponent(`Hello ${q.customerName || ''},\n\nSharing Commercial Quotation *${q.quotationNumber || ''}* (${q.title || ''}).\nTotal Amount: INR ${Number(q.totalAmount || 0).toLocaleString('en-IN')}\nStatus: ${q.status || 'Draft'}`)}`}
                                              target="_blank"
                                              rel="noreferrer"
                                              style={{ padding: '5px 11px', borderRadius: 7, border: '1px solid #6EE7B7', background: '#D1FAE5', color: '#065F46', fontSize: 11.5, fontWeight: 800, textDecoration: 'none' }}
                                            >
                                              Send on WhatsApp
                                            </a>
                                          )}
                                          <button
                                            type="button"
                                            onClick={async () => {
                                              const nextTitle = window.prompt('Edit Quotation Title:', q.title || '');
                                              if (nextTitle === null || !nextTitle.trim()) return;
                                              const nextTotalRaw = window.prompt('Edit Total Amount (INR):', String(q.totalAmount || q.amount || 0));
                                              if (nextTotalRaw === null) return;
                                              const nextTotal = Number(nextTotalRaw);
                                              if (!Number.isFinite(nextTotal) || nextTotal < 0) return;
                                              await fetch(`${apiBaseUrl}/business-admin/quotations/${q._id}`, {
                                                method: 'PUT',
                                                headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
                                                body: JSON.stringify({ title: nextTitle.trim(), totalAmount: nextTotal }),
                                              });
                                              await fetchDashboard(true);
                                            }}
                                            style={{ padding: '5px 11px', borderRadius: 7, border: '1px solid #7DD3FC', background: '#E0F2FE', color: '#0369A1', fontSize: 11.5, fontWeight: 800, cursor: 'pointer' }}
                                          >
                                            Edit
                                          </button>
                                          <button
                                            type="button"
                                            onClick={async () => {
                                              if (!window.confirm(`Delete quotation ${q.quotationNumber || q.title}?`)) return;
                                              await fetch(`${apiBaseUrl}/business-admin/quotations/${q._id}`, {
                                                method: 'DELETE',
                                                headers: { Authorization: `Bearer ${token}` },
                                              });
                                              await fetchDashboard(true);
                                            }}
                                            style={{ padding: '5px 11px', borderRadius: 7, border: '1px solid #FDA4AF', background: '#FFE4E6', color: '#BE123C', fontSize: 11.5, fontWeight: 800, cursor: 'pointer' }}
                                          >
                                            Delete
                                          </button>
                                          {q.status !== 'Accepted' && (
                                            <button
                                              type="button"
                                              onClick={async () => {
                                                await fetch(`${apiBaseUrl}/business-admin/quotations/${q._id}`, {
                                                  method: 'PUT',
                                                  headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
                                                  body: JSON.stringify({ status: 'Accepted' }),
                                                });
                                                if (linkedLead && !linkedLead.convertedDealId) {
                                                  await fetch(`${apiBaseUrl}/sales/leads/${linkedLead._id}/convert-deal`, {
                                                    method: 'POST',
                                                    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
                                                    body: JSON.stringify({ dealValue: Number(q.totalAmount || linkedLead.estimatedBudget || 25000) }),
                                                  });
                                                }
                                                await fetchDashboard(true);
                                              }}
                                              style={{ padding: '5px 11px', borderRadius: 7, border: '1px solid #C4B5FD', background: '#EDE9FE', color: '#5B21B6', fontSize: 11.5, fontWeight: 800, cursor: 'pointer' }}
                                            >
                                              Approved by Client
                                            </button>
                                          )}
                                        </div>
                                      </div>

                                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: 10, fontSize: 12 }}>
                                        <div style={{ padding: '8px 12px', borderRadius: 8, background: '#F8FAFC', border: '1px solid #E2E8F0' }}><div style={{ fontSize: 10, fontWeight: 800, color: '#64748B', textTransform: 'uppercase' }}>Client</div><div style={{ fontWeight: 800, color: '#3730A3', marginTop: 2 }}>{q.customerName || 'Client Account'}{phone ? ` (${phone})` : ''}</div></div>
                                        <div style={{ padding: '8px 12px', borderRadius: 8, background: '#F8FAFC', border: '1px solid #E2E8F0' }}><div style={{ fontSize: 10, fontWeight: 800, color: '#64748B', textTransform: 'uppercase' }}>Sales Employee</div><div style={{ fontWeight: 800, color: '#0369A1', marginTop: 2 }}>{q.createdBy?.name || 'Sales Executive'}</div></div>
                                        <div style={{ padding: '8px 12px', borderRadius: 8, background: '#F8FAFC', border: '1px solid #E2E8F0' }}><div style={{ fontSize: 10, fontWeight: 800, color: '#64748B', textTransform: 'uppercase' }}>Reporting Manager</div><div style={{ fontWeight: 800, color: '#6D28D9', marginTop: 2 }}>{q.createdBy?.reportingManagerId?.name || 'Unassigned'}</div></div>
                                        <div style={{ padding: '8px 12px', borderRadius: 8, background: '#F8FAFC', border: '1px solid #E2E8F0' }}><div style={{ fontSize: 10, fontWeight: 800, color: '#64748B', textTransform: 'uppercase' }}>Created On</div><div style={{ fontWeight: 700, color: '#065F46', marginTop: 2 }}>{q.createdAt ? new Date(q.createdAt).toLocaleString('en-IN') : '-'}</div></div>
                                      </div>

                                      {Array.isArray(linkedLead?.timeline) && linkedLead.timeline.length > 0 && (
                                        <div style={{ borderTop: '1px solid #F1F5F9', paddingTop: 8 }}>
                                          <div style={{ fontSize: 11, fontWeight: 900, color: '#3730A3', marginBottom: 4 }}>Recent Client Actions &amp; Calls</div>
                                          <div style={{ display: 'grid', gap: 6 }}>
                                            {linkedLead.timeline.slice(-4).reverse().map((act: any, ai: number) => (
                                              <div key={ai} style={{ fontSize: 11.5, color: '#475569', display: 'flex', justifyContent: 'space-between', gap: 8, paddingBottom: 4, borderBottom: '1px dashed #E2E8F0' }}>
                                                <span><strong style={{ color: '#1E40AF' }}>{act.title || act.type}</strong>{act.description ? ` — ${act.description}` : ''}</span>
                                                <span style={{ fontSize: 10.5, color: '#64748B' }}>{act.createdAt ? new Date(act.createdAt).toLocaleString('en-IN') : ''}</span>
                                              </div>
                                            ))}
                                          </div>
                                        </div>
                                      )}
                                    </div>
                                  </td>
                                </tr>
                              )}
                            </React.Fragment>
                          );
                        })}
                      </tbody>
                    </table>
                  )}
                </div>
              </div>
            );
          })()}
          {activeItem === 'company-customers' && (() => {
            const custs = (Array.isArray(data?.customers) ? data.customers : []).filter((c: any) => {
              const q = customerSearch.trim().toLowerCase();
              if (!q) return true;
              return `${c.name || ''} ${c.mobile || c.phone || ''} ${c.email || ''} ${c.companyName || ''}`.toLowerCase().includes(q);
            });
            const allDeals = Array.isArray(data?.deals) ? data.deals : [];
            const allQuotes = Array.isArray(data?.quotations) ? data.quotations : [];
            const allLeads = Array.isArray(data?.leads) ? data.leads : [];
            const totalQuoteBudget = allQuotes.reduce((s: number, q: any) => s + Number(q.totalAmount || q.amount || 0), 0);
            const approvedByClientCount = allQuotes.filter((q: any) => q.status === 'Accepted').length;
            const totalDealsVal = allDeals.reduce((s: number, d: any) => s + Number(d.dealValue || d.value || 0), 0);
            return (
              <div style={{ display: 'grid', gap: 16 }}>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: 12 }}>
                  <div style={{ background: '#EEF2FF', padding: '18px 20px', borderRadius: 14, border: '1px solid #C7D2FE', boxShadow: '0 4px 12px rgba(15, 23, 42, 0.04)', minHeight: 120, display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
                    <div style={{ fontSize: 11, fontWeight: 800, color: '#4338CA', textTransform: 'uppercase' }}>Total Customers</div>
                    <div style={{ fontSize: 25, fontWeight: 900, color: '#3730A3', marginTop: 4 }}>{custs.length}</div>
                  </div>
                  <div style={{ background: '#ECFDF5', padding: '18px 20px', borderRadius: 14, border: '1px solid #A7F3D0', boxShadow: '0 4px 12px rgba(15, 23, 42, 0.04)', minHeight: 120, display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
                    <div style={{ fontSize: 11, fontWeight: 800, color: '#047857', textTransform: 'uppercase' }}>Approved by Client</div>
                    <div style={{ fontSize: 25, fontWeight: 900, color: '#065F46', marginTop: 4 }}>{approvedByClientCount}</div>
                  </div>
                  <div style={{ background: '#FFFBEB', padding: '18px 20px', borderRadius: 14, border: '1px solid #FDE68A', boxShadow: '0 4px 12px rgba(15, 23, 42, 0.04)', minHeight: 120, display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
                    <div style={{ fontSize: 11, fontWeight: 800, color: '#B45309', textTransform: 'uppercase' }}>Quotation Budget</div>
                    <div style={{ fontSize: 25, fontWeight: 900, color: '#92400E', marginTop: 4 }}>INR {totalQuoteBudget.toLocaleString('en-IN')}</div>
                  </div>
                  <div style={{ background: '#F0F9FF', padding: '18px 20px', borderRadius: 14, border: '1px solid #BAE6FD', boxShadow: '0 4px 12px rgba(15, 23, 42, 0.04)', minHeight: 120, display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
                    <div style={{ fontSize: 11, fontWeight: 800, color: '#0369A1', textTransform: 'uppercase' }}>Total Deal Value</div>
                    <div style={{ fontSize: 25, fontWeight: 900, color: '#075985', marginTop: 4 }}>INR {totalDealsVal.toLocaleString('en-IN')}</div>
                  </div>
                </div>
                <div style={{ background: '#FFF', padding: 18, borderRadius: 14, border: '1px solid #E2E8F0', overflowX: 'auto' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10, marginBottom: 14 }}>
                    <div>
                      <h3 style={{ margin: 0, fontSize: 16, fontWeight: 900, color: '#0F172A' }}>Company Customers ({custs.length})</h3>

                    </div>
                    <input
                      type="text"
                      value={customerSearch}
                      onChange={(e) => setCustomerSearch(e.target.value)}
                      placeholder="Search customer name, mobile, email..."
                      style={{ padding: '8px 14px', borderRadius: 10, border: '1px solid #CBD5E1', fontSize: 13, minWidth: 250, outline: 'none' }}
                    />
                  </div>
                  {custs.length === 0 ? (
                    <div style={{ padding: 24, borderRadius: 12, border: '1px dashed #CBD5E1', background: '#F8FAFC', textAlign: 'center', color: '#64748B', fontSize: 13, fontWeight: 700 }}>
                      No company customers yet.
                    </div>
                  ) : (
                    <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12.5 }}>
                      <thead>
                        <tr style={{ background: '#F8FAFC', borderBottom: '2px solid #E2E8F0', textAlign: 'left', color: '#475569' }}>
                          <th style={{ padding: 10 }}>Customer</th>
                          <th style={{ padding: 10 }}>Project / Product</th>
                          <th style={{ padding: 10 }}>Sales Employee</th>
                          <th style={{ padding: 10 }}>Reporting Manager</th>
                          <th style={{ padding: 10 }}>Deal Value</th>
                          <th style={{ padding: 10 }}>Status</th>
                        </tr>
                      </thead>
                      <tbody>
                        {custs.map((c: any) => {
                          const isExp = expandedCustomerId === String(c._id);
                          const cEmail = String(c.email || '').toLowerCase();
                          const cName = String(c.name || '').toLowerCase();
                          const cDeals = allDeals.filter((d: any) => String(d.customer?._id || d.customer) === String(c._id) || (cName && String(d.customerName || '').toLowerCase().includes(cName)));
                          const cQuotes = allQuotes.filter((q: any) => String(q.customer?._id || q.customer) === String(c._id) || (cEmail && String(q.customerEmail || '').toLowerCase() === cEmail) || (cName && String(q.customerName || '').toLowerCase().includes(cName)));
                          const cLead = allLeads.find((l: any) => String(l._id) === String(c.convertedFromLead || '') || (cName && String(l.customerName || '').toLowerCase() === cName));
                          const empId = String(c.assignedEmployee?._id || c.assignedEmployee || '');
                          const empObj = users.find((u: any) => String(u._id) === empId);
                          const empName = c.assignedEmployee?.name || empObj?.name || 'Unassigned';
                          const mgrId = String(empObj?.reportingManagerId?._id || empObj?.reportingManagerId || cLead?.assignedManagerId || '');
                          const mgrName = users.find((u: any) => String(u._id) === mgrId)?.name || cLead?.assignedManagerName || 'Unassigned';
                          const dealTotal = cDeals.reduce((s: number, d: any) => s + Number(d.dealValue || d.value || 0), 0) || cQuotes.reduce((s: number, q: any) => s + Number(q.totalAmount || 0), 0);
                          const projectTitle = cDeals[0]?.dealName || cQuotes[0]?.title || cLead?.productInterestedIn || 'General';
                          const phone = c.mobile || c.phone || '';
                          const digits = String(phone).replace(/\D/g, '');
                          const waNum = digits.length === 10 ? `91${digits}` : digits;
                          return (
                            <React.Fragment key={c._id}>
                              <tr onClick={() => setExpandedCustomerId(isExp ? null : String(c._id))} style={{ borderBottom: '1px solid #F1F5F9', cursor: 'pointer', background: isExp ? '#F8FAFC' : 'transparent' }}>
                                <td style={{ padding: 10 }}>
                                  <div style={{ fontWeight: 800, color: '#3730A3' }}>{c.name || 'Customer'}</div>
                                  <div style={{ fontSize: 11, color: '#64748B' }}>{phone || c.email || '-'}</div>
                                </td>
                                <td style={{ padding: 10, fontWeight: 700, color: '#334155' }}>{projectTitle}</td>
                                <td style={{ padding: 10, fontWeight: 700, color: '#0369A1' }}>{empName}</td>
                                <td style={{ padding: 10, fontWeight: 700, color: '#312E81' }}>{mgrName}</td>
                                <td style={{ padding: 10, fontWeight: 800, color: '#312E81' }}>INR {dealTotal.toLocaleString('en-IN')}</td>
                                <td style={{ padding: 10 }}>
                                  <span style={{ padding: '3px 9px', borderRadius: 99, fontSize: 11, fontWeight: 800, background: '#DCFCE7', color: '#312E81' }}>{c.segment || 'Active Client'}</span>
                                </td>
                              </tr>
                              {isExp && (
                                <tr style={{ background: '#F8FAFC', borderBottom: '1px solid #E2E8F0' }}>
                                  <td colSpan={6} style={{ padding: '14px 16px' }}>
                                    <div style={{ background: '#FFFFFF', border: '1px solid #E2E8F0', borderRadius: 12, padding: '14px 16px', display: 'grid', gap: 12 }}>
                                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
                                        <div style={{ fontSize: 13.5, fontWeight: 900, color: '#3730A3' }}>{c.name} — {projectTitle}</div>
                                        <div style={{ display: 'flex', gap: 6 }}>
                                          {phone && <a href={`tel:${phone}`} style={{ padding: '5px 11px', borderRadius: 7, border: '1px solid #7DD3FC', background: '#E0F2FE', color: '#0369A1', fontSize: 11.5, fontWeight: 800, textDecoration: 'none' }}>Direct Call</a>}
                                          {waNum && <a href={`https://wa.me/${waNum}`} target="_blank" rel="noreferrer" style={{ padding: '5px 11px', borderRadius: 7, border: '1px solid #86EFAC', background: '#DCFCE7', color: '#15803D', fontSize: 11.5, fontWeight: 800, textDecoration: 'none' }}>WhatsApp</a>}
                                        </div>
                                      </div>
                                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: 10, fontSize: 12 }}>
                                        <div style={{ padding: '8px 12px', borderRadius: 8, background: '#F8FAFC', border: '1px solid #E2E8F0' }}><div style={{ fontSize: 10, fontWeight: 800, color: '#64748B', textTransform: 'uppercase' }}>Contact</div><div style={{ fontWeight: 700, color: '#3730A3', marginTop: 2 }}>{phone || '-'} • {c.email || '-'}</div></div>
                                        <div style={{ padding: '8px 12px', borderRadius: 8, background: '#F8FAFC', border: '1px solid #E2E8F0' }}><div style={{ fontSize: 10, fontWeight: 800, color: '#64748B', textTransform: 'uppercase' }}>Sales Employee</div><div style={{ fontWeight: 800, color: '#0369A1', marginTop: 2 }}>{empName}</div></div>
                                        <div style={{ padding: '8px 12px', borderRadius: 8, background: '#F8FAFC', border: '1px solid #E2E8F0' }}><div style={{ fontSize: 10, fontWeight: 800, color: '#64748B', textTransform: 'uppercase' }}>Reporting Manager</div><div style={{ fontWeight: 800, color: '#6D28D9', marginTop: 2 }}>{mgrName}</div></div>
                                        <div style={{ padding: '8px 12px', borderRadius: 8, background: '#F8FAFC', border: '1px solid #E2E8F0' }}><div style={{ fontSize: 10, fontWeight: 800, color: '#64748B', textTransform: 'uppercase' }}>Total Deal Value</div><div style={{ fontWeight: 800, color: '#065F46', marginTop: 2 }}>INR {dealTotal.toLocaleString('en-IN')}</div></div>
                                      </div>
                                      {(cDeals.length > 0 || cQuotes.length > 0) && (
                                        <div style={{ borderTop: '1px solid #F1F5F9', paddingTop: 8, display: 'grid', gap: 6, fontSize: 12 }}>
                                          {cDeals.map((d: any) => (
                                            <div key={d._id} style={{ color: '#334155', display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                                              <span><strong>Deal {d.dealId || ''}:</strong> {d.dealName || projectTitle} — INR {Number(d.dealValue || d.value || 0).toLocaleString('en-IN')} ({d.stage})</span>
                                              <span style={{ fontSize: 11, color: '#64748B' }}>{d.createdAt ? new Date(d.createdAt).toLocaleString('en-IN') : ''}</span>
                                            </div>
                                          ))}
                                          {cQuotes.map((q: any) => (
                                            <div key={q._id} style={{ color: '#334155', display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                                              <span><strong>Quotation {q.quotationNumber || ''}:</strong> {q.title} — INR {Number(q.totalAmount || 0).toLocaleString('en-IN')} ({q.status})</span>
                                              <span style={{ fontSize: 11, color: '#64748B' }}>{q.createdAt ? new Date(q.createdAt).toLocaleString('en-IN') : ''}</span>
                                            </div>
                                          ))}
                                        </div>
                                      )}
                                      {Array.isArray(cLead?.timeline) && cLead.timeline.length > 0 && (
                                        <div style={{ borderTop: '1px solid #F1F5F9', paddingTop: 8 }}>
                                          <div style={{ fontSize: 11, fontWeight: 900, color: '#3730A3', marginBottom: 6 }}>Complete Action &amp; Lead Timeline ({cLead.timeline.length})</div>
                                          <div style={{ overflowX: 'auto' }}>
                                            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12 }}>
                                              <thead>
                                                <tr style={{ background: '#F8FAFC', borderBottom: '1px solid #E2E8F0', textAlign: 'left', color: '#64748B', fontSize: 11 }}>
                                                  <th style={{ padding: '7px 10px' }}>Action</th>
                                                  <th style={{ padding: '7px 10px' }}>Details</th>
                                                  <th style={{ padding: '7px 10px' }}>By</th>
                                                  <th style={{ padding: '7px 10px', textAlign: 'right' }}>Date &amp; Time</th>
                                                </tr>
                                              </thead>
                                              <tbody>
                                                {[...cLead.timeline].sort((a: any, b: any) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime()).slice(0, 6).map((act: any, ai: number) => (
                                                  <tr key={ai} style={{ borderBottom: '1px solid #F1F5F9' }}>
                                                    <td style={{ padding: '7px 10px', fontWeight: 700, color: '#0F172A' }}>{act.title || act.type || 'Activity'}</td>
                                                    <td style={{ padding: '7px 10px', color: '#475569' }}>{act.description || '-'}</td>
                                                    <td style={{ padding: '7px 10px', color: '#312E81', fontWeight: 700 }}>{act.actorName || '-'}</td>
                                                    <td style={{ padding: '7px 10px', color: '#64748B', textAlign: 'right', whiteSpace: 'nowrap' }}>{act.createdAt ? new Date(act.createdAt).toLocaleString('en-IN') : ''}</td>
                                                  </tr>
                                                ))}
                                              </tbody>
                                            </table>
                                          </div>
                                        </div>
                                      )}
                                    </div>
                                  </td>
                                </tr>
                              )}
                            </React.Fragment>
                          );
                        })}
                      </tbody>
                    </table>
                  )}
                </div>
              </div>
            );
          })()}
          {activeItem === 'all-followups' && <FollowupHealthPanel followUps={data?.followUps} tasks={data?.tasks} leads={data?.leads} staff={users} />}
          {activeItem === 'activity-monitoring' && <SecurityAuditPanel logs={config.auditLogs || []} users={users} leads={data?.leads || []} adminActivity={data?.adminActivity || []} lastSyncedAt={lastSyncedAt} onRefresh={fetchDashboard} onOpenLead={(leadId) => navigateOwner('business-owner', 'lead-details', leadId)} />}

          {activeItem === 'owner-settings' && <OwnerSettingsPanel apiBaseUrl={apiBaseUrl} token={token} owner={owner} tenant={tenant} onSaved={() => void fetchDashboard(true)} />}

          {activeItem === 'company-overview' && (
            <div className="owner-business-overview" style={{ display: 'grid', gap: 20 }}>
              <section style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 18, padding: '24px 28px', borderRadius: 20, color: '#FFF', background: 'radial-gradient(circle at 88% 10%,#8179FF88,transparent 30%),linear-gradient(115deg,#171642,#34319A 62%,#4F46E5)', boxShadow: '0 16px 34px #29256A30' }}>
                <div><div style={{ color: '#C7D2FE', fontSize: 11, fontWeight: 850, letterSpacing: '.12em' }}>BUSINESS OVERVIEW</div><h2 style={{ margin: '7px 0 5px', fontSize: 27, fontWeight: 900 }}>Welcome back, {owner.name || 'Business Owner'}</h2><p style={{ margin: 0, color: '#E0E7FF', fontSize: 13 }}>{tenant.name || 'Your company'} <span style={{ opacity: .6 }}>Â·</span> {new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</p></div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}><select aria-label="Dashboard date filter" value={dashboardDateFilter} onChange={(event) => setDashboardDateFilter(event.target.value)} style={{ padding: '10px 12px', border: '1px solid #FFFFFF44', borderRadius: 10, color: '#24214F', background: '#FFF', fontSize: 13, fontWeight: 800 }}>{['Today', 'This Week', 'This Month', 'This Year', 'Custom Range'].map((range) => <option key={range}>{range}</option>)}</select>{dashboardDateFilter === 'Custom Range' && <><input aria-label="From date" type="date" value={customDateFrom} onChange={(event) => setCustomDateFrom(event.target.value)} style={{ padding: '9px', borderRadius: 9, border: '1px solid #FFFFFF44' }} /><input aria-label="To date" type="date" value={customDateTo} onChange={(event) => setCustomDateTo(event.target.value)} style={{ padding: '9px', borderRadius: 9, border: '1px solid #FFFFFF44' }} /></>}</div>
              </section>

              <section style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(215px,1fr))', gap: 14 }}>
                {[
                  { label: 'TOTAL ENQUIRIES', value: dashboardPeriodCount, detail: `${leads.length.toLocaleString('en-IN')} enquiries overall`, change: percentageChange(dashboardPeriodCount, previousEnquiries), color: '#4F46E5', soft: '#EEF2FF', icon: <Users size={19} /> },
                  { label: 'TOTAL TEAM MEMBERS', value: staff.length, detail: `${activeStaff.length} active Â· ${inactiveStaff.length} inactive`, change: null, color: '#0891B2', soft: '#ECFEFF', icon: <Shield size={19} /> },
                  { label: 'ACTIVE LEADS', value: activeLeads.length, detail: 'Excludes won and lost enquiries', change: null, color: '#312E81', soft: '#F5F3FF', icon: <TrendingUp size={19} /> },
                  { label: 'WON PROJECTS', value: dashboardLeads.filter((lead: any) => lead.lifecycleStage === 'Won').length, detail: `${dashboardLeads.filter((lead: any) => lead.lifecycleStage === 'Won' && inDashboardPeriod(lead.updatedAt || lead.createdAt)).length} won in ${dashboardDateFilter.toLowerCase()}`, change: percentageChange(dashboardLeads.filter((lead: any) => lead.lifecycleStage === 'Won' && inDashboardPeriod(lead.updatedAt || lead.createdAt)).length, previousWon), color: '#312E81', soft: '#ECFDF5', icon: <CheckCircle2 size={19} /> },
                  { label: 'TOTAL DEAL VALUE', value: `INR ${totalDealValue.toLocaleString('en-IN')}`, detail: `${deals.length} recorded deals across the company`, change: null, color: '#35477B', soft: '#EEF2F8', icon: <TrendingUp size={19} /> },
                  { label: 'AMOUNT RECEIVED', value: `INR ${totalReceivedFromDeals.toLocaleString('en-IN')}`, detail: 'Payments recorded against company deals', change: null, color: '#07866B', soft: '#EAF7F2', icon: <CheckCircle2 size={19} /> },
                  { label: 'REMAINING BALANCE', value: `INR ${remainingDealBalance.toLocaleString('en-IN')}`, detail: 'Click to view balance by deal', change: null, color: '#B7791F', soft: '#FFFBEB', icon: <IndianRupee size={19} /> },
                ].map((card) => {
                  const balanceCard = card.label === 'REMAINING BALANCE';
                  return <article key={card.label} className="owner-kpi" role={balanceCard ? 'button' : undefined} tabIndex={balanceCard ? 0 : undefined} aria-expanded={balanceCard ? showDealBalanceBreakdown : undefined} onClick={balanceCard ? () => setShowDealBalanceBreakdown((open) => !open) : undefined} onKeyDown={balanceCard ? (event) => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); setShowDealBalanceBreakdown((open) => !open); } } : undefined} style={{ minHeight: 120, boxSizing: 'border-box', padding: '18px 19px', border: balanceCard && showDealBalanceBreakdown ? '1px solid #E7C878' : '1px solid #E2E8F0', borderTop: `3px solid ${card.color}`, borderRadius: 16, background: 'linear-gradient(145deg,#FFF,#FCFCFF)', boxShadow: balanceCard && showDealBalanceBreakdown ? '0 10px 24px #B7791F18' : '0 8px 22px #1E293B0A', cursor: balanceCard ? 'pointer' : 'default', outline: 'none' }}><div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}><span style={{ color: '#64748B', fontSize: 10, fontWeight: 900, letterSpacing: '.07em' }}>{card.label}</span><span style={{ display: 'grid', placeItems: 'center', width: 36, height: 36, borderRadius: 11, color: card.color, background: card.soft }}>{card.icon}</span></div><div style={{ display: 'flex', alignItems: 'baseline', gap: 9, marginTop: 7 }}><strong style={{ color: '#1E1B4B', fontSize: 30, lineHeight: 1.1 }}>{card.value.toLocaleString('en-IN')}</strong>{card.change !== null && <span style={{ color: card.change >= 0 ? '#312E81' : '#312E81', fontSize: 11, fontWeight: 850 }}>{card.change >= 0 ? '+' : '-'}{Math.abs(card.change)}%</span>}</div><div style={{ marginTop: 5, color: '#64748B', fontSize: 12 }}>{card.detail}</div>{balanceCard && <div style={{ marginTop: 7, color: '#9A6715', fontSize: 10, fontWeight: 850 }}>{showDealBalanceBreakdown ? 'Click to hide deal details' : 'Click to see each deal’s balance'}</div>}</article>;
                })}
              </section>

              {showDealBalanceBreakdown && <section aria-label="Deal-wise payment balances" style={{ padding: '17px 18px', border: '1px solid #E8D9B5', borderRadius: 16, background: 'linear-gradient(145deg,#FFF,#FFFCF5)', boxShadow: '0 10px 26px #1E293B0A' }}>
                <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap', marginBottom: 12 }}><div><h3 style={{ margin: 0, color: '#24214F', fontSize: 15 }}>Deal-wise payment balance</h3><p style={{ margin: '4px 0 0', color: '#64748B', fontSize: 11 }}>Agreed value, amount received, and amount still due for each company deal.</p></div><div style={{ padding: '8px 11px', border: '1px solid #F2DFB6', borderRadius: 10, color: '#9A6715', background: '#FFFBEB', fontSize: 11, fontWeight: 850 }}>Total due <strong style={{ marginLeft: 5, fontSize: 13 }}>INR {remainingDealBalance.toLocaleString('en-IN')}</strong></div></div>
                {deals.length ? <div style={{ display: 'grid', gap: 8 }}>{[...deals].sort((a: any, b: any) => {
                  const balance = (deal: any) => Math.max(0, (Number(deal.dealValue ?? deal.value) || 0) - dealPaidAmount(deal));
                  return balance(b) - balance(a);
                }).map((deal: any) => {
                  const value = Math.max(0, Number(deal.dealValue ?? deal.value) || 0);
                  const received = dealPaidAmount(deal);
                  const due = Math.max(0, value - received);
                  const paidPercent = value > 0 ? Math.min(100, received / value * 100) : 0;
                  return <article key={deal._id || deal.dealId} style={{ padding: '12px 13px', border: '1px solid #E8EAF2', borderRadius: 12, background: '#FFF' }}>
                    <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}><div><strong style={{ color: '#24214F', fontSize: 12 }}>{deal.dealName || deal.customerName || 'Company deal'}</strong><div style={{ marginTop: 3, color: '#75819A', fontSize: 10 }}>{deal.dealId || 'Deal'} · {deal.customerName || deal.companyName || 'Customer'} · {deal.stage || 'Unstaged'}</div></div><span style={{ padding: '4px 8px', borderRadius: 99, color: due > 0 ? '#9A6715' : '#047857', background: due > 0 ? '#FFFBEB' : '#ECFDF5', fontSize: 9, fontWeight: 900 }}>{due > 0 ? 'BALANCE DUE' : 'SETTLED'}</span></div>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(145px,1fr))', gap: 8, marginTop: 10 }}><div style={{ padding: '8px 10px', borderRadius: 9, background: '#F5F7FC' }}><div style={{ color: '#7A879B', fontSize: 9, fontWeight: 850 }}>AGREED TOTAL</div><strong style={{ display: 'block', marginTop: 3, color: '#304A91', fontSize: 13 }}>INR {value.toLocaleString('en-IN')}</strong></div><div style={{ padding: '8px 10px', borderRadius: 9, background: '#ECFDF5' }}><div style={{ color: '#07866B', fontSize: 9, fontWeight: 850 }}>RECEIVED</div><strong style={{ display: 'block', marginTop: 3, color: '#047857', fontSize: 13 }}>INR {received.toLocaleString('en-IN')}</strong></div><div style={{ padding: '8px 10px', borderRadius: 9, background: due > 0 ? '#FFFBEB' : '#F5F7FC' }}><div style={{ color: due > 0 ? '#9A6715' : '#7A879B', fontSize: 9, fontWeight: 850 }}>STILL TO COLLECT</div><strong style={{ display: 'block', marginTop: 3, color: due > 0 ? '#9A6715' : '#047857', fontSize: 13 }}>INR {due.toLocaleString('en-IN')}</strong></div></div>
                    <div style={{ height: 5, marginTop: 10, overflow: 'hidden', borderRadius: 99, background: '#E9EDF3' }}><div style={{ width: `${paidPercent}%`, height: '100%', borderRadius: 99, background: 'linear-gradient(90deg,#07866B,#48B99A)', transition: 'width .35s ease' }} /></div>
                  </article>;
                })}</div> : <div style={{ padding: 18, border: '1px dashed #E8D9B5', borderRadius: 12, color: '#75819A', background: '#FFF', textAlign: 'center', fontSize: 11 }}>No deals are recorded yet.</div>}
              </section>}

              <section className="owner-overview-pair">
                <article style={{ padding: 20, border: '1px solid #E0E7FF', borderRadius: 17, background: 'linear-gradient(145deg,#FFF,#F8F7FF)' }}><div><h3 style={{ margin: 0, color: '#24214F', fontSize: 16 }}>Enquiry overview</h3><p style={{ margin: '4px 0 0', color: '#64748B', fontSize: 12 }}>{dashboardPeriodCount} unique enquiries Â· {dashboardDateFilter.toLowerCase()}</p></div><div style={{ display: 'grid', gridTemplateColumns: '145px minmax(0,1fr)', alignItems: 'center', gap: 16, marginTop: 16 }}><div role="img" aria-label="Enquiries by current status" style={{ display: 'grid', placeItems: 'center', width: 136, height: 136, borderRadius: '50%', background: `conic-gradient(${enquiryStatus.map((item, index) => { const prior = enquiryStatus.slice(0, index).reduce((sum, row) => sum + row.count, 0); const from = dashboardPeriodCount ? prior / dashboardPeriodCount * 100 : 0; const to = dashboardPeriodCount ? (prior + item.count) / dashboardPeriodCount * 100 : 0; return `${item.color} ${from}% ${to}%`; }).join(', ')})` }}><div style={{ display: 'grid', placeContent: 'center', width: 88, height: 88, borderRadius: '50%', background: '#FFF', textAlign: 'center' }}><strong style={{ color: '#1E1B4B', fontSize: 24 }}>{dashboardPeriodCount}</strong><span style={{ color: '#64748B', fontSize: 9, fontWeight: 900 }}>ENQUIRIES</span></div></div><div style={{ display: 'grid', gap: 9 }}>{enquiryStatus.map((item) => <div key={item.label}><div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, color: '#475569', fontSize: 11, fontWeight: 750 }}><span><i style={{ display: 'inline-block', width: 7, height: 7, marginRight: 6, borderRadius: '50%', background: item.color }} />{item.label}</span><span>{item.count} <small style={{ color: '#94A3B8' }}>{dashboardPeriodCount ? Math.round(item.count / dashboardPeriodCount * 100) : 0}%</small></span></div><div style={{ height: 5, marginTop: 4, borderRadius: 99, background: '#E9EAF3' }}><div style={{ width: `${dashboardPeriodCount ? item.count / dashboardPeriodCount * 100 : 0}%`, height: '100%', borderRadius: 99, background: item.color }} /></div></div>)}</div></div></article>
                <article style={{ padding: 20, border: '1px solid #DCE4F3', borderRadius: 17, background: 'linear-gradient(145deg,#FFF,#F7FAFF)' }}><div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'start', gap: 10 }}><div><h3 style={{ margin: 0, color: '#24214F', fontSize: 16 }}>Enquiry trend</h3><p style={{ margin: '4px 0 0', color: '#64748B', fontSize: 12 }}>Received enquiries Â· {dashboardDateFilter.toLowerCase()}</p></div><span style={{ padding: '5px 9px', borderRadius: 99, color: '#4338CA', background: '#EEF2FF', fontSize: 10, fontWeight: 850 }}>+{percentageChange(dashboardPeriodCount, previousEnquiries)}% vs previous</span></div>{enquiryTrend.some((bucket) => bucket.count > 0) ? <div style={{ marginTop: 15 }}><svg viewBox="0 0 620 220" role="img" aria-label="Enquiry count trend" style={{ width: '100%', height: 190, overflow: 'visible' }}>{[35, 80, 125, 170].map((y) => <line key={y} x1="34" y1={y} x2="600" y2={y} stroke="#E8EAF4" strokeDasharray="4 5" />)}{(() => { const max = Math.max(1, ...enquiryTrend.map((point) => point.count)); const coords = enquiryTrend.map((point, index) => `${40 + index * (540 / Math.max(1, enquiryTrend.length - 1))},${172 - point.count / max * 128}`); return <><polyline points={coords.join(' ')} fill="none" stroke="#635BDB" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />{enquiryTrend.map((point, index) => { const x = 40 + index * (540 / Math.max(1, enquiryTrend.length - 1)); const y = 172 - point.count / max * 128; return <g key={`${point.label}-${index}`}><circle cx={x} cy={y} r="5" fill="#FFF" stroke="#635BDB" strokeWidth="3"><title>{`${point.label}: ${point.count} enquiries`}</title></circle><text x={x} y="202" fill="#64748B" fontSize="10" textAnchor="middle">{point.label}</text></g>; })}</>; })()}</svg><div style={{ color: '#64748B', fontSize: 11 }}>Selected period: <strong style={{ color: '#3730A3' }}>{dashboardPeriodCount} enquiries</strong> Â· previous period: {previousEnquiries}</div></div> : <div style={{ display: 'grid', placeItems: 'center', minHeight: 160, marginTop: 12, border: '1px dashed #C7D2FE', borderRadius: 13, color: '#64748B', fontSize: 12 }}>Enquiry trend will appear when new enquiries arrive.</div>}</article>
              </section>

              <section className="owner-overview-pair owner-overview-finance" aria-label="Company pipeline and revenue charts">
                <article style={{ minWidth: 0, padding: 20, border: '1px solid #DCE4F3', borderRadius: 17, background: 'linear-gradient(145deg,#FFF,#F7FAFF)' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12, flexWrap: 'wrap' }}>
                    <div><h3 style={{ margin: 0, color: '#24214F', fontSize: 16 }}>Active sales pipeline</h3><p style={{ margin: '4px 0 0', color: '#64748B', fontSize: 12 }}>Open deal value by stage across your company</p></div>
                    <strong style={{ color: '#35477B', fontSize: 16 }}>INR {activePipelineValue.toLocaleString('en-IN')}</strong>
                  </div>
                  {pipelineStages.length ? <div role="img" aria-label={`Active pipeline of INR ${activePipelineValue.toLocaleString('en-IN')} across ${openDeals.length} open deals`} style={{ display: 'grid', gap: 14, marginTop: 20 }}>
                    {pipelineStages.map((item, index) => {
                      const color = ['#35477B', '#312E81', '#60749A', '#75A99A'][index % 4];
                      return <div key={item.stage}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 10, marginBottom: 6, color: '#475569', fontSize: 12 }}><span style={{ fontWeight: 800 }}>{item.stage} <small style={{ color: '#7D8AA1', fontWeight: 600 }}>({item.count} {item.count === 1 ? 'deal' : 'deals'})</small></span><strong style={{ flexShrink: 0, color }}>{`INR ${item.value.toLocaleString('en-IN')}`}</strong></div>
                        <div style={{ height: 10, overflow: 'hidden', borderRadius: 99, background: '#E8EDF4' }}><div style={{ width: `${item.value > 0 ? Math.max(3, item.value / maxPipelineStageValue * 100) : 0}%`, height: '100%', borderRadius: 99, background: `linear-gradient(90deg,${color},${color}CC)`, transition: 'width .45s ease' }} /></div>
                      </div>;
                    })}
                  </div> : <div className="owner-empty owner-report-empty" style={{ minHeight: 150, marginTop: 14, padding: 18 }}><strong style={{ color: '#35477B', fontSize: 13 }}>No open deals in the pipeline</strong><span style={{ marginTop: 5, color: '#64748B', fontSize: 12 }}>Pipeline value will appear when your team records active deals.</span></div>}
                  <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8, marginTop: 18, paddingTop: 12, borderTop: '1px solid #E8EDF4', color: '#64748B', fontSize: 11 }}><span>{openDeals.length} open deals</span><span>Won value this period: <strong style={{ color: '#312E81' }}>INR {periodWonRevenue.toLocaleString('en-IN')}</strong></span></div>
                </article>

                <article style={{ minWidth: 0, padding: 20, border: '1px solid #DCE4F3', borderRadius: 17, background: 'linear-gradient(145deg,#FFF,#F7FAFF)' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12, flexWrap: 'wrap' }}>
                    <div><h3 style={{ margin: 0, color: '#24214F', fontSize: 16 }}>Revenue trend</h3><p style={{ margin: '4px 0 0', color: '#64748B', fontSize: 12 }}>Invoiced and collected revenue over the last 6 months</p></div>
                    <strong style={{ color: '#312E81', fontSize: 13 }}>Collected: INR {periodCollected.toLocaleString('en-IN')}</strong>
                  </div>
                  {trendMonths.some((month) => month.invoiced > 0 || month.collected > 0) ? <>
                    <svg viewBox="0 0 620 220" role="img" aria-label="Monthly invoiced and collected revenue" style={{ display: 'block', width: '100%', height: 'clamp(170px, 19vw, 220px)', marginTop: 14, overflow: 'visible' }}>
                      {[35, 80, 125, 170].map((y) => <line key={y} x1="34" y1={y} x2="600" y2={y} stroke="#E6EAF2" strokeDasharray="4 5" />)}
                      {(['invoiced', 'collected'] as const).map((series) => {
                        const points = trendMonths.map((month, index) => `${40 + index * (540 / Math.max(1, trendMonths.length - 1))},${172 - month[series] / trendMax * 128}`);
                        const color = series === 'invoiced' ? '#35477B' : '#312E81';
                        return <g key={series}>
                          <polyline points={points.join(' ')} fill="none" stroke={color} strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
                          {trendMonths.map((month, index) => { const x = 40 + index * (540 / Math.max(1, trendMonths.length - 1)); const y = 172 - month[series] / trendMax * 128; return <circle key={`${series}-${month.label}`} cx={x} cy={y} r="4.5" fill="#FFF" stroke={color} strokeWidth="2.5"><title>{`${month.label}: ${series} INR ${month[series].toLocaleString('en-IN')}`}</title></circle>; })}
                        </g>;
                      })}
                      {trendMonths.map((month, index) => <text key={month.label} x={40 + index * (540 / Math.max(1, trendMonths.length - 1))} y="202" fill="#64748B" fontSize="10" textAnchor="middle">{month.label}</text>)}
                    </svg>
                    <div style={{ display: 'flex', gap: 18, flexWrap: 'wrap', marginTop: 4, color: '#64748B', fontSize: 11 }}><span><i style={{ display: 'inline-block', width: 8, height: 8, marginRight: 6, borderRadius: '50%', background: '#35477B' }} />Invoiced</span><span><i style={{ display: 'inline-block', width: 8, height: 8, marginRight: 6, borderRadius: '50%', background: '#312E81' }} />Collected</span><span style={{ marginLeft: 'auto' }}>This period invoiced: <strong style={{ color: '#35477B' }}>INR {periodInvoiced.toLocaleString('en-IN')}</strong></span>
                    </div>
                  </> : <div className="owner-empty owner-report-empty" style={{ minHeight: 150, marginTop: 14, padding: 18 }}><strong style={{ color: '#312E81', fontSize: 13 }}>No revenue records yet</strong><span style={{ marginTop: 5, color: '#64748B', fontSize: 12 }}>Revenue trends will appear when invoices or verified payments are recorded.</span></div>}
                </article>
              </section>

              <section className="owner-overview-lower">
                <article style={{ padding: 20, border: '1px solid #CFFAFE', borderRadius: 17, background: 'linear-gradient(145deg,#FFF,#F0FDFF)' }}><div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'start', gap: 10 }}><div><h3 style={{ margin: 0, color: '#164E63', fontSize: 16 }}>Team overview</h3><p style={{ margin: '4px 0 0', color: '#64748B', fontSize: 12 }}>{staff.length} members Â· all company accounts</p></div><button type="button" onClick={() => navigateOwner('owner', 'employee-oversight')} style={{ padding: '7px 10px', border: '1px solid #A5F3FC', borderRadius: 9, color: '#0E7490', background: '#FFF', fontSize: 11, fontWeight: 800, cursor: 'pointer' }}>View team</button></div><div style={{ display: 'grid', gridTemplateColumns: 'repeat(3,minmax(0,1fr))', gap: 8, margin: '16px 0' }}>{[{ label: 'Admins', value: dashboardRoleCounts[0].count }, { label: 'Managers', value: dashboardRoleCounts[1].count }, { label: 'Sales', value: dashboardRoleCounts[2].count }].map((item) => <div key={item.label} style={{ padding: '11px 12px', borderRadius: 11, background: '#FFFFFFD9', border: '1px solid #E0F2FE' }}><div style={{ color: '#64748B', fontSize: 10, fontWeight: 800 }}>{item.label}</div><strong style={{ display: 'block', marginTop: 4, color: '#164E63', fontSize: 21 }}>{item.value}</strong></div>)}</div><p style={{ margin: '-5px 0 13px', color: '#64748B', fontSize: 10 }}>Admins {dashboardRoleCounts[0].active} active / {dashboardRoleCounts[0].inactive} inactive Â· Managers {dashboardRoleCounts[1].active} / {dashboardRoleCounts[1].inactive} Â· Sales {dashboardRoleCounts[2].active} / {dashboardRoleCounts[2].inactive}</p><div style={{ display: 'grid', gap: 10 }}>{dashboardRoleCounts.map((item) => <div key={item.label}><div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4, color: '#475569', fontSize: 11, fontWeight: 750 }}><span>{item.label}</span><span>{item.count} Â· {staff.length ? Math.round(item.count / staff.length * 100) : 0}%</span></div><div style={{ height: 7, borderRadius: 99, background: '#E2E8F0' }}><div style={{ width: `${staff.length ? item.count / staff.length * 100 : 0}%`, height: '100%', borderRadius: 99, background: item.color }} /></div></div>)}</div><p style={{ margin: '13px 0 0', color: '#64748B', fontSize: 11 }}>Active {activeStaff.length} <span style={{ color: '#CBD5E1' }}>Â·</span> Inactive {inactiveStaff.length} <span style={{ color: '#CBD5E1' }}>Â·</span> Pending {pendingStaff.length}</p></article>
                <article style={{ padding: 20, border: '1px solid #E9D5FF', borderRadius: 17, background: 'linear-gradient(145deg,#FFF,#FAF5FF)' }}><div><h3 style={{ margin: 0, color: '#581C87', fontSize: 16 }}>Project overview</h3><p style={{ margin: '4px 0 14px', color: '#64748B', fontSize: 12 }}>Customer submitted requirements Â· {dashboardDateFilter.toLowerCase()}</p></div><div className="owner-project-grid"><div><h4 style={{ margin: '0 0 10px', color: '#475569', fontSize: 11 }}>Platforms</h4><div style={{ display: 'grid', gap: 9 }}>{platformDistribution.map((item) => <div key={item.label}><div style={{ display: 'flex', justifyContent: 'space-between', gap: 6, marginBottom: 4, color: '#475569', fontSize: 10, fontWeight: 750 }}><span>{item.label}</span><span>{item.count}</span></div><div style={{ height: 6, borderRadius: 99, background: '#EDE9FE' }}><div style={{ width: `${dashboardPeriodCount ? Math.min(100, item.count / dashboardPeriodCount * 100) : 0}%`, height: '100%', borderRadius: 99, background: item.color }} /></div></div>)}</div></div><div><h4 style={{ margin: '0 0 10px', color: '#475569', fontSize: 11 }}>Project types</h4><div style={{ display: 'grid', gap: 9 }}>{projectDistribution.map((item) => <div key={item.label}><div style={{ display: 'flex', justifyContent: 'space-between', gap: 6, marginBottom: 4, color: '#475569', fontSize: 10, fontWeight: 750 }}><span>{item.label}</span><span>{item.count}</span></div><div style={{ height: 6, borderRadius: 99, background: '#EDE9FE' }}><div style={{ width: `${dashboardPeriodCount ? Math.min(100, item.count / dashboardPeriodCount * 100) : 0}%`, height: '100%', borderRadius: 99, background: item.color }} /></div></div>)}</div></div></div><p style={{ margin: '13px 0 0', color: '#64748B', fontSize: 10 }}>A project can include multiple platforms; each enquiry counts once in total enquiries.</p></article>
              </section>

              <section className="owner-overview-pair owner-overview-recent">
                <article style={{ minWidth: 0, padding: 20, border: '1px solid #DCE4F3', borderRadius: 17, background: '#FFF' }}><div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, marginBottom: 12 }}><div><h3 style={{ margin: 0, color: '#24214F', fontSize: 16 }}>Recent enquiries</h3><p style={{ margin: '4px 0 0', color: '#64748B', fontSize: 12 }}>Latest 5 Â· newest first</p></div><button type="button" onClick={() => navigateOwner('owner', 'lead-all')} style={{ padding: '8px 11px', border: '1px solid #C7D2FE', borderRadius: 9, color: '#4338CA', background: '#F8F7FF', fontSize: 11, fontWeight: 800, cursor: 'pointer' }}>All enquiries</button></div><div style={{ overflowX: 'auto' }}><table style={{ width: '100%', minWidth: 650, borderCollapse: 'collapse', fontSize: 12 }}><thead><tr style={{ color: '#64748B', background: '#F8FAFC', textAlign: 'left' }}>{['Lead ID', 'Customer / project', 'Platform', 'Received', 'Status', ''].map((label, index) => <th key={`${label}-${index}`} style={{ padding: '10px 9px', fontSize: 10, fontWeight: 850 }}>{label}</th>)}</tr></thead><tbody>{recentEnquiries.map((lead: any) => <tr key={lead._id} style={{ borderTop: '1px solid #EEF2F7' }}><td style={{ padding: '11px 9px', color: '#4338CA', fontWeight: 850 }}>{lead.leadId || 'â€”'}</td><td style={{ padding: '11px 9px' }}><strong style={{ display: 'block', color: '#26324B' }}>{lead.customerName || 'Customer'}</strong><span style={{ color: '#64748B', fontSize: 11 }}>{lead.productInterestedIn || 'Project details pending'}</span></td><td style={{ padding: '11px 9px', color: '#475569' }}>{splitRequirement(lead.sourcePlatform || lead.platform).join(', ') || 'â€”'}</td><td style={{ padding: '11px 9px', color: '#64748B' }}>{lead.createdAt ? new Date(lead.createdAt).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : 'â€”'}</td><td style={{ padding: '11px 9px' }}><span style={{ padding: '5px 8px', borderRadius: 99, color: lead.lifecycleStage === 'Won' ? '#312E81' : lead.lifecycleStage === 'Lost' ? '#312E81' : '#4338CA', background: lead.lifecycleStage === 'Won' ? '#ECFDF5' : lead.lifecycleStage === 'Lost' ? '#FFF1F2' : '#EEF2FF', fontSize: 10, fontWeight: 850 }}>{lead.lifecycleStage || 'New'}</span></td><td style={{ padding: '11px 9px' }}><button type="button" disabled={!lead.leadId} onClick={() => lead.leadId && navigateOwner('owner', 'lead-details', lead.leadId)} style={{ padding: '6px 9px', border: '1px solid #DCE4F3', borderRadius: 8, color: '#3730A3', background: '#FFF', fontSize: 10, fontWeight: 800, cursor: 'pointer' }}>View</button></td></tr>)}{recentEnquiries.length === 0 && <tr><td colSpan={6} style={{ padding: 30, textAlign: 'center', color: '#64748B' }}>No enquiries found for this date range.</td></tr>}</tbody></table></div></article>
                <article style={{ padding: 20, border: '1px solid #FDE68A', borderRadius: 17, background: 'linear-gradient(145deg,#FFF,#FFFCF2)' }}><div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'start', gap: 8 }}><div><h3 style={{ margin: 0, color: '#78350F', fontSize: 16 }}>Recent business activity</h3><p style={{ margin: '4px 0 0', color: '#64748B', fontSize: 12 }}>Latest 5 important updates</p></div><button type="button" onClick={() => navigateOwner('owner', 'activity-monitoring')} style={{ padding: '7px 9px', border: '1px solid #FDE68A', borderRadius: 9, color: '#92400E', background: '#FFF', fontSize: 10, fontWeight: 800, cursor: 'pointer' }}>View all</button></div><div style={{ display: 'grid', gap: 0, marginTop: 13 }}>{dashboardActivities.map((activity: any, index: number) => <div key={`${activity.leadId}-${activity.createdAt}-${index}`} style={{ display: 'grid', gridTemplateColumns: '13px minmax(0,1fr)', gap: 9, padding: '10px 0', borderTop: index ? '1px solid #F1E8CF' : 0 }}><span style={{ width: 9, height: 9, marginTop: 4, borderRadius: '50%', background: ['#4F46E5','#06B6D4','#312E81','#8B5CF6','#312E81'][index % 5], boxShadow: '0 0 0 4px #FFFFFF' }} /><div><strong style={{ display: 'block', color: '#334155', fontSize: 11 }}>{activity.title}</strong><span style={{ display: 'block', marginTop: 3, color: '#64748B', fontSize: 10 }}>{activity.actor} Â· {activity.customerName || 'Customer'} Â· {activity.leadId}</span><time style={{ display: 'block', marginTop: 3, color: '#94A3B8', fontSize: 10 }}>{activity.createdAt ? new Date(activity.createdAt).toLocaleString('en-IN', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }) : 'â€”'}</time></div></div>)}{dashboardActivities.length === 0 && <div style={{ padding: '25px 8px', textAlign: 'center', color: '#64748B', fontSize: 12 }}>Recent lead activities will appear here.</div>}</div></article>
              </section>
              <div style={{ color: '#94A3B8', textAlign: 'right', fontSize: 10 }}>Company data refreshed {lastSyncedAt ? lastSyncedAt.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }) : 'when synced'} Â· totals are tenant-wide</div>
            </div>
          )}
          {['admin-directory', 'manager-management', 'sales-management'].includes(activeItem) && <nav aria-label="Team management pages" style={{ display: 'flex', flexWrap: 'wrap', gap: 8, margin: '0 0 16px', padding: 6, border: '1px solid #DCE4F3', borderRadius: 13, background: '#F3F5FB' }}>
            {[
              { id: 'admin-directory', label: 'Admin Management', path: 'admins' },
              { id: 'manager-management', label: 'Manager Management', path: 'managers' },
              { id: 'sales-management', label: 'Sales Management', path: 'sales' },
            ].map((tab) => <button key={tab.id} type="button" aria-current={activeItem === tab.id ? 'page' : undefined} onClick={() => navigateOwner('business-owner', tab.id)} style={{ padding: '10px 16px', border: activeItem === tab.id ? '1px solid #C7D2FE' : '1px solid transparent', borderRadius: 9, color: activeItem === tab.id ? '#3730A3' : '#64748B', background: activeItem === tab.id ? '#FFF' : 'transparent', boxShadow: activeItem === tab.id ? '0 3px 9px rgba(49,46,129,.09)' : 'none', fontSize: 13, fontWeight: 850, cursor: 'pointer' }}>{tab.label}</button>)}
          </nav>}

          {activeItem === 'admin-details' && <section className="owner-admin-details-layout" style={{ display: 'grid', gap: 16 }}>
            <button type="button" aria-label="Back to All Admins" title="Back to All Admins" onClick={() => navigateOwner('business-owner', 'admin-directory')} style={{ justifySelf: 'start', width: 36, height: 36, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', border: '1px solid #CBD5E1', borderRadius: 9, color: '#3730A3', background: '#FFF', fontSize: 18, fontWeight: 800, lineHeight: 1, cursor: 'pointer' }}>←</button>
            {!selectedAdmin ? <div role="alert" style={{ padding: 20, border: '1px solid #FECACA', borderRadius: 12, color: '#991B1B', background: '#FEF2F2' }}>This Admin record was not found in your company. <button type="button" onClick={() => navigateOwner('business-owner', 'admin-directory')} style={{ marginLeft: 8, border: 0, color: '#3730A3', background: 'transparent', fontWeight: 800, cursor: 'pointer' }}>Return to Admin Management</button></div> : <>
              <section className="owner-admin-profile-info" aria-label="Admin information"><h3>Admin information</h3><dl>{[
                ['Department', selectedAdmin.department || 'Not provided'], ['Designation', selectedAdmin.designation || 'Not provided'],
                ['Joining date', selectedAdmin.joiningDate ? new Date(selectedAdmin.joiningDate).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : 'Not provided'],
                ['Account created', selectedAdmin.createdAt ? new Date(selectedAdmin.createdAt).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : 'Not recorded'],
                ['Last login', selectedAdmin.lastLogin ? new Date(selectedAdmin.lastLogin).toLocaleString('en-IN') : 'No sign-in yet'],
                ['Invitation', selectedAdmin.invitationStatus || 'Not required'],
              ].map(([label, value]) => <div key={String(label)}><dt>{label}</dt><dd>{value}</dd></div>)}</dl></section>
              <section className="owner-admin-reporting" aria-labelledby="owner-admin-reporting-heading">
                <div className="owner-admin-reporting-heading">
                  <div><h3 id="owner-admin-reporting-heading">Reporting team</h3><p>Managers and their sales employees reporting to this Admin.</p></div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '6px 10px', border: '1px solid #CBD5E1', borderRadius: 8, background: '#F8FAFC' }}><Search size={13} color="#64748B" /><input aria-label="Filter reporting managers" value={recordSearch} onChange={(e) => setRecordSearch(e.target.value)} placeholder="Search manager..." style={{ border: 0, outline: 0, background: 'transparent', fontSize: 12, width: 150 }} /></div>
                    <div className="owner-admin-team-counts"><span><strong>{selectedAdminManagers.length}</strong> managers</span><span><strong>{selectedAdminManagers.filter((member: any) => member.isActive !== false && member.accountStatus === 'Approved').length}</strong> active</span><span><strong>{selectedAdminSales.length}</strong> sales employees</span></div>
                  </div>
                </div>
                {selectedAdminManagers.length ? <div className="owner-admin-reporting-table-wrap"><table className="owner-admin-reporting-table"><thead><tr><th>Manager</th><th>Sales employees</th><th>Account status</th><th>Actions</th></tr></thead><tbody>{selectedAdminManagers.filter((manager: any) => { const q = recordSearch.trim().toLowerCase(); if (!q) return true; return [manager.name, manager.employeeId, manager.email, manager.mobile].some((v) => String(v || '').toLowerCase().includes(q)); }).map((manager: any) => {
                  const managerSales = selectedAdminSales.filter((employee: any) => String(employee.reportingManagerId?._id || employee.reportingManagerId || employee.managerId?._id || employee.managerId || employee.reportingTo?._id || employee.reportingTo || '') === String(manager._id) || String(employee.reportingManagerName || '').trim().toLowerCase() === String(manager.name || '').trim().toLowerCase());
                  const managerStatus = manager.isActive === false ? 'Inactive' : manager.accountStatus === 'Pending' ? 'Pending' : 'Active';
                  const expanded = expandedAdminManagerId === String(manager._id);
                  const memberIds = new Set([String(manager._id), ...managerSales.map((employee: any) => String(employee._id))]);
                  const currentTasks = (teamTasks as any[]).filter((task: any) => memberIds.has(String(task.assignedTo?._id || task.assignedTo || '')) && !['Completed', 'Cancelled'].includes(String(task.status || ''))).sort((a: any, b: any) => new Date(a.dueDate || 0).getTime() - new Date(b.dueDate || 0).getTime());
                  const managerHistory = [
                    ...(teamTasks as any[]).filter((task: any) => memberIds.has(String(task.assignedTo?._id || task.assignedTo || ''))).map((task: any) => ({ key: `task-${task._id}`, title: `Task: ${task.title || task.taskType || 'Task'}`, detail: `${task.assignedTo?.name || task.assignedToName || manager.name} Â· ${task.status || 'Status unavailable'}`, at: task.updatedAt || task.createdAt || task.dueDate })),
                    ...(followUps as any[]).filter((followUp: any) => memberIds.has(String(followUp.employee?._id || followUp.employee || ''))).map((followUp: any) => ({ key: `followup-${followUp._id}`, title: `Follow-up: ${followUp.customerName || 'Customer'}`, detail: `${followUp.employee?.name || followUp.employeeName || manager.name} Â· ${followUp.status || followUp.followUpType || 'Follow-up'}`, at: followUp.updatedAt || followUp.createdAt || followUp.followUpDate })),
                    ...leads.flatMap((lead: any) => (lead.assignmentHistory || []).filter((entry: any) => String(entry.toManager || '').toLowerCase() === String(manager.name || '').toLowerCase() || String(entry.fromManager || '').toLowerCase() === String(manager.name || '').toLowerCase() || String(entry.assignedBy || '').toLowerCase() === String(manager.name || '').toLowerCase()).map((entry: any, index: number) => ({ key: `lead-${lead._id}-${index}`, title: `Lead assignment: ${lead.leadId || lead.customerName || 'Lead'}`, detail: entry.note || `${entry.fromManager || 'Unassigned'} â†’ ${entry.toManager || 'Unassigned'}`, at: entry.timestamp }))),
                  ].filter((entry: any) => entry.at).sort((a: any, b: any) => new Date(b.at).getTime() - new Date(a.at).getTime());
                  const openManagerDetails = () => setManagerQuickView({ manager, employees: managerSales, tasks: currentTasks, history: managerHistory, status: managerStatus });
                  return <React.Fragment key={manager._id}><tr className={expanded ? 'is-expanded' : ''}><td><button className="owner-admin-reporting-manager-toggle" type="button" aria-expanded={expanded} onClick={() => setExpandedAdminManagerId(expanded ? '' : String(manager._id))}><span className="owner-admin-reporting-chevron">{expanded ? 'v' : '>'}</span><span><strong>{manager.name || 'Unnamed manager'}</strong><small>{manager.employeeId || 'Manager ID unavailable'} | {manager.email || 'No email'}{manager.mobile ? ` | ${manager.mobile}` : ''}</small></span></button></td><td><strong>{managerSales.length}</strong> {managerSales.length === 1 ? 'employee' : 'employees'}</td><td><span className={`owner-admin-status is-${managerStatus.toLowerCase()}`}>{managerStatus}</span></td><td><div className="owner-admin-row-actions"><button className="owner-admin-reporting-details" type="button" onClick={openManagerDetails}>Details</button><button type="button" onClick={() => openStaffEditor(manager)}>Edit</button><button type="button" onClick={() => { setResetTarget(manager); setResetPassword(''); setConfirmResetPassword(''); }}>Password</button><button type="button" onClick={() => { setStaffAccessChange({ _id: manager._id, name: manager.name, email: manager.email, activate: managerStatus === 'Inactive', role: 'Sales Manager' }); setAdminDeactivateReason(''); }}>{managerStatus === 'Inactive' ? 'Activate' : 'Suspend'}</button><button className="is-danger" type="button" disabled={saving || managerSales.length > 0} title={managerSales.length ? 'Reassign this managerâ€™s sales employees before deleting the manager.' : 'Delete manager'} onClick={() => { setDeleteStaffTarget(manager); setDeleteStaffEmail(''); }}>Delete</button></div></td></tr>{expanded && <tr className="owner-admin-reporting-expanded"><td colSpan={4}><div className="owner-admin-manager-expanded-panel"><section className="owner-admin-manager-expanded-section"><h4>Sales employees <span>{managerSales.length}</span></h4>{managerSales.length ? <div className="owner-admin-reporting-employees"><table><thead><tr><th>Employee</th><th>Employee ID</th><th>Email</th><th>Mobile</th><th>Status</th><th>Actions</th></tr></thead><tbody>{managerSales.map((employee: any) => { const employeeStatus = employee.isActive === false ? 'Inactive' : employee.accountStatus === 'Pending' ? 'Pending' : 'Active'; return <tr key={employee._id}><td><strong>{employee.name || 'Unnamed employee'}</strong></td><td>{employee.employeeId || 'â€”'}</td><td>{employee.email || 'â€”'}</td><td>{employee.mobile || 'â€”'}</td><td><span className={`owner-admin-status is-${employeeStatus.toLowerCase()}`}>{employeeStatus}</span></td><td><div className="owner-admin-row-actions"><button type="button" onClick={() => setStaffDetails({ ...employee, ownerSalesPerformance: salesEmployeeStats.get(String(employee._id)) })}>Details</button><button type="button" onClick={() => openStaffEditor(employee)}>Edit</button><button type="button" onClick={() => { setResetTarget(employee); setResetPassword(''); setConfirmResetPassword(''); }}>Password</button><button type="button" onClick={() => { setStaffAccessChange({ _id: employee._id, name: employee.name, email: employee.email, activate: employeeStatus === 'Inactive', role: 'Sales Employee' }); setAdminDeactivateReason(''); }}>{employeeStatus === 'Inactive' ? 'Activate' : 'Suspend'}</button><button className="is-danger" type="button" disabled={saving} onClick={() => { setDeleteStaffTarget(employee); setDeleteStaffEmail(''); }}>Delete</button></div></td></tr>; })}</tbody></table></div> : <p className="owner-admin-empty-team">No sales employees are currently assigned to this manager.</p>}</section><section className="owner-admin-manager-expanded-section"><h4>Current tasks <span>{currentTasks.length}</span></h4>{currentTasks.length ? <div className="owner-admin-manager-task-list">{currentTasks.map((task: any) => <div key={task._id}><span><strong>{task.title || task.taskType || 'Task'}</strong><small>Assigned to {task.assignedTo?.name || task.assignedToName || manager.name}</small></span><span className="owner-admin-task-due"><strong>{task.status || 'Pending'}</strong><small>{task.dueDate ? new Date(task.dueDate).toLocaleString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : 'No due date'}</small></span></div>)}</div> : <p className="owner-admin-empty-team">No open tasks for this manager or their sales employees.</p>}</section><section className="owner-admin-manager-expanded-section"><h4>Activity history <span>{managerHistory.length}</span></h4>{managerHistory.length ? <div className="owner-admin-manager-history">{managerHistory.map((entry: any) => <div key={entry.key}><span><strong>{entry.title}</strong><small>{entry.detail}</small></span><time>{new Date(entry.at).toLocaleString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })}</time></div>)}</div> : <p className="owner-admin-empty-team">No task, follow-up or assignment history is recorded for this team.</p>}</section><button className="owner-admin-reporting-details owner-admin-manager-open-details" type="button" onClick={openManagerDetails}>Open full manager profile</button></div></td></tr>}</React.Fragment>;
                })}</tbody></table></div> : <div className="owner-admin-empty-team owner-admin-no-managers">No managers are currently linked to this Admin.</div>}
              </section>
            </>}
          </section>}

          {activeItem === 'admin-details' && selectedAdmin && companyUnassignedManagers.length > 0 && <section className="owner-admin-unassigned-managers"><div><h3>Managers not assigned to an Admin</h3><p>Assign an active manager here to include them in this Adminâ€™s reporting team.</p></div>{companyUnassignedManagers.map((manager: any) => {
            const managerActive = manager.isActive !== false;
            const memberCount = managerTeams.find((team: any) => String(team.manager._id) === String(manager._id))?.executives.length || 0;
            return <div className="owner-admin-unassigned-row" key={manager._id}><span><strong>{manager.name || 'Unnamed manager'}</strong><small>{manager.employeeId || manager.email || 'Manager ID unavailable'} Â· {memberCount} sales employees Â· {manager.accountStatus || 'Approved'}</small></span><button type="button" disabled={saving || !managerActive || adminStatusOf(selectedAdmin) !== 'Active'} onClick={() => void handleAssignManagerToAdmin(selectedAdmin, manager)}>{saving ? 'Savingâ€¦' : 'Assign to this Admin'}</button></div>;
          })}</section>}

          {activeItem === 'admin-details' && selectedAdmin && (() => {
            const needsReportingLine = salesExecutives.filter((employee: any) => {
              const stats = salesEmployeeStats.get(String(employee._id));
              return !stats?.admin || String(stats.admin._id) !== String(selectedAdmin._id) || !stats?.manager;
            });
            const assignableManagers = selectedAdminManagers.filter((manager: any) => manager.isActive !== false && manager.accountStatus === 'Approved');
            return needsReportingLine.length > 0 ? <section className="owner-admin-unassigned-managers owner-admin-unassigned-sales"><div><h3>Sales employee assignments</h3><p>Assign an employee directly to this Admin or move them to one of its active managers. Changes are saved to the company database.</p></div>{needsReportingLine.map((employee: any) => {
              const managerId = adminAssignmentManagerIds[String(employee._id)] || '';
              return <div className="owner-admin-unassigned-row" key={employee._id}><span><strong>{employee.name || 'Unnamed sales employee'}</strong><small>{employee.employeeId || employee.email || 'Employee ID unavailable'} · {employee.email || 'No email'} · Current manager: {salesEmployeeStats.get(String(employee._id))?.manager?.name || 'Unassigned'}</small></span><div className="owner-admin-assignment-controls"><select aria-label={`Reporting manager for ${employee.name || 'sales employee'}`} value={managerId} disabled={saving || adminStatusOf(selectedAdmin) !== 'Active'} onChange={(event) => setAdminAssignmentManagerIds((current) => ({ ...current, [String(employee._id)]: event.target.value }))}><option value="">Report directly to this Admin</option>{assignableManagers.map((manager: any) => <option key={manager._id} value={String(manager._id)}>{manager.name} · {manager.email}</option>)}</select><button type="button" disabled={saving || employee.isActive === false || adminStatusOf(selectedAdmin) !== 'Active' || (!!managerId && !assignableManagers.some((manager: any) => String(manager._id) === managerId))} onClick={() => void handleAssignSalesEmployeeForAdmin(selectedAdmin, employee, managerId)}>{saving ? 'Saving…' : managerId ? 'Assign to manager' : 'Assign to Admin'}</button></div></div>;
            })}</section> : null;
          })()}

          {activeItem === 'manager-details' && <section className="owner-manager-detail-page">
            <button className="owner-manager-back" type="button" onClick={() => {
              const adminId = String(selectedManager?.reportingAdminId?._id || selectedManager?.reportingAdminId || '');
              navigateOwner('business-owner', adminId ? 'admin-details' : 'manager-management', adminId || undefined);
            }}>â† {selectedManager?.reportingAdminId ? 'Back to Admin details' : 'All Managers'}</button>
            {!selectedManager ? <div className="owner-manager-detail-empty">This Manager record was not found in your company. <button type="button" onClick={() => navigateOwner('business-owner', 'manager-management')}>Return to Manager Management</button></div> : <>
              {(() => {
                const reportingAdminId = String(selectedManager.reportingAdminId?._id || selectedManager.reportingAdminId || '');
                const reportingAdmin = admins.find((admin: any) => String(admin._id) === reportingAdminId) || admins.find((admin: any) => normalizedManagerName(admin.name) === normalizedManagerName(selectedManager.reportingAdminName));
                const teamStats = selectedManagerEmployees.map((employee: any) => salesEmployeeStats.get(String(employee._id))).filter(Boolean);
                const assignedLeads = teamStats.reduce((sum: number, stats: any) => sum + stats.assigned.length, 0);
                const wonLeads = teamStats.reduce((sum: number, stats: any) => sum + stats.won, 0);
                const activeEmployees = selectedManagerEmployees.filter((employee: any) => salesEmployeeStatus(employee) === 'Active').length;
                const managerStatus = selectedManager.isActive === false ? 'Inactive' : selectedManager.accountStatus === 'Pending' ? 'Pending' : 'Active';
                return <>
                  <header className="owner-manager-detail-hero"><div><span>MANAGER PROFILE Â· {selectedManager.employeeId || 'Manager ID unavailable'}</span><h2>{selectedManager.name || 'Manager'}</h2><p>{selectedManager.email || 'No email'}{selectedManager.mobile ? ` Â· ${selectedManager.mobile}` : ''}</p></div><span className={`owner-admin-status is-${managerStatus.toLowerCase()}`}>{managerStatus}</span></header>
                  <section className="owner-manager-detail-summary" aria-label="Manager team summary">
                    {[['Sales employees', selectedManagerEmployees.length], ['Active employees', activeEmployees], ['Assigned leads', assignedLeads], ['Won leads', wonLeads]].map(([label, value]) => <article key={String(label)}><span>{label}</span><strong>{value}</strong></article>)}
                  </section>
                  <section className="owner-manager-detail-info"><h3>Manager information</h3><div className="owner-manager-info-grid">
                    {[['Reporting Admin', reportingAdmin?.name || selectedManager.reportingAdminName || 'Not assigned'], ['Department', getStaffDepartment(selectedManager) || 'Sales'], ['Designation', selectedManager.designation || selectedManager.role], ['Joined', selectedManager.joiningDate || selectedManager.createdAt ? new Date(selectedManager.joiningDate || selectedManager.createdAt).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : 'â€”'], ['Availability', selectedManager.availabilityStatus || 'Not set'], ['Last login', selectedManager.lastLogin ? new Date(selectedManager.lastLogin).toLocaleString('en-IN') : 'No sign-in yet']].map(([label, value]) => <div key={String(label)}><small>{label}</small><strong>{value}</strong></div>)}
                  </div></section>
                  <section className="owner-manager-team-detail"><div className="owner-manager-team-heading"><div><h3>Assigned Sales Employees</h3><p>Sales team currently reporting to {selectedManager.name}.</p></div><strong>{selectedManagerEmployees.length} members</strong></div>
                    {selectedManagerEmployees.length ? <div className="owner-manager-employee-grid">{selectedManagerEmployees.map((employee: any) => {
                      const stats = salesEmployeeStats.get(String(employee._id));
                      const employeeStatus = salesEmployeeStatus(employee);
                      return <article key={employee._id} className="owner-manager-employee-card"><header><div><h4>{employee.name || 'Unnamed employee'}</h4><p>{employee.employeeId || 'Employee ID unavailable'} Â· {employee.email || 'No email'}</p></div><span className={`owner-admin-status is-${employeeStatus.toLowerCase()}`}>{employeeStatus}</span></header><div className="owner-manager-employee-contact">{employee.mobile || 'No mobile on file'} Â· {employee.department || 'Sales'} Â· {employee.designation || employee.role}</div><div className="owner-manager-employee-stats"><span><small>Assigned leads</small><strong>{stats?.assigned.length || 0}</strong></span><span><small>Won</small><strong>{stats?.won || 0}</strong></span><span><small>Active</small><strong>{stats?.active || 0}</strong></span><span><small>Follow-ups</small><strong>{stats?.pendingFollowUps || 0}</strong></span></div><footer><span>Monthly target <strong>{Number(employee.monthlySalesTarget || 0).toLocaleString('en-IN')}</strong></span><span>Joined {employee.joiningDate || employee.createdAt ? new Date(employee.joiningDate || employee.createdAt).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : 'â€”'}</span></footer></article>;
                    })}</div> : <div className="owner-admin-empty-team owner-admin-no-managers">No sales employees are currently assigned to this manager.</div>}
                  </section>
                </>;
              })()}
            </>}
          </section>}

          {activeItem === 'admin-directory' && (
            <div className="owner-admin-console" style={{ display: 'flex', flexDirection: 'column', gap: '15px' }}>
              <div className="owner-admin-summary">
                {[
                  { label: 'Total admins', value: admins.length },
                  { label: 'Active', value: activeAdminsCount },
                  { label: 'Inactive', value: inactiveAdminsCount },
                  { label: 'Pending invitations', value: pendingAdminsCount },
                ].map((card, index) => <article key={card.label} className={`owner-admin-summary-card ${['tone-total', 'tone-active', 'tone-inactive', 'tone-pending'][index]}`} style={{ borderTop: '3px solid #312E81', color: '#312E81' }}><span>{card.label}</span><strong style={{ color: '#312E81' }}>{card.value}</strong></article>)}
              </div>

              <section style={{ padding: '17px', borderRadius: '16px', border: '1px solid #E2E8F0', background: '#FFF', boxShadow: '0 9px 24px rgba(30,41,59,.045)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'start', gap: '12px', flexWrap: 'wrap', marginBottom: '14px' }}>
                  <div><h3 style={{ margin: 0, color: '#1E1B4B', fontSize: '18px', fontWeight: 900 }}>All Admins <span style={{ color: '#64748B', fontWeight: 700 }}>({filteredAdmins.length})</span></h3><p style={{ margin: '4px 0 0', color: '#64748B', fontSize: '12px' }}>Company-scoped Admins and their reporting teams.</p></div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', alignItems: 'center' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '7px', padding: '9px 11px', border: '1px solid #CBD5E1', borderRadius: '9px', background: '#F8FAFC' }}><Search size={15} color="#64748B" /><input aria-label="Search admins by name, ID, email or mobile" value={adminSearch} onChange={(event) => { setAdminSearch(event.target.value); setAdminPage(1); }} placeholder="Name, Admin ID, email or mobile" style={{ width: '220px', border: 0, outline: 0, background: 'transparent', color: '#1E293B', fontSize: '13px' }} /></div>
                    <select aria-label="Filter admin status" value={adminStatusFilter} onChange={(event) => { setAdminStatusFilter(event.target.value); setAdminPage(1); }} style={{ padding: '9px 11px', border: '1px solid #CBD5E1', borderRadius: '9px', background: '#FFF', color: '#334155', fontSize: '12px', fontWeight: 700 }}>{['All statuses', 'Active', 'Inactive', 'Pending'].map((status) => <option key={status}>{status}</option>)}</select>
                    <select aria-label="Filter admin department" value={adminDepartmentFilter} onChange={(event) => { setAdminDepartmentFilter(event.target.value); setAdminPage(1); }} style={{ padding: '9px 11px', border: '1px solid #CBD5E1', borderRadius: '9px', background: '#FFF', color: '#334155', fontSize: '12px', fontWeight: 700 }}>{['All departments', ...adminDepartments].map((department) => <option key={department}>{department}</option>)}</select>
                    <input aria-label="Filter by joining month" type="month" value={adminJoiningMonth} onChange={(event) => { setAdminJoiningMonth(event.target.value); setAdminPage(1); }} style={{ padding: '8px 10px', border: '1px solid #CBD5E1', borderRadius: '9px', background: '#FFF', color: '#334155', fontSize: '12px' }} />
                    <select aria-label="Sort admins" value={adminSort} onChange={(event) => { setAdminSort(event.target.value); setAdminPage(1); }} style={{ padding: '9px 11px', border: '1px solid #CBD5E1', borderRadius: '9px', background: '#FFF', color: '#334155', fontSize: '12px', fontWeight: 700 }}>{['Newest joining date', 'Oldest joining date', 'Name Aâ€“Z', 'Name Zâ€“A'].map((sort) => <option key={sort}>{sort}</option>)}</select>
                  </div>
                </div>
                                <div style={{ overflowX: 'auto', border: '1px solid #E2E8F0', borderRadius: '12px' }}><table style={{ width: '100%', minWidth: '1120px', borderCollapse: 'collapse', fontSize: '13px' }}>
                  <thead><tr style={{ textAlign: 'left', color: '#475569', background: 'linear-gradient(90deg,#EEF2FF,#F8FAFC)' }}>{['Admin ID', 'Admin name & email', 'Mobile', 'Department', 'Managers / sales team', 'Account status', 'Joining date', 'Actions'].map((label) => <th key={label} style={{ padding: '12px 13px', fontSize: '10px', textTransform: 'uppercase', letterSpacing: '.04em' }}>{label}</th>)}</tr></thead>
                  <tbody>{visibleAdmins.map((admin: any, index: number) => { const status = adminStatusOf(admin); const statusColor = status === 'Active' ? '#312E81' : status === 'Inactive' ? '#312E81' : '#312E81'; const managerCount = managersForAdmin(admin).length; const salesCount = salesForAdmin(admin).length; const openAdminDetails = () => navigateOwner('business-owner', 'admin-details', String(admin._id)); return <tr key={admin._id} className="owner-admin-clickable-row" role="link" tabIndex={0} aria-label={`Open ${admin.name || 'Admin'} details, ${managerCount} managers and ${salesCount} sales employees`} onClick={(event) => { if (!(event.target as HTMLElement).closest('button')) openAdminDetails(); }} onKeyDown={(event) => { if ((event.key === 'Enter' || event.key === ' ') && event.target === event.currentTarget) { event.preventDefault(); openAdminDetails(); } }} style={{ borderTop: '1px solid #E9EDF5', background: index % 2 ? '#FCFCFF' : '#FFF' }}>
                    <td style={{ padding: '12px 13px', color: '#4F46E5', fontWeight: 850 }}>{admin.employeeId || 'â€”'}</td>
                    <td style={{ padding: '12px 13px' }}><button type="button" onClick={openAdminDetails} style={{ padding: 0, border: 0, color: '#1E1B4B', background: 'transparent', textAlign: 'left', cursor: 'pointer' }}><strong style={{ display: 'block', fontSize: '13px' }}>{admin.name}</strong><span style={{ color: '#64748B', fontSize: '12px' }}>{admin.email}</span></button></td>
                    <td style={{ padding: '12px 13px', color: '#334155' }}>{admin.mobile || 'â€”'}</td>
                    <td style={{ padding: '12px 13px', color: '#334155' }}>{admin.department || 'Administration'}<small style={{ display: 'block', marginTop: 3, color: '#64748B' }}>{admin.designation || 'Business Admin'}</small></td>
                    <td style={{ padding: '12px 13px', color: '#334155' }}><strong>{managerCount} managers</strong><small style={{ display: 'block', marginTop: 3, color: '#64748B' }}>{salesCount} sales employees</small></td>
                    <td style={{ padding: '12px 13px' }}><span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', padding: '5px 9px', borderRadius: '99px', color: statusColor, background: `${statusColor}14`, fontSize: '11px', fontWeight: 850 }}><i style={{ width: '7px', height: '7px', borderRadius: '50%', background: statusColor }} />{status}</span><small style={{ display: 'block', marginTop: 4, color: '#64748B' }}>Invite: {admin.invitationStatus || 'Not Required'}</small></td>
                    <td style={{ padding: '12px 13px', color: '#64748B', fontSize: '12px' }}>{admin.joiningDate ? new Date(admin.joiningDate).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : admin.createdAt ? new Date(admin.createdAt).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : 'â€”'}</td>
                    <td style={{ padding: '9px 12px' }}><div onClick={(event) => event.stopPropagation()} style={{ display: 'flex', flexWrap: 'nowrap', gap: '6px', alignItems: 'center' }}><button type="button" className="owner-admin-action-btn is-view" onClick={openAdminDetails} style={{ padding: '5px 10px', border: '1px solid #93C5FD', borderRadius: 7, color: '#1E40AF', background: '#DBEAFE', fontSize: 12, fontWeight: 700, lineHeight: 1.2, whiteSpace: 'nowrap', cursor: 'pointer' }}>View</button><button type="button" className="owner-admin-action-btn is-edit" disabled={saving} onClick={() => { setEditingAdmin(admin); setAdminEditForm({ department: admin.department || '', designation: admin.designation || '', name: admin.name || '', mobile: admin.mobile || '', joiningDate: admin.joiningDate ? new Date(admin.joiningDate).toISOString().slice(0, 10) : '' }); }} style={{ padding: '5px 10px', border: '1px solid #7DD3FC', borderRadius: 7, color: '#0369A1', background: '#E0F2FE', fontSize: 12, fontWeight: 700, lineHeight: 1.2, whiteSpace: 'nowrap', cursor: 'pointer' }}>Edit</button>{admin.invitationStatus === 'Pending' ? <button type="button" className="owner-admin-action-btn is-invite" disabled={saving} onClick={() => void handleResendAdminInvitation(admin)} style={{ padding: '5px 10px', border: '1px solid #FCD34D', borderRadius: 7, color: '#92400E', background: '#FEF3C7', fontSize: 12, fontWeight: 700, lineHeight: 1.2, whiteSpace: 'nowrap', cursor: 'pointer' }}>Resend invite</button> : <button type="button" className="owner-admin-action-btn is-password" disabled={saving || status !== 'Active'} onClick={() => void handleCreateAdminPasswordReset(admin)} style={{ padding: '5px 10px', border: '1px solid #C4B5FD', borderRadius: 7, color: '#5B21B6', background: '#EDE9FE', fontSize: 12, fontWeight: 700, lineHeight: 1.2, whiteSpace: 'nowrap', cursor: status !== 'Active' ? 'not-allowed' : 'pointer', opacity: status !== 'Active' ? 0.55 : 1 }}>Reset password</button>}{status === 'Active' ? <button type="button" className="owner-admin-action-btn is-deactivate" disabled={saving} onClick={() => { setStaffAccessChange({ _id: admin._id, name: admin.name, email: admin.email, activate: false, managerCount }); setAdminDeactivateReason(''); setReplacementAdminId(''); }} style={{ padding: '5px 10px', border: '1px solid #FCA5A5', borderRadius: 7, color: '#B91C1C', background: '#FEE2E2', fontSize: 12, fontWeight: 700, lineHeight: 1.2, whiteSpace: 'nowrap', cursor: 'pointer' }}>Deactivate</button> : status === 'Inactive' ? <button type="button" className="owner-admin-action-btn is-activate" disabled={saving} onClick={() => void handleAdminActive(admin._id, true)} style={{ padding: '5px 10px', border: '1px solid #86EFAC', borderRadius: 7, color: '#15803D', background: '#DCFCE7', fontSize: 12, fontWeight: 700, lineHeight: 1.2, whiteSpace: 'nowrap', cursor: 'pointer' }}>Activate</button> : null}</div></td>
                  </tr>; })}
                  {visibleAdmins.length === 0 && <tr><td colSpan={8} style={{ padding: '34px 16px', textAlign: 'center', color: '#64748B' }}>{admins.length ? 'No Admins match your search or filters.' : 'No Admin accounts in this company yet. Use Add Admin to send an invitation.'}</td></tr>}</tbody>
                </table></div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '10px', flexWrap: 'wrap', marginTop: '12px' }}><span style={{ color: '#64748B', fontSize: '11px' }}>Showing {filteredAdmins.length ? (Math.min(adminPage, adminPageCount) - 1) * adminPageSize + 1 : 0}â€“{Math.min(adminPage, adminPageCount) * adminPageSize} of {filteredAdmins.length} administrators Â· live tenant data</span><div style={{ display: 'flex', alignItems: 'center', gap: '7px' }}><label style={{ color: '#64748B', fontSize: 11 }}>Rows <select value={adminPageSize} onChange={(event) => { setAdminPageSize(Number(event.target.value)); setAdminPage(1); }} style={{ marginLeft: 5, padding: '7px 9px', border: '1px solid #CBD5E1', borderRadius: 8, background: '#FFF' }}><option value={10}>10</option><option value={25}>25</option><option value={50}>50</option></select></label><button type="button" disabled={adminPage <= 1} onClick={() => setAdminPage((page) => Math.max(1, page - 1))} style={{ padding: '7px 10px', border: '1px solid #CBD5E1', borderRadius: '8px', background: '#FFF', color: adminPage <= 1 ? '#94A3B8' : '#3730A3', fontSize: '11px', fontWeight: 800, cursor: adminPage <= 1 ? 'not-allowed' : 'pointer' }}>Previous</button><span style={{ minWidth: '52px', textAlign: 'center', color: '#475569', fontSize: '11px', fontWeight: 800 }}>{Math.min(adminPage, adminPageCount)} / {adminPageCount}</span><button type="button" disabled={adminPage >= adminPageCount} onClick={() => setAdminPage((page) => Math.min(adminPageCount, page + 1))} style={{ padding: '7px 10px', border: '1px solid #CBD5E1', borderRadius: '8px', background: '#FFF', color: adminPage >= adminPageCount ? '#94A3B8' : '#3730A3', fontSize: '11px', fontWeight: 800, cursor: adminPage >= adminPageCount ? 'not-allowed' : 'pointer' }}>Next</button></div></div>
              </section>
            </div>
          )}

          {activeItem === 'company-profile' && (
            <OwnerCompanyManagement tenant={tenant} auditLogs={config.auditLogs || []} apiBaseUrl={apiBaseUrl} token={token} onSaved={() => fetchDashboard(true)} />
          )}

          {false && activeItem === 'company-profile' && (
            <div className="owner-company-profile-layout">
              <form onSubmit={handleSaveCompany} style={{ display: 'grid', gap: '16px' }}>
                <section style={{ padding: '23px', borderRadius: '18px', color: '#FFF', background: 'radial-gradient(circle at 90% 0%,rgba(34,211,238,.32),transparent 27%),linear-gradient(115deg,#1E1B4B,#3730A3 60%,#4F46E5)', boxShadow: '0 15px 30px rgba(49,46,129,.16)', animation: 'ownerFadeUp .45s ease both' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '18px', flexWrap: 'wrap' }}><div style={{ display: 'flex', alignItems: 'center', gap: '15px' }}><div style={{ width: '58px', height: '58px', flexShrink: 0, display: 'grid', placeItems: 'center', borderRadius: '17px', border: '1px solid #FDE68A88', color: '#FDE68A', background: 'linear-gradient(145deg,#FFFFFF26,#FFFFFF0C)', boxShadow: '0 8px 20px #0B102A45', fontSize: '24px', fontWeight: 900 }}>{String(tenant.name || 'C').trim().charAt(0).toUpperCase()}</div><div><div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap', color: '#C7D2FE', fontSize: '11px', fontWeight: 900, letterSpacing: '.1em' }}>BUSINESS IDENTITY <span style={{ padding: '4px 8px', borderRadius: '99px', color: '#FEF3C7', background: '#FDE68A22', letterSpacing: 0 }}>COMPANY PROFILE</span></div><h2 style={{ margin: '5px 0', fontSize: '29px', fontWeight: 900 }}>{tenant.name || 'Your company'}</h2><p style={{ margin: 0, color: '#E0E7FF', fontSize: '14px' }}>Company ID Ã‚Â· {tenant.slug || String(tenant._id || '').slice(-8)} Ã‚Â· Keep legal, contact and regional information accurate.</p></div></div><div style={{ minWidth: '215px', padding: '14px 16px', border: '1px solid #FFFFFF30', borderRadius: '14px', background: 'linear-gradient(145deg,#FFFFFF1D,#FFFFFF0C)', boxShadow: '0 8px 20px #0B102A30' }}><div style={{ display: 'flex', justifyContent: 'space-between', color: '#FFF', fontSize: '13px', fontWeight: 800 }}><span>Profile completeness</span><span style={{ color: '#FDE68A', fontSize: '15px' }}>{profileCompletion}%</span></div><div style={{ height: '9px', marginTop: '9px', overflow: 'hidden', borderRadius: '99px', background: '#FFFFFF35' }}><div style={{ width: `${profileCompletion}%`, height: '100%', borderRadius: '99px', background: 'linear-gradient(90deg,#34D399,#FDE047)', transition: 'width .35s ease' }} /></div><div style={{ marginTop: '7px', color: '#E0E7FF', fontSize: '11px' }}>{profileCompletionCount} of {profileCompletionFields.length} profile details completed</div></div></div>
                </section>

                <section style={{ padding: '22px', borderRadius: '17px', border: '1px solid #DCE4F3', background: 'linear-gradient(145deg,#FFF,#FAFBFF)', boxShadow: '0 9px 24px rgba(30,41,59,.045)', animation: 'ownerFadeUp .5s ease both' }}>
                  <div style={{ marginBottom: '17px' }}><h3 style={{ margin: 0, color: '#1E1B4B', fontSize: '20px', fontWeight: 900 }}>Business identity</h3><p style={{ margin: '5px 0 0', color: '#64748B', fontSize: '14px' }}>Legal name, industry and tax registration.</p></div>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(220px,1fr))', gap: '15px' }}>
                    {([
                      ['Company name', 'name', 'text', 'Registered business name', true],
                      ['Industry', 'industry', 'text', 'e.g. IT services', false],
                      ['Legal structure', 'legalStructure', 'text', 'Private Limited, LLP, PartnershipÃ¢â‚¬Â¦', false],
                      ['GSTIN', 'gstin', 'text', 'Goods and Services Tax ID', false],
                      ['PAN', 'pan', 'text', 'Company PAN', false],
                      ['Company registration no.', 'registrationNumber', 'text', 'CIN or local registration number', false],
                    ] as const).map(([label, field, type, placeholder, required]) => <label key={field} style={{ display: 'grid', gap: '6px', color: '#334155', fontSize: '13px', fontWeight: 800 }}>{label}{required ? ' *' : ''}<input required={required} type={type} value={companyForm[field]} onChange={(event) => updateCompanyField(field, event.target.value)} placeholder={placeholder} style={{ width: '100%', boxSizing: 'border-box', padding: '12px 13px', borderRadius: '10px', border: '1px solid #CBD5E1', outlineColor: '#4F46E5', background: '#FFF', color: '#0F172A', fontSize: '15px', fontWeight: 500 }} /></label>)}
                  </div>
                </section>

                <section style={{ padding: '22px', borderRadius: '17px', border: '1px solid #BAE6FD', background: 'linear-gradient(145deg,#FFF,#F0F9FF)', boxShadow: '0 9px 24px rgba(2,132,199,.04)', animation: 'ownerFadeUp .56s ease both' }}>
                  <div style={{ marginBottom: '17px' }}><h3 style={{ margin: 0, color: '#0C4A6E', fontSize: '20px', fontWeight: 900 }}>Contact & registered address</h3><p style={{ margin: '5px 0 0', color: '#64748B', fontSize: '14px' }}>Where customers and business partners can reach you.</p></div>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(220px,1fr))', gap: '15px' }}>
                    {([
                      ['Official email', 'officialEmail', 'email', 'name@company.com'],
                      ['Official phone', 'officialMobile', 'tel', '+91 98765 43210'],
                      ['Website', 'website', 'url', 'https://company.com'],
                      ['City', 'city', 'text', 'City'],
                      ['State / region', 'state', 'text', 'State or region'],
                      ['Postal code', 'postalCode', 'text', 'PIN / ZIP code'],
                      ['Country', 'country', 'text', 'Country'],
                    ] as const).map(([label, field, type, placeholder]) => <label key={field} style={{ display: 'grid', gap: '6px', color: '#334155', fontSize: '13px', fontWeight: 800 }}>{label}<input type={type} value={companyForm[field]} onChange={(event) => updateCompanyField(field, event.target.value)} placeholder={placeholder} style={{ width: '100%', boxSizing: 'border-box', padding: '12px 13px', borderRadius: '10px', border: '1px solid #CBD5E1', outlineColor: '#0284C7', background: '#FFF', color: '#0F172A', fontSize: '15px', fontWeight: 500 }} /></label>)}
                    <label style={{ display: 'grid', gridColumn: '1 / -1', gap: '6px', color: '#334155', fontSize: '13px', fontWeight: 800 }}>Street address<textarea rows={2} value={companyForm.address} onChange={(event) => updateCompanyField('address', event.target.value)} placeholder="Building, street, area" style={{ width: '100%', boxSizing: 'border-box', resize: 'vertical', padding: '12px 13px', borderRadius: '10px', border: '1px solid #CBD5E1', outlineColor: '#0284C7', background: '#FFF', color: '#0F172A', fontFamily: 'inherit', fontSize: '15px', fontWeight: 500 }} /></label>
                  </div>
                </section>

                <section style={{ padding: '22px', borderRadius: '17px', border: '1px solid #DDD6FE', background: 'linear-gradient(145deg,#FFF,#F5F3FF)', boxShadow: '0 9px 24px rgba(109,40,217,.04)', animation: 'ownerFadeUp .62s ease both' }}>
                  <div style={{ marginBottom: '17px' }}><h3 style={{ margin: 0, color: '#4C1D95', fontSize: '20px', fontWeight: 900 }}>Regional preferences</h3><p style={{ margin: '5px 0 0', color: '#64748B', fontSize: '14px' }}>Used for currency display and date/time in your company workspace.</p></div>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(220px,1fr))', gap: '15px' }}>
                    <label style={{ display: 'grid', gap: '6px', color: '#334155', fontSize: '13px', fontWeight: 800 }}>Reporting currency<select value={companyForm.currency} onChange={(event) => updateCompanyField('currency', event.target.value)} style={{ padding: '12px 13px', borderRadius: '10px', border: '1px solid #CBD5E1', background: '#FFF', color: '#0F172A', fontSize: '15px' }}>{[['INR','Indian Rupee (INR)'],['USD','US Dollar (USD)'],['EUR','Euro (EUR)'],['GBP','British Pound (GBP)'],['AED','UAE Dirham (AED)'],['SGD','Singapore Dollar (SGD)']].map(([value,label]) => <option key={value} value={value}>{label}</option>)}</select></label>
                    <label style={{ display: 'grid', gap: '6px', color: '#334155', fontSize: '13px', fontWeight: 800 }}>Company timezone<select value={companyForm.timezone} onChange={(event) => updateCompanyField('timezone', event.target.value)} style={{ padding: '12px 13px', borderRadius: '10px', border: '1px solid #CBD5E1', background: '#FFF', color: '#0F172A', fontSize: '15px' }}>{[['Asia/Kolkata','India Standard Time (Kolkata)'],['UTC','Coordinated Universal Time (UTC)'],['Asia/Dubai','Gulf Standard Time (Dubai)'],['Asia/Singapore','Singapore Time'],['Europe/London','United Kingdom (London)'],['America/New_York','Eastern Time (New York)']].map(([value,label]) => <option key={value} value={value}>{label}</option>)}</select></label>
                  </div>
                </section>
                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', alignItems: 'center', paddingBottom: '8px' }}><span style={{ marginRight: 'auto', color: '#64748B', fontSize: '13px' }}>{profileDirty ? 'Unsaved changes - save to update your company record' : 'All profile changes are saved'}</span><button type="button" onClick={() => void fetchDashboard()} disabled={saving || !profileDirty} style={{ padding: '12px 16px', border: '1px solid #CBD5E1', borderRadius: '10px', color: '#334155', background: '#FFF', fontSize: '14px', fontWeight: 800, cursor: 'pointer' }}>Discard</button><button type="submit" disabled={saving || !profileDirty} style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', padding: '12px 19px', border: 0, borderRadius: '10px', color: '#FFF', background: 'linear-gradient(110deg,#3730A3,#4F46E5)', boxShadow: '0 8px 18px rgba(67,56,202,.2)', fontSize: '15px', fontWeight: 900, cursor: saving ? 'wait' : 'pointer', opacity: saving ? .7 : 1 }}>{saving ? <><RefreshCw size={16} style={{ animation: 'ownerSpin .8s linear infinite' }} />SavingÃ¢â‚¬Â¦</> : <><CheckCircle2 size={17} />Save company profile</>}</button></div>
              </form>
              <aside style={{ position: 'sticky', top: '18px', display: 'grid', gap: '12px', padding: '18px', borderRadius: '17px', border: '1px solid #DCE4F3', background: '#FFFFFFD9', boxShadow: '0 9px 24px rgba(30,41,59,.045)' }}>
                <div><h3 style={{ margin: 0, color: '#1E1B4B', fontSize: '18px', fontWeight: 900 }}>Company snapshot</h3><p style={{ margin: '5px 0 0', color: '#64748B', fontSize: '13px' }}>Current details from your tenant record.</p></div>
                {[['COMPANY', tenant.name || 'Not set', '#4F46E5'],['COMPANY ID', tenant.slug || String(tenant._id || '').slice(-8) || 'Ã¯Â¿Â½', '#0284C7'],['PRIMARY OWNER', owner.name || owner.email || 'Owner account', '#312E81'],['PLAN Ã¯Â¿Â½ CURRENCY', String(tenant.plan || 'Enterprise') + ' Ã¯Â¿Â½ ' + (companyForm.currency || 'INR'), '#312E81'],['REGISTERED LOCATION', [companyForm.city, companyForm.state, companyForm.country].filter(Boolean).join(', ') || 'Add your company address', '#312E81']].map(([label,value,color]) => <div key={label} style={{ padding: '12px', borderRadius: '11px', border: `1px solid ${color}25`, background: `linear-gradient(120deg,#FFF,${color}08)` }}><div style={{ color: '#64748B', fontSize: '11px', fontWeight: 900, letterSpacing: '.06em' }}>{label}</div><div style={{ marginTop: '4px', color: '#1E1B4B', fontSize: '15px', fontWeight: 800, overflowWrap: 'anywhere' }}>{value}</div></div>)}
                <div style={{ padding: '12px', borderRadius: '11px', color: '#075985', background: '#F0F9FF', fontSize: '12px', lineHeight: 1.55 }}><strong style={{ display: 'block', marginBottom: '3px', color: '#0C4A6E' }}>Secure owner access</strong>Profile changes update this companyÃ¯Â¿Â½s tenant record through the owner API.{lastSyncedAt && <span style={{ display: 'block', marginTop: '6px', color: '#64748B' }}>Last synced {lastSyncedAt.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}</span>}</div>
              </aside>
            </div>
          )}

          {activeItem === 'ownership-control' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '15px' }}>
              <section style={{ position: 'relative', overflow: 'hidden', padding: '23px', borderRadius: '18px', color: '#FFF', background: 'radial-gradient(circle at 88% 0%,rgba(250,204,21,.32),transparent 25%),linear-gradient(120deg,#1E1B4B,#3730A3 58%,#4F46E5)', boxShadow: '0 16px 34px rgba(49,46,129,.18)' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}><div style={{ width: '50px', height: '50px', flexShrink: 0, display: 'grid', placeItems: 'center', borderRadius: '15px', color: '#FDE68A', background: 'rgba(255,255,255,.14)', border: '1px solid rgba(255,255,255,.2)' }}><Crown size={25} /></div><div><div style={{ fontSize: '10px', fontWeight: 900, letterSpacing: '.12em', color: '#C7D2FE' }}>OWNER CONTROL CENTER</div><h2 style={{ margin: '3px 0', fontSize: '21px', fontWeight: 900 }}>Ownership & Partners</h2><div style={{ color: '#E0E7FF', fontSize: '12px' }}>Manage your company identity and the key used to onboard team members.</div></div></div>
              </section>
              <section className="owner-chart" style={{ color: '#4F46E5', display: 'grid', gridTemplateColumns: 'minmax(0,1.5fr) minmax(240px,.8fr)', gap: '18px', padding: '20px', borderRadius: '17px', border: '1px solid #C7D2FE', background: 'linear-gradient(145deg,#FFF 0%,#F5F3FF 100%)', boxShadow: '0 10px 26px rgba(49,46,129,.07)' }}>
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '15px' }}><div style={{ width: '38px', height: '38px', display: 'grid', placeItems: 'center', borderRadius: '12px', background: '#E0E7FF', color: '#4338CA' }}><KeyRound size={19} /></div><div><h3 style={{ margin: 0, color: '#1E1B4B', fontSize: '15px', fontWeight: 900 }}>Company Master Key</h3><p style={{ margin: '3px 0 0', color: '#64748B', fontSize: '11px' }}>Credential for your admins, managers and employees.</p></div></div>
                  <form onSubmit={handleSaveMasterKey} style={{ display: 'flex', flexDirection: 'column', gap: '11px' }}>
                    <label htmlFor="company-master-key" style={{ fontSize: '10px', fontWeight: 900, letterSpacing: '.06em', color: '#3730A3' }}>MASTER KEY</label>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '5px 7px 5px 12px', borderRadius: '11px', border: '1px solid #C7D2FE', background: '#FFF', boxShadow: '0 3px 12px rgba(49,46,129,.04)' }}><input id="company-master-key" type={showMasterKey ? 'text' : 'password'} autoComplete="new-password" required value={masterKey} onChange={(e) => setMasterKey(e.target.value)} style={{ width: '100%', minWidth: 0, boxSizing: 'border-box', padding: '9px 0', border: 0, outline: 0, background: 'transparent', color: '#1E1B4B', fontSize: '15px', fontWeight: 800, letterSpacing: showMasterKey ? '.02em' : '.12em' }} /><button type="button" onClick={() => setShowMasterKey((shown) => !shown)} aria-label={showMasterKey ? 'Hide company master key' : 'Show company master key'} style={{ display: 'grid', placeItems: 'center', width: '36px', height: '34px', flexShrink: 0, border: 0, borderRadius: '8px', background: '#EEF2FF', color: '#4338CA', cursor: 'pointer' }}>{showMasterKey ? <EyeOff size={16} /> : <Eye size={16} />}</button></div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}><span style={{ maxWidth: '370px', color: '#64748B', fontSize: '10.5px', lineHeight: 1.5 }}>Keep this key private. Changing it affects future team sign-ins that require company verification.</span><button type="submit" disabled={saving} style={{ padding: '10px 15px', borderRadius: '9px', border: 0, background: 'linear-gradient(135deg,#3730A3,#4F46E5)', color: '#FFF', fontSize: '12px', fontWeight: 900, boxShadow: '0 6px 14px rgba(79,70,229,.2)', cursor: saving ? 'wait' : 'pointer' }}>{saving ? 'Saving keyÃ¢â‚¬Â¦' : 'Update master key'}</button></div>
                  </form>
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '9px', justifyContent: 'center' }}>
                  {[
                    { label: 'PRIMARY OWNER', value: owner.name || 'Owner', detail: owner.email || '', color: '#312E81', icon: <Crown size={16} /> },
                    { label: 'COMPANY', value: tenant.name || 'Your company', detail: tenant.slug || '', color: '#0284C7', icon: <Shield size={16} /> },
                    { label: 'PLAN', value: tenant.plan || 'Enterprise', detail: tenant.status || 'Active', color: '#312E81', icon: <CheckCircle2 size={16} /> },
                  ].map((item) => <div key={item.label} style={{ display: 'flex', alignItems: 'center', gap: '10px', padding: '11px 12px', borderRadius: '12px', border: `1px solid ${item.color}22`, background: '#FFFFFFCC' }}><div style={{ width: '32px', height: '32px', display: 'grid', placeItems: 'center', borderRadius: '10px', color: item.color, background: `${item.color}12` }}>{item.icon}</div><div style={{ minWidth: 0 }}><div style={{ color: '#64748B', fontSize: '9px', letterSpacing: '.06em', fontWeight: 900 }}>{item.label}</div><div style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', color: '#1E1B4B', fontSize: '12px', fontWeight: 900 }}>{item.value}</div><div style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', color: '#64748B', fontSize: '10px' }}>{item.detail}</div></div></div>)}
                </div>
              </section>
              <section className="owner-control-kpis" style={{ display: 'grid', gridTemplateColumns: 'repeat(4,minmax(0,1fr))', gap: '11px' }}>
                {[
                  { label: 'COMPANY WORKFORCE', value: kpis.totalEmployees ?? staff.length, detail: `${kpis.activeEmployees ?? activeStaff.length} currently active`, color: '#4F46E5', bg: '#EEF2FF', group: 'organization', item: 'employee-oversight', icon: <Users size={18} /> },
                  { label: 'BUSINESS ADMINS', value: admins.length, detail: 'Manage admin access', color: '#0284C7', bg: '#F0F9FF', group: 'ownership', item: 'admin-directory', icon: <Shield size={18} /> },
                  { label: 'PENDING REVIEWS', value: pendingStaff.length + pendingQuotes.length, detail: `${pendingStaff.length} staff Ã‚Â· ${pendingQuotes.length} quotations`, color: '#312E81', bg: '#FFFBEB', group: 'finance', item: 'approval-center', icon: <Clock3 size={18} /> },
                  { label: 'COMPANY PROFILE', value: [tenant.gstin, tenant.industry, tenant.officialEmail, tenant.officialMobile, tenant.address].filter(Boolean).length, detail: '5 profile fields configured', color: '#312E81', bg: '#ECFDF5', group: 'organization', item: 'company-profile', icon: <CheckCircle2 size={18} /> },
                ].map((card) => <button className="owner-kpi" key={card.label} type="button" onClick={() => navigateOwner(card.group, card.item)} style={{ minWidth: 0, textAlign: 'left', padding: '14px', borderRadius: '14px', border: `1px solid ${card.color}33`, borderTop: `4px solid ${card.color}`, background: `linear-gradient(145deg,#FFF,${card.bg})`, color: '#1E1B4B', boxShadow: '0 7px 18px rgba(15,23,42,.045)', cursor: 'pointer' }}><div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}><span style={{ color: '#64748B', fontSize: '9px', fontWeight: 900, letterSpacing: '.04em' }}>{card.label}</span><span style={{ color: card.color }}>{card.icon}</span></div><div style={{ marginTop: '7px', color: card.color, fontSize: '22px', fontWeight: 900 }}>{card.value}</div><div style={{ marginTop: '3px', color: '#475569', fontSize: '10px', fontWeight: 700 }}>{card.detail}</div></button>)}
              </section>
              <section className="owner-control-grid" style={{ display: 'grid', gridTemplateColumns: 'minmax(0,1.15fr) minmax(300px,.85fr)', gap: '14px' }}>
                <article className="owner-chart" style={{ color: '#312E81', padding: '19px', borderRadius: '16px', border: '1px solid #99F6E4', borderTop: '4px solid #312E81', background: 'linear-gradient(145deg,#FFF,#F0FDFA)', boxShadow: '0 9px 24px rgba(13,148,136,.06)' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'start', gap: '12px', flexWrap: 'wrap' }}><div><div style={{ color: '#312E81', fontSize: '9px', fontWeight: 900, letterSpacing: '.09em' }}>TENANT PROFILE</div><h3 style={{ margin: '4px 0', color: '#134E4A', fontSize: '15px', fontWeight: 900 }}>{tenant.name || 'Your company'}</h3><p style={{ margin: 0, color: '#64748B', fontSize: '10px' }}>Company information from the owner API</p></div><span style={{ padding: '6px 9px', borderRadius: '99px', color: '#312E81', background: '#D1FAE5', fontSize: '9px', fontWeight: 900 }}><i style={{ display: 'inline-block', width: '7px', height: '7px', marginRight: '5px', borderRadius: '50%', background: '#312E81' }} />{tenant.status || 'Active'} tenant</span></div>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2,minmax(0,1fr))', gap: '9px', marginTop: '15px' }}>
                    {[
                      ['Industry', tenant.industry], ['GSTIN', tenant.gstin], ['Official email', tenant.officialEmail], ['Official phone', tenant.officialMobile], ['Website', tenant.website], ['Departments', (config.departments || []).length], ['Branches', (config.branches || []).length], ['Company ID', tenant.slug || tenant._id],
                    ].map(([label, value]: any) => <div key={label} style={{ minWidth: 0, padding: '10px 11px', border: '1px solid #CCFBF1', borderRadius: '10px', background: '#FFFFFFC9' }}><div style={{ color: '#64748B', fontSize: '9px', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '.04em' }}>{label}</div><div title={String(value || '')} style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', marginTop: '4px', color: '#134E4A', fontSize: '11px', fontWeight: 800 }}>{value || 'Not configured'}</div></div>)}
                  </div>
                </article>
                <article className="owner-chart" style={{ color: '#312E81', padding: '19px', borderRadius: '16px', border: '1px solid #DDD6FE', borderTop: '4px solid #312E81', background: 'linear-gradient(145deg,#FFF,#F5F3FF)', boxShadow: '0 9px 24px rgba(124,58,237,.06)' }}>
                  <div style={{ color: '#6D28D9', fontSize: '9px', fontWeight: 900, letterSpacing: '.09em' }}>OWNER QUICK ACTIONS</div><h3 style={{ margin: '4px 0 13px', color: '#3B0764', fontSize: '15px', fontWeight: 900 }}>Company command shortcuts</h3>
                  <div style={{ display: 'grid', gap: '8px' }}>{[
                    { label: 'Review staff & team access', detail: `${staff.length} team accounts`, icon: <Users size={16} />, group: 'organization', item: 'employee-oversight', color: '#4F46E5' },
                    { label: 'Manage business admins', detail: `${admins.length} admin accounts`, icon: <Shield size={16} />, group: 'ownership', item: 'admin-directory', color: '#0284C7' },
                    { label: 'Review security & audit', detail: 'Company access activity', icon: <KeyRound size={16} />, group: 'governance', item: 'security-audit', color: '#312E81' },
                    { label: 'Open owner analytics', detail: 'Performance & finance charts', icon: <BarChart3 size={16} />, group: 'overview', item: 'reports-bi', color: '#312E81' },
                  ].map((action) => <button key={action.item} type="button" onClick={() => navigateOwner(action.group, action.item)} style={{ display: 'flex', alignItems: 'center', gap: '10px', padding: '10px 11px', border: '1px solid #E9D5FF', borderRadius: '11px', background: '#FFFFFFD9', textAlign: 'left', cursor: 'pointer' }}><span style={{ width: '32px', height: '32px', flexShrink: 0, display: 'grid', placeItems: 'center', borderRadius: '10px', color: action.color, background: `${action.color}12` }}>{action.icon}</span><span style={{ minWidth: 0, flex: 1 }}><strong style={{ display: 'block', color: '#312E81', fontSize: '10.5px' }}>{action.label}</strong><span style={{ display: 'block', marginTop: '3px', color: '#64748B', fontSize: '9px' }}>{action.detail}</span></span><ChevronRight size={15} color="#312E81" /></button>)}</div>
                </article>
              </section>
            </div>
          )}

          {activeItem === 'reports-bi' && (
            <div className="owner-reports-page">
              <section className="owner-reports-heading" aria-label="Reports and analytics controls">
                <div className="owner-reports-heading-copy">
                  <span>COMPANY PERFORMANCE</span>
                  <h2>Reports &amp; Analytics</h2>
                  <p>Track sales, revenue, team performance, and customer activity for your organization.</p>
                </div>
                <div className="owner-reports-controls">
                  <label>Reporting period<select value={dateFilter} onChange={(event) => setDateFilter(event.target.value)}>
                    {['Today', 'This Week', 'This Month', 'Last 7 Days', 'Last 30 Days', 'This Quarter', 'This Year', 'Custom Range'].map((period) => <option key={period} value={period}>{period}</option>)}
                  </select></label>
                  {dateFilter === 'Custom Range' && <>
                    <label>From<input type="date" value={reportDateFrom} onChange={(event) => setReportDateFrom(event.target.value)} /></label>
                    <label>To<input type="date" value={reportDateTo} min={reportDateFrom || undefined} onChange={(event) => setReportDateTo(event.target.value)} /></label>
                  </>}
                  <span className="owner-reports-sync"><i />Database synced{lastSyncedAt ? ` · ${lastSyncedAt.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}` : ''}</span>
                </div>
              </section>
              <div className="owner-report-kpis" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '12px' }}>
                {[
                  { label: 'TOTAL LEADS', value: periodLeads.length, detail: `${dateFilter} received enquiries`, color: '#312E81', bg: '#FFFBEB' },
                  { label: 'QUALIFIED LEADS', value: periodQualifiedLeads, detail: 'Qualified, proposal, negotiation or won', color: '#2563EB', bg: '#EFF6FF' },
                  { label: 'WON PROJECTS', value: periodWonDeals.length, detail: `Won leads: ${periodWonLeads}`, color: '#312E81', bg: '#ECFDF5' },
                  { label: 'LOST LEADS', value: periodLostLeads, detail: 'Leads marked lost in this period', color: '#312E81', bg: '#FFF1F2' },
                  { label: 'WON DEAL VALUE', value: `INR ${Number(periodWonRevenue).toLocaleString('en-IN')}`, detail: `${periodWonDeals.length} won deals by won date`, color: '#312E81', bg: '#ECFDF5' },
                  { label: 'OPEN PIPELINE', value: `INR ${Number(activePipelineValue).toLocaleString('en-IN')}`, detail: `${openDeals.length} active deals`, color: '#2563EB', bg: '#EFF6FF' },
                  { label: 'INVOICED VALUE', value: `INR ${Number(periodInvoiced).toLocaleString('en-IN')}`, detail: 'Invoice date; separate from collections', color: '#4F46E5', bg: '#EEF2FF' },
                  { label: 'CASH COLLECTED', value: `INR ${Number(periodCollected).toLocaleString('en-IN')}`, detail: 'Verified, completed or paid records', color: '#312E81', bg: '#F5F3FF' },
                  { label: 'OUTSTANDING', value: `INR ${Number(periodOutstanding).toLocaleString('en-IN')}`, detail: 'Open invoice balance in this period', color: '#C2410C', bg: '#FFF7ED' },
                  { label: 'LEAD CONVERSION', value: `${periodConversionRate}%`, detail: `${periodWonLeads} won / ${eligiblePeriodLeads} eligible leads`, color: '#312E81', bg: '#F0FDFA' },
                ].map((card, idx) => { const tones = [{ bg: '#EEF2FF', bd: '#C7D2FE', fg: '#3730A3' }, { bg: '#ECFDF5', bd: '#A7F3D0', fg: '#065F46' }, { bg: '#FFFBEB', bd: '#FDE68A', fg: '#92400E' }, { bg: '#F0F9FF', bd: '#BAE6FD', fg: '#075985' }]; const t = tones[idx % tones.length]; return <article className="owner-kpi" key={card.label} style={{ background: t.bg, padding: '16px 18px', borderRadius: '14px', border: `1px solid ${t.bd}`, boxShadow: '0 4px 12px rgba(15,23,42,.04)' }}><div style={{ fontSize: '10.5px', letterSpacing: '.05em', fontWeight: 900, color: t.fg }}>{card.label}</div><div style={{ marginTop: '6px', color: t.fg, fontSize: '23px', fontWeight: 900 }}>{card.value}</div><div style={{ marginTop: '4px', color: '#475569', fontSize: '11px', fontWeight: 700 }}>{card.detail}</div></article>; })}
              </div>

              {overviewCharts}

              <details className="owner-report-more" style={{ border: '1px solid #DCE4F3', borderRadius: '14px', background: '#FFFFFF', overflow: 'hidden' }}>
                <summary style={{ padding: '13px 16px', color: '#312E81', fontSize: '13px', fontWeight: 800, cursor: 'pointer', background: '#F8FAFC' }}>More reports and detailed breakdowns</summary>
              <section className="owner-report-chart-grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '14px' }}>
                <article className="owner-chart" style={{ color: '#F97316', background: 'linear-gradient(145deg,#FFF,#FFF7ED)', border: '1px solid #FED7AA', borderTop: '4px solid #F97316', borderRadius: '16px', padding: '17px', boxShadow: '0 8px 24px rgba(234,88,12,.06)' }}>
                  <h3 style={{ margin: 0, color: '#7C2D12', fontSize: '14px', fontWeight: 900 }}>Lead lifecycle</h3><p style={{ margin: '4px 0 14px', color: '#64748B', fontSize: '11px' }}>{dateFilter} | {periodLeads.length} leads | estimated budget</p>
                  {leadLifecycleCounts.length ? <div style={{ display: 'flex', flexDirection: 'column', gap: '11px' }}>{leadLifecycleCounts.map((item, index) => { const colors = ['#F97316', '#4F46E5', '#312E81', '#312E81', '#312E81', '#312E81']; const color = colors[index % colors.length]; return <div key={item.stage}><div style={{ display: 'flex', justifyContent: 'space-between', gap: '8px', marginBottom: '5px', color: '#334155', fontSize: '10px', fontWeight: 800 }}><span>{item.stage}: {item.count} ({Math.round(item.count / periodLeads.length * 100)}%)</span><span style={{ color }}>INR {Number(item.value).toLocaleString('en-IN')}</span></div><div style={{ height: '9px', background: '#FFEDD5', borderRadius: '99px', overflow: 'hidden' }}><div title={`${item.stage}: ${item.count} leads, estimated value INR ${Number(item.value).toLocaleString('en-IN')}`} style={{ width: `${item.count / periodLeads.length * 100}%`, height: '100%', borderRadius: '99px', background: `linear-gradient(90deg,${color},${color}AA)`, transition: 'width .7s ease' }} /></div></div>; })}</div> : <div className="owner-empty"><div className="owner-empty-icon" style={{ color: '#C2410C', background: '#FFEDD5' }}><Users size={20} /></div><strong style={{ color: '#7C2D12', fontSize: '12px' }}>No leads in {dateFilter.toLowerCase()}</strong><span style={{ maxWidth: '270px', marginTop: '4px', color: '#64748B', fontSize: '11px', lineHeight: 1.5 }}>This chart uses the selected date range. Change the range or add leads to view lifecycle and estimated-value distribution.</span><button type="button" onClick={() => navigateOwner('sales', 'sales-overview')}>Explore sales data <ChevronRight size={12} style={{ verticalAlign: 'middle' }} /></button></div>}
                </article>
                <article className="owner-chart" style={{ color: '#DB2777', background: 'linear-gradient(145deg,#FFF,#FDF2F8)', border: '1px solid #FBCFE8', borderTop: '4px solid #DB2777', borderRadius: '16px', padding: '17px', boxShadow: '0 8px 24px rgba(219,39,119,.06)' }}>
                  <h3 style={{ margin: 0, color: '#831843', fontSize: '14px', fontWeight: 900 }}>Receivables health</h3><p style={{ margin: '4px 0 14px', color: '#64748B', fontSize: '11px' }}>All company invoices | {invoices.length} records | status breakdown</p>
                  {invoices.length ? <div style={{ display: 'grid', gridTemplateColumns: '112px 1fr', alignItems: 'center', gap: '16px', minHeight: '88px', padding: '12px' }}>{(() => { const overdue = invoices.filter((invoice: any) => invoice.status === 'Overdue' || (Number(invoice.balanceDue || 0) > 0 && invoice.dueDate && new Date(invoice.dueDate) < new Date())).length; const settled = invoices.filter((invoice: any) => ['Paid', 'Credited', 'Cancelled'].includes(invoice.status) || Number(invoice.balanceDue || 0) <= 0).length; const open = Math.max(0, invoices.length - overdue - settled); const total = invoices.length; return <><div role="img" aria-label={`${settled} settled, ${open} open, ${overdue} overdue invoices`} style={{ width: '108px', height: '108px', borderRadius: '50%', background: `conic-gradient(#312E81 0 ${settled / total * 100}%, #312E81 ${settled / total * 100}% ${(settled + open) / total * 100}%, #312E81 ${(settled + open) / total * 100}% 100%)`, display: 'grid', placeItems: 'center' }}><div style={{ width: '68px', height: '68px', borderRadius: '50%', background: '#FFF', display: 'grid', placeContent: 'center', textAlign: 'center' }}><strong style={{ color: '#1E1B4B', fontSize: '20px' }}>{total}</strong><span style={{ color: '#64748B', fontSize: '8px', fontWeight: 900 }}>INVOICES</span></div></div><div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>{[['Settled', settled, '#312E81'], ['Outstanding', open, '#312E81'], ['Overdue', overdue, '#312E81']].map(([label, count, color]: any) => <div key={label} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', color: '#334155', fontSize: '11px', fontWeight: 800 }}><span style={{ display: 'flex', alignItems: 'center', gap: '7px' }}><i style={{ width: '9px', height: '9px', borderRadius: '50%', background: color }} />{label}</span><span style={{ color }}>{count}</span></div>)}</div></>; })()}</div> : <div className="owner-empty"><div className="owner-empty-icon" style={{ color: '#BE185D', background: '#FCE7F3' }}><Shield size={20} /></div><strong style={{ color: '#831843', fontSize: '12px' }}>Collections overview is ready</strong><span style={{ maxWidth: '270px', marginTop: '4px', color: '#64748B', fontSize: '11px', lineHeight: 1.5 }}>Settled, outstanding and overdue invoice counts will show once invoices are recorded.</span><button type="button" onClick={() => navigateOwner('finance', 'financial-overview')}>Open finance records <ChevronRight size={12} style={{ verticalAlign: 'middle' }} /></button></div>}
                  <div style={{ marginTop: '8px', padding: '9px 11px', borderRadius: '9px', background: '#FCE7F3', color: '#9D174D', fontSize: '11px', fontWeight: 800 }}>Outstanding balance: INR {Number(invoices.reduce((sum: number, invoice: any) => sum + Math.max(0, Number(invoice.balanceDue || 0)), 0)).toLocaleString('en-IN')}</div>
                  {invoiceStatusCounts.length > 0 && <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', marginTop: '8px' }}>{invoiceStatusCounts.map((item) => <div key={item.status} style={{ display: 'grid', gridTemplateColumns: 'minmax(70px,1fr) auto auto', gap: '9px', alignItems: 'center', padding: '6px 8px', borderRadius: '8px', background: '#FFFFFFAA', color: '#475569', fontSize: '9px', fontWeight: 800 }}><span>{item.status}</span><span>{item.count} invoices</span><span style={{ color: '#BE185D' }}>Due: INR {Number(item.balance).toLocaleString('en-IN')}</span></div>)}</div>}
                </article>
              </section>

              <section className="owner-report-chart-grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '14px' }}>
                <article className="owner-chart" style={{ color: '#0891B2', background: 'linear-gradient(145deg,#FFF,#ECFEFF)', border: '1px solid #A5F3FC', borderTop: '4px solid #0891B2', borderRadius: '16px', padding: '17px', boxShadow: '0 8px 24px rgba(8,145,178,.06)' }}>
                  <h3 style={{ margin: 0, color: '#164E63', fontSize: '14px', fontWeight: 900 }}>Business activity trend</h3><p style={{ margin: '4px 0 8px', color: '#64748B', fontSize: '11px' }}>New leads, customers and deals    |  last six months</p>
                  <svg viewBox="0 0 620 190" role="img" aria-label="Monthly leads, customers and deals created during the last six months" style={{ display: 'block', width: '100%', minHeight: '88px', padding: '12px' }}>
                    {[35, 75, 115, 155].map((y) => <line key={y} x1="28" y1={y} x2="605" y2={y} stroke="#CFFAFE" strokeDasharray="4 5" />)}
                    {trendMonths.map((month, index) => <g key={`growth-${month.label}-${index}`}><text x={37 + index * 96} y="181" fill="#64748B" fontSize="10">{month.label}</text>{([['leads', '#F97316'], ['customers', '#312E81'], ['deals', '#312E81']] as const).map(([series, color], seriesIndex) => { const value = month[series]; const height = value / growthMax * 112; return <g key={series}><rect x={34 + index * 96 + seriesIndex * 15} y={160 - height} width="11" height={Math.max(1, height)} rx="4" fill={color}><title>{`${month.label} ${series}: ${value}`}</title></rect></g>; })}</g>)}
                  </svg>
                  <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap', marginBottom: '8px', fontSize: '9px', fontWeight: 900 }}>{[['Leads', '#F97316'], ['Customers', '#312E81'], ['Deals', '#312E81']].map(([label, color]: any) => <span key={label} style={{ color }}><i style={{ display: 'inline-block', width: '8px', height: '8px', borderRadius: '3px', marginRight: '5px', background: color }} />{label}</span>)}</div>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3,1fr)', gap: '6px' }}>{trendMonths.map((month, index) => <div key={`growth-data-${index}`} style={{ padding: '7px', border: '1px solid #CFFAFE', borderRadius: '8px', background: '#FFFFFFB8' }}><strong style={{ display: 'block', marginBottom: '4px', color: '#164E63', fontSize: '9px' }}>{month.label}</strong><span style={{ color: '#C2410C', fontSize: '8px' }}>L {month.leads}</span><span style={{ marginLeft: '6px', color: '#312E81', fontSize: '8px' }}>C {month.customers}</span><span style={{ marginLeft: '6px', color: '#6D28D9', fontSize: '8px' }}>D {month.deals}</span></div>)}</div>
                </article>

                <article className="owner-chart" style={{ color: '#312E81', background: 'linear-gradient(145deg,#FFF,#F5F3FF)', border: '1px solid #DDD6FE', borderTop: '4px solid #312E81', borderRadius: '16px', padding: '17px', boxShadow: '0 8px 24px rgba(124,58,237,.06)' }}>
                  <h3 style={{ margin: 0, color: '#4C1D95', fontSize: '14px', fontWeight: 900 }}>Lead source mix</h3><p style={{ margin: '4px 0 14px', color: '#64748B', fontSize: '11px' }}>{dateFilter} | {periodLeads.length} leads | {leadSources.length} channels</p>
                  {leadSources.length ? <div style={{ display: 'flex', flexDirection: 'column', gap: '11px' }}>{leadSources.map((item, index) => { const colors = ['#312E81', '#2563EB', '#F97316', '#312E81', '#DB2777', '#312E81']; const color = colors[index % colors.length]; return <div key={item.source}><div style={{ display: 'flex', justifyContent: 'space-between', gap: '8px', marginBottom: '2px', color: '#334155', fontSize: '10px', fontWeight: 800 }}><span>{item.source} ({item.count} leads)</span><span style={{ color }}>{Math.round(item.count / periodLeads.length * 100)}% of leads</span></div><small style={{ display: 'block', marginBottom: '5px', color: '#64748B', fontSize: '9px' }}>Won {item.won} / conversion {item.conversion}%</small><div style={{ height: '9px', background: '#EDE9FE', borderRadius: '99px', overflow: 'hidden' }}><div title={`${item.source}: ${item.count} leads`} style={{ width: `${item.count / periodLeads.length * 100}%`, height: '100%', borderRadius: '99px', background: `linear-gradient(90deg,${color},${color}99)`, transition: 'width .65s ease' }} /></div></div>; })}</div> : <div className="owner-empty"><div className="owner-empty-icon" style={{ color: '#6D28D9', background: '#EDE9FE' }}><Users size={20} /></div><strong style={{ color: '#4C1D95', fontSize: '12px' }}>No lead sources in this range</strong><span style={{ marginTop: '4px', color: '#64748B', fontSize: '11px' }}>Lead-source counts and percentages will appear when leads are created.</span><button type="button" onClick={() => navigateOwner('sales', 'sales-overview')}>Open sales data <ChevronRight size={12} style={{ verticalAlign: 'middle' }} /></button></div>}
                </article>

                <article className="owner-chart" style={{ color: '#312E81', background: 'linear-gradient(145deg,#FFF,#FFF1F2)', border: '1px solid #FECDD3', borderTop: '4px solid #312E81', borderRadius: '16px', padding: '17px', boxShadow: '0 8px 24px rgba(225,29,72,.06)' }}>
                  <h3 style={{ margin: 0, color: '#881337', fontSize: '14px', fontWeight: 900 }}>Support workload</h3><p style={{ margin: '4px 0 14px', color: '#64748B', fontSize: '11px' }}>{dateFilter} | {periodTickets.length} tickets | high priority shown in red</p>
                  {ticketStatusCounts.length ? <div style={{ display: 'flex', flexDirection: 'column', gap: '11px' }}>{ticketStatusCounts.map((item, index) => { const colors = ['#312E81', '#312E81', '#2563EB', '#312E81', '#312E81', '#64748B']; const color = item.highPriority ? '#312E81' : colors[index % colors.length]; const max = Math.max(1, ...ticketStatusCounts.map((entry) => entry.count)); return <div key={item.status}><div style={{ display: 'flex', justifyContent: 'space-between', gap: '8px', marginBottom: '5px', color: '#334155', fontSize: '10px', fontWeight: 800 }}><span>{item.status}</span><span style={{ color }}>{item.count} tickets    |  {item.highPriority} high/critical</span></div><div style={{ height: '9px', background: '#FFE4E6', borderRadius: '99px', overflow: 'hidden' }}><div title={`${item.status}: ${item.count} tickets; ${item.highPriority} high or critical`} style={{ width: `${item.count / max * 100}%`, height: '100%', borderRadius: '99px', background: `linear-gradient(90deg,${color},${color}99)`, transition: 'width .65s ease' }} /></div></div>; })}</div> : <div className="owner-empty"><div className="owner-empty-icon" style={{ color: '#312E81', background: '#FFE4E6' }}><Bell size={20} /></div><strong style={{ color: '#881337', fontSize: '12px' }}>No support tickets in this range</strong><span style={{ marginTop: '4px', color: '#64748B', fontSize: '11px' }}>Ticket status and priority counts will show here when support requests arrive.</span><button type="button" onClick={() => navigateOwner('sales', 'support-reputation')}>Open support data <ChevronRight size={12} style={{ verticalAlign: 'middle' }} /></button></div>}
                </article>

                <article className="owner-chart" style={{ color: '#312E81', background: 'linear-gradient(145deg,#FFF,#ECFDF5)', border: '1px solid #A7F3D0', borderTop: '4px solid #312E81', borderRadius: '16px', padding: '17px', boxShadow: '0 8px 24px rgba(5,150,105,.06)' }}>
                  <h3 style={{ margin: 0, color: '#064E3B', fontSize: '14px', fontWeight: 900 }}>Payment status & value</h3><p style={{ margin: '4px 0 14px', color: '#64748B', fontSize: '11px' }}>{dateFilter} | {periodPayments.length} payments | values in INR</p>
                  {paymentStatusCounts.length ? <div style={{ display: 'flex', flexDirection: 'column', gap: '11px' }}>{paymentStatusCounts.map((item, index) => { const colors = ['#312E81', '#312E81', '#2563EB', '#312E81', '#312E81', '#64748B']; const color = colors[index % colors.length]; const max = Math.max(1, ...paymentStatusCounts.map((entry) => entry.value)); return <div key={item.status}><div style={{ display: 'flex', justifyContent: 'space-between', gap: '8px', marginBottom: '5px', color: '#334155', fontSize: '10px', fontWeight: 800 }}><span>{item.status}    |  {item.count} payments</span><span style={{ color }}>INR {Number(item.value).toLocaleString('en-IN')}</span></div><div style={{ height: '9px', background: '#D1FAE5', borderRadius: '99px', overflow: 'hidden' }}><div title={`${item.status}: ${item.count} payments,        ${Number(item.value).toLocaleString('en-IN')}`} style={{ width: `${item.value > 0 ? item.value / max * 100 : item.count ? 8 : 0}%`, height: '100%', borderRadius: '99px', background: `linear-gradient(90deg,${color},${color}99)`, transition: 'width .65s ease' }} /></div></div>; })}</div> : <div className="owner-empty"><div className="owner-empty-icon" style={{ color: '#312E81', background: '#D1FAE5' }}><CheckCircle2 size={20} /></div><strong style={{ color: '#064E3B', fontSize: '12px' }}>No payments in this range</strong><span style={{ marginTop: '4px', color: '#64748B', fontSize: '11px' }}>Payment status, counts and value totals will populate as payments are recorded.</span><button type="button" onClick={() => navigateOwner('finance', 'financial-overview')}>Open finance data <ChevronRight size={12} style={{ verticalAlign: 'middle' }} /></button></div>}
                </article>
              </section>

              <section className="owner-report-chart-grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '14px' }}>
                <article className="owner-chart" style={{ background: '#FFF', padding: '17px', borderRadius: '15px', border: '1px solid #DCE4F3', borderTop: '4px solid #4F46E5', boxShadow: '0 8px 24px rgba(30,41,59,.04)' }}>
                  <h3 style={{ margin: 0, color: '#1E1B4B', fontSize: '14px', fontWeight: 900 }}>Sales employee performance</h3>
                  <p style={{ margin: '4px 0 12px', color: '#64748B', fontSize: '10px' }}>{dateFilter}   based on leads assigned in the selected period</p>
                  {reportEmployeePerformance.length ? <div style={{ overflowX: 'auto' }}><table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '10px' }}><thead><tr>{['Employee', 'Assigned', 'Won', 'Lost', 'Conversion'].map((label) => <th key={label} style={{ padding: '8px 7px', color: '#64748B', background: '#F5F7FC', fontSize: '9px', letterSpacing: '.03em' }}>{label}</th>)}</tr></thead><tbody>{reportEmployeePerformance.map((row: any) => <tr key={row.employee._id}><td style={{ padding: '9px 7px', borderBottom: '1px solid #EEF1F6', color: '#273452', fontWeight: 800 }}>{row.employee.name || 'Sales employee'}<small style={{ display: 'block', marginTop: '3px', color: '#8290A6', fontWeight: 500 }}>{row.employee.employeeId || row.employee.email || ''}</small></td><td style={{ padding: '9px 7px', borderBottom: '1px solid #EEF1F6' }}>{row.assigned}</td><td style={{ padding: '9px 7px', borderBottom: '1px solid #EEF1F6', color: '#312E81', fontWeight: 800 }}>{row.won}</td><td style={{ padding: '9px 7px', borderBottom: '1px solid #EEF1F6' }}>{row.lost}</td><td style={{ padding: '9px 7px', borderBottom: '1px solid #EEF1F6', color: '#4338CA', fontWeight: 800 }}>{row.conversion}%</td></tr>)}</tbody></table></div> : <div className="owner-empty" style={{ minHeight: '110px' }}><strong style={{ color: '#334155', fontSize: '11px' }}>No assigned employee leads in this period</strong><span style={{ color: '#64748B', fontSize: '10px' }}>Performance appears when leads are assigned to sales employees.</span></div>}
                </article>
                <article className="owner-chart" style={{ background: '#FFF', padding: '17px', borderRadius: '15px', border: '1px solid #DCE4F3', borderTop: '4px solid #312E81', boxShadow: '0 8px 24px rgba(30,41,59,.04)' }}>
                  <h3 style={{ margin: 0, color: '#134E4A', fontSize: '14px', fontWeight: 900 }}>Project demand</h3>
                  <p style={{ margin: '4px 0 12px', color: '#64748B', fontSize: '10px' }}>{dateFilter}   enquiry type and estimated lead value</p>
                  {reportProjectTypes.length ? <div style={{ display: 'flex', flexDirection: 'column', gap: '9px' }}>{reportProjectTypes.map((item: any) => <div key={item.type} style={{ padding: '8px 9px', border: '1px solid #E6F3F1', borderRadius: '9px', background: '#FBFEFD' }}><div style={{ display: 'flex', justifyContent: 'space-between', gap: '8px', color: '#334155', fontSize: '10px', fontWeight: 800 }}><span>{item.type}</span><span>{item.total} enquiries</span></div><div style={{ height: '6px', margin: '6px 0', borderRadius: '99px', background: '#DDF4EE', overflow: 'hidden' }}><div style={{ width: `${periodLeads.length ? item.total / periodLeads.length * 100 : 0}%`, height: '100%', borderRadius: 'inherit', background: 'linear-gradient(90deg,#312E81,#34D399)' }} /></div><small style={{ color: '#64748B', fontSize: '9px' }}>Won {item.won}   estimated value INR {Number(item.estimatedValue).toLocaleString('en-IN')}</small></div>)}</div> : <div className="owner-empty" style={{ minHeight: '110px' }}><strong style={{ color: '#334155', fontSize: '11px' }}>No project enquiries in this period</strong><span style={{ color: '#64748B', fontSize: '10px' }}>Project demand appears when enquiry records include a project type.</span></div>}
                </article>
              </section>

              <section style={{ background: '#FFF', padding: '18px', borderRadius: '15px', border: '1px solid #E2E8F0', boxShadow: '0 8px 24px rgba(30,41,59,.04)' }}>
                <div style={{ marginBottom: '12px' }}><h3 style={{ margin: 0, color: '#1E1B4B', fontSize: '15px', fontWeight: 900 }}>Company Reports & CSV Exports</h3><p style={{ margin: '4px 0 0', color: '#64748B', fontSize: '11px' }}>Download the current company scoped records from the database.</p></div>
                <div style={{ display: 'flex', gap: '9px', flexWrap: 'wrap' }}>
                  {[
                    ['Staff', users, 'company-staff.csv', '#4338CA', '#EEF2FF'], ['Customers', customers, 'company-customers.csv', '#0284C7', '#F0F9FF'], ['Leads', leads, 'company-leads.csv', '#312E81', '#FFFBEB'], ['Deals', deals, 'company-deals.csv', '#312E81', '#ECFDF5'], ['Quotes', quotations, 'company-quotations.csv', '#312E81', '#F5F3FF'], ['Invoices', invoices, 'company-invoices.csv', '#4F46E5', '#EEF2FF'], ['Payments', payments, 'company-payments.csv', '#312E81', '#ECFDF5'], ['Tickets', tickets, 'company-support-tickets.csv', '#312E81', '#FFF1F2'],
                  ].map(([label, rows, filename, color, bg]: any) => <button key={filename} type="button" onClick={() => exportCsv(rows, filename)} style={{ padding: '9px 13px', borderRadius: '9px', border: `1px solid ${color}`, background: bg, color, fontWeight: 800, fontSize: '12px', cursor: 'pointer' }}>Export {label} ({rows.length})</button>)}
                </div>
              </section>
              </details>
            </div>
          )}

          {activeItem === 'ai-support' && (
            <section style={{ background: '#FFFFFF', borderRadius: '18px', border: '1px solid #C7D2FE', boxShadow: '0 14px 34px rgba(49,46,129,0.10)', overflow: 'hidden', display: 'flex', flexDirection: 'column', height: 'calc(100vh - 150px)', minHeight: '540px' }}>
              <div style={{ padding: '16px 22px', background: 'linear-gradient(120deg, #EEF2FF 0%, #E0E7FF 100%)', color: '#3730A3', display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid #C7D2FE' }}>
                <div>
                  <div style={{ fontSize: '17px', fontWeight: 900, letterSpacing: '-0.2px', color: '#3730A3' }}>Owner AI Support Assistant</div>
                  <div style={{ fontSize: '11px', color: '#4F46E5', fontWeight: 600 }}>Real-time Gemini AI • Revenue, Pipeline, Workforce & Governance</div>
                </div>
                
              </div>

              <div style={{ flex: 1, padding: '18px 22px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '12px', background: '#F8FAFC' }}>
                {ownerAiMsgs.map((m, idx) => (
                  <div key={idx} style={{ display: 'flex', justifyContent: m.from === 'user' ? 'flex-end' : 'flex-start' }}>
                    <div style={{ maxWidth: '75%', padding: '12px 16px', borderRadius: m.from === 'user' ? '16px 16px 4px 16px' : '16px 16px 16px 4px', background: m.from === 'user' ? '#EEF2FF' : '#FFFFFF', color: m.from === 'user' ? '#312E81' : '#1E293B', border: m.from === 'user' ? '1px solid #C7D2FE' : '1px solid #E2E8F0', boxShadow: '0 4px 12px rgba(15,23,42,0.05)', fontSize: '13.5px', lineHeight: 1.5, whiteSpace: 'pre-wrap' }}>
                      <div>{m.text}</div>
                      <div style={{ fontSize: '10px', opacity: 0.7, marginTop: '4px', textAlign: 'right' }}>{m.time}</div>
                    </div>
                  </div>
                ))}
                {ownerAiBusy && (
                  <div style={{ display: 'flex', justifyContent: 'flex-start' }}>
                    <div style={{ padding: '10px 14px', borderRadius: '14px', background: '#FFFFFF', border: '1px solid #E2E8F0', color: '#64748B', fontSize: '12.5px', fontWeight: 700 }}>Thinking...</div>
                  </div>
                )}
              </div>

              {/* Quick prompt chips removed */}

              <div style={{ padding: '10px 12px', background: '#FFFFFF', borderTop: '1px solid #E2E8F0', display: 'flex', flexWrap: 'nowrap', gap: '6px', alignItems: 'center' }}>
                <input
                  value={ownerAiInput}
                  onChange={(e) => setOwnerAiInput(e.target.value)}
                  onKeyDown={(e) => { if (e.key === 'Enter') sendOwnerAi(); }}
                  placeholder="Ask AI anything..."
                  style={{ flex: 1, minWidth: 0, padding: '10px 12px', borderRadius: '10px', border: '1px solid #CBD5E1', fontSize: '13px', outline: 'none' }}
                />
                <button type="button" onClick={toggleOwnerVoice} style={{ padding: '11px 16px', borderRadius: '12px', border: ownerVoiceActive ? '1px solid #FDA4AF' : '1px solid #7DD3FC', background: ownerVoiceActive ? '#FFE4E6' : '#E0F2FE', color: ownerVoiceActive ? '#BE123C' : '#0369A1', fontWeight: 800, fontSize: '13px', cursor: 'pointer' }}>
                  {ownerVoiceActive ? 'Listening...' : 'Voice Call'}
                </button>
                <button type="button" onClick={sendOwnerAi} disabled={ownerAiBusy} style={{ padding: '11px 20px', borderRadius: '12px', border: '1px solid #C7D2FE', background: '#EEF2FF', color: '#3730A3', fontWeight: 800, fontSize: '13px', cursor: 'pointer' }}>
                  Send
                </button>
              </div>
            </section>
          )}

          {activeItem === 'business-alerts' && alertCenterView}

          {activeItem === 'sales-followups' && <FollowupHealthPanel followUps={data?.followUps} tasks={data?.teamTasks} leads={leads} staff={staff} lastSyncedAt={lastSyncedAt} />}
          {activeItem === 'customer-documents' && <DocumentsRepositoryPanel apiBaseUrl={apiBaseUrl} token={token} title="Company customer documents" />}
          {activeItem === 'customer-overview' && <CustomerRetentionPanel customers={customers} invoices={invoices} payments={payments} followUps={data?.followUps} tasks={data?.teamTasks} leads={leads} staff={staff} lastSyncedAt={lastSyncedAt} />}
          {activeItem === 'support-reputation' && <SupportHealthPanel tickets={tickets} conversations={data?.conversations} customers={customers} staff={staff} lastSyncedAt={lastSyncedAt} onReply={async (ticketId, message, isInternalNote = false) => { const res = await fetch(`${apiBaseUrl}/crm/tickets/${ticketId}/reply`, { method: 'POST', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ message, isInternalNote }) }); const json = await res.json().catch(() => ({})); if (!res.ok || !json.success) throw new Error(json.message || 'Could not send reply.'); await fetchDashboard(true); }} />}
          {activeItem === 'financial-overview' && <FinanceHealthPanel invoices={invoices} payments={payments} customers={customers} lastSyncedAt={lastSyncedAt} />}
          {activeItem === 'targets-okrs' && <TargetPerformancePanel users={staff} deals={deals} companyName={tenant.name || 'Your company'} lastSyncedAt={lastSyncedAt} onManageTargets={() => navigateOwner('organization', 'employee-oversight')} onEditTarget={openStaffEditor} onRefresh={() => fetchDashboard(true)} />}
          {activeItem === 'approval-center' && <ApprovalCenterPanel reviews={ownerViews['approval-center'].rows} saving={saving} lastSyncedAt={lastSyncedAt} onRefresh={fetchDashboard} onDecision={handleOwnerApproval} />}
          {activeItem === 'subscription-billing' && <SubscriptionBillingPanel tenant={tenant} users={users} customers={customers} onEditCompany={() => navigateOwner('organization', 'company-profile')} />}
          {activeItem === 'security-audit' && <SecurityAuditPanel logs={config.auditLogs || []} users={users} lastSyncedAt={lastSyncedAt} onRefresh={fetchDashboard} />}
          {activeItem === 'ai-insights' && <OwnerInsightsPanel data={data} tenant={tenant} lastSyncedAt={lastSyncedAt} onRefresh={fetchDashboard} onNavigate={navigateOwner} />}

          {activeItem === 'roles-authority' && <OwnerRolePermissionsPanel apiBaseUrl={apiBaseUrl} token={token} />}

          {!['company-overview', 'business-alerts', 'admin-directory', 'company-profile', 'owner-settings', 'roles-authority', 'ownership-control', 'reports-bi', 'sales-followups', 'customer-documents', 'customer-overview', 'support-reputation', 'financial-overview', 'targets-okrs', 'approval-center', 'subscription-billing', 'security-audit', 'ai-insights'].includes(activeItem) && currentOwnerView && (
            <section className={`owner-data-console${activeItem === 'sales-management' ? ' owner-sales-console' : ''}`} style={{ background: 'linear-gradient(145deg,#FFFFFF,#FCFCFF)', padding: '22px', borderRadius: '18px', border: '1px solid #DCE4F3', boxShadow: '0 12px 32px rgba(30,41,59,0.06)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px', flexWrap: 'wrap', marginBottom: '14px' }}>
                <div><h2 style={{ margin: 0, fontSize: '18px', fontWeight: 900, color: '#1E1B4B' }}>{currentOwnerView.title}</h2>{activeItem !== 'sales-management' && <p style={{ margin: '5px 0 0', fontSize: '12px', color: '#64748B' }}>{tenant.name || 'Your company'} • {visibleOwnerRows.length} of {currentOwnerView.rows.length} records • live company data</p>}</div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                  <div className={activeItem === 'sales-management' ? 'owner-sales-search' : undefined} style={{ display: 'flex', alignItems: 'center', gap: '7px', padding: '7px 10px', border: '1px solid #CBD5E1', borderRadius: '9px', background: '#F8FAFC', ...(activeItem === 'sales-management' ? { maxWidth: '260px', flex: '0 1 260px' } : {}) }}><Search size={14} color="#64748B" /><input aria-label={activeItem === 'manager-management' ? 'Search managers by name, ID, email or mobile' : 'Search company records'} value={recordSearch} onChange={(e) => { setRecordSearch(e.target.value); if (activeItem === 'manager-management') setManagerPage(1); if (activeItem === 'sales-management') setSalesPage(1); }} placeholder={activeItem === 'manager-management' ? 'Search name, ID, email or mobile' : 'Search records...'} style={{ border: 0, outline: 0, background: 'transparent', fontSize: '12px', width: '100%', minWidth: '150px' }} /></div>
                  {activeItem === 'manager-management' && <>
                    <select aria-label="Filter managers by reporting Admin" value={managerAdminFilter} onChange={(event) => { setManagerAdminFilter(event.target.value); setManagerPage(1); }} style={{ padding: '8px 10px', border: '1px solid #CBD5E1', borderRadius: '9px', background: '#FFF', color: '#334155', fontSize: '12px' }}><option>All admins</option>{admins.map((admin: any) => <option key={admin._id} value={String(admin._id)}>{admin.name}</option>)}</select>
                    <select aria-label="Filter managers by status" value={managerStatusFilter} onChange={(event) => { setManagerStatusFilter(event.target.value); setManagerPage(1); }} style={{ padding: '8px 10px', border: '1px solid #CBD5E1', borderRadius: '9px', background: '#FFF', color: '#334155', fontSize: '12px' }}>{['All statuses', 'Active', 'Inactive', 'Pending'].map((status) => <option key={status}>{status}</option>)}</select>
                    <input aria-label="Filter managers by joining month" type="month" value={managerJoinMonth} onChange={(event) => { setManagerJoinMonth(event.target.value); setManagerPage(1); }} style={{ padding: '7px 9px', border: '1px solid #CBD5E1', borderRadius: '9px', background: '#FFF', color: '#334155', fontSize: '12px' }} />
                    <select aria-label="Sort managers" value={managerSort} onChange={(event) => { setManagerSort(event.target.value); setManagerPage(1); }} style={{ padding: '8px 10px', border: '1px solid #CBD5E1', borderRadius: '9px', background: '#FFF', color: '#334155', fontSize: '12px' }}>{['Newest joining date', 'Oldest joining date', 'Name Aâ€“Z', 'Name Zâ€“A', 'Most sales employees'].map((sort) => <option key={sort}>{sort}</option>)}</select>
                  </>}
                  {isTeamSubpage && activeItem !== 'manager-management' && activeItem !== 'sales-management' && <button type="button" disabled={!staff.length} onClick={() => { setResetTarget(staff[0] || null); setResetPassword(''); setConfirmResetPassword(''); }} style={{ padding: '8px 11px', borderRadius: '9px', border: '1px solid #C4B5FD', background: '#F5F3FF', color: '#6D28D9', fontWeight: 900, fontSize: '11px', cursor: 'pointer' }}><KeyRound size={13} style={{ verticalAlign: 'middle', marginRight: '5px' }} />Reset staff password</button>}
                  <button type="button" onClick={() => exportCsv(activeItem === 'sales-management' ? filteredSalesEmployees.map((employee: any) => { const stats = salesEmployeeStats.get(String(employee._id)); return { employeeId: employee.employeeId || '', name: employee.name || '', email: employee.email || '', mobile: employee.mobile || '', reportingAdmin: stats?.admin?.name || '', reportingManager: stats?.manager?.name || '', assignedLeads: stats?.assigned.length || 0, wonProjects: stats?.won || 0, accountStatus: salesEmployeeStatus(employee), joiningDate: employee.joiningDate || employee.createdAt || '' }; }) : visibleOwnerRows, `${activeItem}-company-data.csv`)} style={{ padding: '8px 11px', borderRadius: '9px', border: '1px solid #C7D2FE', background: '#EEF2FF', color: '#3730A3', fontWeight: 800, fontSize: '12px', cursor: 'pointer' }}><Download size={13} style={{ verticalAlign: 'middle', marginRight: '5px' }} />Export CSV</button>
                </div>
              </div>
              {activeItem === 'branches-depts' && currentOwnerView.rows.length === 0 && <div style={{ padding: '14px', marginBottom: '12px', borderRadius: '10px', background: '#FFFBEB', color: '#92400E', fontSize: '12px' }}>No departments are configured in company settings yet. Department values currently assigned to staff are shown below.</div>}
              {activeItem === 'sales-overview' && <section style={{ display: 'grid', gap: '14px', margin: '4px 0 18px' }}>
                <div style={{ padding: '23px 25px', borderRadius: '18px', color: '#FFF', background: 'radial-gradient(circle at 85% 15%,rgba(129,140,248,.65),transparent 28%),linear-gradient(120deg,#171542,#3730A3 62%,#4F46E5)', boxShadow: '0 15px 34px rgba(49,46,129,.2)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '16px', flexWrap: 'wrap' }}>
                  <div><div style={{ color: '#DDD6FE', fontSize: '11px', fontWeight: 900, letterSpacing: '.12em' }}>OWNER SALES COMMAND</div><h2 style={{ margin: '5px 0', fontSize: '25px', fontWeight: 950 }}>Sales & Pipeline</h2><div style={{ color: '#E0E7FF', fontSize: '14px' }}>{tenant.name || 'Your company'} Ã‚Â· tenant database Ã‚Â· refreshed {lastSyncedAt ? lastSyncedAt.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }) : 'now'}</div></div>
                  <div style={{ display: 'flex', gap: '9px', flexWrap: 'wrap' }}><button type="button" onClick={() => openSalesEditor('lead')} style={{ display: 'inline-flex', alignItems: 'center', gap: '7px', padding: '11px 15px', border: '1px solid #FDE68A', borderRadius: '10px', color: '#312E81', background: 'linear-gradient(120deg,#FDE68A,#FBBF24)', boxShadow: '0 7px 18px #0F172A30', fontWeight: 900, cursor: 'pointer' }}><Plus size={16} />Add lead</button><button type="button" onClick={() => openSalesEditor('deal')} style={{ display: 'inline-flex', alignItems: 'center', gap: '7px', padding: '11px 15px', border: '1px solid #C4B5FD', borderRadius: '10px', color: '#FFF', background: '#FFFFFF1F', fontWeight: 900, cursor: 'pointer' }}><Plus size={16} />Add deal</button></div>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(175px,1fr))', gap: '11px' }}>{[
                  { label: 'TOTAL LEADS', value: leads.length, detail: `${leads.filter((lead: any) => !['Won','Lost'].includes(lead.lifecycleStage)).length} active opportunities`, color: '#312E81', bg: '#FFFBEB' },
                  { label: 'TOTAL DEALS', value: deals.length, detail: `${openDeals.length} open deals`, color: '#2563EB', bg: '#EFF6FF' },
                  { label: 'OPEN PIPELINE', value: `Ã¢â€šÂ¹${Number(activePipelineValue).toLocaleString('en-IN')}`, detail: 'Current active deal value', color: '#312E81', bg: '#F5F3FF' },
                  { label: 'WON REVENUE', value: `Ã¢â€šÂ¹${Number(deals.filter((deal: any) => deal.stage === 'Won').reduce((sum: number, deal: any) => sum + Number(deal.dealValue || 0), 0)).toLocaleString('en-IN')}`, detail: `${deals.filter((deal: any) => deal.stage === 'Won').length} deals won`, color: '#312E81', bg: '#ECFDF5' },
                ].map((card) => <article key={card.label} className="owner-kpi" style={{ padding: '15px 16px', borderRadius: '14px', border: `1px solid ${card.color}35`, borderTop: `4px solid ${card.color}`, background: `linear-gradient(145deg,#FFF,${card.bg})`, boxShadow: '0 7px 18px rgba(30,41,59,.05)' }}><div style={{ color: '#64748B', fontSize: '10px', fontWeight: 900, letterSpacing: '.06em' }}>{card.label}</div><div style={{ margin: '6px 0 3px', color: card.color, fontSize: '22px', fontWeight: 950 }}>{card.value}</div><div style={{ color: '#475569', fontSize: '11px', fontWeight: 700 }}>{card.detail}</div></article>)}</div>
                <div style={{ padding: '18px 20px', border: '1px solid #DBEAFE', borderRadius: '15px', background: 'linear-gradient(145deg,#FFF,#F5F9FF)', boxShadow: '0 8px 22px rgba(37,99,235,.05)' }}><div style={{ display: 'flex', justifyContent: 'space-between', gap: '12px', flexWrap: 'wrap', alignItems: 'baseline' }}><div><h3 style={{ margin: 0, color: '#1E1B4B', fontSize: '17px', fontWeight: 900 }}>Deal stage distribution</h3><p style={{ margin: '4px 0 13px', color: '#64748B', fontSize: '12px' }}>Live deal count and value by stage</p></div><span style={{ color: '#4338CA', fontSize: '12px', fontWeight: 900 }}>{deals.length} database records</span></div>{deals.length ? <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(175px,1fr))', gap: '10px' }}>{[...new Set(deals.map((deal: any) => deal.stage || 'Unstaged'))].map((stage: any, index) => { const stageDeals = deals.filter((deal: any) => (deal.stage || 'Unstaged') === stage); const amount = stageDeals.reduce((sum: number, deal: any) => sum + Number(deal.dealValue || 0), 0); const palette = ['#4F46E5','#0284C7','#312E81','#312E81','#312E81','#312E81']; const color = palette[index % palette.length]; return <div key={stage} style={{ padding: '12px', border: `1px solid ${color}30`, borderRadius: '11px', background: `${color}09` }}><div style={{ display: 'flex', justifyContent: 'space-between', gap: '8px', color: '#334155', fontSize: '12px', fontWeight: 850 }}><span>{stage}</span><span style={{ color }}>{stageDeals.length}</span></div><div style={{ marginTop: '8px', height: '7px', borderRadius: '99px', background: '#E2E8F0', overflow: 'hidden' }}><div style={{ width: `${Math.max(6, stageDeals.length / deals.length * 100)}%`, height: '100%', borderRadius: '99px', background: `linear-gradient(90deg,${color},${color}99)`, transition: 'width .5s ease' }} /></div><div style={{ marginTop: '7px', color, fontSize: '12px', fontWeight: 900 }}>Ã¢â€šÂ¹{amount.toLocaleString('en-IN')}</div></div>; })}</div> : <div style={{ padding: '16px', border: '1px dashed #C7D2FE', borderRadius: '12px', color: '#64748B', background: '#FFFFFFAA', textAlign: 'center', fontSize: '13px' }}>No deals yet. Add a deal to start tracking value, stage and progress.</div>}</div>
              </section>}
              {activeItem === 'branches-depts' && <section style={{ position: 'relative', overflow: 'hidden', display: 'grid', gridTemplateColumns: 'minmax(0,1fr) auto', alignItems: 'center', gap: '18px', margin: '0 0 15px', padding: '22px', border: '1px solid #C7D2FE', borderRadius: '17px', color: '#FFF', background: 'radial-gradient(circle at 88% 0%,rgba(250,204,21,.28),transparent 25%),linear-gradient(120deg,#1E1B4B 0%,#3730A3 56%,#4F46E5 100%)', boxShadow: '0 13px 28px rgba(49,46,129,.16)' }}><div><div style={{ color: '#FDE68A', fontSize: '11px', fontWeight: 900, letterSpacing: '.12em' }}>ORGANIZATION DIRECTORY</div><h3 style={{ margin: '6px 0', color: '#FFF', fontSize: '25px', fontWeight: 900 }}>Your company structure</h3><p style={{ margin: 0, color: '#E0E7FF', fontSize: '14px' }}>Explore locations, departments and teams configured for {tenant.name || 'your company'}.</p></div><div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'flex-end', gap: '9px' }}>{[['BRANCHES', (config.branches || []).length, '#FDE68A'],['DEPARTMENTS', (config.departments || []).length, '#A5F3FC'],['TEAMS', (config.teams || []).length, '#BBF7D0']].map(([label,value,color]) => <div key={label} style={{ minWidth: '95px', padding: '11px 13px', border: '1px solid #FFFFFF30', borderRadius: '12px', background: '#FFFFFF15', textAlign: 'center' }}><div style={{ color, fontSize: '10px', fontWeight: 900, letterSpacing: '.05em' }}>{label}</div><div style={{ marginTop: '3px', color: '#FFF', fontSize: '23px', fontWeight: 900 }}>{value}</div></div>)}</div></section>}
              {isTeamSubpage && !['manager-management', 'sales-management'].includes(activeItem) && <section style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '16px', margin: '0 0 15px', padding: '21px 23px', border: '1px solid #C7D2FE', borderRadius: '17px', color: '#FFF', background: 'radial-gradient(circle at 90% 0%,rgba(250,204,21,.3),transparent 24%),linear-gradient(115deg,#1E1B4B,#3730A3 58%,#4F46E5)', boxShadow: '0 14px 30px rgba(49,46,129,.17)' }}><div><div style={{ color: '#FDE68A', fontSize: '11px', fontWeight: 900, letterSpacing: '.12em' }}>PEOPLE Â· ACCESS CONTROL</div><h3 style={{ margin: '5px 0', color: '#FFF', fontSize: '25px', fontWeight: 900 }}>{currentOwnerView.title}</h3><p style={{ margin: 0, color: '#E0E7FF', fontSize: '14px' }}>Manage {currentOwnerView.title.toLowerCase()} accounts for {tenant.name || 'your company'}.</p></div><div style={{ display: 'flex', alignItems: 'center', gap: '10px', padding: '12px 15px', border: '1px solid #FFFFFF35', borderRadius: '13px', background: '#FFFFFF18' }}><Users size={20} color="#FDE68A" /><div><strong style={{ display: 'block', fontSize: '22px', lineHeight: 1 }}>{teamRoleStaff.length}</strong><span style={{ color: '#E0E7FF', fontSize: '11px', fontWeight: 800 }}>TEAM MEMBERS</span></div></div></section>}
              {!['manager-management', 'sales-management'].includes(activeItem) && <div style={{ display: 'flex', justifyContent: 'flex-end', alignItems: 'center', gap: '10px', flexWrap: 'wrap', margin: '0 0 12px' }}><div role="group" aria-label="Record display mode" style={{ display: 'flex', gap: '3px', padding: '3px', border: '1px solid #C7D2FE', borderRadius: '10px', background: '#F5F3FF' }}><button type="button" aria-pressed={ownerDataDisplayMode === 'table'} onClick={() => setOwnerDataDisplayMode('table')} style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', padding: '8px 12px', border: 0, borderRadius: '8px', color: ownerDataDisplayMode === 'table' ? '#FFF' : '#3730A3', background: ownerDataDisplayMode === 'table' ? 'linear-gradient(120deg,#30246D,#4F46E5)' : 'transparent', fontSize: '12px', fontWeight: 900, cursor: 'pointer' }}><Table2 size={15} />Table</button><button type="button" aria-pressed={ownerDataDisplayMode === 'cards'} onClick={() => setOwnerDataDisplayMode('cards')} style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', padding: '8px 12px', border: 0, borderRadius: '8px', color: ownerDataDisplayMode === 'cards' ? '#FFF' : '#3730A3', background: ownerDataDisplayMode === 'cards' ? 'linear-gradient(120deg,#30246D,#4F46E5)' : 'transparent', fontSize: '12px', fontWeight: 900, cursor: 'pointer' }}><LayoutGrid size={15} />Cards</button></div></div>}
              <div className={activeItem === 'manager-management' ? 'owner-manager-summary-cards' : undefined} style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(155px, 1fr))', gap: '10px', marginBottom: '14px' }}>
                {(activeItem === 'sales-management' ? [
                  ['Total employees', salesExecutives.length, '#3730A3', '#F1F0FF'], ['Active', salesExecutives.filter((employee: any) => salesEmployeeStatus(employee) === 'Active').length, '#312E81', '#F8FAFC'], ['Inactive', salesExecutives.filter((employee: any) => salesEmployeeStatus(employee) === 'Inactive').length, '#64748B', '#F4F6FA'], ['Pending invitations', salesExecutives.filter((employee: any) => salesEmployeeStatus(employee) === 'Pending').length, '#312E81', '#F8FAFC'], ['Without manager', salesUnmanagedCount, '#312E81', '#F8FAFC'],
                ] : activeItem === 'manager-management' ? [
                  ['Total managers', teamRoleStaff.length, '#3730A3', '#F1F0FF'], ['Active', managerActiveCount, '#312E81', '#F8FAFC'], ['Inactive', managerInactiveCount, '#64748B', '#F4F6FA'], ['Pending invitations', managerPendingCount, '#312E81', '#F8FAFC'],
                ] : isTeamSubpage ? [
                  [`${currentOwnerView.title} total`, teamRoleStaff.length, '#4F46E5', '#EEF2FF'], ['Active accounts', teamRoleStaff.filter((user: any) => user.isActive !== false && user.accountStatus === 'Approved').length, '#312E81', '#ECFDF5'], ['Pending approval', teamRoleStaff.filter((user: any) => user.accountStatus === 'Pending').length, '#312E81', '#FFFBEB'],
                ] : activeItem === 'branches-depts' ? [
                  ['Branches', (config.branches || []).length, '#4F46E5', '#EEF2FF'], ['Departments', (config.departments || []).length, '#0284C7', '#F0F9FF'], ['Teams', (config.teams || []).length, '#312E81', '#ECFDF5'], ['Company staff', staff.length, '#312E81', '#F5F3FF'], ['Configured records', currentOwnerView.rows.length, '#312E81', '#FFFBEB'],
                ] : [
                  ['Company staff', staff.length, '#4338CA', '#EEF2FF'], ['Customers', customers.length, '#0284C7', '#F0F9FF'], ['Sales leads', leads.length, '#312E81', '#FFFBEB'], ['Deals', deals.length, '#312E81', '#ECFDF5'], ['Open tickets', kpis.openTickets || 0, '#312E81', '#FFF1F2'],
                ]).map(([label, value, color, bg]: any) => <div className={activeItem === 'manager-management' ? 'owner-manager-summary-card' : undefined} key={label} style={{ minHeight: 82, boxSizing: 'border-box', padding: '14px 16px', borderRadius: '13px', background: `linear-gradient(145deg,#FFFFFF,${bg})`, border: `1px solid ${color}30`, borderLeft: `4px solid ${color}`, boxShadow: '0 5px 14px rgba(15,23,42,.045)' }}><div style={{ fontSize: '11px', color: '#475569', fontWeight: 850, textTransform: 'uppercase', letterSpacing: '.045em' }}>{label}</div><div style={{ fontSize: '25px', lineHeight: 1.2, fontWeight: 900, color, marginTop: '5px' }}>{value}</div></div>)}
              </div>
              {activeItem === 'roles-authority' && <div style={{ display: 'grid', gap: '14px', marginBottom: '18px', animation: 'ownerFadeUp .45s ease both' }}>
                <section style={{ padding: '19px', borderRadius: '16px', color: '#FFF', background: 'radial-gradient(circle at 92% 0%,rgba(34,211,238,.27),transparent 28%),linear-gradient(115deg,#1E1B4B,#3730A3 60%,#4F46E5)', boxShadow: '0 12px 26px rgba(49,46,129,.14)' }}>
                  <div style={{ color: '#C7D2FE', fontSize: '11px', fontWeight: 900, letterSpacing: '.1em' }}>SALES ORGANIZATION</div><h3 style={{ margin: '4px 0', fontSize: '22px', fontWeight: 900 }}>Manager & team breakdown</h3><div style={{ color: '#E0E7FF', fontSize: '14px' }}>See each managerÃ¢â‚¬â„¢s assigned Sales Executives and unassigned staff at a glance.</div>
                </section>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(170px,1fr))', gap: '10px' }}>
                  {[
                    ['SALES MANAGERS', salesManagers.length, '#4F46E5', '#EEF2FF'],
                    ['SALES EXECUTIVES', salesExecutives.length, '#0284C7', '#F0F9FF'],
                    ['ASSIGNED TO MANAGERS', assignedExecutiveIds.size, '#312E81', '#ECFDF5'],
                    ['UNASSIGNED / UNMATCHED', unassignedSalesExecutives.length, '#312E81', '#FFFBEB'],
                  ].map(([label, value, color, bg]: any) => <article key={label} style={{ padding: '13px 15px', border: `1px solid ${color}30`, borderTop: `3px solid ${color}`, borderRadius: '12px', background: `linear-gradient(145deg,#FFF,${bg})`, boxShadow: '0 5px 15px rgba(15,23,42,.04)' }}><div style={{ color: '#64748B', fontSize: '11px', fontWeight: 900 }}>{label}</div><div style={{ marginTop: '4px', color, fontSize: '24px', fontWeight: 900 }}>{value}</div></article>)}
                </div>
                <section style={{ padding: '18px', borderRadius: '15px', border: '1px solid #DCE4F3', background: 'linear-gradient(145deg,#FFF,#F8FAFF)', boxShadow: '0 7px 19px rgba(30,41,59,.04)' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'end', gap: '10px', flexWrap: 'wrap', marginBottom: '13px' }}><div><h3 style={{ margin: 0, color: '#1E1B4B', fontSize: '19px', fontWeight: 900 }}>Teams by manager</h3><p style={{ margin: '4px 0 0', color: '#64748B', fontSize: '13px' }}>Choose table or card view. Manager totals and assigned Sales Executives use live company records.</p></div><div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '9px' }}><span style={{ padding: '7px 11px', borderRadius: '99px', color: '#3730A3', background: '#EEF2FF', fontSize: '12px', fontWeight: 900 }}>{salesManagers.length} managers Ã‚Â· {salesExecutives.length} executives</span><div role="group" aria-label="Team display mode" style={{ display: 'flex', gap: '3px', padding: '3px', border: '1px solid #C7D2FE', borderRadius: '10px', background: '#F5F3FF' }}><button type="button" aria-pressed={teamDisplayMode === 'table'} onClick={() => setTeamDisplayMode('table')} style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', padding: '8px 11px', border: 0, borderRadius: '8px', color: teamDisplayMode === 'table' ? '#FFF' : '#3730A3', background: teamDisplayMode === 'table' ? 'linear-gradient(120deg,#3730A3,#4F46E5)' : 'transparent', boxShadow: teamDisplayMode === 'table' ? '0 3px 8px #4338CA35' : 'none', fontSize: '12px', fontWeight: 900, cursor: 'pointer' }}><Table2 size={15} />Table</button><button type="button" aria-pressed={teamDisplayMode === 'cards'} onClick={() => setTeamDisplayMode('cards')} style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', padding: '8px 11px', border: 0, borderRadius: '8px', color: teamDisplayMode === 'cards' ? '#FFF' : '#3730A3', background: teamDisplayMode === 'cards' ? 'linear-gradient(120deg,#3730A3,#4F46E5)' : 'transparent', boxShadow: teamDisplayMode === 'cards' ? '0 3px 8px #4338CA35' : 'none', fontSize: '12px', fontWeight: 900, cursor: 'pointer' }}><LayoutGrid size={15} />Cards</button></div></div></div>
                  {teamDisplayMode === 'table' && <div style={{ overflowX: 'auto', border: '1px solid #DCE4F3', borderRadius: '12px', boxShadow: '0 5px 16px rgba(15,23,42,.035)' }}><table style={{ width: '100%', minWidth: '790px', borderCollapse: 'collapse', fontSize: '13px' }}><thead><tr style={{ textAlign: 'left', color: '#334155', background: 'linear-gradient(90deg,#EDE9FE,#EFF6FF)' }}>{['Manager', 'Department', 'Sales executives', 'Team size', 'Status'].map((heading) => <th key={heading} style={{ padding: '13px 14px', fontSize: '11px', fontWeight: 900, textTransform: 'uppercase', letterSpacing: '.05em' }}>{heading}</th>)}</tr></thead><tbody>{managerTeams.filter(({ manager, executives }: any) => !recordSearch || `${manager.name} ${manager.email} ${manager.department} ${executives.map((employee: any) => `${employee.name} ${employee.email} ${employee.employeeId}`).join(' ')}`.toLowerCase().includes(recordSearch.toLowerCase())).map(({ manager, executives }: any, index: number) => <tr key={manager._id} style={{ borderTop: '1px solid #E2E8F0', background: index % 2 ? '#FCFCFF' : '#FFF' }}><td style={{ padding: '14px', minWidth: '190px' }}><strong style={{ display: 'block', color: '#1E1B4B', fontSize: '14px' }}>{manager.name}</strong><span style={{ display: 'block', marginTop: '3px', color: '#64748B', fontSize: '12px' }}>{manager.employeeId || 'Sales Manager'} Ã‚Â· {manager.email}</span></td><td style={{ padding: '14px', color: '#334155' }}>{getStaffDepartment(manager) || 'Sales'}</td><td style={{ padding: '10px 14px', minWidth: '290px' }}>{executives.length ? <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>{executives.map((employee: any) => <span key={employee._id} title={`${employee.employeeId || 'No employee ID'} Ã‚Â· ${employee.email}`} style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', padding: '6px 9px', border: '1px solid #BAE6FD', borderRadius: '8px', color: '#075985', background: '#F0F9FF', fontSize: '12px', fontWeight: 800 }}>{employee.name}<small style={{ color: '#64748B', fontSize: '10px' }}>{employee.employeeId || ''}</small></span>)}</div> : <span style={{ color: '#94A3B8', fontSize: '12px' }}>No executives assigned</span>}</td><td style={{ padding: '14px' }}><span style={{ display: 'inline-flex', minWidth: '34px', justifyContent: 'center', padding: '5px 9px', borderRadius: '99px', color: '#3730A3', background: '#EEF2FF', fontSize: '13px', fontWeight: 900 }}>{executives.length}</span></td><td style={{ padding: '14px' }}><span style={{ padding: '5px 9px', borderRadius: '99px', color: manager.isActive === false ? '#312E81' : manager.accountStatus === 'Pending' ? '#312E81' : '#312E81', background: manager.isActive === false ? '#FFF1F2' : manager.accountStatus === 'Pending' ? '#FFFBEB' : '#ECFDF5', fontSize: '11px', fontWeight: 900 }}>{manager.isActive === false ? 'Suspended' : manager.accountStatus || 'Approved'}</span></td></tr>)}{unassignedSalesExecutives.length > 0 && (!recordSearch || unassignedSalesExecutives.some((employee: any) => `${employee.name} ${employee.email} ${employee.employeeId} ${employee.reportingManagerName || ''}`.toLowerCase().includes(recordSearch.toLowerCase()))) && <tr style={{ borderTop: '2px solid #FCD34D', background: '#FFFBEB' }}><td style={{ padding: '14px', color: '#92400E', fontWeight: 900 }}>Unassigned / unmatched</td><td style={{ padding: '14px', color: '#92400E', fontSize: '12px' }}>Needs manager review</td><td style={{ padding: '10px 14px' }}><div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>{unassignedSalesExecutives.filter((employee: any) => !recordSearch || `${employee.name} ${employee.email} ${employee.employeeId} ${employee.reportingManagerName || ''}`.toLowerCase().includes(recordSearch.toLowerCase())).map((employee: any) => <span key={employee._id} title={`${employee.email} Ã‚Â· recorded manager: ${employee.reportingManagerName || 'none'}`} style={{ padding: '6px 9px', border: '1px solid #FCD34D', borderRadius: '8px', color: '#92400E', background: '#FFF', fontSize: '12px', fontWeight: 800 }}>{employee.name}</span>)}</div></td><td style={{ padding: '14px' }}><span style={{ padding: '5px 9px', borderRadius: '99px', color: '#312E81', background: '#FEF3C7', fontSize: '13px', fontWeight: 900 }}>{unassignedSalesExecutives.length}</span></td><td style={{ padding: '14px', color: '#92400E', fontSize: '12px' }}>Review assignment</td></tr>}{managerTeams.length === 0 && unassignedSalesExecutives.length === 0 && <tr><td colSpan={5} style={{ padding: '24px', textAlign: 'center', color: '#64748B' }}>No Sales Manager or Sales Executive records are available.</td></tr>}</tbody></table></div>}
                  {teamDisplayMode === 'cards' && (managerTeams.length > 0 ? <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(310px,1fr))', gap: '11px' }}>{managerTeams.filter(({ manager, executives }: any) => !recordSearch || `${manager.name} ${manager.email} ${manager.department} ${executives.map((employee: any) => `${employee.name} ${employee.email} ${employee.employeeId}`).join(' ')}`.toLowerCase().includes(recordSearch.toLowerCase())).map(({ manager, executives }: any, index: number) => {
                    const teamColor = ['#4F46E5', '#0891B2', '#312E81', '#312E81'][index % 4];
                    const maxTeamSize = Math.max(1, ...managerTeams.map((team: any) => team.executives.length));
                    return <details key={manager._id} style={{ overflow: 'hidden', border: `1px solid ${teamColor}35`, borderRadius: '12px', background: '#FFF', boxShadow: '0 4px 12px rgba(15,23,42,.035)' }}>
                      <summary style={{ display: 'grid', gridTemplateColumns: 'minmax(0,1fr) auto', gap: '12px', alignItems: 'center', padding: '14px', cursor: 'pointer', listStyle: 'none' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0 }}><div style={{ width: '40px', height: '40px', flexShrink: 0, display: 'grid', placeItems: 'center', borderRadius: '12px', color: teamColor, background: `${teamColor}15`, fontSize: '16px', fontWeight: 900 }}>{String(manager.name || 'M').trim().charAt(0).toUpperCase()}</div><div style={{ minWidth: 0 }}><div style={{ color: '#1E1B4B', fontSize: '15px', fontWeight: 900, overflowWrap: 'anywhere' }}>{manager.name}</div><div style={{ marginTop: '3px', color: '#64748B', fontSize: '12px' }}>{getStaffDepartment(manager) || 'Sales'} Ã‚Â· {manager.employeeId || 'Manager'}</div></div></div>
                        <div style={{ minWidth: '90px', textAlign: 'right' }}><strong style={{ display: 'block', color: teamColor, fontSize: '21px', lineHeight: 1.1 }}>{executives.length}</strong><span style={{ color: '#64748B', fontSize: '11px', fontWeight: 800 }}>{executives.length === 1 ? 'executive' : 'executives'}</span></div>
                        <div style={{ gridColumn: '1 / -1', height: '7px', overflow: 'hidden', borderRadius: '99px', background: '#E2E8F0' }}><div style={{ width: `${executives.length / maxTeamSize * 100}%`, height: '100%', borderRadius: '99px', background: `linear-gradient(90deg,${teamColor},${teamColor}AA)`, transition: 'width .5s ease' }} /></div>
                      </summary>
                      <div style={{ padding: '0 14px 13px', borderTop: '1px solid #EEF2F7' }}>{executives.length ? <div style={{ display: 'grid', gap: '7px', paddingTop: '10px' }}>{executives.map((employee: any) => <div key={employee._id} style={{ display: 'grid', gridTemplateColumns: 'minmax(0,1fr) auto', alignItems: 'center', gap: '8px', padding: '9px 10px', borderRadius: '9px', background: '#F8FAFC' }}><div style={{ minWidth: 0 }}><strong style={{ display: 'block', color: '#1E293B', fontSize: '13px' }}>{employee.name}</strong><span style={{ display: 'block', marginTop: '2px', color: '#64748B', fontSize: '11px', overflowWrap: 'anywhere' }}>{employee.employeeId || 'No employee ID'} Ã‚Â· {employee.email}</span></div><span style={{ padding: '4px 7px', borderRadius: '99px', color: employee.isActive === false ? '#312E81' : employee.accountStatus === 'Pending' ? '#312E81' : '#312E81', background: employee.isActive === false ? '#FFF1F2' : employee.accountStatus === 'Pending' ? '#FFFBEB' : '#ECFDF5', fontSize: '10px', fontWeight: 900 }}>{employee.isActive === false ? 'Suspended' : employee.accountStatus || 'Approved'}</span></div>)}</div> : <div style={{ paddingTop: '12px', color: '#64748B', fontSize: '13px' }}>No Sales Executives are currently assigned to this manager.</div>}</div>
                    </details>;
                  })}</div> : <div style={{ padding: '22px', borderRadius: '11px', border: '1px dashed #CBD5E1', color: '#64748B', background: '#F8FAFC', textAlign: 'center', fontSize: '14px' }}>No Sales Managers are listed in this company yet.</div>)}
                  {teamDisplayMode === 'cards' && unassignedSalesExecutives.length > 0 && (!recordSearch || unassignedSalesExecutives.some((employee: any) => `${employee.name} ${employee.email} ${employee.employeeId} ${employee.reportingManagerName || ''}`.toLowerCase().includes(recordSearch.toLowerCase()))) && <details style={{ marginTop: '11px', overflow: 'hidden', border: '1px solid #FCD34D', borderRadius: '12px', background: '#FFFBEB' }}><summary style={{ padding: '13px 15px', color: '#92400E', cursor: 'pointer', fontSize: '14px', fontWeight: 900 }}>{unassignedSalesExecutives.length} Sales Executive{unassignedSalesExecutives.length === 1 ? '' : 's'} without a matching company manager Ã‚Â· expand to review</summary><div style={{ display: 'grid', gap: '7px', padding: '0 13px 13px' }}>{unassignedSalesExecutives.filter((employee: any) => !recordSearch || `${employee.name} ${employee.email} ${employee.employeeId} ${employee.reportingManagerName || ''}`.toLowerCase().includes(recordSearch.toLowerCase())).map((employee: any) => <div key={employee._id} style={{ padding: '10px', borderRadius: '9px', background: '#FFF' }}><strong style={{ color: '#1E293B', fontSize: '13px' }}>{employee.name}</strong><div style={{ marginTop: '3px', color: '#64748B', fontSize: '11px' }}>{employee.employeeId || 'No employee ID'} Ã‚Â· {employee.email}</div>{employee.reportingManagerName && <div style={{ marginTop: '4px', color: '#92400E', fontSize: '11px' }}>Recorded manager name: {employee.reportingManagerName} (not matched to a manager in this company)</div>}</div>)}</div></details>}
                  <p style={{ margin: '12px 0 0', color: '#64748B', fontSize: '11px', lineHeight: 1.5 }}>Teams use the reporting manager ID/name on live company employee records. Missing or unmatched managers are shown separately for review.</p>
                </section>
              </div>}
              {activeItem === 'sales-overview' && ownerDataDisplayMode === 'table' && <div className="owner-sales-table-wrap"><table className="owner-sales-table"><thead><tr>{['Record','Company & contact','Stage','Value','Owner & date','Actions'].map((heading) => <th key={heading}>{heading}</th>)}</tr></thead><tbody>{visibleOwnerRows.map((row: any, index: number) => <tr key={row._id || index}>
                <td data-label="Record"><span className={`owner-sales-kind ${row.recordType}`}>{row.Type}</span><strong>{row.Name}</strong><small>{row.Product}</small></td>
                <td data-label="Company & contact"><strong>{row.Company}</strong><small>{row.Contact}</small></td>
                <td data-label="Stage"><span className="owner-sales-stage">{row.Stage}</span><small>{row.Priority !== 'Ã¢â‚¬â€' ? `${row.Priority} priority` : 'Deal status'}</small></td>
                <td data-label="Value"><strong className="owner-sales-value">Ã¢â€šÂ¹{Number(row.Value || 0).toLocaleString('en-IN')}</strong><small>{row.recordType === 'lead' ? 'Estimated budget' : 'Deal amount'}</small></td>
                <td data-label="Owner & date"><strong>{row.Owner}</strong><small>{row.Date ? new Date(row.Date).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : 'Ã¢â‚¬â€'}</small></td>
                <td data-label="Actions"><div className="owner-sales-actions"><button type="button" onClick={() => setSalesDetails(row.sourceRecord)} className="employee-action-button view">Details</button><button type="button" onClick={() => openSalesEditor(row.recordType, row.sourceRecord)} className="employee-action-button edit">Edit</button><button type="button" onClick={() => { setSalesDeleteTarget({ _id: row._id, recordType: row.recordType, name: row.Name }); setSalesDeleteConfirm(''); }} className="employee-action-button delete">Delete</button></div></td>
              </tr>)}{visibleOwnerRows.length === 0 && <tr><td colSpan={6} className="employee-empty-cell"><div style={{ display: 'grid', justifyItems: 'center', gap: '8px' }}><strong style={{ color: '#1E1B4B', fontSize: '16px' }}>{recordSearch ? 'No matching sales records' : 'Your sales pipeline is ready to start'}</strong><span>{recordSearch ? 'Try another search term.' : 'Add a lead or deal to begin tracking your company opportunities.'}</span>{!recordSearch && <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', justifyContent: 'center' }}><button type="button" onClick={() => openSalesEditor('lead')} className="employee-action-button edit">+ Add lead</button><button type="button" onClick={() => openSalesEditor('deal')} className="employee-action-button view">+ Add deal</button></div>}</div></td></tr>}</tbody></table></div>}
              {activeItem === 'sales-management' && <div className="owner-sales-employee-list"><div className="owner-sales-employee-table-wrap owner-sales-table-wrap"><table className="owner-sales-table"><thead><tr><th>Employee</th><th>Reporting line</th><th>Lead performance</th><th>Account</th><th>Joined</th><th>Actions</th></tr></thead><tbody>
                {visibleSalesEmployees.map((employee: any) => {
                  const stats = salesEmployeeStats.get(String(employee._id));
                  const status = salesEmployeeStatus(employee);
                  const joined = employee.joiningDate || employee.createdAt;
                  const joinedText = joined && !Number.isNaN(new Date(joined).getTime()) ? new Date(joined).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : 'Not recorded';
                  const expanded = selectedSalesEmployeeId === String(employee._id);
                  const managerPeers = stats?.manager ? managerTeams.find((team: any) => String(team.manager._id) === String(stats.manager._id))?.executives || [] : [];
                  const employeeTasks = (teamTasks as any[]).filter((task: any) => String(task.assignedTo?._id || task.assignedTo || task.assignedToId || '') === String(employee._id));
                  const openEmployeeTasks = employeeTasks.filter((task: any) => !['Completed', 'Cancelled'].includes(String(task.status || '')));
                  const eligibleManagers = salesManagers.filter((manager: any) => manager.isActive !== false && manager.accountStatus === 'Approved' && admins.some((admin: any) => String(admin._id) === String(manager.reportingAdminId?._id || manager.reportingAdminId || '')));
                  return <React.Fragment key={employee._id}><tr className={expanded ? 'owner-sales-selected-row' : ''} onClick={(event) => { if ((event.target as HTMLElement).closest('button, a, input, select')) return; setSelectedSalesEmployeeId(expanded ? '' : String(employee._id)); setAssignManagerForEmployeeId(''); setAssignmentManagerId(''); }}><td data-label="Employee"><button type="button" className="owner-sales-employee-name" aria-expanded={expanded} onClick={() => { setSelectedSalesEmployeeId(expanded ? '' : String(employee._id)); setAssignManagerForEmployeeId(''); setAssignmentManagerId(''); }}><strong>{employee.name || 'Unnamed employee'}</strong><span>{employee.employeeId || 'ID pending'}</span></button><span>{employee.email || 'Email not provided'} · {employee.mobile || 'Mobile not provided'}</span></td><td data-label="Reporting line"><strong>Admin: {stats?.admin?.name || 'Unassigned'}</strong><span>Manager: {stats?.manager?.name || 'Unassigned'}</span></td><td data-label="Lead performance"><strong>{stats?.assigned.length || 0} assigned · {stats?.won || 0} won</strong><span>{stats?.active || 0} active · {stats?.pendingFollowUps || 0} follow-ups pending · {stats?.lost || 0} lost</span></td><td data-label="Account"><span className={`employee-status-pill ${status === 'Active' ? 'is-approved' : status === 'Inactive' ? 'is-paused' : 'is-pending'}`}>{status}</span><span>{employee.invitationStatus || 'Invitation not required'}</span></td><td data-label="Joined">{joinedText}</td><td data-label="Actions"><div className="owner-sales-employee-actions"><button type="button" className="employee-action-button view" onClick={() => setStaffDetails({ ...employee, ownerSalesPerformance: stats })}>Details</button><button type="button" className="employee-action-button edit" onClick={() => openStaffEditor(employee)}>Edit</button>{status === 'Pending' ? <button type="button" className="employee-action-button view" disabled={saving} onClick={() => void handleResendAdminInvitation(employee)}>Resend invite</button> : <button type="button" className="employee-action-button view" disabled={saving || status !== 'Active'} onClick={() => void handleCreateAdminPasswordReset(employee)}>Reset password</button>}<button type="button" className="employee-action-button access" onClick={() => { setStaffAccessChange({ _id: employee._id, name: employee.name, email: employee.email, activate: status === 'Inactive', role: 'Sales Employee' }); setAdminDeactivateReason(''); }}>{status === 'Inactive' ? 'Activate' : 'Deactivate'}</button></div></td></tr>{expanded && <tr className="owner-sales-detail-row"><td colSpan={6}><section className="owner-sales-detail-panel"><div className="owner-sales-detail-heading"><div><span>EMPLOYEE DETAILS</span><h3>{employee.name || 'Sales employee'}</h3><p>{employee.employeeId || 'ID pending'} · {employee.email || 'No email'} · {employee.mobile || 'No mobile'}</p></div><button type="button" aria-label="Close employee details" onClick={() => { setSelectedSalesEmployeeId(''); setAssignManagerForEmployeeId(''); }}>×</button></div><div className="owner-sales-detail-meta"><div><small>Reporting manager</small><strong>{stats?.manager?.name || 'Unassigned'}</strong></div><div><small>Reporting admin</small><strong>{stats?.admin?.name || 'Unassigned'}</strong></div><div><small>Team position</small><strong>{stats?.manager ? `${[...managerPeers].sort((a: any, b: any) => { const aStats = salesEmployeeStats.get(String(a._id)); const bStats = salesEmployeeStats.get(String(b._id)); return (bStats?.won || 0) - (aStats?.won || 0) || (bStats?.assigned.length || 0) - (aStats?.assigned.length || 0); }).findIndex((member: any) => String(member._id) === String(employee._id)) + 1} of ${managerPeers.length}` : 'No manager team'}</strong></div><div><small>Account status</small><strong>{status}</strong></div><div><small>Department</small><strong>{employee.department || 'Not provided'}</strong></div><div><small>Designation</small><strong>{employee.designation || employee.role || 'Sales Employee'}</strong></div><div><small>Availability</small><strong>{employee.availabilityStatus || 'Not provided'}</strong></div><div><small>Joined</small><strong>{joinedText}</strong></div><div><small>Monthly target</small><strong>{Number(employee.monthlySalesTarget || 0).toLocaleString('en-IN')}</strong></div></div><div className="owner-sales-detail-kpis">{[['Assigned leads', stats?.assigned.length || 0], ['Won', stats?.won || 0], ['Active', stats?.active || 0], ['Lost', stats?.lost || 0], ['Follow-ups', stats?.pendingFollowUps || 0]].map(([label, value]) => <div key={String(label)}><small>{label}</small><strong>{value}</strong></div>)}</div>{!stats?.manager && <div className="owner-sales-manager-assign">{assignManagerForEmployeeId === String(employee._id) ? <><label>Assign to manager<select aria-label={`Assign ${employee.name || 'sales employee'} to manager`} value={assignmentManagerId} onChange={(event) => setAssignmentManagerId(event.target.value)}><option value="">Select a manager</option>{eligibleManagers.map((manager: any) => <option key={manager._id} value={String(manager._id)}>{manager.name} · {admins.find((admin: any) => String(admin._id) === String(manager.reportingAdminId?._id || manager.reportingAdminId))?.name || 'Company admin'}</option>)}</select></label><button type="button" disabled={saving || !assignmentManagerId} onClick={() => void assignSalesEmployeeToManager(employee)}>{saving ? 'Saving…' : 'Confirm assignment'}</button><button type="button" disabled={saving} onClick={() => { setAssignManagerForEmployeeId(''); setAssignmentManagerId(''); }}>Cancel</button></> : <><div><strong>Manager not assigned</strong><div style={{ color: '#64748B', fontSize: 12, marginTop: 3 }}>Choose an active company manager to add this employee to their team.</div></div><button type="button" disabled={!eligibleManagers.length} onClick={() => setAssignManagerForEmployeeId(String(employee._id))}>Assign manager</button>{!eligibleManagers.length && <span style={{ color: '#92400E', fontSize: 12 }}>No active manager linked to an admin is available.</span>}</>}</div>}<div className="owner-sales-detail-leads"><h4>Lead records <span>{stats?.assigned.length || 0}</span></h4>{stats?.assigned.length ? <table><thead><tr><th>Lead</th><th>Stage</th><th>Received</th></tr></thead><tbody>{stats.assigned.map((lead: any) => <tr key={lead._id}><td><strong>{lead.leadId || lead._id}</strong><div>{lead.customerName || lead.name || lead.customer?.name || 'Customer'}</div></td><td>{lead.lifecycleStage || lead.status || 'New'}</td><td>{lead.createdAt && !Number.isNaN(new Date(lead.createdAt).getTime()) ? new Date(lead.createdAt).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' }) : 'Not recorded'}</td></tr>)}</tbody></table> : <p style={{ margin: '0 12px 12px', color: '#64748B', fontSize: 12 }}>No leads are assigned to this employee.</p>}</div><div className="owner-sales-detail-tasks"><h4>Current tasks <span>{openEmployeeTasks.length}</span></h4>{openEmployeeTasks.length ? openEmployeeTasks.map((task: any) => <div key={task._id}><strong>{task.title || task.taskType || 'Task'}</strong><span>{task.status || 'In progress'}{task.dueDate && !Number.isNaN(new Date(task.dueDate).getTime()) ? ` · Due ${new Date(task.dueDate).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })}` : ''}</span></div>) : <p>No open tasks assigned.</p>}</div></section></td></tr>}</React.Fragment>;
                })}
                {!visibleSalesEmployees.length && <tr><td colSpan={6} className="employee-empty-cell">{salesExecutives.length ? 'No employees match these filters.' : 'No Sales Employees are registered for this company yet. Use Add Sales Member to create an invitation.'}</td></tr>}
              </tbody></table></div><div className="owner-sales-employee-pagination"><span>Showing {filteredSalesEmployees.length ? (Math.min(salesPage, salesPageCount) - 1) * salesPageSize + 1 : 0}â€“{Math.min(salesPage, salesPageCount) * salesPageSize} of {filteredSalesEmployees.length} employees</span><div><label>Rows <select value={salesPageSize} onChange={(event) => { setSalesPageSize(Number(event.target.value)); setSalesPage(1); }}><option value={10}>10</option><option value={25}>25</option><option value={50}>50</option></select></label><button type="button" disabled={salesPage <= 1} onClick={() => setSalesPage((page) => Math.max(1, page - 1))}>Previous</button><strong>{Math.min(salesPage, salesPageCount)} / {salesPageCount}</strong><button type="button" disabled={salesPage >= salesPageCount} onClick={() => setSalesPage((page) => Math.min(salesPageCount, page + 1))}>Next</button></div></div></div>}
              {activeItem === 'manager-management' && <div style={{ overflowX: 'auto', border: '1px solid #DCE4F3', borderRadius: 13, background: '#FFF', boxShadow: '0 7px 20px rgba(30,41,59,.045)' }}><table style={{ width: '100%', minWidth: 1060, borderCollapse: 'collapse', fontSize: 13 }}><thead><tr style={{ textAlign: 'left', color: '#475569', background: '#F3F4FB' }}>{['Manager', 'Contact', 'Reporting Admin', 'Sales team', 'Assigned leads', 'Status', 'Joined', 'Actions'].map((heading) => <th key={heading} style={{ padding: '12px 13px', color: '#3730A3', fontSize: 10, fontWeight: 900, textTransform: 'uppercase', letterSpacing: '.04em' }}>{heading}</th>)}</tr></thead><tbody>{visibleManagers.map((manager: any, index: number) => {
                const team = managerTeams.find((item: any) => String(item.manager._id) === String(manager._id));
                const reportingAdminId = String(manager.reportingAdminId?._id || manager.reportingAdminId || '');
                const reportingAdmin = admins.find((admin: any) => String(admin._id) === reportingAdminId);
                const assignedLeadCount = leads.filter((lead: any) => String(lead.assignedManagerId?._id || lead.assignedManagerId || '') === String(manager._id)).length;
                const managerStatus = manager.isActive === false ? 'Inactive' : manager.accountStatus === 'Pending' ? 'Pending' : 'Active';
                const expanded = expandedAdminManagerId === String(manager._id);
                const managerMemberIds = new Set([String(manager._id), ...(team?.executives || []).map((employee: any) => String(employee._id))]);
                const managerTasks = (teamTasks as any[]).filter((task: any) => managerMemberIds.has(String(task.assignedTo?._id || task.assignedTo || '')) && !['Completed', 'Cancelled'].includes(String(task.status || '')));
                const managerHistory = (teamTasks as any[]).filter((task: any) => managerMemberIds.has(String(task.assignedTo?._id || task.assignedTo || ''))).map((task: any) => ({ key: `task-${task._id}`, title: task.title || task.taskType || 'Team task', detail: `${task.assignedTo?.name || task.assignedToName || manager.name} · ${task.status || 'Status unavailable'}`, at: task.updatedAt || task.createdAt || task.dueDate })).filter((event: any) => event.at).sort((a: any, b: any) => new Date(b.at).getTime() - new Date(a.at).getTime());
                return <React.Fragment key={manager._id}><tr style={{ borderTop: '1px solid #E9EDF5', background: expanded ? '#F8F9FF' : index % 2 ? '#FCFCFF' : '#FFF' }}>
                  <td style={{ padding: '12px 13px' }}><button type="button" className="owner-admin-reporting-manager-toggle" aria-expanded={expanded} onClick={() => setExpandedAdminManagerId(expanded ? '' : String(manager._id))}><span className="owner-admin-reporting-chevron" aria-hidden="true">{expanded ? '⌄' : '›'}</span><span><strong>{manager.name}</strong><small>{manager.employeeId || 'Manager ID unavailable'}</small></span></button></td>
                  <td style={{ padding: '12px 13px' }}><strong style={{ display: 'block', color: '#334155', fontWeight: 700 }}>{manager.email}</strong><small style={{ display: 'block', marginTop: 4, color: '#64748B' }}>{manager.mobile || 'No mobile on file'}</small></td>
                  <td style={{ padding: '12px 13px', color: reportingAdmin ? '#334155' : '#A66B08' }}>{reportingAdmin ? <><strong style={{ display: 'block' }}>{reportingAdmin.name}</strong><small style={{ color: '#64748B' }}>{reportingAdmin.email}</small></> : 'Not assigned'}</td>
                  <td style={{ padding: '12px 13px' }}><strong style={{ color: '#312E81' }}>{team?.executives.length || 0} employees</strong><small style={{ display: 'block', marginTop: 4, color: '#64748B' }}>{team?.executives.filter((employee: any) => employee.isActive !== false && employee.accountStatus !== 'Pending').length || 0} active</small></td>
                  <td style={{ padding: '12px 13px', color: '#334155', fontWeight: 750 }}>{assignedLeadCount}</td>
                  <td style={{ padding: '12px 13px' }}><span style={{ padding: '5px 9px', borderRadius: 99, color: managerStatus === 'Active' ? '#312E81' : managerStatus === 'Pending' ? '#A66B08' : '#475569', background: managerStatus === 'Active' ? '#E8F7F1' : managerStatus === 'Pending' ? '#FFF6E5' : '#F1F5F9', fontSize: 11, fontWeight: 850 }}>{managerStatus}</span></td>
                  <td style={{ padding: '12px 13px', color: '#64748B', whiteSpace: 'nowrap' }}>{manager.joiningDate || manager.createdAt ? new Date(manager.joiningDate || manager.createdAt).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : 'â€”'}</td>
                  <td style={{ padding: '9px 12px' }} onClick={(event) => event.stopPropagation()}><div className="owner-manager-management-actions"><button type="button" onClick={() => setExpandedAdminManagerId(expanded ? '' : String(manager._id))} style={{ padding: '7px 9px', border: '1px solid #C7D2FE', borderRadius: 7, color: '#3730A3', background: '#F4F3FF', fontWeight: 800, cursor: 'pointer' }}>{expanded ? 'Hide team' : 'Team details'}</button><button type="button" onClick={() => setManagerQuickView({ manager, employees: team?.executives || [], tasks: managerTasks, history: managerHistory, status: managerStatus })} style={{ padding: '7px 9px', border: '1px solid #C7D2FE', borderRadius: 7, color: '#3730A3', background: '#FFF', fontWeight: 800, cursor: 'pointer' }}>Full details</button><button type="button" disabled={saving} onClick={() => openStaffEditor(manager)} style={{ padding: '7px 9px', border: '1px solid #DCE4F3', borderRadius: 7, color: '#334155', background: '#FFF', fontWeight: 800, cursor: 'pointer' }}>Edit</button><button type="button" disabled={saving || managerStatus === 'Pending'} onClick={() => { setResetTarget(manager); setResetPassword(''); setConfirmResetPassword(''); }} style={{ padding: '7px 9px', border: '1px solid #DCE4F3', borderRadius: 7, color: '#3730A3', background: '#FFF', fontWeight: 800, cursor: 'pointer' }}>Password</button><button type="button" disabled={saving} onClick={() => { setStaffAccessChange({ _id: manager._id, name: manager.name, email: manager.email, activate: manager.isActive === false }); setAdminDeactivateReason(''); }}>{manager.isActive === false ? 'Activate' : 'Suspend'}</button><button type="button" className="is-danger" disabled={saving || Boolean(team?.executives.length)} title={team?.executives.length ? 'Reassign sales employees before deleting this manager.' : 'Delete manager'} onClick={() => { setDeleteStaffTarget(manager); setDeleteStaffEmail(''); }}>Delete</button></div></td>
                </tr>{expanded && <tr className="owner-admin-reporting-expanded"><td colSpan={8}><div className="owner-admin-manager-expanded-panel"><section className="owner-admin-manager-expanded-section"><h4>Sales employees <span>{team?.executives.length || 0}</span></h4>{team?.executives.length ? <div className="owner-admin-reporting-employees"><table><thead><tr><th>Employee</th><th>Employee ID</th><th>Email</th><th>Mobile</th><th>Status</th><th>Actions</th></tr></thead><tbody>{team.executives.map((employee: any) => { const status = employee.isActive === false ? 'Inactive' : employee.accountStatus === 'Pending' ? 'Pending' : 'Active'; const performance = salesEmployeeStats.get(String(employee._id)); return <tr key={employee._id}><td><strong>{employee.name || 'Unnamed employee'}</strong></td><td>{employee.employeeId || 'Not recorded'}</td><td>{employee.email || 'Not recorded'}</td><td>{employee.mobile || 'Not recorded'}</td><td><span className={`owner-admin-status is-${status.toLowerCase()}`}>{status}</span></td><td><div className="owner-admin-row-actions"><button type="button" onClick={() => setStaffDetails({ ...employee, ownerSalesPerformance: performance })}>Details</button><button type="button" disabled={saving} onClick={() => openStaffEditor(employee)}>Edit</button><button type="button" disabled={saving || status === 'Pending'} onClick={() => { setResetTarget(employee); setResetPassword(''); setConfirmResetPassword(''); }}>Password</button><button type="button" disabled={saving} onClick={() => { setStaffAccessChange({ _id: employee._id, name: employee.name, email: employee.email, activate: status === 'Inactive', role: 'Sales Employee' }); setAdminDeactivateReason(''); }}>{status === 'Inactive' ? 'Activate' : 'Suspend'}</button><button type="button" className="is-danger" disabled={saving} onClick={() => { setDeleteStaffTarget(employee); setDeleteStaffEmail(''); }}>Delete</button></div></td></tr>; })}</tbody></table></div> : <p className="owner-admin-empty-team">No sales employees are assigned to this manager.</p>}</section><section className="owner-admin-manager-expanded-section"><h4>Current tasks <span>{managerTasks.length}</span></h4>{managerTasks.length ? <div className="owner-admin-manager-task-list">{managerTasks.map((task: any) => <div key={task._id}><span><strong>{task.title || task.taskType || 'Task'}</strong><small>{task.assignedTo?.name || task.assignedToName || manager.name} · {task.status || 'Pending'}</small></span><span className="owner-admin-task-due"><strong>{task.dueDate ? new Date(task.dueDate).toLocaleString('en-IN') : 'No due date'}</strong></span></div>)}</div> : <p className="owner-admin-empty-team">No open tasks for this manager or their employees.</p>}</section></div></td></tr>}</React.Fragment>;
              })}{visibleManagers.length === 0 && <tr><td colSpan={8} style={{ padding: 30, textAlign: 'center', color: '#64748B' }}>{teamRoleStaff.length ? 'No Managers match your search or filters.' : 'No Managers are registered for this company yet. Use Add Manager to invite one.'}</td></tr>}</tbody></table></div>}
              {activeItem === 'manager-management' && <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap', marginTop: 12, color: '#64748B', fontSize: 12 }}><span>Showing {filteredManagers.length ? (Math.min(managerPage, managerPageCount) - 1) * managerPageSize + 1 : 0}â€“{Math.min(managerPage, managerPageCount) * managerPageSize} of {filteredManagers.length} managers</span><div style={{ display: 'flex', alignItems: 'center', gap: 8 }}><label>Rows <select value={managerPageSize} onChange={(event) => { setManagerPageSize(Number(event.target.value)); setManagerPage(1); }} style={{ marginLeft: 5, padding: '7px 9px', border: '1px solid #CBD5E1', borderRadius: 8, background: '#FFF' }}><option value={10}>10</option><option value={25}>25</option><option value={50}>50</option></select></label><button type="button" disabled={managerPage <= 1} onClick={() => setManagerPage((page) => Math.max(1, page - 1))} style={{ padding: '7px 10px', border: '1px solid #CBD5E1', borderRadius: 8, background: '#FFF', color: managerPage <= 1 ? '#94A3B8' : '#3730A3' }}>Previous</button><strong style={{ color: '#334155' }}>{Math.min(managerPage, managerPageCount)} / {managerPageCount}</strong><button type="button" disabled={managerPage >= managerPageCount} onClick={() => setManagerPage((page) => Math.min(managerPageCount, page + 1))} style={{ padding: '7px 10px', border: '1px solid #CBD5E1', borderRadius: 8, background: '#FFF', color: managerPage >= managerPageCount ? '#94A3B8' : '#3730A3' }}>Next</button></div></div>}
              {isTeamSubpage && !['manager-management', 'sales-management'].includes(activeItem) && ownerDataDisplayMode === 'table' && <div className="owner-employee-table-wrap"><table className="owner-employee-table"><thead><tr>{['Employee','Contact','Role & team','Access','Employment profile','Owner actions'].map((heading) => <th key={heading}>{heading}</th>)}</tr></thead><tbody>{visibleOwnerRows.map((row: any, index: number) => {
                const staffUser = staff.find((user: any) => String(user._id) === String(row._id));
                const formatDate = (value: any) => value && value !== 'Never' && !Number.isNaN(new Date(value).getTime()) ? new Date(value).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : value || 'Never';
                const staffActions = { display: 'flex', flexWrap: 'wrap' as const, gap: '6px' };
                return <tr key={row._id || index}>
                  <td data-label="Employee"><strong className="employee-primary-text">{row.Name}</strong><span className="employee-secondary-text">{row['Employee ID']}</span></td>
                  <td data-label="Contact"><strong>{row.Email}</strong><span className="employee-secondary-text">{row.Mobile}</span></td>
                  <td data-label="Role & team"><strong>{row.Role}</strong><span className="employee-secondary-text">{row.Department} Ã‚Â· {row.Designation}</span><span className="employee-secondary-text">Reports to: {row['Reporting manager']}</span></td>
                  <td data-label="Access"><span className={`employee-status-pill ${row.Status === 'Approved' ? 'is-approved' : row.Status === 'Suspended' || row.Status === 'Rejected' ? 'is-paused' : 'is-pending'}`}>{row.Status}</span><span className="employee-secondary-text">Availability: {row.Availability}</span></td>
                  <td data-label="Employment profile"><strong>Target: {Number(row['Monthly target'] || 0).toLocaleString('en-IN')}</strong><span className="employee-secondary-text">Joined: {formatDate(row['Joined On'])} Ã‚Â· Last login: {formatDate(row['Last login'])}</span><span className="employee-secondary-text employee-permissions">Permissions: {row.Permissions}</span></td>
                  <td data-label="Owner actions"><div style={staffActions}><button type="button" className="employee-action-button view" onClick={() => setStaffDetails(staffUser || row)}>Details</button><button type="button" className="employee-action-button edit" onClick={() => { if (staffUser) openStaffEditor(staffUser); }}>Edit</button><button type="button" className="employee-action-button delete" disabled={saving} onClick={() => { if (staffUser) { setDeleteStaffTarget(staffUser); setDeleteStaffEmail(''); } }}>Delete</button><button type="button" className="employee-action-button access" disabled={saving} onClick={() => setStaffAccessChange({ _id: row._id, name: row.Name, email: row.Email, activate: row.Status !== 'Approved' })}>{row.Status === 'Approved' ? 'Suspend' : 'Activate'}</button></div></td>
                </tr>;
              })}{visibleOwnerRows.length === 0 && <tr><td colSpan={6} className="employee-empty-cell">{recordSearch ? 'No staff records match this search.' : 'No staff records are available.'}</td></tr>}</tbody></table></div>}
              {ownerDataDisplayMode === 'table' && !isTeamSubpage && activeItem !== 'employee-oversight' && activeItem !== 'sales-overview' ? <div style={{ overflowX: 'auto', border: '1px solid #DCE4F3', borderRadius: '13px', boxShadow: '0 8px 22px rgba(30,41,59,.055)' }}><table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '14px', minWidth: '680px' }}>
                <thead><tr style={{ textAlign: 'left', background: 'linear-gradient(90deg,#EEF2FF,#F8FAFC)', color: '#475569' }}>{ownerColumns.map((key) => <th key={key} style={{ padding: '12px', fontSize: '9px', textTransform: 'uppercase', letterSpacing: '.07em' }}>{key}</th>)}{['approval-center', 'employee-oversight'].includes(activeItem) && <th style={{ padding: '12px', fontSize: '9px', textTransform: 'uppercase', letterSpacing: '.07em' }}>Owner actions</th>}</tr></thead>
                <tbody>{visibleOwnerRows.map((row: any, index: number) => <tr key={`${row._id || row.Reference || row.Ticket || row.Name || index}`} style={{ borderTop: '1px solid #E2E8F0', background: index % 2 ? '#FCFCFF' : '#FFF' }}>{ownerColumns.map((key, cell) => { const value = row[key]; const isDate = /Date|On|login/i.test(key) && value && value !== 'Never'; return <td key={cell} style={{ padding: '11px 12px', color: '#334155', maxWidth: '300px', overflowWrap: 'anywhere' }}>{value === null || value === undefined || value === '' ? 'Ã¢â‚¬â€' : isDate ? new Date(value).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : typeof value === 'object' ? (value instanceof Date ? value.toLocaleDateString('en-IN') : JSON.stringify(value)) : String(value)}</td>; })}{activeItem === 'approval-center' && <td style={{ padding: '9px 12px', whiteSpace: 'nowrap' }}><div style={{ display: 'flex', gap: '6px' }}><button type="button" disabled={saving} onClick={() => void handleOwnerApproval(row, 'approve')} style={{ padding: '6px 9px', border: '1px solid #86EFAC', borderRadius: '7px', color: '#312E81', background: '#F0FDF4', fontSize: '10px', fontWeight: 900, cursor: 'pointer' }}>Approve</button><button type="button" disabled={saving} onClick={() => void handleOwnerApproval(row, 'reject')} style={{ padding: '6px 9px', border: '1px solid #FDA4AF', borderRadius: '7px', color: '#312E81', background: '#FFF1F2', fontSize: '10px', fontWeight: 900, cursor: 'pointer' }}>Reject</button></div></td>}{isTeamSubpage && <td style={{ minWidth: '265px', padding: '9px 12px' }}><div style={{ display: 'flex', flexWrap: 'wrap', gap: '5px' }}><button type="button" onClick={() => setStaffDetails(staff.find((user: any) => String(user._id) === String(row._id)) || row)} style={{ padding: '6px 8px', border: '1px solid #C7D2FE', borderRadius: '7px', color: '#3730A3', background: '#EEF2FF', fontSize: '10px', fontWeight: 900, cursor: 'pointer' }}>Details</button><button type="button" onClick={() => { const user = staff.find((item: any) => String(item._id) === String(row._id)); if (user) openStaffEditor(user); }} style={{ padding: '6px 8px', border: '1px solid #BAE6FD', borderRadius: '7px', color: '#075985', background: '#F0F9FF', fontSize: '10px', fontWeight: 900, cursor: 'pointer' }}>Edit</button><button type="button" disabled={saving} onClick={() => { const user = staff.find((item: any) => String(item._id) === String(row._id)); if (user) { setDeleteStaffTarget(user); setDeleteStaffEmail(''); } }} style={{ padding: '6px 8px', border: '1px solid #FDA4AF', borderRadius: '7px', color: '#312E81', background: '#FFF1F2', fontSize: '10px', fontWeight: 900, cursor: 'pointer' }}>Delete</button>{row.Status === 'Approved' ? <button type="button" disabled={saving} onClick={() => setStaffAccessChange({ _id: row._id, name: row.Name, email: row.Email, activate: false })} style={{ padding: '6px 8px', border: '1px solid #FDE68A', borderRadius: '7px', color: '#92400E', background: '#FFFBEB', fontSize: '10px', fontWeight: 900, cursor: 'pointer' }}>Suspend</button> : <button type="button" disabled={saving} onClick={() => setStaffAccessChange({ _id: row._id, name: row.Name, email: row.Email, activate: true })} style={{ padding: '6px 8px', border: '1px solid #86EFAC', borderRadius: '7px', color: '#312E81', background: '#F0FDF4', fontSize: '10px', fontWeight: 900, cursor: 'pointer' }}>Activate</button>}</div></td>}</tr>)}
                  {visibleOwnerRows.length === 0 && <tr><td colSpan={ownerColumns.length + (['approval-center', 'employee-oversight'].includes(activeItem) ? 1 : 0)} style={{ textAlign: 'center', padding: '28px', color: '#64748B' }}>{recordSearch ? 'No records match your search.' : activeItem === 'approval-center' ? 'You are all caught up. No approvals need your attention.' : 'No company records available yet.'}</td></tr>}</tbody>
              </table></div> : <div className="owner-record-grid" style={{ display: (['manager-management', 'sales-management'].includes(activeItem) || ((isTeamSubpage || activeItem === 'sales-overview') && ownerDataDisplayMode === 'table')) ? 'none' : 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(275px,1fr))', gap: '13px' }}>{visibleOwnerRows.map((row: any, index: number) => { const title = row.Name || row.Item || row.Ticket || row.Reference || row.Type || `Company record ${index + 1}`; const tone = row.Type === 'Branch' ? { color: '#4338CA', bg: '#EEF2FF' } : row.Type === 'Department' ? { color: '#0284C7', bg: '#F0F9FF' } : row.Type === 'Team' ? { color: '#312E81', bg: '#ECFDF5' } : { color: '#312E81', bg: '#F5F3FF' }; return <article key={`${row._id || row.Reference || row.Ticket || title}-${index}`} className="owner-record-card" style={{ overflow: 'hidden', border: `1px solid ${tone.color}32`, borderTop: `4px solid ${tone.color}`, borderRadius: '14px', background: 'linear-gradient(145deg,#FFFFFF,#FBFCFF)', boxShadow: '0 7px 18px rgba(30,41,59,.055)' }}><div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '10px', padding: '15px 16px 12px', borderBottom: '1px solid #EEF2F7' }}><div style={{ minWidth: 0 }}><span style={{ display: 'inline-block', marginBottom: '7px', padding: '4px 8px', borderRadius: '99px', color: tone.color, background: tone.bg, fontSize: '10px', fontWeight: 900, textTransform: 'uppercase', letterSpacing: '.04em' }}>{row.Type || row.Role || 'Company record'}</span><h3 style={{ margin: 0, color: '#1E1B4B', fontSize: '17px', fontWeight: 900, overflowWrap: 'anywhere' }}>{title}</h3></div>{row.Status && <span style={{ flexShrink: 0, padding: '5px 9px', borderRadius: '99px', color: /active|approved|paid|resolved/i.test(String(row.Status)) ? '#312E81' : /pending|open|overdue/i.test(String(row.Status)) ? '#312E81' : '#475569', background: /active|approved|paid|resolved/i.test(String(row.Status)) ? '#ECFDF5' : /pending|open|overdue/i.test(String(row.Status)) ? '#FFFBEB' : '#F1F5F9', fontSize: '11px', fontWeight: 900 }}>{row.Status}</span>}</div><div style={{ display: 'grid', gap: '9px', padding: '13px 16px 15px' }}>{ownerColumns.filter((key) => !['Name', 'Item', 'Ticket', 'Reference', 'Type', 'Status'].includes(key) && row[key] !== undefined && row[key] !== '').map((key) => <div key={key} style={{ display: 'grid', gridTemplateColumns: 'minmax(90px,.65fr) minmax(0,1fr)', gap: '12px', alignItems: 'start' }}><span style={{ color: '#64748B', fontSize: '11px', fontWeight: 800 }}>{key}</span><span style={{ color: '#25304A', fontSize: '13px', fontWeight: 700, overflowWrap: 'anywhere' }}>{/Date|On$/.test(key) && row[key] ? new Date(row[key]).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : typeof row[key] === 'object' ? JSON.stringify(row[key]) : String(row[key])}</span></div>)}{activeItem === 'sales-overview' && <div style={{ display: 'flex', flexWrap: 'wrap', gap: '7px', marginTop: '5px' }}><button type="button" onClick={() => setSalesDetails(row.sourceRecord)} style={{ padding: '8px 10px', border: '1px solid #C7D2FE', borderRadius: '8px', color: '#3730A3', background: '#EEF2FF', fontSize: '12px', fontWeight: 900, cursor: 'pointer' }}>Details</button><button type="button" onClick={() => openSalesEditor(row.recordType, row.sourceRecord)} style={{ padding: '8px 10px', border: '1px solid #BAE6FD', borderRadius: '8px', color: '#075985', background: '#F0F9FF', fontSize: '12px', fontWeight: 900, cursor: 'pointer' }}>Edit</button><button type="button" onClick={() => { setSalesDeleteTarget({ _id: row._id, recordType: row.recordType, name: title }); setSalesDeleteConfirm(''); }} style={{ padding: '8px 10px', border: '1px solid #FDA4AF', borderRadius: '8px', color: '#312E81', background: '#FFF1F2', fontSize: '12px', fontWeight: 900, cursor: 'pointer' }}>Delete</button></div>}{activeItem === 'approval-center' && <div style={{ display: 'flex', gap: '8px', marginTop: '4px' }}><button type="button" disabled={saving} onClick={() => void handleOwnerApproval(row, 'approve')} style={{ padding: '8px 11px', border: '1px solid #86EFAC', borderRadius: '8px', color: '#312E81', background: '#F0FDF4', fontSize: '12px', fontWeight: 900, cursor: 'pointer' }}>Approve</button><button type="button" disabled={saving} onClick={() => void handleOwnerApproval(row, 'reject')} style={{ padding: '8px 11px', border: '1px solid #FDA4AF', borderRadius: '8px', color: '#312E81', background: '#FFF1F2', fontSize: '12px', fontWeight: 900, cursor: 'pointer' }}>Reject</button></div>}{isTeamSubpage && <div style={{ display: 'flex', flexWrap: 'wrap', gap: '7px', marginTop: '4px' }}><button type="button" onClick={() => setStaffDetails(staff.find((user: any) => String(user._id) === String(row._id)) || row)} style={{ padding: '8px 10px', border: '1px solid #C7D2FE', borderRadius: '8px', color: '#3730A3', background: '#EEF2FF', fontSize: '12px', fontWeight: 900, cursor: 'pointer' }}>Details</button><button type="button" onClick={() => { const user = staff.find((item: any) => String(item._id) === String(row._id)); if (user) openStaffEditor(user); }} style={{ padding: '8px 10px', border: '1px solid #BAE6FD', borderRadius: '8px', color: '#075985', background: '#F0F9FF', fontSize: '12px', fontWeight: 900, cursor: 'pointer' }}>Edit</button><button type="button" disabled={saving} onClick={() => { const user = staff.find((item: any) => String(item._id) === String(row._id)); if (user) { setDeleteStaffTarget(user); setDeleteStaffEmail(''); } }} style={{ padding: '8px 10px', border: '1px solid #FDA4AF', borderRadius: '8px', color: '#312E81', background: '#FFF1F2', fontSize: '12px', fontWeight: 900, cursor: 'pointer' }}>Delete</button><button type="button" disabled={saving} onClick={() => setStaffAccessChange({ _id: row._id, name: row.Name, email: row.Email, activate: row.Status !== 'Approved' })} style={{ padding: '8px 10px', border: '1px solid #FDE68A', borderRadius: '8px', color: '#92400E', background: '#FFFBEB', fontSize: '12px', fontWeight: 900, cursor: 'pointer' }}>{row.Status === 'Approved' ? 'Suspend' : 'Activate'}</button></div>}</div></article>; })}{visibleOwnerRows.length === 0 && <div className="owner-empty" style={{ gridColumn: '1 / -1' }}>{recordSearch ? 'No records match your search.' : 'No company records available yet.'}</div>}</div>}
              {!isTeamSubpage && <div style={{ marginTop: '10px', fontSize: '11px', color: '#64748B' }}>This view contains records belonging to {tenant.name || 'your company'} only. Use Sync to fetch the latest database data.</div>}
            </section>
          )}
        </main>
      </div>

      {editingStaff && (
        <div role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget && !saving) setEditingStaff(null); }} style={{ position: 'fixed', inset: 0, zIndex: 82, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '14px', background: 'rgba(15,23,42,.68)', backdropFilter: 'blur(7px)' }}>
          <form onSubmit={(event) => { event.preventDefault(); setConfirmStaffUpdate(true); }} style={{ width: '100%', maxWidth: '900px', maxHeight: '94vh', overflow: 'auto', borderRadius: '20px', background: '#F8FAFF', boxShadow: '0 30px 90px rgba(15,23,42,.38)' }}>
            <div style={{ position: 'sticky', top: 0, zIndex: 2, display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px', padding: '19px 23px', color: '#FFF', background: 'linear-gradient(120deg,#1E1B4B,#3730A3 60%,#4F46E5)' }}><div><div style={{ color: '#FDE68A', fontSize: '11px', fontWeight: 900, letterSpacing: '.1em' }}>OWNER Ã‚Â· STAFF RECORD</div><h2 style={{ margin: '4px 0', fontSize: '22px', fontWeight: 900 }}>Edit complete staff profile</h2><div style={{ color: '#E0E7FF', fontSize: '13px' }}>Review the fields, then confirm before saving them to the company database.</div></div><button type="button" onClick={() => setEditingStaff(null)} aria-label="Close staff editor" style={{ width: '38px', height: '38px', border: '1px solid #FFFFFF40', borderRadius: '11px', color: '#FFF', background: '#FFFFFF18', fontSize: '21px', cursor: 'pointer' }}>×</button></div>
            <div style={{ display: 'grid', gap: '15px', padding: '20px' }}>
              <section style={{ padding: '17px', border: '1px solid #C7D2FE', borderRadius: '15px', background: 'linear-gradient(145deg,#FFF,#F5F3FF)' }}><h3 style={{ margin: '0 0 13px', color: '#312E81', fontSize: '17px', fontWeight: 900 }}>Identity & access</h3><div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(220px,1fr))', gap: '12px' }}>
                {([['Full name','name','text'],['Work email','email','email'],['Mobile number','mobile','tel'],['Employee ID','employeeId','text'],['Avatar image URL','avatar','url']] as const).map(([label,field,type]) => <label key={field} style={{ display: 'grid', gap: '6px', color: '#334155', fontSize: '13px', fontWeight: 800 }}>{label}<input required={field === 'name' || field === 'email'} disabled={editingStaff.role === 'Sales Executive' && (field === 'email' || field === 'employeeId')} type={type} value={staffEditForm[field] || ''} onChange={(event) => setStaffEditForm((form: any) => ({ ...form, [field]: event.target.value }))} style={{ padding: '11px 12px', border: '1px solid #CBD5E1', borderRadius: '9px', color: '#1E293B', background: '#FFF', fontSize: '14px' }} /></label>)}
                <label style={{ display: 'grid', gap: '6px', color: '#334155', fontSize: '13px', fontWeight: 800 }}>Role<select value={staffEditForm.role} onChange={(event) => setStaffEditForm((form: any) => ({ ...form, role: event.target.value }))} style={{ padding: '11px 12px', border: '1px solid #CBD5E1', borderRadius: '9px', color: '#1E293B', background: '#FFF', fontSize: '14px' }}>{['Admin','Business Admin','Sales Manager','Sales Executive','Support Executive','Accounts User'].map((role) => <option key={role}>{role}</option>)}</select></label>
                <label style={{ display: 'grid', gap: '6px', color: '#334155', fontSize: '13px', fontWeight: 800 }}>Account status<select value={staffEditForm.accountStatus} onChange={(event) => setStaffEditForm((form: any) => ({ ...form, accountStatus: event.target.value }))} style={{ padding: '11px 12px', border: '1px solid #CBD5E1', borderRadius: '9px', color: '#1E293B', background: '#FFF', fontSize: '14px' }}>{['Approved','Pending','Rejected'].map((status) => <option key={status}>{status}</option>)}</select></label>
                <label style={{ display: 'flex', alignItems: 'center', gap: '9px', alignSelf: 'end', padding: '11px 12px', border: '1px solid #A7F3D0', borderRadius: '9px', color: '#312E81', background: '#ECFDF5', fontSize: '13px', fontWeight: 900 }}><input type="checkbox" checked={Boolean(staffEditForm.isActive)} onChange={(event) => setStaffEditForm((form: any) => ({ ...form, isActive: event.target.checked }))} />Account enabled</label>
              </div></section>
              <section style={{ padding: '17px', border: '1px solid #BAE6FD', borderRadius: '15px', background: 'linear-gradient(145deg,#FFF,#F0F9FF)' }}><h3 style={{ margin: '0 0 13px', color: '#075985', fontSize: '17px', fontWeight: 900 }}>Position & team</h3><div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(220px,1fr))', gap: '12px' }}>{([['Department','department'],['Designation','designation']] as const).map(([label,field]) => <label key={field} style={{ display: 'grid', gap: '6px', color: '#334155', fontSize: '13px', fontWeight: 800 }}>{label}<input value={staffEditForm[field] || ''} onChange={(event) => setStaffEditForm((form: any) => ({ ...form, [field]: event.target.value }))} style={{ padding: '11px 12px', border: '1px solid #CBD5E1', borderRadius: '9px', color: '#1E293B', background: '#FFF', fontSize: '14px' }} /></label>)}{staffEditForm.role === 'Sales Executive' && <><label style={{ display: 'grid', gap: '6px', color: '#334155', fontSize: '13px', fontWeight: 800 }}>Reporting Admin<select required value={staffEditForm.reportingAdminId || ''} onChange={(event) => setStaffEditForm((form: any) => ({ ...form, reportingAdminId: event.target.value, reportingManagerId: '' }))} style={{ padding: '11px 12px', border: '1px solid #CBD5E1', borderRadius: '9px', color: '#1E293B', background: '#FFF', fontSize: '14px' }}><option value=''>Select Admin</option>{admins.filter((admin: any) => adminStatusOf(admin) === 'Active' || String(admin._id) === String(staffEditForm.reportingAdminId || '')).map((admin: any) => <option key={admin._id} value={String(admin._id)}>{admin.name}</option>)}</select></label><label style={{ display: 'grid', gap: '6px', color: '#334155', fontSize: '13px', fontWeight: 800 }}>Reporting Manager<select required value={staffEditForm.reportingManagerId || ''} onChange={(event) => setStaffEditForm((form: any) => { const manager = staff.find((item: any) => String(item._id) === event.target.value); return { ...form, reportingManagerId: event.target.value, reportingManagerName: manager?.name || '' }; })} style={{ padding: '11px 12px', border: '1px solid #CBD5E1', borderRadius: '9px', color: '#1E293B', background: '#FFF', fontSize: '14px' }}><option value=''>Select Manager</option>{salesManagers.filter((manager: any) => String(manager.reportingAdminId?._id || manager.reportingAdminId || '') === String(staffEditForm.reportingAdminId || '') && manager.isActive !== false && manager.accountStatus === 'Approved').map((manager: any) => <option key={manager._id} value={String(manager._id)}>{manager.name}</option>)}</select></label></>}{staffEditForm.role === 'Sales Manager' && <label style={{ display: 'grid', gap: '6px', color: '#334155', fontSize: '13px', fontWeight: 800 }}>Reporting Admin<select value={staffEditForm.reportingAdminId || ''} onChange={(event) => { const admin = admins.find((item: any) => String(item._id) === event.target.value); setStaffEditForm((form: any) => ({ ...form, reportingAdminId: event.target.value, reportingManagerName: admin?.name || '' })); }} style={{ padding: '11px 12px', border: '1px solid #CBD5E1', borderRadius: '9px', color: '#1E293B', background: '#FFF', fontSize: '14px' }}><option value=''>Unassigned</option>{admins.filter((admin: any) => adminStatusOf(admin) === 'Active' || String(admin._id) === String(staffEditForm.reportingAdminId || '')).map((admin: any) => <option key={admin._id} value={String(admin._id)}>{admin.name}</option>)}</select></label>}{!['Sales Executive','Sales Manager'].includes(staffEditForm.role) && <label style={{ display: 'grid', gap: '6px', color: '#334155', fontSize: '13px', fontWeight: 800 }}>Reporting manager<input value={staffEditForm.reportingManagerName || ''} onChange={(event) => setStaffEditForm((form: any) => ({ ...form, reportingManagerName: event.target.value }))} style={{ padding: '11px 12px', border: '1px solid #CBD5E1', borderRadius: '9px', color: '#1E293B', background: '#FFF', fontSize: '14px' }} /></label>}<label style={{ display: 'grid', gap: '6px', color: '#334155', fontSize: '13px', fontWeight: 800 }}>Joining date<input type="date" value={staffEditForm.joiningDate || ''} onChange={(event) => setStaffEditForm((form: any) => ({ ...form, joiningDate: event.target.value }))} style={{ padding: '11px 12px', border: '1px solid #CBD5E1', borderRadius: '9px', color: '#1E293B', background: '#FFF', fontSize: '14px' }} /></label><label style={{ display: 'grid', gap: '6px', color: '#334155', fontSize: '13px', fontWeight: 800 }}>Availability<select value={staffEditForm.availabilityStatus} onChange={(event) => setStaffEditForm((form: any) => ({ ...form, availabilityStatus: event.target.value }))} style={{ padding: '11px 12px', border: '1px solid #CBD5E1', borderRadius: '9px', color: '#1E293B', background: '#FFF', fontSize: '14px' }}>{['Available','Busy','On Leave','Offline'].map((status) => <option key={status}>{status}</option>)}</select></label><label style={{ display: 'grid', gap: '6px', color: '#334155', fontSize: '13px', fontWeight: 800 }}>Monthly sales target<input type="number" min="0" step="0.01" value={staffEditForm.monthlySalesTarget ?? 0} onChange={(event) => setStaffEditForm((form: any) => ({ ...form, monthlySalesTarget: event.target.value }))} style={{ padding: '11px 12px', border: '1px solid #CBD5E1', borderRadius: '9px', color: '#1E293B', background: '#FFF', fontSize: '14px' }} /></label></div></section>
              <section style={{ padding: '17px', border: '1px solid #FDE68A', borderRadius: '15px', background: 'linear-gradient(145deg,#FFF,#FFFBEB)' }}><h3 style={{ margin: '0 0 5px', color: '#92400E', fontSize: '17px', fontWeight: 900 }}>Permissions</h3><p style={{ margin: '0 0 12px', color: '#78716C', fontSize: '13px' }}>Choose what this account can do in the company workspace.</p><div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(130px,1fr))', gap: '8px' }}>{['view','create','edit','delete','export','import','assign','transfer','approve','verify','archive','restore'].map((permission) => <label key={permission} style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '9px 10px', border: `1px solid ${staffEditForm.permissions?.includes(permission) ? '#FBBF24' : '#E2E8F0'}`, borderRadius: '9px', color: staffEditForm.permissions?.includes(permission) ? '#78350F' : '#475569', background: staffEditForm.permissions?.includes(permission) ? '#FEF3C7' : '#FFF', fontSize: '12px', fontWeight: 800, textTransform: 'capitalize' }}><input type="checkbox" checked={Boolean(staffEditForm.permissions?.includes(permission))} onChange={(event) => setStaffEditForm((form: any) => ({ ...form, permissions: event.target.checked ? [...new Set([...(form.permissions || []), permission])] : (form.permissions || []).filter((item: string) => item !== permission) }))} />{permission}</label>)}</div></section>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '9px', flexWrap: 'wrap' }}><button type="button" onClick={() => setEditingStaff(null)} disabled={saving} style={{ padding: '11px 15px', border: '1px solid #CBD5E1', borderRadius: '9px', color: '#475569', background: '#FFF', fontSize: '13px', fontWeight: 800, cursor: 'pointer' }}>×</button><button type="submit" disabled={saving} style={{ padding: '11px 17px', border: 0, borderRadius: '9px', color: '#FFF', background: 'linear-gradient(110deg,#30246D,#4F46E5)', boxShadow: '0 7px 15px #4338CA35', fontSize: '14px', fontWeight: 900, cursor: 'pointer' }}>Review changes</button></div>
            </div>
          </form>
        </div>
      )}

      {confirmStaffUpdate && editingStaff && <div role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget && !saving) setConfirmStaffUpdate(false); }} style={{ position: 'fixed', inset: 0, zIndex: 90, display: 'grid', placeItems: 'center', padding: '16px', background: '#0F172A99', backdropFilter: 'blur(5px)' }}><section role="dialog" aria-modal="true" aria-labelledby="confirm-staff-update-title" style={{ width: '100%', maxWidth: '480px', padding: '23px', border: '1px solid #C7D2FE', borderRadius: '18px', background: 'linear-gradient(145deg,#FFF,#F5F3FF)', boxShadow: '0 25px 70px #0F172A55' }}><div style={{ width: '44px', height: '44px', display: 'grid', placeItems: 'center', borderRadius: '13px', color: '#4338CA', background: '#E0E7FF' }}><Pencil size={21} /></div><h2 id="confirm-staff-update-title" style={{ margin: '13px 0 5px', color: '#1E1B4B', fontSize: '21px', fontWeight: 900 }}>Confirm staff profile update</h2><p style={{ margin: 0, color: '#475569', fontSize: '14px', lineHeight: 1.6 }}>Save the updated identity, role, employment information and permissions for <strong>{staffEditForm.name}</strong> ({staffEditForm.email}) to this companyÃ¢â‚¬â„¢s database?</p><div style={{ display: 'flex', justifyContent: 'flex-end', gap: '9px', marginTop: '21px' }}><button type="button" disabled={saving} onClick={() => setConfirmStaffUpdate(false)} style={{ padding: '10px 14px', border: '1px solid #CBD5E1', borderRadius: '9px', color: '#475569', background: '#FFF', fontSize: '13px', fontWeight: 800, cursor: 'pointer' }}>Go back</button><button type="button" disabled={saving} onClick={() => void handleUpdateStaff()} style={{ display: 'inline-flex', alignItems: 'center', gap: '7px', padding: '10px 15px', border: 0, borderRadius: '9px', color: '#FFF', background: '#4338CA', fontSize: '13px', fontWeight: 900, cursor: 'pointer' }}>{saving ? <RefreshCw size={15} className="owner-sync-spin" /> : <CheckCircle2 size={15} />}Confirm & save</button></div></section></div>}

      {staffAccessChange && <div role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget && !saving) setStaffAccessChange(null); }} style={{ position: 'fixed', inset: 0, zIndex: 86, display: 'grid', placeItems: 'center', padding: '16px', background: '#0F172A99', backdropFilter: 'blur(5px)' }}><section role="alertdialog" aria-modal="true" aria-labelledby="confirm-staff-access-title" style={{ width: '100%', maxWidth: '480px', padding: '22px', border: `1px solid ${staffAccessChange.activate ? '#86EFAC' : '#FDE68A'}`, borderRadius: '17px', background: staffAccessChange.activate ? 'linear-gradient(145deg,#FFF,#ECFDF5)' : 'linear-gradient(145deg,#FFF,#FFFBEB)', boxShadow: '0 24px 65px #0F172A55' }}><h2 id="confirm-staff-access-title" style={{ margin: 0, color: '#1E1B4B', fontSize: '20px', fontWeight: 900 }}>Confirm {staffAccessChange.activate ? 'account activation' : `${staffAccessChange.role || (activeItem === 'manager-management' ? 'Manager' : activeItem === 'sales-management' ? 'Sales Employee' : 'Admin')} suspension`}</h2><p style={{ margin: '9px 0 0', color: '#475569', fontSize: '14px', lineHeight: 1.6 }}>{staffAccessChange.activate ? 'Restore' : 'Block sign-in access for'} <strong>{staffAccessChange.name}</strong> ({staffAccessChange.email})? Existing leads and history will be retained.</p>{!staffAccessChange.activate && <><label style={{ display: 'grid', gap: 6, marginTop: 14, color: '#475569', fontSize: 12, fontWeight: 800 }}>Reason for suspension<textarea required value={adminDeactivateReason} onChange={(event) => setAdminDeactivateReason(event.target.value)} rows={2} placeholder="Enter the reason for this change" style={{ padding: '10px 12px', border: '1px solid #CBD5E1', borderRadius: 9, resize: 'vertical' }} /></label>{staffAccessChange.managerCount > 0 && <label style={{ display: 'grid', gap: 6, marginTop: 12, color: '#475569', fontSize: 12, fontWeight: 800 }}>Reassign {staffAccessChange.managerCount} manager(s) to<select required value={replacementAdminId} onChange={(event) => setReplacementAdminId(event.target.value)} style={{ padding: '10px 12px', border: '1px solid #CBD5E1', borderRadius: 9, background: '#FFF' }}><option value="">Select an active Admin</option>{admins.filter((admin: any) => String(admin._id) !== String(staffAccessChange._id) && adminStatusOf(admin) === 'Active').map((admin: any) => <option key={admin._id} value={admin._id}>{admin.name} Â· {admin.email}</option>)}</select></label>}</>}<div style={{ display: 'flex', justifyContent: 'flex-end', gap: '9px', marginTop: '19px' }}><button type="button" disabled={saving} onClick={() => setStaffAccessChange(null)} style={{ padding: '9px 13px', border: '1px solid #CBD5E1', borderRadius: '9px', color: '#475569', background: '#FFF', fontSize: '13px', fontWeight: 800, cursor: 'pointer' }}>Cancel</button><button type="button" disabled={saving || (!staffAccessChange.activate && (!adminDeactivateReason.trim() || (staffAccessChange.managerCount > 0 && !replacementAdminId)))} onClick={() => { const change = staffAccessChange; const role = change.role || (activeItem === 'manager-management' ? 'Sales Manager' : activeItem === 'sales-management' ? 'Sales Employee' : 'Admin'); if (role === 'Sales Manager') void handleManagerActive(change._id, change.activate, adminDeactivateReason.trim()); else if (['Sales Employee', 'Sales Executive'].includes(role)) void handleSalesEmployeeActive(change._id, change.activate, adminDeactivateReason.trim()); else void handleAdminActive(change._id, change.activate, adminDeactivateReason.trim(), replacementAdminId); }} style={{ padding: '9px 14px', border: 0, borderRadius: '9px', color: '#FFF', background: staffAccessChange.activate ? '#312E81' : '#312E81', fontSize: '13px', fontWeight: 900, cursor: 'pointer' }}>Confirm {staffAccessChange.activate ? 'activate' : 'suspend'}</button></div></section></div>}

      {salesDetails && <div role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setSalesDetails(null); }} style={{ position: 'fixed', inset: 0, zIndex: 84, display: 'grid', placeItems: 'center', padding: '15px', background: '#0F172A99', backdropFilter: 'blur(6px)' }}><section role="dialog" aria-modal="true" style={{ width: '100%', maxWidth: '760px', maxHeight: '90vh', overflow: 'auto', borderRadius: '19px', background: '#FFF', boxShadow: '0 26px 80px #0F172A55' }}><header style={{ position: 'sticky', top: 0, zIndex: 1, display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '18px 21px', color: '#FFF', background: 'linear-gradient(120deg,#1E1B4B,#3730A3,#4F46E5)' }}><div><div style={{ color: '#FDE68A', fontSize: '10px', fontWeight: 900 }}>SALES RECORD Ã‚Â· TENANT DATABASE</div><h2 style={{ margin: '4px 0 0', fontSize: '21px' }}>{salesDetails.dealName || salesDetails.customerName || 'Sales record'}</h2></div><button type="button" onClick={() => setSalesDetails(null)} style={{ padding: '8px 12px', border: '1px solid #FFFFFF44', borderRadius: '9px', color: '#FFF', background: '#FFFFFF18', cursor: 'pointer' }}>Close</button></header><div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(205px,1fr))', gap: '10px', padding: '20px' }}>{Object.entries(salesDetails).filter(([key,value]) => !['_id','tenantId','__v'].includes(key) && value !== null && value !== undefined && value !== '').map(([key,value]: any) => <div key={key} style={{ minWidth: 0, padding: '12px', border: '1px solid #E0E7FF', borderRadius: '11px', background: 'linear-gradient(145deg,#FFF,#F8FAFF)' }}><div style={{ color: '#64748B', fontSize: '10px', fontWeight: 900, textTransform: 'uppercase' }}>{key.replace(/([A-Z])/g,' $1')}</div><div style={{ marginTop: '5px', color: '#1E1B4B', fontSize: '13px', fontWeight: 750, overflowWrap: 'anywhere' }}>{typeof value === 'object' ? JSON.stringify(value) : /Date|At$/.test(key) && !Number.isNaN(new Date(value).getTime()) ? new Date(value).toLocaleString('en-IN') : String(value)}</div></div>)}</div></section></div>}

      {salesEditor && <div role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget && !saving) setSalesEditor(null); }} style={{ position: 'fixed', inset: 0, zIndex: 86, display: 'grid', placeItems: 'center', padding: '14px', background: '#0F172A99', backdropFilter: 'blur(6px)' }}><form onSubmit={handleSaveSalesRecord} role="dialog" aria-modal="true" style={{ width: '100%', maxWidth: '790px', maxHeight: '92vh', overflow: 'auto', borderRadius: '19px', background: '#FFF', boxShadow: '0 26px 80px #0F172A55' }}><header style={{ position: 'sticky', top: 0, zIndex: 2, display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '18px 21px', color: '#FFF', background: 'linear-gradient(120deg,#1E1B4B,#3730A3,#4F46E5)' }}><div><div style={{ color: '#FDE68A', fontSize: '10px', fontWeight: 900 }}>OWNER Ã‚Â· SALES MANAGEMENT</div><h2 style={{ margin: '4px 0 0', fontSize: '20px' }}>{salesEditor.record ? 'Edit' : 'Create'} {salesEditor.recordType}</h2></div><button type="button" onClick={() => setSalesEditor(null)} style={{ padding: '7px 11px', border: '1px solid #FFFFFF44', borderRadius: '9px', color: '#FFF', background: '#FFFFFF18', cursor: 'pointer' }}>Close</button></header><div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(215px,1fr))', gap: '13px', padding: '21px' }}>
        {(salesEditor.recordType === 'lead' ? [['customerName','Lead name','text',true],['companyName','Company','text'],['phone','Phone','tel',true],['alternatePhone','Alternate phone','tel'],['email','Email','email'],['location','Location','text'],['address','Address','text'],['website','Website','url'],['designation','Contact designation','text'],['source','Source','select',['WhatsApp','Instagram','Facebook','LinkedIn','Website','Phone Call','Referral','Manual Entry','Campaign','Other External Integration']],['campaignName','Campaign','text'],['productInterestedIn','Product / service','text'],['estimatedBudget','Estimated budget','number'],['quantity','Quantity','number'],['expectedTimeline','Expected timeline','text'],['priority','Priority','select',['Low','Medium','High','Urgent']],['lifecycleStage','Lead stage','select',['New','Assigned','Contacted','Interested','Qualified','Proposal Sent','Negotiation','Won','Lost']],['activityOutcome','Activity outcome','select',['None','Follow-up Pending','Not Reachable','No Response','Call Back Requested','Not Interested','Invalid Contact']],['nextFollowUpAt','Next follow-up','date'],['lostReason','Lost reason','text'],['businessRequirements','Business requirements','textarea'],['specialInstructions','Special instructions','textarea']] : [['dealName','Deal name','text',true],['customerName','Customer name','text',true],['companyName','Company','text'],['productService','Product / service','text',true],['dealValue','Deal value','number',true],['probability','Win probability (%)','number'],['stage','Deal stage','select',['New Opportunity','Qualification','Requirement Analysis','Proposal','Negotiation','Verbal Confirmation','Won','Lost']],['expectedClosingDate','Expected close date','date'],['nextAction','Next action','text'],['lostReason','Lost reason','text']]).map(([name,label,type,required,options]: any) => <label key={name} style={{ display: 'grid', gap: '6px', color: '#334155', fontSize: '12px', fontWeight: 850 }}>{label}{type === 'select' ? <select required={required} value={salesForm[name] ?? ''} onChange={(event) => setSalesForm((form: any) => ({ ...form, [name]: event.target.value }))} style={{ minWidth: 0, padding: '11px', border: '1px solid #CBD5E1', borderRadius: '9px', background: '#FFF', color: '#1E1B4B' }}>{options.map((option: string) => <option key={option}>{option}</option>)}</select> : type === 'textarea' ? <textarea value={salesForm[name] ?? ''} onChange={(event) => setSalesForm((form: any) => ({ ...form, [name]: event.target.value }))} rows={3} style={{ minWidth: 0, padding: '11px', border: '1px solid #CBD5E1', borderRadius: '9px', color: '#1E1B4B', font: 'inherit' }} /> : <input required={required} type={type} min={type === 'number' ? 0 : undefined} max={name === 'probability' ? 100 : undefined} value={salesForm[name] ?? ''} onChange={(event) => setSalesForm((form: any) => ({ ...form, [name]: event.target.value }))} style={{ minWidth: 0, padding: '11px', border: '1px solid #CBD5E1', borderRadius: '9px', color: '#1E1B4B', fontSize: '13px' }} />}</label>)}
        <div style={{ gridColumn: '1 / -1', display: 'flex', justifyContent: 'flex-end', gap: '9px' }}><button type="button" disabled={saving} onClick={() => setSalesEditor(null)} style={{ padding: '10px 14px', border: '1px solid #CBD5E1', borderRadius: '9px', color: '#475569', background: '#FFF', fontWeight: 800 }}>Cancel</button><button type="submit" disabled={saving} style={{ display: 'inline-flex', alignItems: 'center', gap: '7px', padding: '10px 15px', border: 0, borderRadius: '9px', color: '#FFF', background: 'linear-gradient(110deg,#30246D,#4F46E5)', fontWeight: 900 }}>{saving ? <RefreshCw size={15} className="owner-sync-spin" /> : <CheckCircle2 size={15} />}{salesEditor.record ? 'Save changes to database' : 'Create in database'}</button></div>
      </div></form></div>}

      {salesUpdatePending && salesEditor && <div role="presentation" style={{ position: 'fixed', inset: 0, zIndex: 87, display: 'grid', placeItems: 'center', padding: '15px', background: '#0F172A99', backdropFilter: 'blur(6px)' }}><section role="alertdialog" aria-modal="true" style={{ width: '100%', maxWidth: '475px', padding: '23px', border: '1px solid #C7D2FE', borderRadius: '18px', background: 'linear-gradient(145deg,#FFF,#F5F3FF)', boxShadow: '0 25px 70px #0F172A55' }}><div style={{ width: '44px', height: '44px', display: 'grid', placeItems: 'center', borderRadius: '13px', color: '#4338CA', background: '#E0E7FF' }}><Pencil size={21} /></div><h2 style={{ margin: '13px 0 6px', color: '#1E1B4B', fontSize: '20px', fontWeight: 900 }}>Confirm sales record update</h2><p style={{ margin: 0, color: '#475569', fontSize: '14px', lineHeight: 1.6 }}>Save the edited {salesEditor.recordType} details to {tenant.name || 'your company'}Ã¢â‚¬â„¢s database?</p><div style={{ display: 'flex', justifyContent: 'flex-end', gap: '9px', marginTop: '20px' }}><button type="button" disabled={saving} onClick={() => setSalesUpdatePending(false)} style={{ padding: '10px 13px', border: '1px solid #CBD5E1', borderRadius: '9px', color: '#475569', background: '#FFF', fontWeight: 800 }}>Review again</button><button type="button" disabled={saving} onClick={() => void persistSalesRecord()} style={{ display: 'inline-flex', alignItems: 'center', gap: '7px', padding: '10px 14px', border: 0, borderRadius: '9px', color: '#FFF', background: '#4338CA', fontWeight: 900 }}>{saving ? <RefreshCw size={15} className="owner-sync-spin" /> : <CheckCircle2 size={15} />}Confirm & save</button></div></section></div>}
      {salesDeleteTarget && <div role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget && !saving) { setSalesDeleteTarget(null); setSalesDeleteConfirm(''); } }} style={{ position: 'fixed', inset: 0, zIndex: 88, display: 'grid', placeItems: 'center', padding: '15px', background: '#0F172A99', backdropFilter: 'blur(6px)' }}><section role="alertdialog" aria-modal="true" aria-labelledby="sales-delete-title" style={{ width: '100%', maxWidth: '470px', padding: '23px', border: '1px solid #FDA4AF', borderRadius: '18px', background: 'linear-gradient(145deg,#FFF,#FFF1F2)', boxShadow: '0 25px 70px #0F172A55' }}><div style={{ width: '44px', height: '44px', display: 'grid', placeItems: 'center', borderRadius: '13px', color: '#312E81', background: '#FFE4E6' }}><AlertTriangle size={21} /></div><h2 id="sales-delete-title" style={{ margin: '13px 0 6px', color: '#881337', fontSize: '20px', fontWeight: 900 }}>Delete this {salesDeleteTarget.recordType}?</h2><p style={{ margin: 0, color: '#475569', fontSize: '14px', lineHeight: 1.6 }}>This permanently removes <strong>{salesDeleteTarget.name}</strong> from the company pipeline. Type <strong>DELETE</strong> to confirm.</p><input aria-label="Type DELETE to confirm" value={salesDeleteConfirm} onChange={(event) => setSalesDeleteConfirm(event.target.value)} style={{ width: '100%', boxSizing: 'border-box', marginTop: '15px', padding: '11px 12px', border: '1px solid #FDA4AF', borderRadius: '9px', fontSize: '14px' }} /><div style={{ display: 'flex', justifyContent: 'flex-end', gap: '9px', marginTop: '18px' }}><button type="button" disabled={saving} onClick={() => { setSalesDeleteTarget(null); setSalesDeleteConfirm(''); }} style={{ padding: '10px 13px', border: '1px solid #CBD5E1', borderRadius: '9px', color: '#475569', background: '#FFF', fontWeight: 800 }}>Cancel</button><button type="button" disabled={saving || salesDeleteConfirm !== 'DELETE'} onClick={() => void handleDeleteSalesRecord()} style={{ padding: '10px 14px', border: 0, borderRadius: '9px', color: '#FFF', background: '#312E81', fontWeight: 900, opacity: salesDeleteConfirm === 'DELETE' ? 1 : .55 }}>{saving ? 'DeletingÃ¢â‚¬Â¦' : 'Confirm permanent delete'}</button></div></section></div>}
      {managerQuickView && <div className="owner-manager-quick-overlay" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setManagerQuickView(null); }}><section className="owner-manager-quick-dialog" role="dialog" aria-modal="true" aria-labelledby="owner-manager-quick-title"><header className="owner-manager-quick-header"><div><span>MANAGER DETAILS</span><h2 id="owner-manager-quick-title">{managerQuickView.manager.name || 'Manager'}</h2><p>{managerQuickView.manager.employeeId || 'Manager ID unavailable'} · {managerQuickView.manager.email || 'No email'}{managerQuickView.manager.mobile ? ` · ${managerQuickView.manager.mobile}` : ''}</p></div><button type="button" aria-label="Close manager details" onClick={() => setManagerQuickView(null)}>×</button></header><div className="owner-manager-quick-content"><div className="owner-manager-quick-stats"><div><span>Sales employees</span><strong>{managerQuickView.employees.length}</strong></div><div><span>Account status</span><strong>{managerQuickView.status}</strong></div><div><span>Open tasks</span><strong>{managerQuickView.tasks.length}</strong></div></div><section className="owner-manager-quick-section"><h3>Manager information</h3><dl><div><dt>Department</dt><dd>{managerQuickView.manager.department || '—'}</dd></div><div><dt>Designation</dt><dd>{managerQuickView.manager.designation || 'Sales Manager'}</dd></div><div><dt>Reporting admin</dt><dd>{managerQuickView.manager.reportingAdminName || managerQuickView.manager.adminName || 'Not recorded'}</dd></div><div><dt>Joined</dt><dd>{managerQuickView.manager.joiningDate ? new Date(managerQuickView.manager.joiningDate).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : 'Not recorded'}</dd></div><div><dt>Availability</dt><dd>{managerQuickView.manager.availabilityStatus || 'Not recorded'}</dd></div><div><dt>Last login</dt><dd>{managerQuickView.manager.lastLogin ? new Date(managerQuickView.manager.lastLogin).toLocaleString('en-IN') : 'Never'}</dd></div></dl></section><section className="owner-manager-quick-section"><h3>Sales employees <span>{managerQuickView.employees.length}</span></h3>{managerQuickView.employees.length ? <div className="owner-manager-quick-table-wrap"><table><thead><tr><th>Employee</th><th>Employee ID</th><th>Contact</th><th>Status</th><th>Actions</th></tr></thead><tbody>{managerQuickView.employees.map((employee: any) => { const employeeStatus = employee.isActive === false ? 'Inactive' : employee.accountStatus === 'Pending' ? 'Pending' : 'Active'; return <tr key={employee._id}><td>{employee.name || 'Unnamed employee'}</td><td>{employee.employeeId || '—'}</td><td>{employee.email || '—'}{employee.mobile ? <small>{employee.mobile}</small> : null}</td><td><span className={`owner-admin-status is-${employeeStatus.toLowerCase()}`}>{employeeStatus}</span></td><td><div className="owner-manager-quick-actions"><button type="button" disabled={saving} onClick={() => { setManagerQuickView(null); openStaffEditor(employee); }}>Edit</button><button type="button" disabled={saving} onClick={() => { setManagerQuickView(null); setStaffAccessChange({ _id: employee._id, name: employee.name, email: employee.email, activate: employeeStatus === 'Inactive', role: 'Sales Employee' }); setAdminDeactivateReason(''); }}>{employeeStatus === 'Inactive' ? 'Activate' : 'Suspend'}</button><button className="is-danger" type="button" disabled={saving} onClick={() => { setManagerQuickView(null); setDeleteStaffTarget(employee); setDeleteStaffEmail(''); }}>Delete</button></div></td></tr>; })}</tbody></table></div> : <p className="owner-admin-empty-team">No sales employees are assigned to this manager.</p>}</section><div className="owner-manager-quick-lower"><section className="owner-manager-quick-section"><h3>Current tasks <span>{managerQuickView.tasks.length}</span></h3>{managerQuickView.tasks.length ? <div className="owner-manager-quick-list">{managerQuickView.tasks.slice(0, 8).map((task: any) => <article key={task._id}><strong>{task.title || task.taskType || 'Task'}</strong><span>{task.assignedTo?.name || task.assignedToName || managerQuickView.manager.name} · {task.status || 'Pending'}</span><time>{task.dueDate ? new Date(task.dueDate).toLocaleString('en-IN') : 'No due date'}</time></article>)}</div> : <p className="owner-admin-empty-team">No open tasks.</p>}</section><section className="owner-manager-quick-section"><h3>Recent activity <span>{managerQuickView.history.length}</span></h3>{managerQuickView.history.length ? <div className="owner-manager-quick-list">{managerQuickView.history.slice(0, 8).map((entry: any) => <article key={entry.key}><strong>{entry.title}</strong><span>{entry.detail}</span><time>{new Date(entry.at).toLocaleString('en-IN')}</time></article>)}</div> : <p className="owner-admin-empty-team">No activity recorded.</p>}</section></div></div><footer className="owner-manager-quick-footer"><button type="button" onClick={() => { setExpandedAdminManagerId(String(managerQuickView.manager._id)); setManagerQuickView(null); }}>Show in reporting team</button><button type="button" onClick={() => setManagerQuickView(null)}>Close</button></footer></section></div>}
      {staffDetails && <div role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setStaffDetails(null); }} style={{ position: 'fixed', inset: 0, zIndex: 84, display: 'grid', placeItems: 'center', padding: '15px', background: '#0F172A99', backdropFilter: 'blur(6px)' }}><section role="dialog" aria-modal="true" aria-labelledby="staff-details-title" style={{ width: '100%', maxWidth: '740px', maxHeight: '90vh', overflow: 'auto', borderRadius: '19px', background: '#FFF', boxShadow: '0 26px 80px #0F172A55' }}><div style={{ position: 'sticky', top: 0, display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '10px', padding: '18px 21px', color: '#FFF', background: 'linear-gradient(120deg,#1E1B4B,#3730A3,#4F46E5)' }}><div><div style={{ color: '#FDE68A', fontSize: '10px', fontWeight: 900, letterSpacing: '.1em' }}>STAFF RECORD Ã‚Â· COMPANY DATABASE</div><h2 id="staff-details-title" style={{ margin: '4px 0 0', fontSize: '21px', fontWeight: 900 }}>{staffDetails.name}</h2></div><button type="button" onClick={() => setStaffDetails(null)} style={{ padding: '8px 12px', border: '1px solid #FFFFFF44', borderRadius: '9px', color: '#FFF', background: '#FFFFFF18', fontWeight: 800, cursor: 'pointer' }}>Close</button></div><div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(220px,1fr))', gap: '10px', padding: '19px' }}>{[['Work email',staffDetails.email],['Mobile',staffDetails.mobile],['Employee ID',staffDetails.employeeId],['Avatar URL',staffDetails.avatar],['Role',staffDetails.role],['Department',getStaffDepartment(staffDetails)],['Designation',staffDetails.designation],['Reporting manager',staffDetails.reportingManagerName],['Monthly target',staffDetails.monthlySalesTarget],['Availability',staffDetails.availabilityStatus],['Account status',staffDetails.isActive === false ? 'Suspended' : staffDetails.accountStatus],['Joining date',staffDetails.joiningDate ? new Date(staffDetails.joiningDate).toLocaleDateString('en-IN') : 'Ã¢â‚¬â€'],['Last login',staffDetails.lastLogin ? new Date(staffDetails.lastLogin).toLocaleString('en-IN') : 'Never'],['Permissions',(staffDetails.permissions || []).join(', ') || 'Role defaults']].map(([label,value]) => <div key={String(label)} style={{ padding: '12px', border: '1px solid #E2E8F0', borderRadius: '11px', background: 'linear-gradient(145deg,#FFF,#F8FAFF)' }}><div style={{ color: '#64748B', fontSize: '11px', fontWeight: 900, textTransform: 'uppercase' }}>{label}</div><div style={{ marginTop: '5px', color: '#1E1B4B', fontSize: '14px', fontWeight: 800, overflowWrap: 'anywhere' }}>{value === undefined || value === null || value === '' ? 'Ã¢â‚¬â€' : String(value)}</div></div>)}</div>{staffDetails.ownerSalesPerformance && <section style={{ margin: '0 19px 16px', padding: '14px', border: '1px solid #DCE4F3', borderRadius: '12px', background: '#F8FAFF' }}><h3 style={{ margin: '0 0 10px', color: '#1E1B4B', fontSize: '15px' }}>Lead performance</h3><div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(110px,1fr))', gap: 8 }}>{[['Assigned',staffDetails.ownerSalesPerformance.assigned.length],['New',staffDetails.ownerSalesPerformance.fresh],['Active',staffDetails.ownerSalesPerformance.active],['Follow-ups',staffDetails.ownerSalesPerformance.pendingFollowUps],['Won',staffDetails.ownerSalesPerformance.won],['Lost',staffDetails.ownerSalesPerformance.lost]].map(([label,value]) => <div key={String(label)} style={{ padding: '9px', borderRadius: 8, background: '#FFF' }}><span style={{ display: 'block', color: '#64748B', fontSize: 11 }}>{label}</span><strong style={{ color: '#312E81', fontSize: 17 }}>{value}</strong></div>)}</div><p style={{ margin: '9px 0 0', color: '#475569', fontSize: 12, lineHeight: 1.6 }}>Reporting Admin: {staffDetails.ownerSalesPerformance.admin?.name || 'Unassigned'} ({staffDetails.ownerSalesPerformance.admin?.email || 'no email'})<br />Reporting Manager: {staffDetails.ownerSalesPerformance.manager?.name || 'Unassigned'} ({staffDetails.ownerSalesPerformance.manager?.email || 'no email'})<br />Conversion rate: {staffDetails.ownerSalesPerformance.assigned.length ? Math.round(staffDetails.ownerSalesPerformance.won / staffDetails.ownerSalesPerformance.assigned.length * 100) : 0}%</p></section>}<div style={{ display: 'flex', justifyContent: 'flex-end', gap: '9px', padding: '0 19px 19px' }}><button type="button" onClick={() => { openStaffEditor(staffDetails); setStaffDetails(null); }} style={{ padding: '10px 15px', border: 0, borderRadius: '9px', color: '#FFF', background: '#4338CA', fontWeight: 900, cursor: 'pointer' }}>Edit complete profile</button></div></section></div>}

      {deleteStaffTarget && <div role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget && !saving) { setDeleteStaffTarget(null); setDeleteStaffEmail(''); } }} style={{ position: 'fixed', inset: 0, zIndex: 88, display: 'grid', placeItems: 'center', padding: '16px', background: '#0F172AAB', backdropFilter: 'blur(6px)' }}><section role="alertdialog" aria-modal="true" aria-labelledby="delete-staff-title" style={{ width: '100%', maxWidth: '490px', padding: '23px', border: '1px solid #FDA4AF', borderRadius: '18px', background: 'linear-gradient(145deg,#FFF,#FFF1F2)', boxShadow: '0 26px 75px #0F172A66' }}><div style={{ width: '46px', height: '46px', display: 'grid', placeItems: 'center', borderRadius: '14px', color: '#312E81', background: '#FFE4E6' }}><AlertTriangle size={23} /></div><h2 id="delete-staff-title" style={{ margin: '13px 0 6px', color: '#881337', fontSize: '21px', fontWeight: 900 }}>Permanently delete staff account?</h2><p style={{ margin: 0, color: '#4C2631', fontSize: '14px', lineHeight: 1.6 }}>This removes <strong>{deleteStaffTarget.name}</strong> ({deleteStaffTarget.email}) from the company staff directory and database. This cannot be undone. Existing CRM records are retained.</p><label style={{ display: 'grid', gap: '7px', marginTop: '16px', color: '#881337', fontSize: '12px', fontWeight: 900 }}>TYPE THE STAFF EMAIL TO CONFIRM<input autoComplete="off" value={deleteStaffEmail} onChange={(event) => setDeleteStaffEmail(event.target.value)} placeholder={deleteStaffTarget.email} style={{ width: '100%', boxSizing: 'border-box', padding: '11px 12px', border: '1px solid #FDA4AF', borderRadius: '9px', background: '#FFF', color: '#1E293B', fontSize: '14px' }} /></label><div style={{ display: 'flex', justifyContent: 'flex-end', gap: '9px', marginTop: '20px' }}><button type="button" disabled={saving} onClick={() => { setDeleteStaffTarget(null); setDeleteStaffEmail(''); }} style={{ padding: '10px 14px', border: '1px solid #CBD5E1', borderRadius: '9px', color: '#475569', background: '#FFF', fontSize: '13px', fontWeight: 800, cursor: 'pointer' }}>Cancel</button><button type="button" disabled={saving || deleteStaffEmail.trim().toLowerCase() !== String(deleteStaffTarget.email || '').toLowerCase()} onClick={() => void handleDeleteStaff()} style={{ padding: '10px 15px', border: 0, borderRadius: '9px', color: '#FFF', background: '#312E81', fontSize: '13px', fontWeight: 900, cursor: saving || deleteStaffEmail.trim().toLowerCase() !== String(deleteStaffTarget.email || '').toLowerCase() ? 'not-allowed' : 'pointer', opacity: deleteStaffEmail.trim().toLowerCase() === String(deleteStaffTarget.email || '').toLowerCase() ? 1 : .55 }}>{saving ? 'DeletingÃ¢â‚¬Â¦' : 'Confirm permanent delete'}</button></div></section></div>}

      {editingAdmin && (
        <div role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget && !saving) setEditingAdmin(null); }} style={{ position: 'fixed', inset: 0, zIndex: 68, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '16px', background: 'rgba(15,23,42,.6)', backdropFilter: 'blur(5px)' }}>
          <form onSubmit={handleSaveAdminProfile} style={{ width: '100%', maxWidth: '450px', overflow: 'hidden', borderRadius: '17px', background: '#FFF', boxShadow: '0 24px 58px rgba(30,27,75,.3)' }}>
            <div style={{ padding: '17px 20px', color: '#FFF', background: 'linear-gradient(120deg,#1E1B4B,#4338CA)', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}><div><div style={{ color: '#C7D2FE', fontSize: '9px', fontWeight: 900, letterSpacing: '.1em' }}>ADMIN DIRECTORY</div><h3 style={{ margin: '3px 0 0', fontSize: '15px', fontWeight: 900 }}>Edit administrator profile</h3></div><button type="button" disabled={saving} onClick={() => setEditingAdmin(null)} aria-label="Close editor" style={{ width: '30px', height: '30px', border: 0, borderRadius: '8px', color: '#FFF', background: 'rgba(255,255,255,.14)', fontSize: '18px', cursor: 'pointer' }}>×</button></div>
            <div style={{ padding: '19px 20px', display: 'flex', flexDirection: 'column', gap: '12px' }}><div style={{ padding: '10px 12px', borderRadius: '9px', background: '#F1F5F9' }}><strong style={{ display: 'block', color: '#1E1B4B', fontSize: '11px' }}>{editingAdmin.name}</strong><span style={{ color: '#64748B', fontSize: '10px' }}>{editingAdmin.email} Ã‚Â· {editingAdmin.role}</span></div>
              <label style={{ display: 'flex', flexDirection: 'column', gap: '6px', color: '#475569', fontSize: '10px', fontWeight: 900 }}>FULL NAME<input required value={adminEditForm.name} onChange={(event) => setAdminEditForm((form: any) => ({ ...form, name: event.target.value }))} style={{ padding: '10px 11px', border: '1px solid #CBD5E1', borderRadius: '9px', color: '#1E1B4B', fontSize: '12px' }} /></label>
              <label style={{ display: 'flex', flexDirection: 'column', gap: '6px', color: '#475569', fontSize: '10px', fontWeight: 900 }}>MOBILE NUMBER<input required value={adminEditForm.mobile} onChange={(event) => setAdminEditForm((form: any) => ({ ...form, mobile: event.target.value }))} style={{ padding: '10px 11px', border: '1px solid #CBD5E1', borderRadius: '9px', color: '#1E1B4B', fontSize: '12px' }} /></label>
              <label style={{ display: 'flex', flexDirection: 'column', gap: '6px', color: '#475569', fontSize: '10px', fontWeight: 900 }}>DEPARTMENT<input required value={adminEditForm.department} onChange={(event) => setAdminEditForm((form: any) => ({ ...form, department: event.target.value }))} placeholder="e.g. Administration" style={{ padding: '10px 11px', border: '1px solid #CBD5E1', borderRadius: '9px', color: '#1E1B4B', fontSize: '12px' }} /></label>
              <label style={{ display: 'flex', flexDirection: 'column', gap: '6px', color: '#475569', fontSize: '10px', fontWeight: 900 }}>DESIGNATION<input required value={adminEditForm.designation} onChange={(event) => setAdminEditForm((form: any) => ({ ...form, designation: event.target.value }))} placeholder="e.g. Business Administrator" style={{ padding: '10px 11px', border: '1px solid #CBD5E1', borderRadius: '9px', color: '#1E1B4B', fontSize: '12px' }} /></label>
              <label style={{ display: 'flex', flexDirection: 'column', gap: '6px', color: '#475569', fontSize: '10px', fontWeight: 900 }}>JOINING DATE<input required type="date" value={adminEditForm.joiningDate} onChange={(event) => setAdminEditForm((form: any) => ({ ...form, joiningDate: event.target.value }))} style={{ padding: '10px 11px', border: '1px solid #CBD5E1', borderRadius: '9px', color: '#1E1B4B', fontSize: '12px' }} /></label>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', marginTop: '3px' }}><button type="button" disabled={saving} onClick={() => setEditingAdmin(null)} style={{ padding: '9px 12px', border: '1px solid #CBD5E1', borderRadius: '8px', color: '#475569', background: '#FFF', fontSize: '10px', fontWeight: 800, cursor: 'pointer' }}>Cancel</button><button type="submit" disabled={saving} style={{ padding: '9px 13px', border: 0, borderRadius: '8px', color: '#FFF', background: 'linear-gradient(135deg,#3730A3,#4F46E5)', fontSize: '10px', fontWeight: 900, cursor: saving ? 'wait' : 'pointer' }}>{saving ? 'SavingÃ¢â‚¬Â¦' : 'Save admin profile'}</button></div>
            </div>
          </form>
        </div>
      )}

      {resetTarget && (
        <div role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget && !saving) setResetTarget(null); }} style={{ position: 'fixed', inset: 0, background: 'rgba(15,23,42,.62)', backdropFilter: 'blur(6px)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 70, padding: '16px' }}>
          <form onSubmit={handleResetStaffPassword} style={{ width: '100%', maxWidth: '470px', overflow: 'hidden', borderRadius: '18px', background: '#FFF', boxShadow: '0 24px 60px rgba(30,27,75,.32)' }}>
            <div style={{ padding: '18px 21px', color: '#FFF', background: 'linear-gradient(120deg,#1E1B4B,#4338CA)', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px' }}><div style={{ display: 'flex', alignItems: 'center', gap: '11px' }}><div style={{ width: '38px', height: '38px', borderRadius: '11px', display: 'grid', placeItems: 'center', color: '#DDD6FE', background: 'rgba(255,255,255,.15)' }}><KeyRound size={19} /></div><div><h3 style={{ margin: 0, fontSize: '15px', fontWeight: 900 }}>Reset staff password</h3><div style={{ marginTop: '3px', color: '#C7D2FE', fontSize: '10.5px' }}>Company scoped owner action</div></div></div><button type="button" disabled={saving} onClick={() => setResetTarget(null)} aria-label="Close password reset" style={{ width: '30px', height: '30px', border: 0, borderRadius: '8px', color: '#FFF', background: 'rgba(255,255,255,.14)', fontSize: '18px', cursor: 'pointer' }}>×</button></div>
            <div style={{ padding: '19px 21px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <label style={{ display: 'flex', flexDirection: 'column', gap: '6px', color: '#475569', fontSize: '10px', fontWeight: 900 }}>STAFF ACCOUNT<select required value={resetTarget._id} onChange={(event) => { const selected = staff.find((user: any) => user._id === event.target.value); if (selected) setResetTarget(selected); }} style={{ width: '100%', boxSizing: 'border-box', padding: '10px 11px', border: '1px solid #CBD5E1', borderRadius: '9px', background: '#F8FAFC', color: '#1E1B4B', fontSize: '12px', fontWeight: 700 }}>{staff.map((user: any) => <option key={user._id} value={user._id}>{user.name} Ã‚Â· {user.role} Ã‚Â· {user.email}</option>)}</select></label>
              <label style={{ display: 'flex', flexDirection: 'column', gap: '6px', color: '#475569', fontSize: '10px', fontWeight: 900 }}>NEW PASSWORD<input required type="password" autoComplete="new-password" minLength={10} value={resetPassword} onChange={(event) => setResetPassword(event.target.value)} placeholder="At least 10 characters" style={{ width: '100%', boxSizing: 'border-box', padding: '10px 11px', border: '1px solid #CBD5E1', borderRadius: '9px', background: '#F8FAFC', color: '#1E1B4B', fontSize: '13px' }} /></label>
              <label style={{ display: 'flex', flexDirection: 'column', gap: '6px', color: '#475569', fontSize: '10px', fontWeight: 900 }}>CONFIRM NEW PASSWORD<input required type="password" autoComplete="new-password" minLength={10} value={confirmResetPassword} onChange={(event) => setConfirmResetPassword(event.target.value)} placeholder="Enter it again" style={{ width: '100%', boxSizing: 'border-box', padding: '10px 11px', border: '1px solid #CBD5E1', borderRadius: '9px', background: '#F8FAFC', color: '#1E1B4B', fontSize: '13px' }} /></label>
              <div style={{ padding: '10px 12px', borderRadius: '9px', color: '#475569', background: '#F1F5F9', fontSize: '10.5px', lineHeight: 1.55 }}>Use at least 10 characters with uppercase, lowercase, a number and a symbol. The staff member must sign in using this new password and the current company master key.</div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', marginTop: '3px' }}><button type="button" disabled={saving} onClick={() => setResetTarget(null)} style={{ padding: '9px 12px', border: '1px solid #CBD5E1', borderRadius: '8px', color: '#475569', background: '#FFF', fontSize: '11px', fontWeight: 800, cursor: 'pointer' }}>Cancel</button><button type="submit" disabled={saving || !resetTarget} style={{ padding: '9px 13px', border: 0, borderRadius: '8px', color: '#FFF', background: 'linear-gradient(135deg,#3730A3,#4F46E5)', fontSize: '11px', fontWeight: 900, cursor: saving ? 'wait' : 'pointer' }}>{saving ? 'ResettingÃ¢â‚¬Â¦' : 'Save new password'}</button></div>
            </div>
          </form>
        </div>
      )}

      {showAddAdmin && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(15,23,42,0.6)', backdropFilter: 'blur(4px)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 60, padding: '16px' }}>
          <form onSubmit={handleAppointAdmin} style={{ background: '#FFF', borderRadius: '18px', overflow: 'hidden', width: '100%', maxWidth: '450px', boxShadow: '0 24px 48px rgba(30,27,75,0.28)' }}>
            <div style={{ background: 'linear-gradient(135deg, #1E1B4B 0%, #4338CA 100%)', padding: '16px 20px', borderBottom: '2px solid #D4AF37', display: 'flex', justifyContent: 'space-between', alignItems: 'center', color: '#FFF' }}>
              <div>
                <h3 style={{ margin: 0, fontSize: '16px', fontWeight: 900 }}>Create Team / Staff Account</h3>
                <div style={{ fontSize: '11.5px', color: '#C7D2FE' }}>{tenant.name || 'Your Company'} • Isolated Tenant</div>
              </div>
              <button type="button" onClick={() => setShowAddAdmin(false)} style={{ background: 'rgba(255,255,255,0.16)', color: '#FFF', border: 'none', borderRadius: '8px', width: '28px', height: '28px', cursor: 'pointer', fontWeight: 900 }}>×</button>
            </div>
            <div style={{ padding: '18px 20px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
              <input required placeholder="Full Name *" value={newAdmin.name} onChange={(e) => setNewAdmin({ ...newAdmin, name: e.target.value })} style={{ padding: '9px 12px', borderRadius: '9px', border: '1.5px solid #CBD5E1', background: '#F8FAFC' }} />
              <input required type="email" placeholder="Work Email *" value={newAdmin.email} onChange={(e) => setNewAdmin({ ...newAdmin, email: e.target.value })} style={{ padding: '9px 12px', borderRadius: '9px', border: '1.5px solid #CBD5E1', background: '#F8FAFC' }} />
              <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
                <input required type={showStaffPwd ? 'text' : 'password'} placeholder="Password *" value={newAdmin.password} onChange={(e) => setNewAdmin({ ...newAdmin, password: e.target.value })} style={{ width: '100%', padding: '9px 56px 9px 12px', borderRadius: '9px', border: '1.5px solid #CBD5E1', background: '#F8FAFC' }} />
                <button type="button" onClick={() => setShowStaffPwd((v) => !v)} style={{ position: 'absolute', right: '8px', background: '#EEF2FF', color: '#4338CA', border: 'none', borderRadius: '6px', padding: '4px 8px', fontSize: '11px', fontWeight: 700, cursor: 'pointer' }}>{showStaffPwd ? 'Hide' : 'Show'}</button>
              </div>
              <input required={newAdmin.role !== 'Sales Manager'} placeholder={newAdmin.role === 'Sales Manager' ? 'Mobile Number' : 'Mobile Number *'} value={newAdmin.mobile} onChange={(e) => setNewAdmin({ ...newAdmin, mobile: e.target.value })} style={{ padding: '9px 12px', borderRadius: '9px', border: '1.5px solid #CBD5E1', background: '#F8FAFC' }} />
              <select value={newAdmin.role} onChange={(e) => { const r = e.target.value; setNewAdmin({ ...newAdmin, role: r, department: r === 'Admin' ? 'Administration' : 'Sales', designation: r === 'Admin' ? 'Business Administrator' : r, reportingAdminId: '', reportingManagerId: '', reportingManagerName: '' }); }} style={{ padding: '9px 12px', borderRadius: '9px', border: '1.5px solid #C7D2FE', background: '#EEF2FF', fontWeight: 700 }}>
                <option value="Admin">Business Admin</option>
                <option value="Sales Manager">Sales Manager</option>
                <option value="Sales Executive">Sales Executive</option>
              </select>
              {newAdmin.role === 'Sales Manager' && <select required value={newAdmin.reportingAdminId || ''} onChange={(event) => { const admin = admins.find((user: any) => String(user._id) === event.target.value); setNewAdmin({ ...newAdmin, reportingAdminId: admin?._id || '', reportingManagerName: admin?.name || '' }); }} style={{ padding: '9px 12px', borderRadius: '9px', border: '1.5px solid #A5B4FC', background: '#EEF2FF', fontWeight: 700, color: '#3730A3' }}><option value="">Select Business Admin *</option>{admins.filter((admin: any) => adminStatusOf(admin) === 'Active').map((admin: any) => <option key={admin._id} value={admin._id}>{admin.name} ({admin.email})</option>)}</select>}
              {newAdmin.role === 'Sales Executive' && (
                <label style={{ display: 'grid', gap: '5px', color: '#475569', fontSize: '11px', fontWeight: 800 }}>
                  Reporting manager (optional)
                  <select
                    value={newAdmin.reportingManagerId || ''}
                    onChange={(e) => {
                      const mgr = salesManagers.find((u: any) => String(u._id) === e.target.value);
                      setNewAdmin({ ...newAdmin, reportingManagerId: mgr?._id || '', reportingManagerName: mgr?.name || '', reportingAdminId: String(mgr?.reportingAdminId?._id || mgr?.reportingAdminId || '') });
                    }}
                    style={{ padding: '9px 12px', borderRadius: '9px', border: '1.5px solid #A5B4FC', background: '#EEF2FF', fontWeight: 700, color: '#3730A3' }}
                  >
                    <option value="">Leave unassigned</option>
                    {salesManagers.filter((manager: any) => manager.isActive !== false && ['Approved', 'Active'].includes(String(manager.accountStatus || 'Approved'))).map((manager: any) => (
                      <option key={manager._id} value={String(manager._id)}>{manager.name}{manager.email ? ` (${manager.email})` : ''}</option>
                    ))}
                  </select>
                </label>
              )}
              <select required={newAdmin.role !== 'Sales Manager'} value={newAdmin.department || (newAdmin.role === 'Admin' ? 'Administration' : 'Sales')} onChange={(e) => setNewAdmin({ ...newAdmin, department: e.target.value })} style={{ padding: '9px 12px', borderRadius: '9px', border: '1.5px solid #CBD5E1', background: '#F8FAFC', fontWeight: 600 }}>
                <option value="Administration">Administration</option>
                <option value="Sales">Sales</option>
                <option value="Marketing">Marketing</option>
                <option value="Support">Support</option>
                <option value="Accounts">Accounts</option>
                <option value="Operations">Operations</option>
              </select>
              {newAdmin.role !== 'Admin' && <><input required value={newAdmin.designation || newAdmin.role} onChange={(event) => setNewAdmin({ ...newAdmin, designation: event.target.value })} placeholder="Designation *" style={{ padding: '9px 12px', borderRadius: '9px', border: '1.5px solid #CBD5E1', background: '#F8FAFC' }} /><label style={{ display: 'grid', gap: 5, color: '#475569', fontSize: 11, fontWeight: 800 }}>JOINING DATE<input required type="date" value={newAdmin.joiningDate || ''} onChange={(event) => setNewAdmin({ ...newAdmin, joiningDate: event.target.value })} style={{ padding: '9px 12px', borderRadius: '9px', border: '1.5px solid #CBD5E1', background: '#F8FAFC' }} /></label></>}
              {['Admin', 'Sales Executive'].includes(newAdmin.role) && <div style={{ padding: '10px 12px', borderRadius: 9, color: '#475569', background: '#F1F5F9', fontSize: 11, lineHeight: 1.5 }}>A one-time invitation expires in 48 hours. The {newAdmin.role === 'Admin' ? 'Admin' : 'Sales Employee'} sets their own password from the secure link.</div>}
              <button type="submit" disabled={saving} style={{ marginTop: '4px', padding: '11px', borderRadius: '10px', border: 'none', background: 'linear-gradient(135deg, #312E81 0%, #4F46E5 100%)', color: '#FFF', fontWeight: 800, cursor: 'pointer', boxShadow: '0 4px 12px rgba(79,70,229,0.28)' }}>
                {saving ? 'Creating...' : newAdmin.role === 'Admin' ? 'Create Admin invitation' : 'Create Team Account'}
              </button>
            </div>
          </form>
        </div>
      )}
      {createdCreds && <div role="presentation" style={{ position: 'fixed', inset: 0, zIndex: 93, display: 'grid', placeItems: 'center', padding: 16, background: '#0F172A99', backdropFilter: 'blur(5px)' }}><section role="dialog" aria-modal="true" style={{ width: '100%', maxWidth: 460, padding: 24, border: '1px solid #C7D2FE', borderRadius: 18, background: '#FFF', boxShadow: '0 24px 70px #0F172A55' }}><div style={{ color: '#312E81', fontSize: 11, fontWeight: 900, letterSpacing: '.1em' }}>ACCOUNT CREATED</div><h2 style={{ margin: '6px 0', color: '#1E1B4B', fontSize: 20 }}>Send Login Credentials</h2><p style={{ margin: '0 0 14px', color: '#64748B', fontSize: 13 }}><strong>{createdCreds.name}</strong> ({createdCreds.role}) is ready to sign in with <strong>{createdCreds.email}</strong>.</p><div style={{ display: 'flex', justifyContent: 'flex-end', gap: 9 }}><button type="button" onClick={() => setCreatedCreds(null)} style={{ padding: '10px 14px', border: '1px solid #CBD5E1', borderRadius: 9, color: '#475569', background: '#FFF', fontWeight: 800, cursor: 'pointer' }}>Close</button><button type="button" disabled={sendingEmail} onClick={async () => { setSendingEmail(true); try { const r = await fetch(`${apiBaseUrl}/business-owner/send-credentials-email`, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` }, body: JSON.stringify({ ...createdCreds, companyName: tenant?.name, masterKey: tenant?.masterKey }) }); const d = await r.json().catch(() => ({})); if (!r.ok || !d.success) throw new Error(d.message || 'Email failed'); setBanner({ type: 'success', text: d.message || `Credentials sent to ${createdCreds.email}` }); setCreatedCreds(null); } catch (err: any) { setBanner({ type: 'error', text: err.message || 'Could not send email.' }); } finally { setSendingEmail(false); } }} style={{ padding: '10px 16px', border: 0, borderRadius: 9, color: '#FFF', background: 'linear-gradient(135deg,#3730A3,#4F46E5)', fontWeight: 900, cursor: 'pointer' }}>{sendingEmail ? 'Sending...' : '✉️ Send Email'}</button></div></section></div>}
      {invitationLink && <div role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setInvitationLink(''); }} style={{ position: 'fixed', inset: 0, zIndex: 92, display: 'grid', placeItems: 'center', padding: 16, background: '#0F172A99', backdropFilter: 'blur(5px)' }}><section role="dialog" aria-modal="true" aria-labelledby="admin-invitation-title" style={{ width: '100%', maxWidth: 540, padding: 23, border: '1px solid #C7D2FE', borderRadius: 18, background: '#FFF', boxShadow: '0 24px 70px #0F172A55' }}><div style={{ color: '#312E81', fontSize: 11, fontWeight: 900, letterSpacing: '.1em' }}>SECURE ADMIN ACCESS</div><h2 id="admin-invitation-title" style={{ margin: '6px 0', color: '#1E1B4B', fontSize: 21 }}>{invitationLink.includes('mode=reset') ? 'Password reset link ready' : 'Invitation link ready'}</h2><p style={{ margin: '0 0 14px', color: '#64748B', fontSize: 13, lineHeight: 1.55 }}>{invitationLink.includes('mode=reset') ? 'Share this one-time password reset link with the Admin. It expires in 1 hour.' : 'Share this invitation link with the team member. It is single-use and expires in 48 hours. They set their own password.'}</p><input readOnly value={invitationLink} aria-label="Secure Admin invitation link" onFocus={(event) => event.currentTarget.select()} style={{ width: '100%', boxSizing: 'border-box', padding: '12px', border: '1px solid #CBD5E1', borderRadius: 9, color: '#334155', background: '#F8FAFC', fontSize: 12 }} /><div style={{ display: 'flex', justifyContent: 'flex-end', gap: 9, marginTop: 15 }}><button type="button" onClick={() => setInvitationLink('')} style={{ padding: '10px 13px', border: '1px solid #CBD5E1', borderRadius: 9, color: '#475569', background: '#FFF', fontWeight: 800, cursor: 'pointer' }}>Close</button><button type="button" onClick={async () => { try { await navigator.clipboard.writeText(invitationLink); setBanner({ type: 'success', text: 'Secure invitation link copied. Share it with the Admin.' }); } catch { setBanner({ type: 'error', text: 'Clipboard access was blocked. Select and copy the invitation link manually.' }); } }} style={{ padding: '10px 15px', border: 0, borderRadius: 9, color: '#FFF', background: 'linear-gradient(135deg,#3730A3,#4F46E5)', fontWeight: 900, cursor: 'pointer' }}>{invitationLink.includes('mode=reset') ? 'Copy reset link' : 'Copy invitation link'}</button></div></section></div>}
    </div>
  );
};

export default BusinessOwnerPortal;
