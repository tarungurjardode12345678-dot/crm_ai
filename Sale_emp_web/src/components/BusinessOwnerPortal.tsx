import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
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
import {
  BarChart3,
  AlertTriangle,
  Bell,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Clock3,
  Crown,
  Download,
  Eye,
  EyeOff,
  FileWarning,
  LayoutGrid,
  KeyRound,
  LogOut,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Shield,
  Sliders,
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
    id: 'overview',
    label: 'Overview',
    icon: <BarChart3 size={16} />,
    items: [
      { id: 'company-overview', label: 'Company Overview' },
      { id: 'business-alerts', label: 'Business Alerts' },
      { id: 'reports-bi', label: 'Reports & Analytics' },
    ],
  },
  {
    id: 'ownership',
    label: 'Ownership & Admins',
    icon: <Crown size={16} />,
    items: [
      { id: 'ownership-control', label: 'Ownership & Partners' },
      { id: 'admin-directory', label: 'Business Admins' },
      { id: 'roles-authority', label: 'Roles & Authority' },
    ],
  },
  {
    id: 'organization',
    label: 'Organization & Staff',
    icon: <Users size={16} />,
    items: [
      { id: 'company-profile', label: 'Company Profile' },
      { id: 'branches-depts', label: 'Branches & Departments' },
      { id: 'employee-oversight', label: 'Employee Oversight' },
    ],
  },
  {
    id: 'sales',
    label: 'Sales & Customers',
    icon: <TrendingUp size={16} />,
    items: [
      { id: 'sales-overview', label: 'Sales & Pipeline' },
      { id: 'sales-followups', label: 'Follow-up & Task Health' },
      { id: 'customer-overview', label: 'Customer Retention' },
      { id: 'support-reputation', label: 'Support & CSAT' },
      { id: 'customer-documents', label: 'Customer Documents' },
    ],
  },
  {
    id: 'finance',
    label: 'Finance & Targets',
    icon: <Sliders size={16} />,
    items: [
      { id: 'financial-overview', label: 'Revenue & Invoices' },
      { id: 'targets-okrs', label: 'Targets & OKRs' },
      { id: 'approval-center', label: 'High-Level Approvals' },
    ],
  },
  {
    id: 'governance',
    label: 'Governance & Billing',
    icon: <Shield size={16} />,
    items: [
      { id: 'subscription-billing', label: 'Subscription & Billing' },
      { id: 'security-audit', label: 'Security & Audit Logs' },
      { id: 'ai-insights', label: 'AI Business Assistant' },
      { id: 'owner-settings', label: 'Owner Profile & Settings' },
    ],
  },
];

export const BusinessOwnerPortal: React.FC<BusinessOwnerPortalProps> = ({ apiBaseUrl, token, onLogout }) => {
  const [activeGroup, setActiveGroup] = useState('overview');
  const [activeItem, setActiveItem] = useState('company-overview');
  const [expanded, setExpanded] = useState<Record<string, boolean>>({ overview: true, ownership: true });
  const [sidebarSearch, setSidebarSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [lastSyncedAt, setLastSyncedAt] = useState<Date | null>(null);
  const [saving, setSaving] = useState(false);
  const [banner, setBanner] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [data, setData] = useState<any>(null);
  const [dateFilter, setDateFilter] = useState('This Month');
  const [scorecardTab, setScorecardTab] = useState<'all' | 'company' | 'sales' | 'finance'>('all');
  const [recordSearch, setRecordSearch] = useState('');
  const [ownerDataDisplayMode, setOwnerDataDisplayMode] = useState<'table' | 'cards'>('table');
  const [teamDisplayMode, setTeamDisplayMode] = useState<'table' | 'cards'>('table');
  const [alertFilter, setAlertFilter] = useState('All alerts');
  const [showAddAdmin, setShowAddAdmin] = useState(false);
  const [showStaffPwd, setShowStaffPwd] = useState(false);
  const [adminSearch, setAdminSearch] = useState('');
  const [adminStatusFilter, setAdminStatusFilter] = useState('All statuses');
  const [adminRoleFilter, setAdminRoleFilter] = useState('All roles');
  const [adminPage, setAdminPage] = useState(1);
  const [editingAdmin, setEditingAdmin] = useState<any>(null);
  const [adminEditForm, setAdminEditForm] = useState({ department: '', designation: '' });
  const [editingStaff, setEditingStaff] = useState<any>(null);
  const [staffEditForm, setStaffEditForm] = useState<any>({});
  const [staffDetails, setStaffDetails] = useState<any>(null);
  const [confirmStaffUpdate, setConfirmStaffUpdate] = useState(false);
  const [staffAccessChange, setStaffAccessChange] = useState<any>(null);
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
  const [newAdmin, setNewAdmin] = useState({ name: '', email: '', password: '', mobile: '', department: 'Administration', role: 'Admin' });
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

  const navigateOwner = (group: string, item: string) => {
    setActiveGroup(group);
    setActiveItem(item);
  };

  useEffect(() => {
    fetchDashboard();
  }, [fetchDashboard]);

  useEffect(() => {
    ownerMainRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
    setRecordSearch('');
  }, [activeItem]);

  useEffect(() => {
    const refresh = () => { if (document.visibilityState === 'visible') void fetchDashboard(); };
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

  const filteredNav = useMemo(() => {
    const q = sidebarSearch.trim().toLowerCase();
    if (!q) return OWNER_NAV;
    return OWNER_NAV.map((g) => ({
      ...g,
      items: g.items.filter((i) => i.label.toLowerCase().includes(q) || g.label.toLowerCase().includes(q)),
    })).filter((g) => g.items.length > 0);
  }, [sidebarSearch]);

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
      setBanner({ type: 'success', text: `Business Admin ${newAdmin.name} appointed.` });
      setShowAddAdmin(false);
      setNewAdmin({ name: '', email: '', password: '', mobile: '', department: 'Administration', role: 'Admin' });
      fetchDashboard();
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

  const handleAdminActive = async (userId: string, isActive: boolean) => {
    setSaving(true);
    try {
      const res = await fetch(`${apiBaseUrl}/business-owner/admins/${userId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ isActive, ...(isActive ? { accountStatus: 'Approved' } : {}) }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.success) {
        setBanner({ type: 'error', text: json.message || 'Unable to change this staff account access.' });
        return;
      }
      setBanner({ type: 'success', text: `Staff access ${isActive ? 'activated' : 'suspended'}.` });
      await fetchDashboard();
    } catch (err: any) {
      setBanner({ type: 'error', text: err.message || 'Unable to change this staff account access.' });
    } finally {
      setSaving(false);
    }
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

  const openStaffEditor = (user: any) => {
    setEditingStaff(user);
    setStaffEditForm({
      name: user.name || '', email: user.email || '', mobile: user.mobile || '', employeeId: user.employeeId || '', avatar: user.avatar || '',
      role: user.role || 'Sales Executive', department: user.department || '', designation: user.designation || '',
      reportingManagerName: user.reportingManagerName || '', monthlySalesTarget: Number(user.monthlySalesTarget || 0),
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
      const res = await fetch(`${apiBaseUrl}/business-owner/staff/${editingStaff._id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify(staffEditForm),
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
        <div style={{ fontWeight: 900, fontSize: '16px', color: '#BE123C' }}>{banner?.text || 'Access denied or session expired.'}</div>
        <button type="button" onClick={onLogout} style={{ background: '#4338CA', color: '#FFF', border: 'none', padding: '10px 18px', borderRadius: '10px', fontWeight: 800, cursor: 'pointer' }}>Return to Login</button>
      </div>
    );
  }

  const { owner = {}, tenant = {}, kpis = {}, users = [], customers = [], leads = [], deals = [], quotations = [], invoices = [], payments = [], tickets = [], overdueTasks = [], config = {} } = data;
  const admins = users.filter((u: any) => u.role === 'Admin' || u.role === 'Business Admin');
  const adminStatusOf = (user: any) => user.isActive === false ? 'Suspended' : user.accountStatus || 'Approved';
  const filteredAdmins = admins.filter((user: any) => {
    const query = adminSearch.trim().toLowerCase();
    const matchesSearch = !query || `${user.name} ${user.email} ${user.department || ''} ${user.designation || ''}`.toLowerCase().includes(query);
    return matchesSearch && (adminStatusFilter === 'All statuses' || adminStatusOf(user) === adminStatusFilter) && (adminRoleFilter === 'All roles' || user.role === adminRoleFilter);
  });
  const adminPageSize = 6;
  const adminPageCount = Math.max(1, Math.ceil(filteredAdmins.length / adminPageSize));
  const visibleAdmins = filteredAdmins.slice((Math.min(adminPage, adminPageCount) - 1) * adminPageSize, Math.min(adminPage, adminPageCount) * adminPageSize);
  const activeAdminsCount = admins.filter((user: any) => adminStatusOf(user) === 'Approved').length;
  const suspendedAdminsCount = admins.filter((user: any) => adminStatusOf(user) === 'Suspended').length;
  const pendingAdminsCount = admins.filter((user: any) => adminStatusOf(user) === 'Pending').length;
  const rejectedAdminsCount = admins.filter((user: any) => adminStatusOf(user) === 'Rejected').length;
  const adminStatusBreakdown = [
    { label: 'Active', value: activeAdminsCount, color: '#059669' },
    { label: 'Pending', value: pendingAdminsCount, color: '#D97706' },
    { label: 'Suspended', value: suspendedAdminsCount, color: '#E11D48' },
    { label: 'Rejected', value: rejectedAdminsCount, color: '#7C3AED' },
  ];
  const adminStatusTotal = adminStatusBreakdown.reduce((sum, item) => sum + item.value, 0);
  let adminStatusOffset = 0;
  const adminStatusGradient = adminStatusTotal ? `conic-gradient(${adminStatusBreakdown.filter((item) => item.value > 0).map((item) => { const start = adminStatusOffset; adminStatusOffset += item.value / adminStatusTotal * 100; return `${item.color} ${start}% ${adminStatusOffset}%`; }).join(', ')})` : '#E2E8F0';
  const adminRoleBreakdown = [...new Set(admins.map((user: any) => user.role === 'Admin' ? 'Business Admin' : user.role))].map((role: any) => ({ role, count: admins.filter((user: any) => (user.role === 'Admin' ? 'Business Admin' : user.role) === role).length }));
  const adminDepartmentBreakdown = [...new Set(admins.map((user: any) => user.department || 'Administration'))].map((department: any) => ({ department, count: admins.filter((user: any) => (user.department || 'Administration') === department).length }));
  const staff = users.filter((u: any) => !['Customer Portal User', 'Owner', 'Business Owner', 'Super Admin'].includes(u.role));
  const activeStaff = staff.filter((u: any) => u.accountStatus === 'Approved' && u.isActive !== false);
  const salesManagers = staff.filter((user: any) => user.role === 'Sales Manager');
  const salesExecutives = staff.filter((user: any) => user.role === 'Sales Executive');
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
  const assignedExecutiveIds = new Set(managerTeams.flatMap((team: any) => team.executives.map((executive: any) => String(executive._id))));
  const unassignedSalesExecutives = salesExecutives.filter((executive: any) => !assignedExecutiveIds.has(String(executive._id)));
  const pendingStaff = staff.filter((u: any) => u.accountStatus === 'Pending');
  const pendingQuotes = quotations.filter((q: any) => ['Pending Approval', 'Pending'].includes(q.status));
  const periodStart = (() => {
    const d = new Date();
    if (dateFilter === 'Today') d.setHours(0, 0, 0, 0);
    else if (dateFilter === 'Last 7 Days') d.setDate(d.getDate() - 7);
    else if (dateFilter === 'Last 30 Days') d.setDate(d.getDate() - 30);
    else if (dateFilter === 'This Month') d.setDate(1);
    else if (dateFilter === 'This Quarter') d.setMonth(Math.floor(d.getMonth() / 3) * 3, 1);
    else if (dateFilter === 'This Year') d.setMonth(0, 1);
    else return new Date(0);
    d.setHours(0, 0, 0, 0);
    return d;
  })();
  const inSelectedPeriod = (value: any) => {
    const date = value ? new Date(value) : null;
    const now = new Date();
    return !!date && !Number.isNaN(date.getTime()) && date >= periodStart && date <= now;
  };
  const periodDeals = deals.filter((d: any) => inSelectedPeriod(d.createdAt));
  const openDeals = deals.filter((d: any) => !['Won', 'Lost'].includes(d.stage));
  const periodLeads = leads.filter((l: any) => inSelectedPeriod(l.createdAt));
  const periodInvoices = invoices.filter((i: any) => inSelectedPeriod(i.invoiceDate || i.createdAt));
  const periodPayments = payments.filter((p: any) => inSelectedPeriod(p.paymentDate || p.createdAt));
  const periodWonDeals = deals.filter((d: any) => d.stage === 'Won' && inSelectedPeriod(d.wonAt || d.updatedAt || d.createdAt));
  const periodWonRevenue = periodWonDeals.reduce((sum: number, d: any) => sum + (Number(d.dealValue ?? d.value) || 0), 0);
  const activePipelineValue = openDeals.reduce((sum: number, d: any) => sum + (Number(d.dealValue ?? d.value) || 0), 0);
  const periodCollected = periodPayments.filter((p: any) => ['Verified', 'Completed', 'Paid'].includes(p.status)).reduce((sum: number, p: any) => sum + (Number(p.amount) || 0), 0);
  const periodInvoiced = periodInvoices.reduce((sum: number, i: any) => sum + (Number(i.totalAmount || i.amount) || 0), 0);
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
  const leadSources = [...new Set(periodLeads.map((lead: any) => lead.source || 'Other'))].map((source: any) => ({ source, count: periodLeads.filter((lead: any) => (lead.source || 'Other') === source).length }));
  const growthMax = Math.max(1, ...trendMonths.flatMap((month) => [month.leads, month.customers, month.deals]));
  const roleCounts = [
    { role: 'Admins', count: activeStaff.filter((u: any) => ['Admin', 'Business Admin'].includes(u.role)).length, color: '#4F46E5' },
    { role: 'Managers', count: activeStaff.filter((u: any) => u.role === 'Sales Manager').length, color: '#0D9488' },
    { role: 'Sales executives', count: activeStaff.filter((u: any) => u.role === 'Sales Executive').length, color: '#7C3AED' },
    { role: 'Other staff', count: activeStaff.filter((u: any) => !['Admin', 'Business Admin', 'Sales Manager', 'Sales Executive'].includes(u.role)).length, color: '#F59E0B' },
  ];
  const roleTotal = roleCounts.reduce((sum, item) => sum + item.count, 0);
  let roleOffset = 0;
  const roleGradient = roleTotal ? `conic-gradient(${roleCounts.filter((item) => item.count).map((item) => {
    const start = roleOffset;
    roleOffset += item.count / roleTotal * 100;
    return `${item.color} ${start}% ${roleOffset}%`;
  }).join(', ')})` : '#E2E8F0';
  const overviewCharts = (
    <section style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(290px, 1fr))', gap: '14px' }}>
      <article className="owner-chart" style={{ color: '#4F46E5', background: 'linear-gradient(145deg, #FFFFFF 0%, #F5F3FF 100%)', border: '1px solid #DDD6FE', borderTop: '4px solid #4F46E5', borderRadius: '16px', padding: '17px', boxShadow: '0 8px 24px rgba(49,46,129,.06)' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'start', gap: '8px' }}><div><h3 style={{ margin: 0, color: '#1E1B4B', fontSize: '14px', fontWeight: 900 }}>Revenue trend</h3><p style={{ margin: '4px 0 0', color: '#64748B', fontSize: '11px' }}>Monthly invoiced and collected · last 6 months</p></div><span style={{ borderRadius: '99px', padding: '4px 8px', background: '#EEF2FF', color: '#4338CA', fontSize: '10px', fontWeight: 800 }}>LIVE DATA</span></div>
        {trendMonths.some((month) => month.invoiced > 0 || month.collected > 0) ? <svg viewBox="0 0 620 220" role="img" aria-label="Six month company revenue trend" style={{ width: '100%', display: 'block', marginTop: '8px' }}>
          {[30, 75, 120, 165].map((y) => <line key={y} x1="38" y1={y} x2="600" y2={y} stroke="#E2E8F0" strokeDasharray="4 5" />)}
          {trendMonths.map((month, index) => <text key={`${month.label}-${index}`} x={44 + index * 108} y="204" fill="#64748B" fontSize="11">{month.label}</text>)}
          {(['invoiced', 'collected'] as const).map((series) => {
            const points = trendMonths.map((month, index) => `${44 + index * 108},${172 - month[series] / trendMax * 130}`).join(' ');
            const color = series === 'invoiced' ? '#4F46E5' : '#059669';
            return <g key={series}><polyline points={points} fill="none" stroke={color} strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />{trendMonths.map((month, index) => <circle key={`${month.label}-${index}`} cx={44 + index * 108} cy={172 - month[series] / trendMax * 130} r="4.5" fill="#FFF" stroke={color} strokeWidth="3"><title>{`${month.label}: ₹${Number(month[series]).toLocaleString('en-IN')}`}</title></circle>)}</g>;
          })}
        </svg> : <div className="owner-empty" style={{ minHeight: '180px', marginTop: '10px' }}><div className="owner-empty-icon" style={{ color: '#4F46E5', background: '#EEF2FF' }}><TrendingUp size={20} /></div><strong style={{ color: '#312E81', fontSize: '12px' }}>Revenue trend is ready</strong><span style={{ maxWidth: '280px', marginTop: '4px', color: '#64748B', fontSize: '11px', lineHeight: 1.5 }}>No invoices or payments recorded in the last six months. Add finance activity to populate this chart.</span><button type="button" onClick={() => navigateOwner('finance', 'financial-overview')}>Open invoices & payments <ChevronRight size={12} style={{ verticalAlign: 'middle' }} /></button></div>}
        <div aria-label="Monthly revenue chart data" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(95px,1fr))', gap: '6px', margin: '9px 0' }}>{trendMonths.map((month, index) => <div key={`${month.label}-data-${index}`} style={{ padding: '7px 8px', borderRadius: '9px', background: '#FFFFFFB8', border: '1px solid #E9E5FF' }}><div style={{ marginBottom: '5px', color: '#475569', fontSize: '9px', fontWeight: 900 }}>{month.label}</div><div style={{ color: '#4F46E5', fontSize: '9px', fontWeight: 800 }}>Invoiced · ₹{Number(month.invoiced).toLocaleString('en-IN')}</div><div style={{ marginTop: '3px', color: '#059669', fontSize: '9px', fontWeight: 800 }}>Collected · ₹{Number(month.collected).toLocaleString('en-IN')}</div></div>)}</div>
        <div style={{ display: 'flex', gap: '14px', flexWrap: 'wrap', fontSize: '10.5px', fontWeight: 800 }}><span style={{ color: '#4F46E5' }}>● Invoiced · ₹{Number(periodInvoiced).toLocaleString('en-IN')} ({dateFilter})</span><span style={{ color: '#059669' }}>● Collected · ₹{Number(periodCollected).toLocaleString('en-IN')} ({dateFilter})</span></div>
      </article>
      <article className="owner-chart" style={{ color: '#2563EB', background: 'linear-gradient(145deg, #FFFFFF 0%, #EFF6FF 100%)', border: '1px solid #BFDBFE', borderTop: '4px solid #2563EB', borderRadius: '16px', padding: '17px', boxShadow: '0 8px 24px rgba(37,99,235,.06)' }}>
        <h3 style={{ margin: 0, color: '#172554', fontSize: '14px', fontWeight: 900 }}>Deals by stage</h3><p style={{ margin: '4px 0 12px', color: '#64748B', fontSize: '11px' }}>{dateFilter} · {periodDeals.length} deals</p>
        {stageCounts.length ? <div style={{ display: 'flex', flexDirection: 'column', gap: '11px', maxHeight: '205px', overflowY: 'auto' }}>{stageCounts.map((item, index) => {
          const colors = ['#2563EB', '#7C3AED', '#D97706', '#059669', '#0D9488', '#E11D48', '#4F46E5', '#64748B'];
          const color = colors[index % colors.length];
          return <div key={item.stage}><div style={{ display: 'flex', justifyContent: 'space-between', gap: '8px', fontSize: '10.5px', color: '#334155', fontWeight: 800, marginBottom: '4px' }}><span>{item.stage} · {item.count} ({Math.round(item.count / Math.max(1, periodDeals.length) * 100)}%)</span><span style={{ color }}>₹{Number(item.value).toLocaleString('en-IN')}</span></div><div style={{ height: '8px', background: '#E2E8F0', borderRadius: '99px', overflow: 'hidden' }}><div title={`${item.stage}: ${item.count} deals, ₹${Number(item.value).toLocaleString('en-IN')}`} style={{ width: `${Math.max(4, item.count / maxStageCount * 100)}%`, height: '100%', background: `linear-gradient(90deg, ${color}, ${color}99)`, borderRadius: '99px', transition: 'width .65s ease' }} /></div></div>;
        })}</div> : <div className="owner-empty" style={{ minHeight: '150px' }}><div className="owner-empty-icon" style={{ color: '#2563EB', background: '#DBEAFE' }}><BarChart3 size={20} /></div><strong style={{ color: '#1E3A8A', fontSize: '12px' }}>Your pipeline starts here</strong><span style={{ maxWidth: '260px', marginTop: '4px', color: '#64748B', fontSize: '11px', lineHeight: 1.5 }}>Deal stage distribution will appear as your team adds opportunities.</span><button type="button" onClick={() => navigateOwner('sales', 'sales-overview')}>View sales & pipeline <ChevronRight size={12} style={{ verticalAlign: 'middle' }} /></button></div>}
        <div style={{ marginTop: '12px', padding: '10px 12px', borderRadius: '10px', background: '#DBEAFE', color: '#1D4ED8', fontSize: '11px', fontWeight: 800 }}>Current active pipeline · ₹{Number(activePipelineValue).toLocaleString('en-IN')}</div>
      </article>
      <article className="owner-chart" style={{ color: '#059669', background: 'linear-gradient(145deg, #FFFFFF 0%, #ECFDF5 100%)', border: '1px solid #A7F3D0', borderTop: '4px solid #059669', borderRadius: '16px', padding: '17px', boxShadow: '0 8px 24px rgba(5,150,105,.06)' }}>
        <h3 style={{ margin: 0, color: '#064E3B', fontSize: '14px', fontWeight: 900 }}>Workforce mix</h3><p style={{ margin: '4px 0 0', color: '#64748B', fontSize: '11px' }}>Company staff by role · {roleTotal} staff</p>
        <div style={{ display: 'flex', justifyContent: 'center', padding: '12px 0 8px' }}><div role="img" aria-label={`${roleTotal} company staff split by role`} style={{ width: '142px', height: '142px', borderRadius: '50%', background: roleGradient, display: 'grid', placeItems: 'center', boxShadow: '0 8px 18px rgba(15,23,42,.12)' }}><div style={{ width: '91px', height: '91px', borderRadius: '50%', background: '#FFF', display: 'grid', placeContent: 'center', textAlign: 'center' }}><strong style={{ color: '#1E1B4B', fontSize: '24px' }}>{roleTotal}</strong><span style={{ fontSize: '9px', color: '#64748B', fontWeight: 900 }}>STAFF</span></div></div></div>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>{roleCounts.map((item) => <div key={item.role} style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '10.5px', color: '#334155', fontWeight: 800 }}><span style={{ width: '9px', height: '9px', flexShrink: 0, borderRadius: '50%', background: item.color }} />{item.role}: {item.count}</div>)}</div>
        <div style={{ display: 'flex', gap: '7px', flexWrap: 'wrap', marginTop: '12px' }}>{[{ label: 'Active', value: activeStaff.length, bg: '#DCFCE7', color: '#166534' }, { label: 'Pending', value: pendingStaff.length, bg: '#FEF3C7', color: '#92400E' }, { label: 'Inactive', value: staff.filter((user: any) => user.isActive === false || user.accountStatus === 'Rejected').length, bg: '#FFE4E6', color: '#BE123C' }].map((item) => <span key={item.label} style={{ padding: '5px 8px', borderRadius: '99px', background: item.bg, color: item.color, fontSize: '9px', fontWeight: 900 }}>{item.label}: {item.value}</span>)}</div>
      </article>
    </section>
  );
  const ownerViews: Record<string, { title: string; rows: any[] }> = {
    'business-alerts': { title: 'Business Alerts', rows: [
      ...pendingStaff.map((u: any) => ({ Type: 'Staff access request', Item: u.name, Detail: `${u.role} · ${u.email}`, Status: u.accountStatus, Date: u.createdAt })),
      ...tickets.filter((t: any) => ['Critical', 'High'].includes(t.priority) && !['Resolved', 'Closed'].includes(t.status)).map((t: any) => ({ Type: `${t.priority} support ticket`, Item: t.title, Detail: t.ticketId, Status: t.status, Date: t.createdAt })),
      ...invoices.filter((i: any) => i.status === 'Overdue').map((i: any) => ({ Type: 'Overdue invoice', Item: i.invoiceNumber, Detail: `₹${Number(i.balanceDue || 0).toLocaleString('en-IN')} due`, Status: i.status, Date: i.dueDate })),
    ] },
    'roles-authority': { title: 'Roles & Authority', rows: staff.map((u: any) => ({ Name: u.name, 'Employee ID': u.employeeId || '—', Role: u.role, Department: u.department || '—', Permissions: (u.permissions || []).join(', ') || 'Role defaults', Status: u.accountStatus || 'Approved' })) },
    'branches-depts': { title: 'Branches, Departments & Teams', rows: [
      ...(config.branches || []).map((b: any) => ({ Type: 'Branch', Name: b.name, Detail: b.city || '—', Owner: (!b.managerName || b.managerName === 'Vikram Mehta') ? (owner?.name || 'Company Owner') : b.managerName, Status: b.status || 'Active' })),
      ...(config.departments || []).map((d: any) => ({ Type: 'Department', Name: d.name, Detail: `Code: ${d.code || '—'}`, Owner: (!d.headName || d.headName === 'Vikram Mehta') ? (owner?.name || 'Company Owner') : d.headName, Status: d.status || 'Active' })),
      ...(config.teams || []).map((t: any) => ({ Type: 'Team', Name: t.name, Detail: `${t.department || '—'} · Capacity ${t.capacity ?? '—'}`, Owner: (!t.managerName || t.managerName === 'Vikram Mehta') ? (owner?.name || 'Company Owner') : t.managerName, Status: t.status || 'Active' })),
      ...(!(config.departments || []).length ? [...new Set(staff.map((u: any) => u.department).filter(Boolean))].map((name: any) => ({ Type: 'Department', Name: name, Detail: `${staff.filter((u: any) => u.department === name).length} staff member(s)`, Owner: '—', Status: 'Assigned staff data' })) : []),
    ] },
    'employee-oversight': { title: 'Employee Oversight', rows: staff.map((u: any) => ({ _id: u._id, Name: u.name, 'Employee ID': u.employeeId || '—', Email: u.email, Mobile: u.mobile || '—', Role: u.role, Department: u.department || '—', Designation: u.designation || '—', 'Reporting manager': u.reportingManagerName || '—', 'Monthly target': Number(u.monthlySalesTarget || 0), Availability: u.availabilityStatus || 'Offline', Permissions: (u.permissions || []).join(', ') || 'Role defaults', Status: u.isActive === false ? 'Suspended' : u.accountStatus || 'Approved', 'Joined On': u.joiningDate || u.createdAt, 'Last login': u.lastLogin || 'Never' })) },
    'sales-overview': { title: 'Sales & Pipeline', rows: [
      ...leads.map((l: any) => ({ _id: l._id, recordType: 'lead', sourceRecord: l, Type: 'Lead', Name: l.customerName || l.companyName || 'Lead', Company: l.companyName || '—', Contact: l.email || l.phone || '—', Product: l.productInterestedIn || '—', Stage: l.lifecycleStage || 'New', Priority: l.priority || 'Medium', Value: l.estimatedBudget || 0, Owner: l.assignedToName || 'Unassigned', Date: l.createdAt })),
      ...deals.map((d: any) => ({ _id: d._id, recordType: 'deal', sourceRecord: d, Type: 'Deal', Name: d.dealName || d.customerName || 'Deal', Company: d.companyName || d.customerName || '—', Contact: d.productService || '—', Product: d.productService || '—', Stage: d.stage || 'New Opportunity', Priority: '—', Value: d.dealValue || 0, Owner: d.ownerName || '—', Date: d.createdAt })),
    ] },
    'sales-followups': { title: 'Overdue Follow-ups & Team Tasks', rows: [
      ...leads.filter((l: any) => l.nextFollowUpAt && new Date(l.nextFollowUpAt) < new Date() && !['Won', 'Lost'].includes(l.lifecycleStage)).map((l: any) => ({ Type: 'Lead follow-up', Reference: l.leadId || '—', Item: l.customerName || l.companyName || 'Lead', 'Assigned To': l.assignedToName || 'Unassigned', Priority: l.priority || 'Medium', 'Due Date': l.nextFollowUpAt, Status: l.lifecycleStage || 'Open' })),
      ...overdueTasks.map((task: any) => ({ Type: task.taskType || 'Team task', Reference: task.taskId || '—', Item: task.title, 'Assigned To': staff.find((user: any) => String(user._id) === String(task.assignedTo))?.name || 'Unassigned', Priority: task.priority || 'Medium', 'Due Date': task.dueDate, Status: task.status })),
    ] },
    'customer-overview': { title: 'Customers', rows: customers.map((c: any) => ({ Name: c.name || c.companyName || '—', Email: c.email || '—', Phone: c.mobile || c.phone || '—', Status: c.status || c.accountStatus || 'Active', Industry: c.industry || '—', 'Created On': c.createdAt })) },
    'support-reputation': { title: 'Support & Customer Feedback', rows: tickets.map((t: any) => ({ Ticket: t.ticketId, Subject: t.title, Category: t.category, Priority: t.priority, Status: t.status, Rating: t.customerRating || '—', 'Created On': t.createdAt })) },
    'financial-overview': { title: 'Invoices & Payments', rows: [
      ...invoices.map((i: any) => ({ Type: 'Invoice', Reference: i.invoiceNumber, Amount: i.totalAmount, Balance: i.balanceDue, Status: i.status, Date: i.invoiceDate })),
      ...payments.map((p: any) => ({ Type: 'Payment', Reference: p.receiptNumber, Amount: p.amount, Balance: '—', Status: p.status, Date: p.paymentDate })),
    ] },
    'targets-okrs': { title: 'Team Targets & Performance', rows: staff.map((u: any) => ({ Name: u.name, Role: u.role, Department: u.department || '—', 'Monthly Sales Target': u.monthlySalesTarget ?? 'Not set', Status: u.accountStatus || 'Approved' })) },
    'approval-center': { title: 'Pending Reviews', rows: [
      ...pendingQuotes.map((q: any) => ({ _id: q._id, Type: 'Quotation', Reference: q.quotationNumber, Title: q.title || q.customerName || 'Quotation review', Amount: q.totalAmount, Status: q.status, Date: q.createdAt })),
      ...pendingStaff.map((u: any) => ({ _id: u._id, Type: 'Staff account', Reference: u.employeeId || '—', Title: u.name, Role: u.role, Email: u.email, Department: u.department, Amount: '—', Status: u.accountStatus, Date: u.createdAt })),
    ] },
    'subscription-billing': { title: 'Subscription & Company Plan', rows: [{ Company: tenant.name, 'Company ID': tenant.slug || tenant._id, Plan: tenant.plan || '—', Status: tenant.status || tenant.accountStatus || 'Active', 'Created On': tenant.createdAt, 'Official Email': tenant.officialEmail || '—' }] },
    'security-audit': { title: 'Company Security & Audit Activity', rows: (config.auditLogs || []).map((a: any) => ({ Actor: a.actorName || '—', Action: a.action || '—', Target: a.target || '—', Details: a.details || '—', Date: a.createdAt })) },
    'ai-insights': { title: 'Business Insights', rows: [
      { Insight: 'Sales pipeline', Finding: `${deals.length} deals worth ₹${Number(kpis.pipelineValue || 0).toLocaleString('en-IN')}`, 'Suggested action': deals.length ? 'Review deal stages and follow-up dates' : 'Add and assign leads to start building the pipeline' },
      { Insight: 'Team access', Finding: `${pendingStaff.length} pending staff account(s)`, 'Suggested action': pendingStaff.length ? 'Review pending access requests' : 'Staff access is up to date' },
      { Insight: 'Customer support', Finding: `${kpis.openTickets || 0} open ticket(s)`, 'Suggested action': kpis.openTickets ? 'Review open tickets and high-priority cases' : 'No open support backlog' },
      { Insight: 'Collections', Finding: `₹${Number(kpis.collectedAmount || 0).toLocaleString('en-IN')} collected of ₹${Number(kpis.invoicedAmount || 0).toLocaleString('en-IN')} invoiced`, 'Suggested action': 'Review outstanding invoice balances' },
    ] },
    'owner-settings': { title: 'Owner Profile & Settings', rows: [{ Owner: owner.name, Email: owner.email, Company: tenant.name, 'Company ID': tenant.slug || tenant._id, Role: owner.role || 'Business Owner' }] },
  };
  const currentOwnerView = ownerViews[activeItem];
  const ownerColumns = Object.keys(currentOwnerView?.rows[0] || (activeItem === 'sales-overview' ? { Type: '', Name: '', Company: '', Contact: '', Product: '', Stage: '', Priority: '', Value: '', Owner: '', Date: '' } : { Info: 'No records' })).filter((key) => !key.startsWith('_') && !['recordType', 'sourceRecord'].includes(key));
  const visibleOwnerRows = (currentOwnerView?.rows || []).filter((row: any) => !recordSearch || Object.values(row).some((value: any) => String(value ?? '').toLowerCase().includes(recordSearch.toLowerCase())));
  const alerts: any[] = [
    ...pendingStaff.map((user: any) => ({ id: `staff-${user._id}`, category: 'People', severity: 'High', title: 'Staff access needs review', description: `${user.name} · ${user.role} · ${user.email}`, date: user.createdAt, target: 'employee-oversight', action: 'Review staff' })),
    ...pendingQuotes.map((quote: any) => ({ id: `quote-${quote._id}`, category: 'Finance', severity: 'High', title: 'Quotation awaiting approval', description: `${quote.quotationNumber || quote.title || 'Quotation'} · ₹${Number(quote.totalAmount || 0).toLocaleString('en-IN')}`, date: quote.createdAt, target: 'approval-center', action: 'Review approval' })),
    ...invoices.filter((invoice: any) => Number(invoice.balanceDue || 0) > 0 && !['Cancelled', 'Credited', 'Paid'].includes(invoice.status) && (invoice.status === 'Overdue' || (invoice.dueDate && new Date(invoice.dueDate) < new Date()))).map((invoice: any) => ({ id: `invoice-${invoice._id}`, category: 'Finance', severity: 'High', title: 'Invoice payment is overdue', description: `${invoice.invoiceNumber} · ₹${Number(invoice.balanceDue || 0).toLocaleString('en-IN')} outstanding`, date: invoice.dueDate, target: 'financial-overview', action: 'View invoice' })),
    ...leads.filter((lead: any) => !lead.assignedTo && !['Won', 'Lost'].includes(lead.lifecycleStage)).map((lead: any) => ({ id: `lead-unassigned-${lead._id}`, category: 'Sales', severity: lead.priority === 'Urgent' || lead.priority === 'High' ? 'High' : 'Medium', title: 'Lead is not assigned', description: `${lead.customerName || lead.companyName || lead.leadId} · ${lead.priority || 'Normal'} priority`, date: lead.createdAt, target: 'sales-overview', action: 'View sales' })),
    ...leads.filter((lead: any) => lead.nextFollowUpAt && new Date(lead.nextFollowUpAt) < new Date() && !['Won', 'Lost'].includes(lead.lifecycleStage)).map((lead: any) => ({ id: `lead-followup-${lead._id}`, category: 'Sales', severity: 'High', title: 'Lead follow-up is overdue', description: `${lead.customerName || lead.companyName || lead.leadId} · due ${new Date(lead.nextFollowUpAt).toLocaleDateString('en-IN')}`, date: lead.nextFollowUpAt, target: 'sales-followups', action: 'Review follow-up' })),
    ...overdueTasks.map((task: any) => {
      const assignedUser = staff.find((user: any) => String(user._id) === String(task.assignedTo));
      const customer = customers.find((item: any) => String(item._id) === String(task.customer));
      return { id: `task-${task._id}`, category: 'Sales', severity: ['Urgent', 'High'].includes(task.priority) ? 'High' : 'Medium', title: 'Team task is overdue', description: `${task.title} · ${assignedUser?.name || 'Unassigned'}${customer?.name ? ` · ${customer.name}` : ''}`, date: task.dueDate, target: 'sales-followups', action: 'Review task' };
    }),
    ...tickets.filter((ticket: any) => ['Critical', 'High'].includes(ticket.priority) && !['Resolved', 'Closed'].includes(ticket.status)).map((ticket: any) => ({ id: `ticket-${ticket._id}`, category: 'Support', severity: ticket.priority === 'Critical' ? 'Critical' : 'High', title: `${ticket.priority} support ticket is open`, description: `${ticket.ticketId} · ${ticket.title} · ${ticket.status}`, date: ticket.createdAt, target: 'support-reputation', action: 'View ticket' })),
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
        <div style={{ display: 'flex', alignItems: 'center', gap: '13px' }}><div style={{ width: '44px', height: '44px', borderRadius: '13px', background: 'rgba(255,255,255,.14)', display: 'grid', placeItems: 'center', color: '#FDE68A' }}><Bell size={22} /></div><div><div style={{ color: '#C7D2FE', fontSize: '10px', fontWeight: 900, letterSpacing: '.12em' }}>COMPANY OPERATIONS</div><h2 style={{ margin: '3px 0 0', fontSize: '20px', fontWeight: 900 }}>Business Alert Center</h2><div style={{ marginTop: '4px', color: '#E0E7FF', fontSize: '11px' }}>{tenant.name || 'Your company'} · alerts from your company data only</div></div></div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '9px', flexWrap: 'wrap' }}><span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', padding: '7px 10px', border: '1px solid rgba(255,255,255,.2)', borderRadius: '99px', background: 'rgba(255,255,255,.1)', fontSize: '10.5px', fontWeight: 800 }}><span style={{ width: '7px', height: '7px', background: '#6EE7B7', borderRadius: '50%' }} />Database synced {lastSyncedAt ? lastSyncedAt.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }) : 'now'}</span><span style={{ padding: '8px 12px', borderRadius: '10px', background: alerts.length ? '#FDE68A' : '#A7F3D0', color: alerts.length ? '#92400E' : '#065F46', fontSize: '12px', fontWeight: 900 }}>{alerts.length ? `${alerts.length} needs attention` : 'All clear'}</span></div>
      </section>

      <section style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(155px, 1fr))', gap: '11px' }}>
        {[
          { label: 'Critical', count: alerts.filter((a) => a.severity === 'Critical').length, color: '#BE123C', bg: '#FFF1F2', icon: <AlertTriangle size={17} /> },
          { label: 'High priority', count: alerts.filter((a) => a.severity === 'High').length, color: '#C2410C', bg: '#FFF7ED', icon: <FileWarning size={17} /> },
          { label: 'Sales follow-ups', count: alerts.filter((a) => a.category === 'Sales').length, color: '#1D4ED8', bg: '#EFF6FF', icon: <TrendingUp size={17} /> },
          { label: 'Finance', count: alerts.filter((a) => a.category === 'Finance').length, color: '#6D28D9', bg: '#F5F3FF', icon: <Download size={17} /> },
          { label: 'People & support', count: alerts.filter((a) => ['People', 'Support'].includes(a.category)).length, color: '#0F766E', bg: '#F0FDFA', icon: <Users size={17} /> },
        ].map((item, index) => <article key={item.label} className="owner-alert-enter" style={{ animationDelay: `${index * 45}ms`, padding: '13px 14px', background: item.bg, border: `1px solid ${item.color}22`, borderLeft: `4px solid ${item.color}`, borderRadius: '13px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', boxShadow: '0 5px 15px rgba(15,23,42,.035)' }}><div><div style={{ color: '#64748B', fontSize: '10px', fontWeight: 900, textTransform: 'uppercase' }}>{item.label}</div><div style={{ marginTop: '4px', color: item.color, fontSize: '24px', lineHeight: 1, fontWeight: 900 }}>{item.count}</div></div><div style={{ color: item.color, opacity: .9 }}>{item.icon}</div></article>)}
      </section>

      <section style={{ background: '#FFF', border: '1px solid #E2E8F0', borderRadius: '16px', padding: '17px', boxShadow: '0 8px 24px rgba(30,41,59,.045)' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}><div><h3 style={{ margin: 0, color: '#1E1B4B', fontSize: '15px', fontWeight: 900 }}>Priority queue <span style={{ color: '#64748B', fontSize: '12px' }}>({filteredAlerts.length})</span></h3><p style={{ margin: '4px 0 0', color: '#64748B', fontSize: '11px' }}>Review important company items, sorted by urgency.</p></div><div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}><div style={{ display: 'flex', alignItems: 'center', gap: '7px', padding: '8px 10px', border: '1px solid #CBD5E1', borderRadius: '9px', background: '#F8FAFC' }}><Search size={14} color="#64748B" /><input aria-label="Search business alerts" value={recordSearch} onChange={(e) => setRecordSearch(e.target.value)} placeholder="Search alerts..." style={{ width: '150px', border: 0, outline: 0, background: 'transparent', fontSize: '12px' }} /></div><button type="button" onClick={() => exportCsv(filteredAlerts.map(({ id: _id, ...row }) => row), 'company-business-alerts.csv')} style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', padding: '8px 10px', borderRadius: '9px', border: '1px solid #C7D2FE', background: '#EEF2FF', color: '#3730A3', fontWeight: 800, fontSize: '11px', cursor: 'pointer' }}><Download size={13} />Export</button></div></div>
        <div style={{ display: 'flex', gap: '7px', flexWrap: 'wrap', margin: '14px 0' }}>{['All alerts', 'Urgent', 'Finance', 'Sales', 'People', 'Support'].map((filter) => <button key={filter} type="button" onClick={() => setAlertFilter(filter)} style={{ padding: '6px 10px', borderRadius: '99px', border: `1px solid ${alertFilter === filter ? '#4338CA' : '#E2E8F0'}`, background: alertFilter === filter ? '#4338CA' : '#FFF', color: alertFilter === filter ? '#FFF' : '#475569', fontSize: '10.5px', fontWeight: 800, cursor: 'pointer' }}>{filter}{filter === 'All alerts' ? ` · ${alerts.length}` : ` · ${filter === 'Urgent' ? alerts.filter((a) => a.severity === 'Critical').length : alerts.filter((a) => a.category === filter).length}`}</button>)}</div>
        {filteredAlerts.length ? <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '10px' }}>{filteredAlerts.map((alert, index) => {
          const tones: Record<string, { color: string; bg: string; border: string }> = { Critical: { color: '#BE123C', bg: '#FFF1F2', border: '#FDA4AF' }, High: { color: '#C2410C', bg: '#FFF7ED', border: '#FDBA74' }, Medium: { color: '#1D4ED8', bg: '#EFF6FF', border: '#93C5FD' }, Low: { color: '#475569', bg: '#F8FAFC', border: '#CBD5E1' } };
          const tone = tones[alert.severity] || tones.Medium;
          const targetGroup = OWNER_NAV.find((group) => group.items.some((item) => item.id === alert.target));
          return <article key={alert.id} className="owner-alert-enter" style={{ animationDelay: `${Math.min(index, 6) * 35}ms`, background: 'linear-gradient(145deg, #FFFFFF 0%, #FBFCFF 100%)', border: `1px solid ${tone.border}`, borderLeft: `4px solid ${tone.color}`, borderRadius: '12px', padding: '13px 14px', boxShadow: '0 5px 15px rgba(15,23,42,.04)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}><span style={{ padding: '4px 8px', borderRadius: '99px', background: tone.bg, color: tone.color, fontSize: '9.5px', fontWeight: 900, textTransform: 'uppercase' }}>{alert.severity}</span><span style={{ color: '#64748B', fontSize: '10px', fontWeight: 800 }}>{alert.category}</span></div>
            <h4 style={{ margin: '10px 0 4px', color: '#1E293B', fontSize: '13px', fontWeight: 900 }}>{alert.title}</h4><p style={{ minHeight: '32px', margin: 0, color: '#64748B', fontSize: '11px', lineHeight: 1.5, overflowWrap: 'anywhere' }}>{alert.description}</p>
            <div style={{ marginTop: '10px', paddingTop: '9px', borderTop: '1px solid #F1F5F9', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}><span style={{ display: 'flex', alignItems: 'center', gap: '5px', color: '#64748B', fontSize: '10px' }}><Clock3 size={12} />{alert.date ? new Date(alert.date).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : 'Date unavailable'}</span>{targetGroup && <button type="button" onClick={() => { setActiveGroup(targetGroup.id); setActiveItem(alert.target); setRecordSearch(''); }} style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', padding: '6px 9px', border: 0, borderRadius: '8px', background: '#EEF2FF', color: '#3730A3', fontWeight: 800, fontSize: '10px', cursor: 'pointer' }}>{alert.action}<ChevronRight size={12} /></button>}</div>
          </article>;
        })}</div> : <div style={{ marginTop: '8px', padding: '28px 16px', borderRadius: '13px', border: '1px dashed #CBD5E1', background: alerts.length ? '#F8FAFC' : 'linear-gradient(120deg, #F0FDF4, #EFF6FF)', textAlign: 'center' }}><div style={{ width: '46px', height: '46px', margin: '0 auto 10px', display: 'grid', placeItems: 'center', borderRadius: '50%', background: alerts.length ? '#E2E8F0' : '#DCFCE7', color: alerts.length ? '#64748B' : '#059669' }}>{alerts.length ? <Search size={22} /> : <CheckCircle2 size={23} />}</div><h4 style={{ margin: 0, color: '#1E293B', fontSize: '14px', fontWeight: 900 }}>{alerts.length ? 'No matching alerts' : 'Your company is all caught up'}</h4><p style={{ maxWidth: '470px', margin: '6px auto 0', color: '#64748B', fontSize: '11px', lineHeight: 1.6 }}>{alerts.length ? 'Try another category or clear the search to see more.' : 'We checked pending staff access, approvals, unassigned leads, overdue invoices and follow-ups, and urgent support tickets. New items will appear here after Sync.'}</p>{alerts.length > 0 && <button type="button" onClick={() => { setAlertFilter('All alerts'); setRecordSearch(''); }} style={{ marginTop: '12px', padding: '7px 11px', border: '1px solid #C7D2FE', borderRadius: '8px', background: '#FFF', color: '#3730A3', fontWeight: 800, fontSize: '11px', cursor: 'pointer' }}>Clear filters</button>}</div>}
        <div style={{ marginTop: '11px', color: '#64748B', fontSize: '10px' }}>Alert data is restricted to {tenant.name || 'this company'} and refreshed from the database when you Sync.</div>
      </section>
    </div>
  );
  const activeGroupObj = OWNER_NAV.find((g) => g.id === activeGroup);
  const activeItemObj = activeGroupObj?.items.find((i) => i.id === activeItem);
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
        .owner-refresh-progress::after { content: ''; position: absolute; inset: 0 auto 0 0; width: 38%; border-radius: inherit; background: linear-gradient(90deg,#4F46E5,#06B6D4,#F59E0B); animation: ownerSyncProgress 1.25s ease-in-out infinite; }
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
        .owner-dashboard .owner-report-hero { position: relative; isolation: isolate; overflow: hidden; }
        .owner-dashboard .owner-report-hero::after { content: ''; position: absolute; z-index: -1; width: 310px; height: 310px; border-radius: 50%; right: 9%; top: -220px; border: 1px solid rgba(255,255,255,.2); box-shadow: 0 0 0 25px rgba(255,255,255,.035), 0 0 0 55px rgba(255,255,255,.025); }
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
        .owner-admin-console .owner-admin-eyebrow { font-size: 11px !important; letter-spacing: .08em !important; }
        .owner-admin-console .owner-admin-subtitle { font-size: 13px !important; line-height: 1.5; }
        .owner-admin-donut { animation: ownerDonutReveal .65s cubic-bezier(.2,.75,.25,1) both; }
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
        .employee-status-pill.is-approved { color: #047857; background: #D1FAE5; } .employee-status-pill.is-paused { color: #BE123C; background: #FFE4E6; } .employee-status-pill.is-pending { color: #B45309; background: #FEF3C7; }
        .employee-action-button { padding: 6px 8px; border: 1px solid; border-radius: 7px; font-size: 10px; font-weight: 900; cursor: pointer; }
        .employee-action-button.view { color: #3730A3; border-color: #C7D2FE; background: #EEF2FF; } .employee-action-button.edit { color: #075985; border-color: #BAE6FD; background: #F0F9FF; } .employee-action-button.delete { color: #BE123C; border-color: #FDA4AF; background: #FFF1F2; } .employee-action-button.access { color: #92400E; border-color: #FDE68A; background: #FFFBEB; }
        .employee-empty-cell { padding: 30px !important; color: #64748B !important; text-align: center; }
        .owner-sales-table-wrap { width: 100%; max-width: 100%; min-width: 0; overflow: hidden; border: 1px solid #DCE4F3; border-radius: 14px; background: #FFF; box-shadow: 0 8px 22px rgba(30,41,59,.055); }
        .owner-sales-table { width: 100%; max-width: 100%; table-layout: fixed; border-collapse: collapse; font-size: 13px; }
        .owner-sales-table th { padding: 13px 12px; color: #3730A3; background: linear-gradient(90deg,#EDE9FE,#EFF6FF); font-size: 10px; font-weight: 900; text-align: left; text-transform: uppercase; letter-spacing: .045em; }
        .owner-sales-table th:nth-child(1) { width: 18%; } .owner-sales-table th:nth-child(2) { width: 17%; } .owner-sales-table th:nth-child(3) { width: 15%; } .owner-sales-table th:nth-child(4) { width: 14%; } .owner-sales-table th:nth-child(5) { width: 17%; } .owner-sales-table th:nth-child(6) { width: 19%; }
        .owner-sales-table td { padding: 13px 12px; color: #26324B; vertical-align: top; overflow-wrap: anywhere; border-top: 1px solid #E7EAF3; line-height: 1.45; }
        .owner-sales-table tbody tr:nth-child(even) { background: #F8FAFF; } .owner-sales-table tbody tr:hover { background: #F1F3FF; }
        .owner-sales-table td strong { display: block; color: #1E1B4B; font-size: 13px; font-weight: 850; overflow-wrap: anywhere; }
        .owner-sales-table td small { display: block; margin-top: 4px; color: #64748B; font-size: 11px; font-weight: 600; overflow-wrap: anywhere; }
        .owner-sales-kind { display: inline-flex; margin-bottom: 6px; padding: 4px 8px; border-radius: 99px; font-size: 10px; font-weight: 900; text-transform: uppercase; } .owner-sales-kind.lead { color: #B45309; background: #FEF3C7; } .owner-sales-kind.deal { color: #1D4ED8; background: #DBEAFE; }
        .owner-sales-stage { display: inline-flex; padding: 5px 8px; border: 1px solid #C7D2FE; border-radius: 99px; color: #3730A3; background: #EEF2FF; font-size: 11px; font-weight: 850; }
        .owner-sales-table .owner-sales-value { color: #047857; font-size: 14px; } .owner-sales-actions { display: flex; flex-wrap: wrap; gap: 5px; }
        @media (max-width: 1100px) {
          .owner-sales-table-wrap { border: 0; background: transparent; box-shadow: none; }
          .owner-sales-table, .owner-sales-table tbody { display: block; width: 100%; }
          .owner-sales-table thead { display: none; }
          .owner-sales-table tbody tr { display: grid; grid-template-columns: repeat(2,minmax(0,1fr)); margin-bottom: 12px; overflow: hidden; border: 1px solid #DCE4F3; border-radius: 14px; background: #FFF !important; box-shadow: 0 7px 19px rgba(30,41,59,.06); }
          .owner-sales-table tbody td { display: block; min-width: 0; padding: 12px !important; border-top: 0; border-bottom: 1px solid #EEF2F7; }
          .owner-sales-table tbody td::before { content: attr(data-label); display: block; margin-bottom: 6px; color: #64748B; font-size: 9px; font-weight: 900; text-transform: uppercase; letter-spacing: .04em; }
          .owner-sales-table tbody td:last-child { grid-column: 1 / -1; border-bottom: 0; background: #F8FAFF; }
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
        @media (max-width: 1100px) { .owner-company-profile-layout { grid-template-columns: minmax(0,1fr); } .owner-company-profile-layout > aside { position: static !important; grid-row: 1; } }
        @media (prefers-reduced-motion: reduce) { .owner-dashboard *, .owner-dashboard *::before, .owner-dashboard *::after { animation-duration: .01ms !important; animation-iteration-count: 1 !important; scroll-behavior: auto !important; transition-duration: .01ms !important; } }
        @media (max-width: 760px) {
          .owner-dashboard { height: auto !important; min-height: 100vh; overflow: visible !important; flex-direction: column; }
          .owner-sidebar { position: sticky; top: 0; z-index: 20; width: 100% !important; height: auto !important; max-height: 34vh; border-right: 0 !important; border-bottom: 1px solid #C7D2FE; box-shadow: 0 6px 16px rgba(30,41,59,.08); }
          .owner-sidebar nav { min-height: 56px; }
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
      <aside className="owner-sidebar" style={{ width: '272px', flexShrink: 0, background: 'linear-gradient(180deg, #FFFFFF 0%, #EEF2FF 100%)', borderRight: '1px solid #C7D2FE', display: 'flex', flexDirection: 'column', height: '100vh' }}>
        <div style={{ padding: '18px 16px', borderBottom: '1px solid #E2E8F0', display: 'flex', alignItems: 'center', gap: '10px' }}>
          <div style={{ width: '38px', height: '38px', borderRadius: '11px', background: 'linear-gradient(135deg, #312E81 0%, #4F46E5 100%)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <Crown size={20} color="#FDE68A" />
          </div>
          <div>
            <div style={{ fontWeight: 900, fontSize: '14.5px', color: '#1E1B4B' }}>Business Owner</div>
            <div style={{ fontSize: '11px', fontWeight: 700, color: '#4F46E5' }}>{tenant.name || 'Company Suite'}</div>
          </div>
        </div>

        <div style={{ padding: '10px 12px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', background: '#FFFFFF', border: '1px solid #CBD5E1', borderRadius: '10px', padding: '7px 10px' }}>
            <Search size={14} color="#64748B" />
            <input value={sidebarSearch} onChange={(e) => setSidebarSearch(e.target.value)} placeholder="Search owner modules..." style={{ background: 'transparent', border: 'none', outline: 'none', fontSize: '12px', width: '100%' }} />
          </div>
        </div>

        <nav style={{ flex: 1, overflowY: 'auto', padding: '4px 10px 16px' }}>
          {filteredNav.map((g) => {
            const isOpen = !!expanded[g.id] || sidebarSearch.trim().length > 0;
            return (
              <div key={g.id} style={{ marginBottom: '4px' }}>
                <button
                  type="button"
                  onClick={() => setExpanded((p) => ({ ...p, [g.id]: !p[g.id] }))}
                  style={{ width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '8px 10px', borderRadius: '9px', border: 'none', background: activeGroup === g.id ? '#E0E7FF' : 'transparent', color: activeGroup === g.id ? '#3730A3' : '#334155', fontWeight: 800, fontSize: '12.5px', cursor: 'pointer', textAlign: 'left' }}
                >
                  <span style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>{g.icon}{g.label}</span>
                  {isOpen ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
                </button>
                {isOpen && (
                  <div style={{ paddingLeft: '22px', marginTop: '3px', display: 'flex', flexDirection: 'column', gap: '2px' }}>
                    {g.items.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => { setActiveGroup(g.id); setActiveItem(item.id); }}
                        style={{ textAlign: 'left', padding: '6px 10px', borderRadius: '8px', border: 'none', background: activeItem === item.id ? 'linear-gradient(135deg, #312E81 0%, #4F46E5 100%)' : 'transparent', color: activeItem === item.id ? '#FFFFFF' : '#475569', fontWeight: activeItem === item.id ? 700 : 600, fontSize: '12px', cursor: 'pointer' }}
                      >
                        {item.label}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </nav>

        <div style={{ padding: '12px', borderTop: '1px solid #E2E8F0' }}>
          <button type="button" onClick={onLogout} style={{ width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px', padding: '9px', borderRadius: '9px', border: '1px solid #FECDD3', background: '#FFF1F2', color: '#BE123C', fontWeight: 800, fontSize: '12.5px', cursor: 'pointer' }}>
            <LogOut size={15} /> Sign Out
          </button>
        </div>
      </aside>

      <div ref={ownerMainRef} className="owner-main" style={{ flex: 1, display: 'flex', flexDirection: 'column', minWidth: 0, height: '100vh', overflowY: 'auto' }}>
        <header className="owner-topbar" style={{ background: 'linear-gradient(135deg, #1E1B4B 0%, #312E81 55%, #4F46E5 100%)', borderBottom: '2px solid #D4AF37', padding: '14px 24px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', position: 'sticky', top: 0, zIndex: 20 }}>
          <div>
            <div style={{ fontSize: '11px', fontWeight: 800, color: '#C7D2FE', textTransform: 'uppercase' }}>{activeGroupObj?.label}</div>
            <h1 style={{ margin: 0, fontSize: '20px', fontWeight: 900, color: '#FFFFFF' }}>{activeItemObj?.label || 'Company Overview'}</h1>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <button type="button" disabled={loading} onClick={() => void fetchDashboard()} aria-live="polite" style={{ display: 'flex', alignItems: 'center', gap: '6px', background: 'rgba(255,255,255,0.14)', color: '#FFF', border: '1px solid rgba(255,255,255,0.28)', padding: '8px 12px', borderRadius: '9px', fontWeight: 700, fontSize: '12px', cursor: loading ? 'wait' : 'pointer', opacity: loading ? .82 : 1 }}>
              <RefreshCw className={loading ? 'owner-sync-spin' : undefined} size={14} /> {loading ? 'Syncing…' : 'Sync'}
            </button>
            <button type="button" onClick={() => setShowAddAdmin(true)} style={{ display: 'flex', alignItems: 'center', gap: '6px', background: 'linear-gradient(135deg, #F59E0B 0%, #D97706 100%)', color: '#FFF', border: 'none', padding: '8px 14px', borderRadius: '9px', fontWeight: 800, fontSize: '12.5px', cursor: 'pointer' }}>
              <Plus size={14} /> Create Team
            </button>
            <div style={{ padding: '6px 12px', borderRadius: '10px', background: 'rgba(255,255,255,0.16)', border: '1px solid rgba(253, 230, 138, 0.45)', fontSize: '12px', fontWeight: 800, color: '#FDE68A' }}>
              {owner.name || 'Owner'}{tenant.name ? ` • ${tenant.name}` : ''}
            </div>
          </div>
        </header>

        <main className="owner-content" style={{ padding: '22px 24px', flex: 1, display: 'flex', flexDirection: 'column', gap: '16px' }}>
          {loading && data && <div className="owner-refresh-progress" role="status" aria-label="Syncing latest company data" />}
          {banner && (
            <div style={{ padding: '12px 16px', borderRadius: '10px', background: banner.type === 'success' ? '#ECFDF5' : '#FFF1F2', border: `1px solid ${banner.type === 'success' ? '#6EE7B7' : '#FECDD3'}`, color: banner.type === 'success' ? '#065F46' : '#BE123C', fontWeight: 700, fontSize: '13px', display: 'flex', justifyContent: 'space-between' }}>
              <span>{banner.text}</span>
              <button type="button" onClick={() => setBanner(null)} style={{ background: 'transparent', border: 'none', cursor: 'pointer', fontWeight: 900 }}>✕</button>
            </div>
          )}

          {activeItem === 'company-overview' && (
            <>
              <div style={{ background: 'linear-gradient(135deg, #1E1B4B 0%, #4338CA 100%)', borderRadius: '16px', padding: '22px 24px', color: '#FFF', display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: '16px' }}>
                <div>
                  <h2 style={{ margin: 0, fontSize: '22px', fontWeight: 900 }}>Welcome, {owner.name || 'Business Owner'}</h2>
                  <div style={{ fontSize: '12.5px', color: '#C7D2FE', marginTop: '4px' }}>{tenant.name || 'Your Isolated Company'} • Company ID: {tenant.slug || String(tenant._id || '').slice(-8)} • GSTIN: {tenant.gstin || 'Not configured'} • {staff.length} Staff</div>
                </div>
                <div style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
                  <select value={dateFilter} onChange={(e) => setDateFilter(e.target.value)} style={{ padding: '7px 12px', borderRadius: '8px', border: 'none', fontWeight: 700, fontSize: '12px' }}>
                    {['Today', 'Last 7 Days', 'Last 30 Days', 'This Month', 'This Quarter', 'This Year'].map((d) => <option key={d} value={d}>{d}</option>)}
                  </select>
                  <button type="button" onClick={() => exportCompanyData(data)} style={{ padding: '8px 12px', borderRadius: '8px', border: '1px solid rgba(255,255,255,0.35)', background: 'rgba(255,255,255,0.14)', color: '#FFF', fontWeight: 700, fontSize: '12px', cursor: 'pointer' }}>
                    <Download size={13} style={{ verticalAlign: 'middle' }} /> Full Company Export
                  </button>
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: '12px' }}>
                {[
                  { label: 'WON REVENUE', val: `₹${Number(periodWonRevenue).toLocaleString('en-IN')}`, sub: `${periodWonDeals.length} Won Deals`, pill: dateFilter, accent: '#059669', bg: '#ECFDF5' },
                  { label: 'ACTIVE PIPELINE', val: `₹${Number(activePipelineValue).toLocaleString('en-IN')}`, sub: `${openDeals.length} Open Deals`, pill: 'Current', accent: '#2563EB', bg: '#EFF6FF' },
                  { label: 'COLLECTED PAYMENTS', val: `₹${Number(periodCollected).toLocaleString('en-IN')}`, sub: `Invoiced: ₹${Number(periodInvoiced).toLocaleString('en-IN')}`, pill: dateFilter, accent: '#7C3AED', bg: '#F5F3FF' },
                  { label: 'COMPANY WORKFORCE', val: kpis.totalEmployees ?? staff.length, sub: `${kpis.totalAdmins ?? 0} Admins • ${kpis.totalManagers ?? 0} Mgrs`, pill: 'Company staff', accent: '#D97706', bg: '#FFFBEB' },
                ].map((c) => (
                  <div key={c.label} style={{ background: c.bg, padding: '14px 16px', borderRadius: '14px', border: `1px solid ${c.accent}33`, borderTop: `4px solid ${c.accent}`, display: 'flex', flexDirection: 'column', gap: '8px' }}>
                    <div style={{ fontSize: '11px', fontWeight: 800, color: '#475569' }}>{c.label}</div>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
                      <div style={{ fontSize: '22px', fontWeight: 900, color: c.accent }}>{c.val}</div>
                      <BarChart3 size={20} color={c.accent} aria-hidden="true" />
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                      <span style={{ fontSize: '11.5px', fontWeight: 700, color: '#334155' }}>{c.sub}</span>
                      <span style={{ padding: '2px 8px', borderRadius: '99px', border: `1px solid ${c.accent}55`, background: '#FFF', color: c.accent, fontSize: '10.5px', fontWeight: 800 }}>{c.pill}</span>
                    </div>
                  </div>
                ))}
              </div>

              {overviewCharts}

              <div style={{ background: '#FFF', padding: '18px', borderRadius: '14px', border: '1px solid #E2E8F0' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px', flexWrap: 'wrap', gap: '8px' }}>
                  <h3 style={{ margin: 0, fontSize: '15px', fontWeight: 900 }}>Company Executive Scorecard</h3>
                  <div style={{ display: 'flex', gap: '4px', background: '#F1F5F9', padding: '4px', borderRadius: '10px' }}>
                    {(['all', 'company', 'sales', 'finance'] as const).map((t) => (
                      <button key={t} type="button" onClick={() => setScorecardTab(t)} style={{ padding: '5px 12px', borderRadius: '8px', border: 'none', background: scorecardTab === t ? '#FFF' : 'transparent', color: scorecardTab === t ? '#4338CA' : '#475569', fontWeight: 800, fontSize: '12px', cursor: 'pointer', textTransform: 'capitalize' }}>{t}</button>
                    ))}
                  </div>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(195px, 1fr))', gap: '10px' }}>
                  {[
                    { cat: 'company', label: 'TOTAL EMPLOYEES', val: kpis.totalEmployees ?? 0, c: '#4338CA' },
                    { cat: 'company', label: 'ACTIVE EMPLOYEES', val: kpis.activeEmployees ?? 0, c: '#059669' },
                    { cat: 'company', label: 'BUSINESS ADMINS', val: kpis.totalAdmins ?? 0, c: '#0D9488' },
                    { cat: 'company', label: 'SALES MANAGERS', val: kpis.totalManagers ?? 0, c: '#2563EB' },
                    { cat: 'company', label: 'SALES EXECUTIVES', val: kpis.totalExecutives ?? 0, c: '#7C3AED' },
                    { cat: 'sales', label: 'TOTAL CUSTOMERS', val: customers.length, c: '#0284C7' },
                    { cat: 'sales', label: 'TOTAL LEADS', val: periodLeads.length, c: '#D97706' },
                    { cat: 'sales', label: 'UNASSIGNED LEADS', val: periodLeads.filter((lead: any) => !lead.assignedTo).length, c: '#E11D48' },
                    { cat: 'sales', label: 'TOTAL DEALS', val: periodDeals.length, c: '#2563EB' },
                    { cat: 'sales', label: 'WON DEALS', val: periodWonDeals.length, c: '#059669' },
                    { cat: 'finance', label: 'INVOICES', val: periodInvoices.length, c: '#4F46E5' },
                    { cat: 'finance', label: 'PAYMENTS', val: periodPayments.length, c: '#059669' },
                    { cat: 'finance', label: 'PENDING QUOTES', val: kpis.pendingQuotations ?? 0, c: '#EA580C' },
                    { cat: 'company', label: 'OPEN TICKETS', val: kpis.openTickets ?? 0, c: '#E11D48' },
                    { cat: 'company', label: 'DEPARTMENTS', val: (config.departments || []).length, c: '#0F766E' },
                    { cat: 'company', label: 'PENDING STAFF ACCESS', val: pendingStaff.length, c: '#EA580C' },
                    { cat: 'finance', label: 'OUTSTANDING INVOICES', val: invoices.filter((i: any) => Number(i.balanceDue || 0) > 0 && !['Cancelled', 'Credited'].includes(i.status)).length, c: '#B45309' },
                  ].filter((x) => scorecardTab === 'all' || x.cat === scorecardTab).map((x) => (
                    <div key={x.label} style={{ padding: '12px', borderRadius: '10px', background: '#F8FAFC', borderLeft: `4px solid ${x.c}` }}>
                      <div style={{ fontSize: '10.5px', fontWeight: 800, color: '#64748B' }}>{x.label}</div>
                      <div style={{ fontSize: '20px', fontWeight: 900, color: x.c, marginTop: '4px' }}>{x.val}</div>
                    </div>
                  ))}
                </div>
              </div>
            </>
          )}

          {activeItem === 'admin-directory' && (
            <div className="owner-admin-console" style={{ display: 'flex', flexDirection: 'column', gap: '15px' }}>
              <section className="owner-admin-hero" style={{ padding: '21px 23px', borderRadius: '18px', color: '#FFF', background: 'radial-gradient(circle at 84% 0%,rgba(34,211,238,.35),transparent 25%),linear-gradient(120deg,#1E1B4B 0%,#3730A3 58%,#4F46E5 100%)', boxShadow: '0 15px 32px rgba(49,46,129,.18)', display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '15px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '13px' }}><div style={{ width: '46px', height: '46px', display: 'grid', placeItems: 'center', borderRadius: '14px', color: '#BAE6FD', background: 'rgba(255,255,255,.14)', border: '1px solid rgba(255,255,255,.2)' }}><Shield size={23} /></div><div><div className="owner-admin-eyebrow" style={{ color: '#C7D2FE', fontSize: '9px', fontWeight: 900, letterSpacing: '.12em' }}>OWNER ACCESS CONTROL</div><h2 style={{ margin: '3px 0', color: '#FFF', fontSize: '20px', fontWeight: 900 }}>Business Admin Directory</h2><div className="owner-admin-subtitle" style={{ color: '#E0E7FF', fontSize: '11px' }}>{tenant.name || 'Your company'} · secure, company-scoped administration</div></div></div>
                <button type="button" onClick={() => { setNewAdmin({ name: '', email: '', password: '', mobile: '', department: 'Administration', role: 'Admin' }); setShowAddAdmin(true); }} style={{ display: 'flex', alignItems: 'center', gap: '7px', padding: '10px 14px', border: '1px solid rgba(255,255,255,.28)', borderRadius: '10px', color: '#1E1B4B', background: 'linear-gradient(135deg,#FDE68A,#F59E0B)', fontSize: '11px', fontWeight: 900, boxShadow: '0 7px 17px rgba(15,23,42,.16)', cursor: 'pointer' }}><Plus size={15} />Appoint business admin</button>
              </section>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(175px,1fr))', gap: '10px' }}>
                {[
                  { label: 'TOTAL ADMINS', value: admins.length, detail: 'In this company', color: '#4F46E5', bg: '#EEF2FF' },
                  { label: 'ACTIVE', value: activeAdminsCount, detail: 'Approved access', color: '#059669', bg: '#ECFDF5' },
                  { label: 'PENDING', value: pendingAdminsCount, detail: 'Awaiting decision', color: '#D97706', bg: '#FFFBEB' },
                  { label: 'SUSPENDED', value: suspendedAdminsCount, detail: 'Access paused', color: '#E11D48', bg: '#FFF1F2' },
                  { label: 'REJECTED', value: rejectedAdminsCount, detail: 'Access declined', color: '#7C3AED', bg: '#F5F3FF' },
                ].map((card) => <article className="owner-kpi" key={card.label} style={{ padding: '13px 15px', borderRadius: '13px', border: `1px solid ${card.color}30`, borderTop: `3px solid ${card.color}`, background: `linear-gradient(145deg,#FFF,${card.bg})`, boxShadow: '0 6px 17px rgba(15,23,42,.04)' }}><div style={{ color: '#64748B', fontSize: '9px', fontWeight: 900, letterSpacing: '.05em' }}>{card.label}</div><div style={{ marginTop: '4px', color: card.color, fontSize: '22px', fontWeight: 900 }}>{card.value}</div><div style={{ marginTop: '2px', color: '#64748B', fontSize: '10px' }}>{card.detail}</div></article>)}
              </div>

              <section style={{ padding: '17px', borderRadius: '16px', border: '1px solid #E2E8F0', background: '#FFF', boxShadow: '0 9px 24px rgba(30,41,59,.045)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'start', gap: '12px', flexWrap: 'wrap', marginBottom: '14px' }}>
                  <div><h3 style={{ margin: 0, color: '#1E1B4B', fontSize: '15px', fontWeight: 900 }}>Admin accounts <span style={{ color: '#64748B', fontWeight: 700 }}>({filteredAdmins.length})</span></h3><p style={{ margin: '4px 0 0', color: '#64748B', fontSize: '10.5px' }}>Search, review and manage access for this company.</p></div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', alignItems: 'center' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '7px', padding: '8px 10px', border: '1px solid #CBD5E1', borderRadius: '9px', background: '#F8FAFC' }}><Search size={14} color="#64748B" /><input aria-label="Search admins" value={adminSearch} onChange={(event) => { setAdminSearch(event.target.value); setAdminPage(1); }} placeholder="Search name, email..." style={{ width: '155px', border: 0, outline: 0, background: 'transparent', color: '#1E293B', fontSize: '11px' }} /></div>
                    <select aria-label="Filter admin status" value={adminStatusFilter} onChange={(event) => { setAdminStatusFilter(event.target.value); setAdminPage(1); }} style={{ padding: '8px 10px', border: '1px solid #CBD5E1', borderRadius: '9px', background: '#FFF', color: '#334155', fontSize: '10.5px', fontWeight: 700 }}>{['All statuses', 'Approved', 'Pending', 'Rejected', 'Suspended'].map((status) => <option key={status}>{status}</option>)}</select>
                    <select aria-label="Filter admin role" value={adminRoleFilter} onChange={(event) => { setAdminRoleFilter(event.target.value); setAdminPage(1); }} style={{ padding: '8px 10px', border: '1px solid #CBD5E1', borderRadius: '9px', background: '#FFF', color: '#334155', fontSize: '10.5px', fontWeight: 700 }}>{['All roles', 'Admin', 'Business Admin'].map((role) => <option key={role}>{role}</option>)}</select>
                  </div>
                </div>
                <div style={{ overflowX: 'auto', border: '1px solid #E2E8F0', borderRadius: '12px' }}><table style={{ width: '100%', minWidth: '920px', borderCollapse: 'collapse', fontSize: '11px' }}>
                  <thead><tr style={{ textAlign: 'left', color: '#475569', background: 'linear-gradient(90deg,#EEF2FF,#F8FAFC)' }}>{['Administrator', 'Role', 'Department', 'Designation', 'Status', 'Last login', 'Actions'].map((label) => <th key={label} style={{ padding: '12px 13px', fontSize: '9px', textTransform: 'uppercase', letterSpacing: '.06em' }}>{label}</th>)}</tr></thead>
                  <tbody>{visibleAdmins.map((admin: any, index: number) => { const status = adminStatusOf(admin); const statusColor = status === 'Approved' ? '#059669' : status === 'Suspended' || status === 'Rejected' ? '#E11D48' : '#D97706'; return <tr key={admin._id} style={{ borderTop: '1px solid #E9EDF5', background: index % 2 ? '#FCFCFF' : '#FFF' }}>
                    <td style={{ padding: '11px 13px' }}><div style={{ display: 'flex', alignItems: 'center', gap: '9px' }}><div style={{ width: '34px', height: '34px', flexShrink: 0, display: 'grid', placeItems: 'center', borderRadius: '11px', background: 'linear-gradient(135deg,#E0E7FF,#C7D2FE)', color: '#3730A3', fontSize: '12px', fontWeight: 900 }}>{String(admin.name || 'A').trim().charAt(0).toUpperCase()}</div><div style={{ minWidth: 0 }}><strong style={{ display: 'block', color: '#1E1B4B', fontSize: '11px' }}>{admin.name}</strong><span style={{ display: 'block', marginTop: '3px', color: '#64748B', fontSize: '10px' }}>{admin.email}</span></div></div></td>
                    <td style={{ padding: '11px 13px' }}><span style={{ padding: '4px 8px', borderRadius: '99px', color: admin.role === 'Business Admin' ? '#6D28D9' : '#1D4ED8', background: admin.role === 'Business Admin' ? '#F3E8FF' : '#DBEAFE', fontSize: '9px', fontWeight: 900 }}>{admin.role === 'Admin' ? 'Business Admin' : admin.role}</span></td>
                    <td style={{ padding: '11px 13px', color: '#334155' }}>{admin.department || 'Administration'}</td><td style={{ padding: '11px 13px', color: '#334155' }}>{admin.designation || '—'}</td>
                    <td style={{ padding: '11px 13px' }}><span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', padding: '5px 8px', borderRadius: '99px', color: statusColor, background: `${statusColor}14`, fontSize: '9px', fontWeight: 900 }}><i style={{ width: '6px', height: '6px', borderRadius: '50%', background: statusColor }} />{status}</span></td>
                    <td style={{ padding: '11px 13px', color: '#64748B', fontSize: '10px' }}>{admin.lastLogin ? new Date(admin.lastLogin).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : 'No sign-in yet'}</td>
                    <td style={{ padding: '9px 13px' }}><div style={{ display: 'flex', flexWrap: 'wrap', gap: '5px' }}><button type="button" disabled={saving} title="Edit department and designation" onClick={() => { setEditingAdmin(admin); setAdminEditForm({ department: admin.department || '', designation: admin.designation || '' }); }} style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', padding: '6px 8px', border: '1px solid #C7D2FE', borderRadius: '7px', color: '#3730A3', background: '#EEF2FF', fontSize: '9px', fontWeight: 900, cursor: 'pointer' }}><Pencil size={11} />Edit</button><button type="button" disabled={saving} title="Reset admin password" onClick={() => { setResetTarget(admin); setResetPassword(''); setConfirmResetPassword(''); }} style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', padding: '6px 8px', border: '1px solid #DDD6FE', borderRadius: '7px', color: '#6D28D9', background: '#F5F3FF', fontSize: '9px', fontWeight: 900, cursor: 'pointer' }}><KeyRound size={11} />Password</button>{status === 'Approved' ? <button type="button" disabled={saving} onClick={() => void handleAdminActive(admin._id, false)} style={{ padding: '6px 8px', border: '1px solid #FECDD3', borderRadius: '7px', color: '#BE123C', background: '#FFF1F2', fontSize: '9px', fontWeight: 900, cursor: 'pointer' }}>Suspend</button> : <button type="button" disabled={saving} onClick={() => void handleAdminActive(admin._id, true)} style={{ padding: '6px 8px', border: '1px solid #A7F3D0', borderRadius: '7px', color: '#047857', background: '#ECFDF5', fontSize: '9px', fontWeight: 900, cursor: 'pointer' }}>Activate</button>}</div></td>
                  </tr>; })}
                    {visibleAdmins.length === 0 && <tr><td colSpan={7} style={{ padding: '34px 16px', textAlign: 'center' }}><div style={{ color: '#334155', fontSize: '12px', fontWeight: 900 }}>{admins.length ? 'No admins match these filters' : 'No business admins appointed yet'}</div><div style={{ marginTop: '5px', color: '#64748B', fontSize: '10px' }}>{admins.length ? 'Clear your search or select a different status.' : 'Appoint a trusted administrator to help manage your company.'}</div>{admins.length === 0 && <button type="button" onClick={() => { setNewAdmin({ name: '', email: '', password: '', mobile: '', department: 'Administration', role: 'Admin' }); setShowAddAdmin(true); }} style={{ marginTop: '11px', padding: '8px 11px', border: 0, borderRadius: '8px', color: '#FFF', background: '#4338CA', fontSize: '10px', fontWeight: 900, cursor: 'pointer' }}>Appoint first admin</button>}</td></tr>}
                  </tbody>
                </table></div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '10px', flexWrap: 'wrap', marginTop: '12px' }}><span style={{ color: '#64748B', fontSize: '10px' }}>Showing {filteredAdmins.length ? (Math.min(adminPage, adminPageCount) - 1) * adminPageSize + 1 : 0}–{Math.min(adminPage, adminPageCount) * adminPageSize} of {filteredAdmins.length} administrators · live tenant data</span><div style={{ display: 'flex', alignItems: 'center', gap: '7px' }}><button type="button" disabled={adminPage <= 1} onClick={() => setAdminPage((page) => Math.max(1, page - 1))} style={{ padding: '7px 10px', border: '1px solid #CBD5E1', borderRadius: '8px', background: '#FFF', color: adminPage <= 1 ? '#94A3B8' : '#3730A3', fontSize: '10px', fontWeight: 800, cursor: adminPage <= 1 ? 'not-allowed' : 'pointer' }}>Previous</button><span style={{ minWidth: '52px', textAlign: 'center', color: '#475569', fontSize: '10px', fontWeight: 800 }}>{Math.min(adminPage, adminPageCount)} / {adminPageCount}</span><button type="button" disabled={adminPage >= adminPageCount} onClick={() => setAdminPage((page) => Math.min(adminPageCount, page + 1))} style={{ padding: '7px 10px', border: '1px solid #CBD5E1', borderRadius: '8px', background: '#FFF', color: adminPage >= adminPageCount ? '#94A3B8' : '#3730A3', fontSize: '10px', fontWeight: 800, cursor: adminPage >= adminPageCount ? 'not-allowed' : 'pointer' }}>Next</button></div></div>
              </section>
              <section style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(285px,1fr))', gap: '13px' }}>
                <article className="owner-chart" style={{ color: '#4F46E5', padding: '18px', borderRadius: '16px', border: '1px solid #C7D2FE', borderTop: '4px solid #4F46E5', background: 'linear-gradient(145deg,#FFF,#F5F3FF)', boxShadow: '0 8px 22px rgba(49,46,129,.06)' }}>
                  <h3 style={{ margin: 0, color: '#1E1B4B', fontSize: '16px', fontWeight: 900 }}>Admin access status</h3><p style={{ margin: '4px 0 15px', color: '#64748B', fontSize: '11px' }}>Live account state · {admins.length} admins</p>
                  <div style={{ display: 'grid', gridTemplateColumns: '120px 1fr', alignItems: 'center', gap: '15px', minHeight: '144px' }}>
                    <div className="owner-admin-donut" role="img" aria-label={`${activeAdminsCount} active, ${pendingAdminsCount} pending, ${suspendedAdminsCount} suspended and ${rejectedAdminsCount} rejected administrators`} style={{ width: '116px', height: '116px', display: 'grid', placeItems: 'center', borderRadius: '50%', background: adminStatusGradient, boxShadow: '0 9px 20px rgba(49,46,129,.14)' }}><div style={{ width: '75px', height: '75px', display: 'grid', placeContent: 'center', borderRadius: '50%', background: '#FFF', textAlign: 'center' }}><strong style={{ color: '#1E1B4B', fontSize: '23px' }}>{admins.length}</strong><span style={{ color: '#64748B', fontSize: '9px', fontWeight: 900 }}>ADMINS</span></div></div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>{adminStatusBreakdown.map((item) => <button key={item.label} type="button" onClick={() => { setAdminStatusFilter(item.label === 'Active' ? 'Approved' : item.label); setAdminPage(1); }} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', padding: '8px', border: '1px solid #E2E8F0', borderRadius: '8px', background: '#FFFFFFD9', textAlign: 'left', cursor: 'pointer' }}><span style={{ display: 'flex', alignItems: 'center', gap: '7px', color: '#334155', fontSize: '12px', fontWeight: 800 }}><i style={{ width: '9px', height: '9px', borderRadius: '50%', background: item.color }} />{item.label}</span><span style={{ color: item.color, fontSize: '12px', fontWeight: 900 }}>{item.value} · {Math.round(item.value / Math.max(1, admins.length) * 100)}%</span></button>)}</div>
                  </div>
                </article>
                <article className="owner-chart" style={{ color: '#0284C7', padding: '18px', borderRadius: '16px', border: '1px solid #BAE6FD', borderTop: '4px solid #0284C7', background: 'linear-gradient(145deg,#FFF,#F0F9FF)', boxShadow: '0 8px 22px rgba(2,132,199,.06)' }}>
                  <h3 style={{ margin: 0, color: '#0C4A6E', fontSize: '16px', fontWeight: 900 }}>Admin roles</h3><p style={{ margin: '4px 0 15px', color: '#64748B', fontSize: '11px' }}>Role distribution across this company</p>
                  {adminRoleBreakdown.length ? <div style={{ display: 'flex', flexDirection: 'column', gap: '13px', paddingTop: '8px' }}>{adminRoleBreakdown.map((item, index) => { const colors = ['#2563EB', '#7C3AED', '#0D9488']; const color = colors[index % colors.length]; return <button type="button" key={item.role} onClick={() => { setAdminRoleFilter(item.role === 'Business Admin' ? 'Admin' : item.role); setAdminPage(1); }} style={{ padding: 0, border: 0, background: 'transparent', textAlign: 'left', cursor: 'pointer' }}><div style={{ display: 'flex', justifyContent: 'space-between', gap: '10px', marginBottom: '6px' }}><span className="owner-admin-chart-label" style={{ color: '#334155', fontSize: '13px', fontWeight: 800 }}>{item.role}</span><span className="owner-admin-chart-meta" style={{ color, fontSize: '12px', fontWeight: 900 }}>{item.count} · {Math.round(item.count / Math.max(1, admins.length) * 100)}%</span></div><div style={{ height: '12px', overflow: 'hidden', borderRadius: '99px', background: '#DBEAFE' }}><div title={`${item.role}: ${item.count} admins`} style={{ width: `${item.count / Math.max(1, admins.length) * 100}%`, height: '100%', borderRadius: '99px', background: `linear-gradient(90deg,${color},${color}AA)`, transition: 'width .7s ease' }} /></div></button>; })}</div> : <div className="owner-empty"><div className="owner-empty-icon" style={{ color: '#0284C7', background: '#E0F2FE' }}><Shield size={19} /></div><strong style={{ color: '#0C4A6E', fontSize: '14px' }}>No admin roles to chart</strong><span style={{ marginTop: '5px', color: '#64748B', fontSize: '13px' }}>Appoint an admin to start role analysis.</span></div>}
                  {admins.length > 0 && <div style={{ marginTop: '15px', padding: '9px 10px', borderRadius: '9px', color: '#075985', background: '#E0F2FE', fontSize: '12px', fontWeight: 800 }}>Total admin accounts · {admins.length}</div>}
                </article>
                <article className="owner-chart" style={{ color: '#D97706', padding: '18px', borderRadius: '16px', border: '1px solid #FED7AA', borderTop: '4px solid #D97706', background: 'linear-gradient(145deg,#FFF,#FFFBEB)', boxShadow: '0 8px 22px rgba(217,119,6,.06)' }}>
                  <h3 style={{ margin: 0, color: '#7C2D12', fontSize: '16px', fontWeight: 900 }}>Admin coverage by department</h3><p style={{ margin: '4px 0 15px', color: '#64748B', fontSize: '11px' }}>Compare administrator distribution by team</p>
                  {adminDepartmentBreakdown.length ? <div style={{ display: 'flex', flexDirection: 'column', gap: '13px', paddingTop: '8px' }}>{adminDepartmentBreakdown.map((item, index) => { const colors = ['#D97706', '#059669', '#7C3AED', '#E11D48']; const color = colors[index % colors.length]; return <button type="button" key={item.department} onClick={() => { setAdminSearch(item.department); setAdminStatusFilter('All statuses'); setAdminRoleFilter('All roles'); setAdminPage(1); }} style={{ padding: 0, border: 0, background: 'transparent', textAlign: 'left', cursor: 'pointer' }}><div style={{ display: 'flex', justifyContent: 'space-between', gap: '10px', marginBottom: '6px' }}><span className="owner-admin-chart-label" style={{ color: '#334155', fontSize: '13px', fontWeight: 800 }}>{item.department}</span><span className="owner-admin-chart-meta" style={{ color, fontSize: '12px', fontWeight: 900 }}>{item.count} admins</span></div><div style={{ height: '12px', overflow: 'hidden', borderRadius: '99px', background: '#FEF3C7' }}><div title={`${item.department}: ${item.count} admins`} style={{ width: `${item.count / Math.max(1, admins.length) * 100}%`, height: '100%', borderRadius: '99px', background: `linear-gradient(90deg,${color},${color}AA)`, transition: 'width .7s ease' }} /></div></button>; })}</div> : <div className="owner-empty"><div className="owner-empty-icon" style={{ color: '#B45309', background: '#FEF3C7' }}><Users size={19} /></div><strong style={{ color: '#7C2D12', fontSize: '14px' }}>No department coverage yet</strong><span style={{ marginTop: '5px', color: '#64748B', fontSize: '13px' }}>Department distribution appears when admins are assigned.</span></div>}
                  {admins.length > 0 && <div style={{ marginTop: '15px', padding: '9px 10px', borderRadius: '9px', color: '#92400E', background: '#FEF3C7', fontSize: '12px', fontWeight: 800 }}>Departments represented · {adminDepartmentBreakdown.length}</div>}
                </article>
              </section>
            </div>
          )}

          {activeItem === 'company-profile' && (
            <div className="owner-company-profile-layout">
              <form onSubmit={handleSaveCompany} style={{ display: 'grid', gap: '16px' }}>
                <section style={{ padding: '23px', borderRadius: '18px', color: '#FFF', background: 'radial-gradient(circle at 90% 0%,rgba(34,211,238,.32),transparent 27%),linear-gradient(115deg,#1E1B4B,#3730A3 60%,#4F46E5)', boxShadow: '0 15px 30px rgba(49,46,129,.16)', animation: 'ownerFadeUp .45s ease both' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '18px', flexWrap: 'wrap' }}><div style={{ display: 'flex', alignItems: 'center', gap: '15px' }}><div style={{ width: '58px', height: '58px', flexShrink: 0, display: 'grid', placeItems: 'center', borderRadius: '17px', border: '1px solid #FDE68A88', color: '#FDE68A', background: 'linear-gradient(145deg,#FFFFFF26,#FFFFFF0C)', boxShadow: '0 8px 20px #0B102A45', fontSize: '24px', fontWeight: 900 }}>{String(tenant.name || 'C').trim().charAt(0).toUpperCase()}</div><div><div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap', color: '#C7D2FE', fontSize: '11px', fontWeight: 900, letterSpacing: '.1em' }}>BUSINESS IDENTITY <span style={{ padding: '4px 8px', borderRadius: '99px', color: '#FEF3C7', background: '#FDE68A22', letterSpacing: 0 }}>COMPANY PROFILE</span></div><h2 style={{ margin: '5px 0', fontSize: '29px', fontWeight: 900 }}>{tenant.name || 'Your company'}</h2><p style={{ margin: 0, color: '#E0E7FF', fontSize: '14px' }}>Company ID · {tenant.slug || String(tenant._id || '').slice(-8)} · Keep legal, contact and regional information accurate.</p></div></div><div style={{ minWidth: '215px', padding: '14px 16px', border: '1px solid #FFFFFF30', borderRadius: '14px', background: 'linear-gradient(145deg,#FFFFFF1D,#FFFFFF0C)', boxShadow: '0 8px 20px #0B102A30' }}><div style={{ display: 'flex', justifyContent: 'space-between', color: '#FFF', fontSize: '13px', fontWeight: 800 }}><span>Profile completeness</span><span style={{ color: '#FDE68A', fontSize: '15px' }}>{profileCompletion}%</span></div><div style={{ height: '9px', marginTop: '9px', overflow: 'hidden', borderRadius: '99px', background: '#FFFFFF35' }}><div style={{ width: `${profileCompletion}%`, height: '100%', borderRadius: '99px', background: 'linear-gradient(90deg,#34D399,#FDE047)', transition: 'width .35s ease' }} /></div><div style={{ marginTop: '7px', color: '#E0E7FF', fontSize: '11px' }}>{profileCompletionCount} of {profileCompletionFields.length} profile details completed</div></div></div>
                </section>

                <section style={{ padding: '22px', borderRadius: '17px', border: '1px solid #DCE4F3', background: 'linear-gradient(145deg,#FFF,#FAFBFF)', boxShadow: '0 9px 24px rgba(30,41,59,.045)', animation: 'ownerFadeUp .5s ease both' }}>
                  <div style={{ marginBottom: '17px' }}><h3 style={{ margin: 0, color: '#1E1B4B', fontSize: '20px', fontWeight: 900 }}>Business identity</h3><p style={{ margin: '5px 0 0', color: '#64748B', fontSize: '14px' }}>Legal name, industry and tax registration.</p></div>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(220px,1fr))', gap: '15px' }}>
                    {([
                      ['Company name', 'name', 'text', 'Registered business name', true],
                      ['Industry', 'industry', 'text', 'e.g. IT services', false],
                      ['Legal structure', 'legalStructure', 'text', 'Private Limited, LLP, Partnership…', false],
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
                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', alignItems: 'center', paddingBottom: '8px' }}><span style={{ marginRight: 'auto', color: '#64748B', fontSize: '13px' }}>{profileDirty ? 'Unsaved changes - save to update your company record' : 'All profile changes are saved'}</span><button type="button" onClick={() => void fetchDashboard()} disabled={saving || !profileDirty} style={{ padding: '12px 16px', border: '1px solid #CBD5E1', borderRadius: '10px', color: '#334155', background: '#FFF', fontSize: '14px', fontWeight: 800, cursor: 'pointer' }}>Discard</button><button type="submit" disabled={saving || !profileDirty} style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', padding: '12px 19px', border: 0, borderRadius: '10px', color: '#FFF', background: 'linear-gradient(110deg,#3730A3,#4F46E5)', boxShadow: '0 8px 18px rgba(67,56,202,.2)', fontSize: '15px', fontWeight: 900, cursor: saving ? 'wait' : 'pointer', opacity: saving ? .7 : 1 }}>{saving ? <><RefreshCw size={16} style={{ animation: 'ownerSpin .8s linear infinite' }} />Saving…</> : <><CheckCircle2 size={17} />Save company profile</>}</button></div>
              </form>
              <aside style={{ position: 'sticky', top: '18px', display: 'grid', gap: '12px', padding: '18px', borderRadius: '17px', border: '1px solid #DCE4F3', background: '#FFFFFFD9', boxShadow: '0 9px 24px rgba(30,41,59,.045)' }}>
                <div><h3 style={{ margin: 0, color: '#1E1B4B', fontSize: '18px', fontWeight: 900 }}>Company snapshot</h3><p style={{ margin: '5px 0 0', color: '#64748B', fontSize: '13px' }}>Current details from your tenant record.</p></div>
                {[['COMPANY', tenant.name || 'Not set', '#4F46E5'],['COMPANY ID', tenant.slug || String(tenant._id || '').slice(-8) || '�', '#0284C7'],['PRIMARY OWNER', owner.name || owner.email || 'Owner account', '#7C3AED'],['PLAN � CURRENCY', String(tenant.plan || 'Enterprise') + ' � ' + (companyForm.currency || 'INR'), '#059669'],['REGISTERED LOCATION', [companyForm.city, companyForm.state, companyForm.country].filter(Boolean).join(', ') || 'Add your company address', '#D97706']].map(([label,value,color]) => <div key={label} style={{ padding: '12px', borderRadius: '11px', border: `1px solid ${color}25`, background: `linear-gradient(120deg,#FFF,${color}08)` }}><div style={{ color: '#64748B', fontSize: '11px', fontWeight: 900, letterSpacing: '.06em' }}>{label}</div><div style={{ marginTop: '4px', color: '#1E1B4B', fontSize: '15px', fontWeight: 800, overflowWrap: 'anywhere' }}>{value}</div></div>)}
                <div style={{ padding: '12px', borderRadius: '11px', color: '#075985', background: '#F0F9FF', fontSize: '12px', lineHeight: 1.55 }}><strong style={{ display: 'block', marginBottom: '3px', color: '#0C4A6E' }}>Secure owner access</strong>Profile changes update this company�s tenant record through the owner API.{lastSyncedAt && <span style={{ display: 'block', marginTop: '6px', color: '#64748B' }}>Last synced {lastSyncedAt.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}</span>}</div>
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
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}><span style={{ maxWidth: '370px', color: '#64748B', fontSize: '10.5px', lineHeight: 1.5 }}>Keep this key private. Changing it affects future team sign-ins that require company verification.</span><button type="submit" disabled={saving} style={{ padding: '10px 15px', borderRadius: '9px', border: 0, background: 'linear-gradient(135deg,#3730A3,#4F46E5)', color: '#FFF', fontSize: '12px', fontWeight: 900, boxShadow: '0 6px 14px rgba(79,70,229,.2)', cursor: saving ? 'wait' : 'pointer' }}>{saving ? 'Saving key…' : 'Update master key'}</button></div>
                  </form>
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '9px', justifyContent: 'center' }}>
                  {[
                    { label: 'PRIMARY OWNER', value: owner.name || 'Owner', detail: owner.email || '', color: '#7C3AED', icon: <Crown size={16} /> },
                    { label: 'COMPANY', value: tenant.name || 'Your company', detail: tenant.slug || '', color: '#0284C7', icon: <Shield size={16} /> },
                    { label: 'PLAN', value: tenant.plan || 'Enterprise', detail: tenant.status || 'Active', color: '#059669', icon: <CheckCircle2 size={16} /> },
                  ].map((item) => <div key={item.label} style={{ display: 'flex', alignItems: 'center', gap: '10px', padding: '11px 12px', borderRadius: '12px', border: `1px solid ${item.color}22`, background: '#FFFFFFCC' }}><div style={{ width: '32px', height: '32px', display: 'grid', placeItems: 'center', borderRadius: '10px', color: item.color, background: `${item.color}12` }}>{item.icon}</div><div style={{ minWidth: 0 }}><div style={{ color: '#64748B', fontSize: '9px', letterSpacing: '.06em', fontWeight: 900 }}>{item.label}</div><div style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', color: '#1E1B4B', fontSize: '12px', fontWeight: 900 }}>{item.value}</div><div style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', color: '#64748B', fontSize: '10px' }}>{item.detail}</div></div></div>)}
                </div>
              </section>
              <section className="owner-control-kpis" style={{ display: 'grid', gridTemplateColumns: 'repeat(4,minmax(0,1fr))', gap: '11px' }}>
                {[
                  { label: 'COMPANY WORKFORCE', value: kpis.totalEmployees ?? staff.length, detail: `${kpis.activeEmployees ?? activeStaff.length} currently active`, color: '#4F46E5', bg: '#EEF2FF', group: 'organization', item: 'employee-oversight', icon: <Users size={18} /> },
                  { label: 'BUSINESS ADMINS', value: admins.length, detail: 'Manage admin access', color: '#0284C7', bg: '#F0F9FF', group: 'ownership', item: 'admin-directory', icon: <Shield size={18} /> },
                  { label: 'PENDING REVIEWS', value: pendingStaff.length + pendingQuotes.length, detail: `${pendingStaff.length} staff · ${pendingQuotes.length} quotations`, color: '#D97706', bg: '#FFFBEB', group: 'finance', item: 'approval-center', icon: <Clock3 size={18} /> },
                  { label: 'COMPANY PROFILE', value: [tenant.gstin, tenant.industry, tenant.officialEmail, tenant.officialMobile, tenant.address].filter(Boolean).length, detail: '5 profile fields configured', color: '#059669', bg: '#ECFDF5', group: 'organization', item: 'company-profile', icon: <CheckCircle2 size={18} /> },
                ].map((card) => <button className="owner-kpi" key={card.label} type="button" onClick={() => navigateOwner(card.group, card.item)} style={{ minWidth: 0, textAlign: 'left', padding: '14px', borderRadius: '14px', border: `1px solid ${card.color}33`, borderTop: `4px solid ${card.color}`, background: `linear-gradient(145deg,#FFF,${card.bg})`, color: '#1E1B4B', boxShadow: '0 7px 18px rgba(15,23,42,.045)', cursor: 'pointer' }}><div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}><span style={{ color: '#64748B', fontSize: '9px', fontWeight: 900, letterSpacing: '.04em' }}>{card.label}</span><span style={{ color: card.color }}>{card.icon}</span></div><div style={{ marginTop: '7px', color: card.color, fontSize: '22px', fontWeight: 900 }}>{card.value}</div><div style={{ marginTop: '3px', color: '#475569', fontSize: '10px', fontWeight: 700 }}>{card.detail}</div></button>)}
              </section>
              <section className="owner-control-grid" style={{ display: 'grid', gridTemplateColumns: 'minmax(0,1.15fr) minmax(300px,.85fr)', gap: '14px' }}>
                <article className="owner-chart" style={{ color: '#0D9488', padding: '19px', borderRadius: '16px', border: '1px solid #99F6E4', borderTop: '4px solid #0D9488', background: 'linear-gradient(145deg,#FFF,#F0FDFA)', boxShadow: '0 9px 24px rgba(13,148,136,.06)' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'start', gap: '12px', flexWrap: 'wrap' }}><div><div style={{ color: '#0F766E', fontSize: '9px', fontWeight: 900, letterSpacing: '.09em' }}>TENANT PROFILE</div><h3 style={{ margin: '4px 0', color: '#134E4A', fontSize: '15px', fontWeight: 900 }}>{tenant.name || 'Your company'}</h3><p style={{ margin: 0, color: '#64748B', fontSize: '10px' }}>Company information from the owner API</p></div><span style={{ padding: '6px 9px', borderRadius: '99px', color: '#047857', background: '#D1FAE5', fontSize: '9px', fontWeight: 900 }}><i style={{ display: 'inline-block', width: '7px', height: '7px', marginRight: '5px', borderRadius: '50%', background: '#10B981' }} />{tenant.status || 'Active'} tenant</span></div>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2,minmax(0,1fr))', gap: '9px', marginTop: '15px' }}>
                    {[
                      ['Industry', tenant.industry], ['GSTIN', tenant.gstin], ['Official email', tenant.officialEmail], ['Official phone', tenant.officialMobile], ['Website', tenant.website], ['Departments', (config.departments || []).length], ['Branches', (config.branches || []).length], ['Company ID', tenant.slug || tenant._id],
                    ].map(([label, value]: any) => <div key={label} style={{ minWidth: 0, padding: '10px 11px', border: '1px solid #CCFBF1', borderRadius: '10px', background: '#FFFFFFC9' }}><div style={{ color: '#64748B', fontSize: '9px', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '.04em' }}>{label}</div><div title={String(value || '')} style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', marginTop: '4px', color: '#134E4A', fontSize: '11px', fontWeight: 800 }}>{value || 'Not configured'}</div></div>)}
                  </div>
                </article>
                <article className="owner-chart" style={{ color: '#7C3AED', padding: '19px', borderRadius: '16px', border: '1px solid #DDD6FE', borderTop: '4px solid #7C3AED', background: 'linear-gradient(145deg,#FFF,#F5F3FF)', boxShadow: '0 9px 24px rgba(124,58,237,.06)' }}>
                  <div style={{ color: '#6D28D9', fontSize: '9px', fontWeight: 900, letterSpacing: '.09em' }}>OWNER QUICK ACTIONS</div><h3 style={{ margin: '4px 0 13px', color: '#3B0764', fontSize: '15px', fontWeight: 900 }}>Company command shortcuts</h3>
                  <div style={{ display: 'grid', gap: '8px' }}>{[
                    { label: 'Review staff & team access', detail: `${staff.length} team accounts`, icon: <Users size={16} />, group: 'organization', item: 'employee-oversight', color: '#4F46E5' },
                    { label: 'Manage business admins', detail: `${admins.length} admin accounts`, icon: <Shield size={16} />, group: 'ownership', item: 'admin-directory', color: '#0284C7' },
                    { label: 'Review security & audit', detail: 'Company access activity', icon: <KeyRound size={16} />, group: 'governance', item: 'security-audit', color: '#D97706' },
                    { label: 'Open owner analytics', detail: 'Performance & finance charts', icon: <BarChart3 size={16} />, group: 'overview', item: 'reports-bi', color: '#059669' },
                  ].map((action) => <button key={action.item} type="button" onClick={() => navigateOwner(action.group, action.item)} style={{ display: 'flex', alignItems: 'center', gap: '10px', padding: '10px 11px', border: '1px solid #E9D5FF', borderRadius: '11px', background: '#FFFFFFD9', textAlign: 'left', cursor: 'pointer' }}><span style={{ width: '32px', height: '32px', flexShrink: 0, display: 'grid', placeItems: 'center', borderRadius: '10px', color: action.color, background: `${action.color}12` }}>{action.icon}</span><span style={{ minWidth: 0, flex: 1 }}><strong style={{ display: 'block', color: '#312E81', fontSize: '10.5px' }}>{action.label}</strong><span style={{ display: 'block', marginTop: '3px', color: '#64748B', fontSize: '9px' }}>{action.detail}</span></span><ChevronRight size={15} color="#7C3AED" /></button>)}</div>
                </article>
              </section>
            </div>
          )}

          {activeItem === 'reports-bi' && (
            <>
              <section className="owner-report-hero" style={{ padding: '24px 26px', borderRadius: '18px', color: '#FFF', background: 'radial-gradient(circle at 82% 5%,rgba(129,140,248,.62),transparent 26%), linear-gradient(120deg, #1E1B4B 0%, #3730A3 58%, #4F46E5 100%)', boxShadow: '0 16px 36px rgba(49,46,129,.22)', display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: '16px' }}>
                <div><div style={{ color: '#C7D2FE', fontSize: '10px', fontWeight: 900, letterSpacing: '.12em' }}>OWNER INTELLIGENCE</div><h2 style={{ margin: '4px 0', fontSize: '21px', fontWeight: 900 }}>Reports & Analytics</h2><div style={{ color: '#E0E7FF', fontSize: '12px' }}>{tenant.name || 'Your company'} · live company data · synced {lastSyncedAt ? lastSyncedAt.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }) : 'just now'}</div></div>
                <div style={{ display: 'flex', gap: '9px', flexWrap: 'wrap', alignItems: 'center' }}>
                  <select aria-label="Report date range" value={dateFilter} onChange={(e) => setDateFilter(e.target.value)} style={{ padding: '9px 12px', borderRadius: '9px', border: '1px solid rgba(255,255,255,.25)', background: '#FFF', color: '#1E1B4B', fontWeight: 800, fontSize: '12px' }}>{['Today', 'Last 7 Days', 'Last 30 Days', 'This Month', 'This Quarter', 'This Year'].map((d) => <option key={d}>{d}</option>)}</select>
                  <button type="button" onClick={() => exportCompanyData(data)} style={{ padding: '9px 13px', borderRadius: '9px', border: '1px solid rgba(255,255,255,.35)', background: 'rgba(255,255,255,.14)', color: '#FFF', fontWeight: 800, fontSize: '12px', cursor: 'pointer' }}><Download size={13} style={{ verticalAlign: 'middle', marginRight: '5px' }} />Download company backup</button>
                </div>
              </section>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(185px, 1fr))', gap: '11px' }}>
                {[
                  { label: 'WON REVENUE', value: `₹${Number(periodWonRevenue).toLocaleString('en-IN')}`, detail: `${periodWonDeals.length} won deals`, color: '#059669', bg: '#ECFDF5' },
                  { label: 'OPEN PIPELINE', value: `₹${Number(activePipelineValue).toLocaleString('en-IN')}`, detail: `${openDeals.length} active deals`, color: '#2563EB', bg: '#EFF6FF' },
                  { label: 'CASH COLLECTED', value: `₹${Number(periodCollected).toLocaleString('en-IN')}`, detail: `${dateFilter} · verified payments`, color: '#7C3AED', bg: '#F5F3FF' },
                  { label: 'NEW LEADS', value: periodLeads.length, detail: `${periodDeals.length} deals created`, color: '#D97706', bg: '#FFFBEB' },
                  { label: 'OPEN SUPPORT', value: kpis.openTickets || 0, detail: `${pendingStaff.length} staff approvals`, color: '#E11D48', bg: '#FFF1F2' },
                ].map((card) => <article className="owner-kpi" key={card.label} style={{ background: card.bg, padding: '14px 16px', borderRadius: '14px', border: `1px solid ${card.color}33`, borderTop: `4px solid ${card.color}`, boxShadow: '0 6px 18px rgba(15,23,42,.04)' }}><div style={{ fontSize: '10px', letterSpacing: '.05em', fontWeight: 900, color: '#64748B' }}>{card.label}</div><div style={{ marginTop: '5px', color: card.color, fontSize: '21px', fontWeight: 900 }}>{card.value}</div><div style={{ marginTop: '4px', color: '#475569', fontSize: '11px', fontWeight: 700 }}>{card.detail}</div></article>)}
              </div>

              {overviewCharts}

              <section style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '14px' }}>
                <article className="owner-chart" style={{ color: '#F97316', background: 'linear-gradient(145deg,#FFF,#FFF7ED)', border: '1px solid #FED7AA', borderTop: '4px solid #F97316', borderRadius: '16px', padding: '17px', boxShadow: '0 8px 24px rgba(234,88,12,.06)' }}>
                  <h3 style={{ margin: 0, color: '#7C2D12', fontSize: '14px', fontWeight: 900 }}>Lead lifecycle</h3><p style={{ margin: '4px 0 14px', color: '#64748B', fontSize: '11px' }}>{dateFilter} · {periodLeads.length} leads · bar labels include estimated budget</p>
                  {leadLifecycleCounts.length ? <div style={{ display: 'flex', flexDirection: 'column', gap: '11px' }}>{leadLifecycleCounts.map((item, index) => { const colors = ['#F97316', '#4F46E5', '#0D9488', '#7C3AED', '#059669', '#E11D48']; const color = colors[index % colors.length]; return <div key={item.stage}><div style={{ display: 'flex', justifyContent: 'space-between', gap: '8px', marginBottom: '5px', color: '#334155', fontSize: '10px', fontWeight: 800 }}><span>{item.stage} · {item.count} ({Math.round(item.count / periodLeads.length * 100)}%)</span><span style={{ color }}>₹{Number(item.value).toLocaleString('en-IN')}</span></div><div style={{ height: '9px', background: '#FFEDD5', borderRadius: '99px', overflow: 'hidden' }}><div title={`${item.stage}: ${item.count} leads, estimated value ₹${Number(item.value).toLocaleString('en-IN')}`} style={{ width: `${item.count / periodLeads.length * 100}%`, height: '100%', borderRadius: '99px', background: `linear-gradient(90deg,${color},${color}AA)`, transition: 'width .7s ease' }} /></div></div>; })}</div> : <div className="owner-empty"><div className="owner-empty-icon" style={{ color: '#C2410C', background: '#FFEDD5' }}><Users size={20} /></div><strong style={{ color: '#7C2D12', fontSize: '12px' }}>No leads in {dateFilter.toLowerCase()}</strong><span style={{ maxWidth: '270px', marginTop: '4px', color: '#64748B', fontSize: '11px', lineHeight: 1.5 }}>This chart uses the selected date range. Change the range or add leads to view lifecycle and estimated-value distribution.</span><button type="button" onClick={() => navigateOwner('sales', 'sales-overview')}>Explore sales data <ChevronRight size={12} style={{ verticalAlign: 'middle' }} /></button></div>}
                </article>
                <article className="owner-chart" style={{ color: '#DB2777', background: 'linear-gradient(145deg,#FFF,#FDF2F8)', border: '1px solid #FBCFE8', borderTop: '4px solid #DB2777', borderRadius: '16px', padding: '17px', boxShadow: '0 8px 24px rgba(219,39,119,.06)' }}>
                  <h3 style={{ margin: 0, color: '#831843', fontSize: '14px', fontWeight: 900 }}>Receivables health</h3><p style={{ margin: '4px 0 14px', color: '#64748B', fontSize: '11px' }}>All company invoices · {invoices.length} records · status breakdown</p>
                  {invoices.length ? <div style={{ display: 'grid', gridTemplateColumns: '112px 1fr', alignItems: 'center', gap: '16px', minHeight: '150px' }}>{(() => { const overdue = invoices.filter((invoice: any) => invoice.status === 'Overdue' || (Number(invoice.balanceDue || 0) > 0 && invoice.dueDate && new Date(invoice.dueDate) < new Date())).length; const settled = invoices.filter((invoice: any) => ['Paid', 'Credited', 'Cancelled'].includes(invoice.status) || Number(invoice.balanceDue || 0) <= 0).length; const open = Math.max(0, invoices.length - overdue - settled); const total = invoices.length; return <><div role="img" aria-label={`${settled} settled, ${open} open, ${overdue} overdue invoices`} style={{ width: '108px', height: '108px', borderRadius: '50%', background: `conic-gradient(#059669 0 ${settled / total * 100}%, #F59E0B ${settled / total * 100}% ${(settled + open) / total * 100}%, #E11D48 ${(settled + open) / total * 100}% 100%)`, display: 'grid', placeItems: 'center' }}><div style={{ width: '68px', height: '68px', borderRadius: '50%', background: '#FFF', display: 'grid', placeContent: 'center', textAlign: 'center' }}><strong style={{ color: '#1E1B4B', fontSize: '20px' }}>{total}</strong><span style={{ color: '#64748B', fontSize: '8px', fontWeight: 900 }}>INVOICES</span></div></div><div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>{[['Settled', settled, '#059669'], ['Outstanding', open, '#F59E0B'], ['Overdue', overdue, '#E11D48']].map(([label, count, color]: any) => <div key={label} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', color: '#334155', fontSize: '11px', fontWeight: 800 }}><span style={{ display: 'flex', alignItems: 'center', gap: '7px' }}><i style={{ width: '9px', height: '9px', borderRadius: '50%', background: color }} />{label}</span><span style={{ color }}>{count}</span></div>)}</div></>; })()}</div> : <div className="owner-empty"><div className="owner-empty-icon" style={{ color: '#BE185D', background: '#FCE7F3' }}><Shield size={20} /></div><strong style={{ color: '#831843', fontSize: '12px' }}>Collections overview is ready</strong><span style={{ maxWidth: '270px', marginTop: '4px', color: '#64748B', fontSize: '11px', lineHeight: 1.5 }}>Settled, outstanding and overdue invoice counts will show once invoices are recorded.</span><button type="button" onClick={() => navigateOwner('finance', 'financial-overview')}>Open finance records <ChevronRight size={12} style={{ verticalAlign: 'middle' }} /></button></div>}
                  <div style={{ marginTop: '8px', padding: '9px 11px', borderRadius: '9px', background: '#FCE7F3', color: '#9D174D', fontSize: '11px', fontWeight: 800 }}>Outstanding balance · ₹{Number(invoices.reduce((sum: number, invoice: any) => sum + Math.max(0, Number(invoice.balanceDue || 0)), 0)).toLocaleString('en-IN')}</div>
                  {invoiceStatusCounts.length > 0 && <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', marginTop: '8px' }}>{invoiceStatusCounts.map((item) => <div key={item.status} style={{ display: 'grid', gridTemplateColumns: 'minmax(70px,1fr) auto auto', gap: '9px', alignItems: 'center', padding: '6px 8px', borderRadius: '8px', background: '#FFFFFFAA', color: '#475569', fontSize: '9px', fontWeight: 800 }}><span>{item.status}</span><span>{item.count} invoices</span><span style={{ color: '#BE185D' }}>Due ₹{Number(item.balance).toLocaleString('en-IN')}</span></div>)}</div>}
                </article>
              </section>

              <section style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(300px,1fr))', gap: '14px' }}>
                <article className="owner-chart" style={{ color: '#0891B2', background: 'linear-gradient(145deg,#FFF,#ECFEFF)', border: '1px solid #A5F3FC', borderTop: '4px solid #0891B2', borderRadius: '16px', padding: '17px', boxShadow: '0 8px 24px rgba(8,145,178,.06)' }}>
                  <h3 style={{ margin: 0, color: '#164E63', fontSize: '14px', fontWeight: 900 }}>Business activity trend</h3><p style={{ margin: '4px 0 8px', color: '#64748B', fontSize: '11px' }}>New leads, customers and deals · last six months</p>
                  <svg viewBox="0 0 620 190" role="img" aria-label="Monthly leads, customers and deals created during the last six months" style={{ display: 'block', width: '100%', minHeight: '150px' }}>
                    {[35, 75, 115, 155].map((y) => <line key={y} x1="28" y1={y} x2="605" y2={y} stroke="#CFFAFE" strokeDasharray="4 5" />)}
                    {trendMonths.map((month, index) => <g key={`growth-${month.label}-${index}`}><text x={37 + index * 96} y="181" fill="#64748B" fontSize="10">{month.label}</text>{([['leads', '#F97316'], ['customers', '#0D9488'], ['deals', '#7C3AED']] as const).map(([series, color], seriesIndex) => { const value = month[series]; const height = value / growthMax * 112; return <g key={series}><rect x={34 + index * 96 + seriesIndex * 15} y={160 - height} width="11" height={Math.max(1, height)} rx="4" fill={color}><title>{`${month.label} ${series}: ${value}`}</title></rect></g>; })}</g>)}
                  </svg>
                  <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap', marginBottom: '8px', fontSize: '9px', fontWeight: 900 }}>{[['Leads', '#F97316'], ['Customers', '#0D9488'], ['Deals', '#7C3AED']].map(([label, color]: any) => <span key={label} style={{ color }}><i style={{ display: 'inline-block', width: '8px', height: '8px', borderRadius: '3px', marginRight: '5px', background: color }} />{label}</span>)}</div>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3,1fr)', gap: '6px' }}>{trendMonths.map((month, index) => <div key={`growth-data-${index}`} style={{ padding: '7px', border: '1px solid #CFFAFE', borderRadius: '8px', background: '#FFFFFFB8' }}><strong style={{ display: 'block', marginBottom: '4px', color: '#164E63', fontSize: '9px' }}>{month.label}</strong><span style={{ color: '#C2410C', fontSize: '8px' }}>L {month.leads}</span><span style={{ marginLeft: '6px', color: '#0F766E', fontSize: '8px' }}>C {month.customers}</span><span style={{ marginLeft: '6px', color: '#6D28D9', fontSize: '8px' }}>D {month.deals}</span></div>)}</div>
                </article>

                <article className="owner-chart" style={{ color: '#7C3AED', background: 'linear-gradient(145deg,#FFF,#F5F3FF)', border: '1px solid #DDD6FE', borderTop: '4px solid #7C3AED', borderRadius: '16px', padding: '17px', boxShadow: '0 8px 24px rgba(124,58,237,.06)' }}>
                  <h3 style={{ margin: 0, color: '#4C1D95', fontSize: '14px', fontWeight: 900 }}>Lead source mix</h3><p style={{ margin: '4px 0 14px', color: '#64748B', fontSize: '11px' }}>{dateFilter} · {periodLeads.length} leads · {leadSources.length} channels</p>
                  {leadSources.length ? <div style={{ display: 'flex', flexDirection: 'column', gap: '11px' }}>{leadSources.map((item, index) => { const colors = ['#7C3AED', '#2563EB', '#F97316', '#0D9488', '#DB2777', '#059669']; const color = colors[index % colors.length]; return <div key={item.source}><div style={{ display: 'flex', justifyContent: 'space-between', gap: '8px', marginBottom: '5px', color: '#334155', fontSize: '10px', fontWeight: 800 }}><span>{item.source} · {item.count} leads</span><span style={{ color }}>{Math.round(item.count / periodLeads.length * 100)}%</span></div><div style={{ height: '9px', background: '#EDE9FE', borderRadius: '99px', overflow: 'hidden' }}><div title={`${item.source}: ${item.count} leads`} style={{ width: `${item.count / periodLeads.length * 100}%`, height: '100%', borderRadius: '99px', background: `linear-gradient(90deg,${color},${color}99)`, transition: 'width .65s ease' }} /></div></div>; })}</div> : <div className="owner-empty"><div className="owner-empty-icon" style={{ color: '#6D28D9', background: '#EDE9FE' }}><Users size={20} /></div><strong style={{ color: '#4C1D95', fontSize: '12px' }}>No lead sources in this range</strong><span style={{ marginTop: '4px', color: '#64748B', fontSize: '11px' }}>Lead-source counts and percentages will appear when leads are created.</span><button type="button" onClick={() => navigateOwner('sales', 'sales-overview')}>Open sales data <ChevronRight size={12} style={{ verticalAlign: 'middle' }} /></button></div>}
                </article>

                <article className="owner-chart" style={{ color: '#E11D48', background: 'linear-gradient(145deg,#FFF,#FFF1F2)', border: '1px solid #FECDD3', borderTop: '4px solid #E11D48', borderRadius: '16px', padding: '17px', boxShadow: '0 8px 24px rgba(225,29,72,.06)' }}>
                  <h3 style={{ margin: 0, color: '#881337', fontSize: '14px', fontWeight: 900 }}>Support workload</h3><p style={{ margin: '4px 0 14px', color: '#64748B', fontSize: '11px' }}>{dateFilter} · {periodTickets.length} tickets · high priority shown in red</p>
                  {ticketStatusCounts.length ? <div style={{ display: 'flex', flexDirection: 'column', gap: '11px' }}>{ticketStatusCounts.map((item, index) => { const colors = ['#E11D48', '#7C3AED', '#2563EB', '#0D9488', '#F59E0B', '#64748B']; const color = item.highPriority ? '#E11D48' : colors[index % colors.length]; const max = Math.max(1, ...ticketStatusCounts.map((entry) => entry.count)); return <div key={item.status}><div style={{ display: 'flex', justifyContent: 'space-between', gap: '8px', marginBottom: '5px', color: '#334155', fontSize: '10px', fontWeight: 800 }}><span>{item.status}</span><span style={{ color }}>{item.count} tickets · {item.highPriority} high/critical</span></div><div style={{ height: '9px', background: '#FFE4E6', borderRadius: '99px', overflow: 'hidden' }}><div title={`${item.status}: ${item.count} tickets; ${item.highPriority} high or critical`} style={{ width: `${item.count / max * 100}%`, height: '100%', borderRadius: '99px', background: `linear-gradient(90deg,${color},${color}99)`, transition: 'width .65s ease' }} /></div></div>; })}</div> : <div className="owner-empty"><div className="owner-empty-icon" style={{ color: '#BE123C', background: '#FFE4E6' }}><Bell size={20} /></div><strong style={{ color: '#881337', fontSize: '12px' }}>No support tickets in this range</strong><span style={{ marginTop: '4px', color: '#64748B', fontSize: '11px' }}>Ticket status and priority counts will show here when support requests arrive.</span><button type="button" onClick={() => navigateOwner('sales', 'support-reputation')}>Open support data <ChevronRight size={12} style={{ verticalAlign: 'middle' }} /></button></div>}
                </article>

                <article className="owner-chart" style={{ color: '#059669', background: 'linear-gradient(145deg,#FFF,#ECFDF5)', border: '1px solid #A7F3D0', borderTop: '4px solid #059669', borderRadius: '16px', padding: '17px', boxShadow: '0 8px 24px rgba(5,150,105,.06)' }}>
                  <h3 style={{ margin: 0, color: '#064E3B', fontSize: '14px', fontWeight: 900 }}>Payment status & value</h3><p style={{ margin: '4px 0 14px', color: '#64748B', fontSize: '11px' }}>{dateFilter} · {periodPayments.length} payments · values in INR</p>
                  {paymentStatusCounts.length ? <div style={{ display: 'flex', flexDirection: 'column', gap: '11px' }}>{paymentStatusCounts.map((item, index) => { const colors = ['#059669', '#F59E0B', '#2563EB', '#7C3AED', '#E11D48', '#64748B']; const color = colors[index % colors.length]; const max = Math.max(1, ...paymentStatusCounts.map((entry) => entry.value)); return <div key={item.status}><div style={{ display: 'flex', justifyContent: 'space-between', gap: '8px', marginBottom: '5px', color: '#334155', fontSize: '10px', fontWeight: 800 }}><span>{item.status} · {item.count} payments</span><span style={{ color }}>₹{Number(item.value).toLocaleString('en-IN')}</span></div><div style={{ height: '9px', background: '#D1FAE5', borderRadius: '99px', overflow: 'hidden' }}><div title={`${item.status}: ${item.count} payments, ₹${Number(item.value).toLocaleString('en-IN')}`} style={{ width: `${item.value > 0 ? item.value / max * 100 : item.count ? 8 : 0}%`, height: '100%', borderRadius: '99px', background: `linear-gradient(90deg,${color},${color}99)`, transition: 'width .65s ease' }} /></div></div>; })}</div> : <div className="owner-empty"><div className="owner-empty-icon" style={{ color: '#047857', background: '#D1FAE5' }}><CheckCircle2 size={20} /></div><strong style={{ color: '#064E3B', fontSize: '12px' }}>No payments in this range</strong><span style={{ marginTop: '4px', color: '#64748B', fontSize: '11px' }}>Payment status, counts and value totals will populate as payments are recorded.</span><button type="button" onClick={() => navigateOwner('finance', 'financial-overview')}>Open finance data <ChevronRight size={12} style={{ verticalAlign: 'middle' }} /></button></div>}
                </article>
              </section>

              <section style={{ background: '#FFF', padding: '18px', borderRadius: '15px', border: '1px solid #E2E8F0', boxShadow: '0 8px 24px rgba(30,41,59,.04)' }}>
                <div style={{ marginBottom: '12px' }}><h3 style={{ margin: 0, color: '#1E1B4B', fontSize: '15px', fontWeight: 900 }}>Company Reports & CSV Exports</h3><p style={{ margin: '4px 0 0', color: '#64748B', fontSize: '11px' }}>Download the current company scoped records from the database.</p></div>
                <div style={{ display: 'flex', gap: '9px', flexWrap: 'wrap' }}>
                  {[
                    ['Staff', users, 'company-staff.csv', '#4338CA', '#EEF2FF'], ['Customers', customers, 'company-customers.csv', '#0284C7', '#F0F9FF'], ['Leads', leads, 'company-leads.csv', '#D97706', '#FFFBEB'], ['Deals', deals, 'company-deals.csv', '#059669', '#ECFDF5'], ['Quotes', quotations, 'company-quotations.csv', '#7C3AED', '#F5F3FF'], ['Invoices', invoices, 'company-invoices.csv', '#4F46E5', '#EEF2FF'], ['Payments', payments, 'company-payments.csv', '#059669', '#ECFDF5'], ['Tickets', tickets, 'company-support-tickets.csv', '#E11D48', '#FFF1F2'],
                  ].map(([label, rows, filename, color, bg]: any) => <button key={filename} type="button" onClick={() => exportCsv(rows, filename)} style={{ padding: '9px 13px', borderRadius: '9px', border: `1px solid ${color}`, background: bg, color, fontWeight: 800, fontSize: '12px', cursor: 'pointer' }}>Export {label} ({rows.length})</button>)}
                </div>
              </section>
            </>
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

          {!['company-overview', 'business-alerts', 'admin-directory', 'company-profile', 'ownership-control', 'reports-bi', 'sales-followups', 'customer-documents', 'customer-overview', 'support-reputation', 'financial-overview', 'targets-okrs', 'approval-center', 'subscription-billing', 'security-audit', 'ai-insights'].includes(activeItem) && currentOwnerView && (
            <section className="owner-data-console" style={{ background: 'linear-gradient(145deg,#FFFFFF,#FCFCFF)', padding: '22px', borderRadius: '18px', border: '1px solid #DCE4F3', boxShadow: '0 12px 32px rgba(30,41,59,0.06)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px', flexWrap: 'wrap', marginBottom: '14px' }}>
                <div><h2 style={{ margin: 0, fontSize: '18px', fontWeight: 900, color: '#1E1B4B' }}>{currentOwnerView.title}</h2><p style={{ margin: '5px 0 0', fontSize: '12px', color: '#64748B' }}>{tenant.name || 'Your company'} · {visibleOwnerRows.length} of {currentOwnerView.rows.length} records · live company data</p></div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '7px', padding: '8px 10px', border: '1px solid #CBD5E1', borderRadius: '9px', background: '#F8FAFC' }}><Search size={14} color="#64748B" /><input aria-label="Search company records" value={recordSearch} onChange={(e) => setRecordSearch(e.target.value)} placeholder="Search records..." style={{ border: 0, outline: 0, background: 'transparent', fontSize: '12px', width: '170px' }} /></div>
                  {activeItem === 'employee-oversight' && <button type="button" disabled={!staff.length} onClick={() => { setResetTarget(staff[0] || null); setResetPassword(''); setConfirmResetPassword(''); }} style={{ padding: '8px 11px', borderRadius: '9px', border: '1px solid #C4B5FD', background: '#F5F3FF', color: '#6D28D9', fontWeight: 900, fontSize: '11px', cursor: 'pointer' }}><KeyRound size={13} style={{ verticalAlign: 'middle', marginRight: '5px' }} />Reset staff password</button>}
                  <button type="button" onClick={() => exportCsv(visibleOwnerRows, `${activeItem}-company-data.csv`)} style={{ padding: '8px 11px', borderRadius: '9px', border: '1px solid #C7D2FE', background: '#EEF2FF', color: '#3730A3', fontWeight: 800, fontSize: '12px', cursor: 'pointer' }}><Download size={13} style={{ verticalAlign: 'middle', marginRight: '5px' }} />Export CSV</button>
                </div>
              </div>
              {activeItem === 'branches-depts' && currentOwnerView.rows.length === 0 && <div style={{ padding: '14px', marginBottom: '12px', borderRadius: '10px', background: '#FFFBEB', color: '#92400E', fontSize: '12px' }}>No departments are configured in company settings yet. Department values currently assigned to staff are shown below.</div>}
              {activeItem === 'sales-overview' && <section style={{ display: 'grid', gap: '14px', margin: '4px 0 18px' }}>
                <div style={{ padding: '23px 25px', borderRadius: '18px', color: '#FFF', background: 'radial-gradient(circle at 85% 15%,rgba(129,140,248,.65),transparent 28%),linear-gradient(120deg,#171542,#3730A3 62%,#4F46E5)', boxShadow: '0 15px 34px rgba(49,46,129,.2)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '16px', flexWrap: 'wrap' }}>
                  <div><div style={{ color: '#DDD6FE', fontSize: '11px', fontWeight: 900, letterSpacing: '.12em' }}>OWNER SALES COMMAND</div><h2 style={{ margin: '5px 0', fontSize: '25px', fontWeight: 950 }}>Sales & Pipeline</h2><div style={{ color: '#E0E7FF', fontSize: '14px' }}>{tenant.name || 'Your company'} · tenant database · refreshed {lastSyncedAt ? lastSyncedAt.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }) : 'now'}</div></div>
                  <div style={{ display: 'flex', gap: '9px', flexWrap: 'wrap' }}><button type="button" onClick={() => openSalesEditor('lead')} style={{ display: 'inline-flex', alignItems: 'center', gap: '7px', padding: '11px 15px', border: '1px solid #FDE68A', borderRadius: '10px', color: '#312E81', background: 'linear-gradient(120deg,#FDE68A,#FBBF24)', boxShadow: '0 7px 18px #0F172A30', fontWeight: 900, cursor: 'pointer' }}><Plus size={16} />Add lead</button><button type="button" onClick={() => openSalesEditor('deal')} style={{ display: 'inline-flex', alignItems: 'center', gap: '7px', padding: '11px 15px', border: '1px solid #C4B5FD', borderRadius: '10px', color: '#FFF', background: '#FFFFFF1F', fontWeight: 900, cursor: 'pointer' }}><Plus size={16} />Add deal</button></div>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(175px,1fr))', gap: '11px' }}>{[
                  { label: 'TOTAL LEADS', value: leads.length, detail: `${leads.filter((lead: any) => !['Won','Lost'].includes(lead.lifecycleStage)).length} active opportunities`, color: '#D97706', bg: '#FFFBEB' },
                  { label: 'TOTAL DEALS', value: deals.length, detail: `${openDeals.length} open deals`, color: '#2563EB', bg: '#EFF6FF' },
                  { label: 'OPEN PIPELINE', value: `₹${Number(activePipelineValue).toLocaleString('en-IN')}`, detail: 'Current active deal value', color: '#7C3AED', bg: '#F5F3FF' },
                  { label: 'WON REVENUE', value: `₹${Number(deals.filter((deal: any) => deal.stage === 'Won').reduce((sum: number, deal: any) => sum + Number(deal.dealValue || 0), 0)).toLocaleString('en-IN')}`, detail: `${deals.filter((deal: any) => deal.stage === 'Won').length} deals won`, color: '#059669', bg: '#ECFDF5' },
                ].map((card) => <article key={card.label} className="owner-kpi" style={{ padding: '15px 16px', borderRadius: '14px', border: `1px solid ${card.color}35`, borderTop: `4px solid ${card.color}`, background: `linear-gradient(145deg,#FFF,${card.bg})`, boxShadow: '0 7px 18px rgba(30,41,59,.05)' }}><div style={{ color: '#64748B', fontSize: '10px', fontWeight: 900, letterSpacing: '.06em' }}>{card.label}</div><div style={{ margin: '6px 0 3px', color: card.color, fontSize: '22px', fontWeight: 950 }}>{card.value}</div><div style={{ color: '#475569', fontSize: '11px', fontWeight: 700 }}>{card.detail}</div></article>)}</div>
                <div style={{ padding: '18px 20px', border: '1px solid #DBEAFE', borderRadius: '15px', background: 'linear-gradient(145deg,#FFF,#F5F9FF)', boxShadow: '0 8px 22px rgba(37,99,235,.05)' }}><div style={{ display: 'flex', justifyContent: 'space-between', gap: '12px', flexWrap: 'wrap', alignItems: 'baseline' }}><div><h3 style={{ margin: 0, color: '#1E1B4B', fontSize: '17px', fontWeight: 900 }}>Deal stage distribution</h3><p style={{ margin: '4px 0 13px', color: '#64748B', fontSize: '12px' }}>Live deal count and value by stage</p></div><span style={{ color: '#4338CA', fontSize: '12px', fontWeight: 900 }}>{deals.length} database records</span></div>{deals.length ? <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(175px,1fr))', gap: '10px' }}>{[...new Set(deals.map((deal: any) => deal.stage || 'Unstaged'))].map((stage: any, index) => { const stageDeals = deals.filter((deal: any) => (deal.stage || 'Unstaged') === stage); const amount = stageDeals.reduce((sum: number, deal: any) => sum + Number(deal.dealValue || 0), 0); const palette = ['#4F46E5','#0284C7','#7C3AED','#D97706','#059669','#E11D48']; const color = palette[index % palette.length]; return <div key={stage} style={{ padding: '12px', border: `1px solid ${color}30`, borderRadius: '11px', background: `${color}09` }}><div style={{ display: 'flex', justifyContent: 'space-between', gap: '8px', color: '#334155', fontSize: '12px', fontWeight: 850 }}><span>{stage}</span><span style={{ color }}>{stageDeals.length}</span></div><div style={{ marginTop: '8px', height: '7px', borderRadius: '99px', background: '#E2E8F0', overflow: 'hidden' }}><div style={{ width: `${Math.max(6, stageDeals.length / deals.length * 100)}%`, height: '100%', borderRadius: '99px', background: `linear-gradient(90deg,${color},${color}99)`, transition: 'width .5s ease' }} /></div><div style={{ marginTop: '7px', color, fontSize: '12px', fontWeight: 900 }}>₹{amount.toLocaleString('en-IN')}</div></div>; })}</div> : <div style={{ padding: '16px', border: '1px dashed #C7D2FE', borderRadius: '12px', color: '#64748B', background: '#FFFFFFAA', textAlign: 'center', fontSize: '13px' }}>No deals yet. Add a deal to start tracking value, stage and progress.</div>}</div>
              </section>}
              {activeItem === 'branches-depts' && <section style={{ position: 'relative', overflow: 'hidden', display: 'grid', gridTemplateColumns: 'minmax(0,1fr) auto', alignItems: 'center', gap: '18px', margin: '0 0 15px', padding: '22px', border: '1px solid #C7D2FE', borderRadius: '17px', color: '#FFF', background: 'radial-gradient(circle at 88% 0%,rgba(250,204,21,.28),transparent 25%),linear-gradient(120deg,#1E1B4B 0%,#3730A3 56%,#4F46E5 100%)', boxShadow: '0 13px 28px rgba(49,46,129,.16)' }}><div><div style={{ color: '#FDE68A', fontSize: '11px', fontWeight: 900, letterSpacing: '.12em' }}>ORGANIZATION DIRECTORY</div><h3 style={{ margin: '6px 0', color: '#FFF', fontSize: '25px', fontWeight: 900 }}>Your company structure</h3><p style={{ margin: 0, color: '#E0E7FF', fontSize: '14px' }}>Explore locations, departments and teams configured for {tenant.name || 'your company'}.</p></div><div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'flex-end', gap: '9px' }}>{[['BRANCHES', (config.branches || []).length, '#FDE68A'],['DEPARTMENTS', (config.departments || []).length, '#A5F3FC'],['TEAMS', (config.teams || []).length, '#BBF7D0']].map(([label,value,color]) => <div key={label} style={{ minWidth: '95px', padding: '11px 13px', border: '1px solid #FFFFFF30', borderRadius: '12px', background: '#FFFFFF15', textAlign: 'center' }}><div style={{ color, fontSize: '10px', fontWeight: 900, letterSpacing: '.05em' }}>{label}</div><div style={{ marginTop: '3px', color: '#FFF', fontSize: '23px', fontWeight: 900 }}>{value}</div></div>)}</div></section>}
              {activeItem === 'employee-oversight' && <section style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '16px', margin: '0 0 15px', padding: '21px 23px', border: '1px solid #C7D2FE', borderRadius: '17px', color: '#FFF', background: 'radial-gradient(circle at 90% 0%,rgba(250,204,21,.3),transparent 24%),linear-gradient(115deg,#1E1B4B,#3730A3 58%,#4F46E5)', boxShadow: '0 14px 30px rgba(49,46,129,.17)' }}><div><div style={{ color: '#FDE68A', fontSize: '11px', fontWeight: 900, letterSpacing: '.12em' }}>PEOPLE · ACCESS CONTROL</div><h3 style={{ margin: '5px 0', color: '#FFF', fontSize: '25px', fontWeight: 900 }}>Company staff directory</h3><p style={{ margin: 0, color: '#E0E7FF', fontSize: '14px' }}>Review complete employee records and manage account access for {tenant.name || 'your company'}.</p></div><div style={{ display: 'flex', alignItems: 'center', gap: '10px', padding: '12px 15px', border: '1px solid #FFFFFF35', borderRadius: '13px', background: '#FFFFFF18' }}><Users size={20} color="#FDE68A" /><div><strong style={{ display: 'block', fontSize: '22px', lineHeight: 1 }}>{staff.length}</strong><span style={{ color: '#E0E7FF', fontSize: '11px', fontWeight: 800 }}>TEAM MEMBERS</span></div></div></section>}
              <div style={{ display: 'flex', justifyContent: 'flex-end', alignItems: 'center', gap: '10px', flexWrap: 'wrap', margin: '0 0 12px' }}><div role="group" aria-label="Record display mode" style={{ display: 'flex', gap: '3px', padding: '3px', border: '1px solid #C7D2FE', borderRadius: '10px', background: '#F5F3FF' }}><button type="button" aria-pressed={ownerDataDisplayMode === 'table'} onClick={() => setOwnerDataDisplayMode('table')} style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', padding: '8px 12px', border: 0, borderRadius: '8px', color: ownerDataDisplayMode === 'table' ? '#FFF' : '#3730A3', background: ownerDataDisplayMode === 'table' ? 'linear-gradient(120deg,#30246D,#4F46E5)' : 'transparent', fontSize: '12px', fontWeight: 900, cursor: 'pointer' }}><Table2 size={15} />Table</button><button type="button" aria-pressed={ownerDataDisplayMode === 'cards'} onClick={() => setOwnerDataDisplayMode('cards')} style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', padding: '8px 12px', border: 0, borderRadius: '8px', color: ownerDataDisplayMode === 'cards' ? '#FFF' : '#3730A3', background: ownerDataDisplayMode === 'cards' ? 'linear-gradient(120deg,#30246D,#4F46E5)' : 'transparent', fontSize: '12px', fontWeight: 900, cursor: 'pointer' }}><LayoutGrid size={15} />Cards</button></div></div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(155px, 1fr))', gap: '9px', marginBottom: '14px' }}>
                {(activeItem === 'employee-oversight' ? [
                  ['Total employees', staff.length, '#4F46E5', '#EEF2FF'], ['Active accounts', staff.filter((user: any) => user.isActive !== false && user.accountStatus === 'Approved').length, '#059669', '#ECFDF5'], ['Pending approval', staff.filter((user: any) => user.accountStatus === 'Pending').length, '#D97706', '#FFFBEB'], ['Sales managers', staff.filter((user: any) => user.role === 'Sales Manager').length, '#0284C7', '#F0F9FF'], ['Sales executives', staff.filter((user: any) => user.role === 'Sales Executive').length, '#7C3AED', '#F5F3FF'],
                ] : activeItem === 'branches-depts' ? [
                  ['Branches', (config.branches || []).length, '#4F46E5', '#EEF2FF'], ['Departments', (config.departments || []).length, '#0284C7', '#F0F9FF'], ['Teams', (config.teams || []).length, '#059669', '#ECFDF5'], ['Company staff', staff.length, '#7C3AED', '#F5F3FF'], ['Configured records', currentOwnerView.rows.length, '#D97706', '#FFFBEB'],
                ] : [
                  ['Company staff', staff.length, '#4338CA', '#EEF2FF'], ['Customers', customers.length, '#0284C7', '#F0F9FF'], ['Sales leads', leads.length, '#D97706', '#FFFBEB'], ['Deals', deals.length, '#059669', '#ECFDF5'], ['Open tickets', kpis.openTickets || 0, '#E11D48', '#FFF1F2'],
                ]).map(([label, value, color, bg]: any) => <div key={label} style={{ padding: '12px 14px', borderRadius: '12px', background: `linear-gradient(145deg,#FFF,${bg})`, border: `1px solid ${color}20`, borderLeft: `4px solid ${color}`, boxShadow: '0 5px 14px rgba(15,23,42,.035)' }}><div style={{ fontSize: '11px', color: '#64748B', fontWeight: 900, textTransform: 'uppercase', letterSpacing: '.04em' }}>{label}</div><div style={{ fontSize: '22px', fontWeight: 900, color, marginTop: '4px' }}>{value}</div></div>)}
              </div>
              {activeItem === 'roles-authority' && <div style={{ display: 'grid', gap: '14px', marginBottom: '18px', animation: 'ownerFadeUp .45s ease both' }}>
                <section style={{ padding: '19px', borderRadius: '16px', color: '#FFF', background: 'radial-gradient(circle at 92% 0%,rgba(34,211,238,.27),transparent 28%),linear-gradient(115deg,#1E1B4B,#3730A3 60%,#4F46E5)', boxShadow: '0 12px 26px rgba(49,46,129,.14)' }}>
                  <div style={{ color: '#C7D2FE', fontSize: '11px', fontWeight: 900, letterSpacing: '.1em' }}>SALES ORGANIZATION</div><h3 style={{ margin: '4px 0', fontSize: '22px', fontWeight: 900 }}>Manager & team breakdown</h3><div style={{ color: '#E0E7FF', fontSize: '14px' }}>See each manager’s assigned Sales Executives and unassigned staff at a glance.</div>
                </section>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(170px,1fr))', gap: '10px' }}>
                  {[
                    ['SALES MANAGERS', salesManagers.length, '#4F46E5', '#EEF2FF'],
                    ['SALES EXECUTIVES', salesExecutives.length, '#0284C7', '#F0F9FF'],
                    ['ASSIGNED TO MANAGERS', assignedExecutiveIds.size, '#059669', '#ECFDF5'],
                    ['UNASSIGNED / UNMATCHED', unassignedSalesExecutives.length, '#D97706', '#FFFBEB'],
                  ].map(([label, value, color, bg]: any) => <article key={label} style={{ padding: '13px 15px', border: `1px solid ${color}30`, borderTop: `3px solid ${color}`, borderRadius: '12px', background: `linear-gradient(145deg,#FFF,${bg})`, boxShadow: '0 5px 15px rgba(15,23,42,.04)' }}><div style={{ color: '#64748B', fontSize: '11px', fontWeight: 900 }}>{label}</div><div style={{ marginTop: '4px', color, fontSize: '24px', fontWeight: 900 }}>{value}</div></article>)}
                </div>
                <section style={{ padding: '18px', borderRadius: '15px', border: '1px solid #DCE4F3', background: 'linear-gradient(145deg,#FFF,#F8FAFF)', boxShadow: '0 7px 19px rgba(30,41,59,.04)' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'end', gap: '10px', flexWrap: 'wrap', marginBottom: '13px' }}><div><h3 style={{ margin: 0, color: '#1E1B4B', fontSize: '19px', fontWeight: 900 }}>Teams by manager</h3><p style={{ margin: '4px 0 0', color: '#64748B', fontSize: '13px' }}>Choose table or card view. Manager totals and assigned Sales Executives use live company records.</p></div><div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '9px' }}><span style={{ padding: '7px 11px', borderRadius: '99px', color: '#3730A3', background: '#EEF2FF', fontSize: '12px', fontWeight: 900 }}>{salesManagers.length} managers · {salesExecutives.length} executives</span><div role="group" aria-label="Team display mode" style={{ display: 'flex', gap: '3px', padding: '3px', border: '1px solid #C7D2FE', borderRadius: '10px', background: '#F5F3FF' }}><button type="button" aria-pressed={teamDisplayMode === 'table'} onClick={() => setTeamDisplayMode('table')} style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', padding: '8px 11px', border: 0, borderRadius: '8px', color: teamDisplayMode === 'table' ? '#FFF' : '#3730A3', background: teamDisplayMode === 'table' ? 'linear-gradient(120deg,#3730A3,#4F46E5)' : 'transparent', boxShadow: teamDisplayMode === 'table' ? '0 3px 8px #4338CA35' : 'none', fontSize: '12px', fontWeight: 900, cursor: 'pointer' }}><Table2 size={15} />Table</button><button type="button" aria-pressed={teamDisplayMode === 'cards'} onClick={() => setTeamDisplayMode('cards')} style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', padding: '8px 11px', border: 0, borderRadius: '8px', color: teamDisplayMode === 'cards' ? '#FFF' : '#3730A3', background: teamDisplayMode === 'cards' ? 'linear-gradient(120deg,#3730A3,#4F46E5)' : 'transparent', boxShadow: teamDisplayMode === 'cards' ? '0 3px 8px #4338CA35' : 'none', fontSize: '12px', fontWeight: 900, cursor: 'pointer' }}><LayoutGrid size={15} />Cards</button></div></div></div>
                  {teamDisplayMode === 'table' && <div style={{ overflowX: 'auto', border: '1px solid #DCE4F3', borderRadius: '12px', boxShadow: '0 5px 16px rgba(15,23,42,.035)' }}><table style={{ width: '100%', minWidth: '790px', borderCollapse: 'collapse', fontSize: '13px' }}><thead><tr style={{ textAlign: 'left', color: '#334155', background: 'linear-gradient(90deg,#EDE9FE,#EFF6FF)' }}>{['Manager', 'Department', 'Sales executives', 'Team size', 'Status'].map((heading) => <th key={heading} style={{ padding: '13px 14px', fontSize: '11px', fontWeight: 900, textTransform: 'uppercase', letterSpacing: '.05em' }}>{heading}</th>)}</tr></thead><tbody>{managerTeams.filter(({ manager, executives }: any) => !recordSearch || `${manager.name} ${manager.email} ${manager.department} ${executives.map((employee: any) => `${employee.name} ${employee.email} ${employee.employeeId}`).join(' ')}`.toLowerCase().includes(recordSearch.toLowerCase())).map(({ manager, executives }: any, index: number) => <tr key={manager._id} style={{ borderTop: '1px solid #E2E8F0', background: index % 2 ? '#FCFCFF' : '#FFF' }}><td style={{ padding: '14px', minWidth: '190px' }}><strong style={{ display: 'block', color: '#1E1B4B', fontSize: '14px' }}>{manager.name}</strong><span style={{ display: 'block', marginTop: '3px', color: '#64748B', fontSize: '12px' }}>{manager.employeeId || 'Sales Manager'} · {manager.email}</span></td><td style={{ padding: '14px', color: '#334155' }}>{manager.department || 'Sales'}</td><td style={{ padding: '10px 14px', minWidth: '290px' }}>{executives.length ? <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>{executives.map((employee: any) => <span key={employee._id} title={`${employee.employeeId || 'No employee ID'} · ${employee.email}`} style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', padding: '6px 9px', border: '1px solid #BAE6FD', borderRadius: '8px', color: '#075985', background: '#F0F9FF', fontSize: '12px', fontWeight: 800 }}>{employee.name}<small style={{ color: '#64748B', fontSize: '10px' }}>{employee.employeeId || ''}</small></span>)}</div> : <span style={{ color: '#94A3B8', fontSize: '12px' }}>No executives assigned</span>}</td><td style={{ padding: '14px' }}><span style={{ display: 'inline-flex', minWidth: '34px', justifyContent: 'center', padding: '5px 9px', borderRadius: '99px', color: '#3730A3', background: '#EEF2FF', fontSize: '13px', fontWeight: 900 }}>{executives.length}</span></td><td style={{ padding: '14px' }}><span style={{ padding: '5px 9px', borderRadius: '99px', color: manager.isActive === false ? '#BE123C' : manager.accountStatus === 'Pending' ? '#B45309' : '#047857', background: manager.isActive === false ? '#FFF1F2' : manager.accountStatus === 'Pending' ? '#FFFBEB' : '#ECFDF5', fontSize: '11px', fontWeight: 900 }}>{manager.isActive === false ? 'Suspended' : manager.accountStatus || 'Approved'}</span></td></tr>)}{unassignedSalesExecutives.length > 0 && (!recordSearch || unassignedSalesExecutives.some((employee: any) => `${employee.name} ${employee.email} ${employee.employeeId} ${employee.reportingManagerName || ''}`.toLowerCase().includes(recordSearch.toLowerCase()))) && <tr style={{ borderTop: '2px solid #FCD34D', background: '#FFFBEB' }}><td style={{ padding: '14px', color: '#92400E', fontWeight: 900 }}>Unassigned / unmatched</td><td style={{ padding: '14px', color: '#92400E', fontSize: '12px' }}>Needs manager review</td><td style={{ padding: '10px 14px' }}><div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>{unassignedSalesExecutives.filter((employee: any) => !recordSearch || `${employee.name} ${employee.email} ${employee.employeeId} ${employee.reportingManagerName || ''}`.toLowerCase().includes(recordSearch.toLowerCase())).map((employee: any) => <span key={employee._id} title={`${employee.email} · recorded manager: ${employee.reportingManagerName || 'none'}`} style={{ padding: '6px 9px', border: '1px solid #FCD34D', borderRadius: '8px', color: '#92400E', background: '#FFF', fontSize: '12px', fontWeight: 800 }}>{employee.name}</span>)}</div></td><td style={{ padding: '14px' }}><span style={{ padding: '5px 9px', borderRadius: '99px', color: '#B45309', background: '#FEF3C7', fontSize: '13px', fontWeight: 900 }}>{unassignedSalesExecutives.length}</span></td><td style={{ padding: '14px', color: '#92400E', fontSize: '12px' }}>Review assignment</td></tr>}{managerTeams.length === 0 && unassignedSalesExecutives.length === 0 && <tr><td colSpan={5} style={{ padding: '24px', textAlign: 'center', color: '#64748B' }}>No Sales Manager or Sales Executive records are available.</td></tr>}</tbody></table></div>}
                  {teamDisplayMode === 'cards' && (managerTeams.length > 0 ? <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(310px,1fr))', gap: '11px' }}>{managerTeams.filter(({ manager, executives }: any) => !recordSearch || `${manager.name} ${manager.email} ${manager.department} ${executives.map((employee: any) => `${employee.name} ${employee.email} ${employee.employeeId}`).join(' ')}`.toLowerCase().includes(recordSearch.toLowerCase())).map(({ manager, executives }: any, index: number) => {
                    const teamColor = ['#4F46E5', '#0891B2', '#7C3AED', '#059669'][index % 4];
                    const maxTeamSize = Math.max(1, ...managerTeams.map((team: any) => team.executives.length));
                    return <details key={manager._id} style={{ overflow: 'hidden', border: `1px solid ${teamColor}35`, borderRadius: '12px', background: '#FFF', boxShadow: '0 4px 12px rgba(15,23,42,.035)' }}>
                      <summary style={{ display: 'grid', gridTemplateColumns: 'minmax(0,1fr) auto', gap: '12px', alignItems: 'center', padding: '14px', cursor: 'pointer', listStyle: 'none' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0 }}><div style={{ width: '40px', height: '40px', flexShrink: 0, display: 'grid', placeItems: 'center', borderRadius: '12px', color: teamColor, background: `${teamColor}15`, fontSize: '16px', fontWeight: 900 }}>{String(manager.name || 'M').trim().charAt(0).toUpperCase()}</div><div style={{ minWidth: 0 }}><div style={{ color: '#1E1B4B', fontSize: '15px', fontWeight: 900, overflowWrap: 'anywhere' }}>{manager.name}</div><div style={{ marginTop: '3px', color: '#64748B', fontSize: '12px' }}>{manager.department || 'Sales'} · {manager.employeeId || 'Manager'}</div></div></div>
                        <div style={{ minWidth: '90px', textAlign: 'right' }}><strong style={{ display: 'block', color: teamColor, fontSize: '21px', lineHeight: 1.1 }}>{executives.length}</strong><span style={{ color: '#64748B', fontSize: '11px', fontWeight: 800 }}>{executives.length === 1 ? 'executive' : 'executives'}</span></div>
                        <div style={{ gridColumn: '1 / -1', height: '7px', overflow: 'hidden', borderRadius: '99px', background: '#E2E8F0' }}><div style={{ width: `${executives.length / maxTeamSize * 100}%`, height: '100%', borderRadius: '99px', background: `linear-gradient(90deg,${teamColor},${teamColor}AA)`, transition: 'width .5s ease' }} /></div>
                      </summary>
                      <div style={{ padding: '0 14px 13px', borderTop: '1px solid #EEF2F7' }}>{executives.length ? <div style={{ display: 'grid', gap: '7px', paddingTop: '10px' }}>{executives.map((employee: any) => <div key={employee._id} style={{ display: 'grid', gridTemplateColumns: 'minmax(0,1fr) auto', alignItems: 'center', gap: '8px', padding: '9px 10px', borderRadius: '9px', background: '#F8FAFC' }}><div style={{ minWidth: 0 }}><strong style={{ display: 'block', color: '#1E293B', fontSize: '13px' }}>{employee.name}</strong><span style={{ display: 'block', marginTop: '2px', color: '#64748B', fontSize: '11px', overflowWrap: 'anywhere' }}>{employee.employeeId || 'No employee ID'} · {employee.email}</span></div><span style={{ padding: '4px 7px', borderRadius: '99px', color: employee.isActive === false ? '#BE123C' : employee.accountStatus === 'Pending' ? '#B45309' : '#047857', background: employee.isActive === false ? '#FFF1F2' : employee.accountStatus === 'Pending' ? '#FFFBEB' : '#ECFDF5', fontSize: '10px', fontWeight: 900 }}>{employee.isActive === false ? 'Suspended' : employee.accountStatus || 'Approved'}</span></div>)}</div> : <div style={{ paddingTop: '12px', color: '#64748B', fontSize: '13px' }}>No Sales Executives are currently assigned to this manager.</div>}</div>
                    </details>;
                  })}</div> : <div style={{ padding: '22px', borderRadius: '11px', border: '1px dashed #CBD5E1', color: '#64748B', background: '#F8FAFC', textAlign: 'center', fontSize: '14px' }}>No Sales Managers are listed in this company yet.</div>)}
                  {teamDisplayMode === 'cards' && unassignedSalesExecutives.length > 0 && (!recordSearch || unassignedSalesExecutives.some((employee: any) => `${employee.name} ${employee.email} ${employee.employeeId} ${employee.reportingManagerName || ''}`.toLowerCase().includes(recordSearch.toLowerCase()))) && <details style={{ marginTop: '11px', overflow: 'hidden', border: '1px solid #FCD34D', borderRadius: '12px', background: '#FFFBEB' }}><summary style={{ padding: '13px 15px', color: '#92400E', cursor: 'pointer', fontSize: '14px', fontWeight: 900 }}>{unassignedSalesExecutives.length} Sales Executive{unassignedSalesExecutives.length === 1 ? '' : 's'} without a matching company manager · expand to review</summary><div style={{ display: 'grid', gap: '7px', padding: '0 13px 13px' }}>{unassignedSalesExecutives.filter((employee: any) => !recordSearch || `${employee.name} ${employee.email} ${employee.employeeId} ${employee.reportingManagerName || ''}`.toLowerCase().includes(recordSearch.toLowerCase())).map((employee: any) => <div key={employee._id} style={{ padding: '10px', borderRadius: '9px', background: '#FFF' }}><strong style={{ color: '#1E293B', fontSize: '13px' }}>{employee.name}</strong><div style={{ marginTop: '3px', color: '#64748B', fontSize: '11px' }}>{employee.employeeId || 'No employee ID'} · {employee.email}</div>{employee.reportingManagerName && <div style={{ marginTop: '4px', color: '#92400E', fontSize: '11px' }}>Recorded manager name: {employee.reportingManagerName} (not matched to a manager in this company)</div>}</div>)}</div></details>}
                  <p style={{ margin: '12px 0 0', color: '#64748B', fontSize: '11px', lineHeight: 1.5 }}>Teams use the reporting manager ID/name on live company employee records. Missing or unmatched managers are shown separately for review.</p>
                </section>
              </div>}
              {activeItem === 'sales-overview' && ownerDataDisplayMode === 'table' && <div className="owner-sales-table-wrap"><table className="owner-sales-table"><thead><tr>{['Record','Company & contact','Stage','Value','Owner & date','Actions'].map((heading) => <th key={heading}>{heading}</th>)}</tr></thead><tbody>{visibleOwnerRows.map((row: any, index: number) => <tr key={row._id || index}>
                <td data-label="Record"><span className={`owner-sales-kind ${row.recordType}`}>{row.Type}</span><strong>{row.Name}</strong><small>{row.Product}</small></td>
                <td data-label="Company & contact"><strong>{row.Company}</strong><small>{row.Contact}</small></td>
                <td data-label="Stage"><span className="owner-sales-stage">{row.Stage}</span><small>{row.Priority !== '—' ? `${row.Priority} priority` : 'Deal status'}</small></td>
                <td data-label="Value"><strong className="owner-sales-value">₹{Number(row.Value || 0).toLocaleString('en-IN')}</strong><small>{row.recordType === 'lead' ? 'Estimated budget' : 'Deal amount'}</small></td>
                <td data-label="Owner & date"><strong>{row.Owner}</strong><small>{row.Date ? new Date(row.Date).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : '—'}</small></td>
                <td data-label="Actions"><div className="owner-sales-actions"><button type="button" onClick={() => setSalesDetails(row.sourceRecord)} className="employee-action-button view">Details</button><button type="button" onClick={() => openSalesEditor(row.recordType, row.sourceRecord)} className="employee-action-button edit">Edit</button><button type="button" onClick={() => { setSalesDeleteTarget({ _id: row._id, recordType: row.recordType, name: row.Name }); setSalesDeleteConfirm(''); }} className="employee-action-button delete">Delete</button></div></td>
              </tr>)}{visibleOwnerRows.length === 0 && <tr><td colSpan={6} className="employee-empty-cell"><div style={{ display: 'grid', justifyItems: 'center', gap: '8px' }}><strong style={{ color: '#1E1B4B', fontSize: '16px' }}>{recordSearch ? 'No matching sales records' : 'Your sales pipeline is ready to start'}</strong><span>{recordSearch ? 'Try another search term.' : 'Add a lead or deal to begin tracking your company opportunities.'}</span>{!recordSearch && <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', justifyContent: 'center' }}><button type="button" onClick={() => openSalesEditor('lead')} className="employee-action-button edit">+ Add lead</button><button type="button" onClick={() => openSalesEditor('deal')} className="employee-action-button view">+ Add deal</button></div>}</div></td></tr>}</tbody></table></div>}
              {activeItem === 'employee-oversight' && ownerDataDisplayMode === 'table' && <div className="owner-employee-table-wrap"><table className="owner-employee-table"><thead><tr>{['Employee','Contact','Role & team','Access','Employment profile','Owner actions'].map((heading) => <th key={heading}>{heading}</th>)}</tr></thead><tbody>{visibleOwnerRows.map((row: any, index: number) => {
                const staffUser = staff.find((user: any) => String(user._id) === String(row._id));
                const formatDate = (value: any) => value && value !== 'Never' && !Number.isNaN(new Date(value).getTime()) ? new Date(value).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : value || 'Never';
                const staffActions = { display: 'flex', flexWrap: 'wrap' as const, gap: '6px' };
                return <tr key={row._id || index}>
                  <td data-label="Employee"><strong className="employee-primary-text">{row.Name}</strong><span className="employee-secondary-text">{row['Employee ID']}</span></td>
                  <td data-label="Contact"><strong>{row.Email}</strong><span className="employee-secondary-text">{row.Mobile}</span></td>
                  <td data-label="Role & team"><strong>{row.Role}</strong><span className="employee-secondary-text">{row.Department} · {row.Designation}</span><span className="employee-secondary-text">Reports to: {row['Reporting manager']}</span></td>
                  <td data-label="Access"><span className={`employee-status-pill ${row.Status === 'Approved' ? 'is-approved' : row.Status === 'Suspended' || row.Status === 'Rejected' ? 'is-paused' : 'is-pending'}`}>{row.Status}</span><span className="employee-secondary-text">Availability: {row.Availability}</span></td>
                  <td data-label="Employment profile"><strong>Target: {Number(row['Monthly target'] || 0).toLocaleString('en-IN')}</strong><span className="employee-secondary-text">Joined: {formatDate(row['Joined On'])} · Last login: {formatDate(row['Last login'])}</span><span className="employee-secondary-text employee-permissions">Permissions: {row.Permissions}</span></td>
                  <td data-label="Owner actions"><div style={staffActions}><button type="button" className="employee-action-button view" onClick={() => setStaffDetails(staffUser || row)}>Details</button><button type="button" className="employee-action-button edit" onClick={() => { if (staffUser) openStaffEditor(staffUser); }}>Edit</button><button type="button" className="employee-action-button delete" disabled={saving} onClick={() => { if (staffUser) { setDeleteStaffTarget(staffUser); setDeleteStaffEmail(''); } }}>Delete</button><button type="button" className="employee-action-button access" disabled={saving} onClick={() => setStaffAccessChange({ _id: row._id, name: row.Name, email: row.Email, activate: row.Status !== 'Approved' })}>{row.Status === 'Approved' ? 'Suspend' : 'Activate'}</button></div></td>
                </tr>;
              })}{visibleOwnerRows.length === 0 && <tr><td colSpan={6} className="employee-empty-cell">{recordSearch ? 'No staff records match this search.' : 'No staff records are available.'}</td></tr>}</tbody></table></div>}
              {ownerDataDisplayMode === 'table' && activeItem !== 'employee-oversight' && activeItem !== 'sales-overview' ? <div style={{ overflowX: 'auto', border: '1px solid #DCE4F3', borderRadius: '13px', boxShadow: '0 8px 22px rgba(30,41,59,.055)' }}><table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '14px', minWidth: '680px' }}>
                <thead><tr style={{ textAlign: 'left', background: 'linear-gradient(90deg,#EEF2FF,#F8FAFC)', color: '#475569' }}>{ownerColumns.map((key) => <th key={key} style={{ padding: '12px', fontSize: '9px', textTransform: 'uppercase', letterSpacing: '.07em' }}>{key}</th>)}{['approval-center', 'employee-oversight'].includes(activeItem) && <th style={{ padding: '12px', fontSize: '9px', textTransform: 'uppercase', letterSpacing: '.07em' }}>Owner actions</th>}</tr></thead>
                <tbody>{visibleOwnerRows.map((row: any, index: number) => <tr key={`${row._id || row.Reference || row.Ticket || row.Name || index}`} style={{ borderTop: '1px solid #E2E8F0', background: index % 2 ? '#FCFCFF' : '#FFF' }}>{ownerColumns.map((key, cell) => { const value = row[key]; const isDate = /Date|On|login/i.test(key) && value && value !== 'Never'; return <td key={cell} style={{ padding: '11px 12px', color: '#334155', maxWidth: '300px', overflowWrap: 'anywhere' }}>{value === null || value === undefined || value === '' ? '—' : isDate ? new Date(value).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : typeof value === 'object' ? (value instanceof Date ? value.toLocaleDateString('en-IN') : JSON.stringify(value)) : String(value)}</td>; })}{activeItem === 'approval-center' && <td style={{ padding: '9px 12px', whiteSpace: 'nowrap' }}><div style={{ display: 'flex', gap: '6px' }}><button type="button" disabled={saving} onClick={() => void handleOwnerApproval(row, 'approve')} style={{ padding: '6px 9px', border: '1px solid #86EFAC', borderRadius: '7px', color: '#166534', background: '#F0FDF4', fontSize: '10px', fontWeight: 900, cursor: 'pointer' }}>Approve</button><button type="button" disabled={saving} onClick={() => void handleOwnerApproval(row, 'reject')} style={{ padding: '6px 9px', border: '1px solid #FDA4AF', borderRadius: '7px', color: '#BE123C', background: '#FFF1F2', fontSize: '10px', fontWeight: 900, cursor: 'pointer' }}>Reject</button></div></td>}{activeItem === 'employee-oversight' && <td style={{ minWidth: '265px', padding: '9px 12px' }}><div style={{ display: 'flex', flexWrap: 'wrap', gap: '5px' }}><button type="button" onClick={() => setStaffDetails(staff.find((user: any) => String(user._id) === String(row._id)) || row)} style={{ padding: '6px 8px', border: '1px solid #C7D2FE', borderRadius: '7px', color: '#3730A3', background: '#EEF2FF', fontSize: '10px', fontWeight: 900, cursor: 'pointer' }}>Details</button><button type="button" onClick={() => { const user = staff.find((item: any) => String(item._id) === String(row._id)); if (user) openStaffEditor(user); }} style={{ padding: '6px 8px', border: '1px solid #BAE6FD', borderRadius: '7px', color: '#075985', background: '#F0F9FF', fontSize: '10px', fontWeight: 900, cursor: 'pointer' }}>Edit</button><button type="button" disabled={saving} onClick={() => { const user = staff.find((item: any) => String(item._id) === String(row._id)); if (user) { setDeleteStaffTarget(user); setDeleteStaffEmail(''); } }} style={{ padding: '6px 8px', border: '1px solid #FDA4AF', borderRadius: '7px', color: '#BE123C', background: '#FFF1F2', fontSize: '10px', fontWeight: 900, cursor: 'pointer' }}>Delete</button>{row.Status === 'Approved' ? <button type="button" disabled={saving} onClick={() => setStaffAccessChange({ _id: row._id, name: row.Name, email: row.Email, activate: false })} style={{ padding: '6px 8px', border: '1px solid #FDE68A', borderRadius: '7px', color: '#92400E', background: '#FFFBEB', fontSize: '10px', fontWeight: 900, cursor: 'pointer' }}>Suspend</button> : <button type="button" disabled={saving} onClick={() => setStaffAccessChange({ _id: row._id, name: row.Name, email: row.Email, activate: true })} style={{ padding: '6px 8px', border: '1px solid #86EFAC', borderRadius: '7px', color: '#166534', background: '#F0FDF4', fontSize: '10px', fontWeight: 900, cursor: 'pointer' }}>Activate</button>}</div></td>}</tr>)}
                  {visibleOwnerRows.length === 0 && <tr><td colSpan={ownerColumns.length + (['approval-center', 'employee-oversight'].includes(activeItem) ? 1 : 0)} style={{ textAlign: 'center', padding: '28px', color: '#64748B' }}>{recordSearch ? 'No records match your search.' : activeItem === 'approval-center' ? 'You are all caught up. No approvals need your attention.' : 'No company records available yet.'}</td></tr>}</tbody>
              </table></div> : <div className="owner-record-grid" style={{ display: (activeItem === 'employee-oversight' || activeItem === 'sales-overview') && ownerDataDisplayMode === 'table' ? 'none' : 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(275px,1fr))', gap: '13px' }}>{visibleOwnerRows.map((row: any, index: number) => { const title = row.Name || row.Item || row.Ticket || row.Reference || row.Type || `Company record ${index + 1}`; const tone = row.Type === 'Branch' ? { color: '#4338CA', bg: '#EEF2FF' } : row.Type === 'Department' ? { color: '#0284C7', bg: '#F0F9FF' } : row.Type === 'Team' ? { color: '#059669', bg: '#ECFDF5' } : { color: '#7C3AED', bg: '#F5F3FF' }; return <article key={`${row._id || row.Reference || row.Ticket || title}-${index}`} className="owner-record-card" style={{ overflow: 'hidden', border: `1px solid ${tone.color}32`, borderTop: `4px solid ${tone.color}`, borderRadius: '14px', background: 'linear-gradient(145deg,#FFFFFF,#FBFCFF)', boxShadow: '0 7px 18px rgba(30,41,59,.055)' }}><div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '10px', padding: '15px 16px 12px', borderBottom: '1px solid #EEF2F7' }}><div style={{ minWidth: 0 }}><span style={{ display: 'inline-block', marginBottom: '7px', padding: '4px 8px', borderRadius: '99px', color: tone.color, background: tone.bg, fontSize: '10px', fontWeight: 900, textTransform: 'uppercase', letterSpacing: '.04em' }}>{row.Type || row.Role || 'Company record'}</span><h3 style={{ margin: 0, color: '#1E1B4B', fontSize: '17px', fontWeight: 900, overflowWrap: 'anywhere' }}>{title}</h3></div>{row.Status && <span style={{ flexShrink: 0, padding: '5px 9px', borderRadius: '99px', color: /active|approved|paid|resolved/i.test(String(row.Status)) ? '#047857' : /pending|open|overdue/i.test(String(row.Status)) ? '#B45309' : '#475569', background: /active|approved|paid|resolved/i.test(String(row.Status)) ? '#ECFDF5' : /pending|open|overdue/i.test(String(row.Status)) ? '#FFFBEB' : '#F1F5F9', fontSize: '11px', fontWeight: 900 }}>{row.Status}</span>}</div><div style={{ display: 'grid', gap: '9px', padding: '13px 16px 15px' }}>{ownerColumns.filter((key) => !['Name', 'Item', 'Ticket', 'Reference', 'Type', 'Status'].includes(key) && row[key] !== undefined && row[key] !== '').map((key) => <div key={key} style={{ display: 'grid', gridTemplateColumns: 'minmax(90px,.65fr) minmax(0,1fr)', gap: '12px', alignItems: 'start' }}><span style={{ color: '#64748B', fontSize: '11px', fontWeight: 800 }}>{key}</span><span style={{ color: '#25304A', fontSize: '13px', fontWeight: 700, overflowWrap: 'anywhere' }}>{/Date|On$/.test(key) && row[key] ? new Date(row[key]).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : typeof row[key] === 'object' ? JSON.stringify(row[key]) : String(row[key])}</span></div>)}{activeItem === 'sales-overview' && <div style={{ display: 'flex', flexWrap: 'wrap', gap: '7px', marginTop: '5px' }}><button type="button" onClick={() => setSalesDetails(row.sourceRecord)} style={{ padding: '8px 10px', border: '1px solid #C7D2FE', borderRadius: '8px', color: '#3730A3', background: '#EEF2FF', fontSize: '12px', fontWeight: 900, cursor: 'pointer' }}>Details</button><button type="button" onClick={() => openSalesEditor(row.recordType, row.sourceRecord)} style={{ padding: '8px 10px', border: '1px solid #BAE6FD', borderRadius: '8px', color: '#075985', background: '#F0F9FF', fontSize: '12px', fontWeight: 900, cursor: 'pointer' }}>Edit</button><button type="button" onClick={() => { setSalesDeleteTarget({ _id: row._id, recordType: row.recordType, name: title }); setSalesDeleteConfirm(''); }} style={{ padding: '8px 10px', border: '1px solid #FDA4AF', borderRadius: '8px', color: '#BE123C', background: '#FFF1F2', fontSize: '12px', fontWeight: 900, cursor: 'pointer' }}>Delete</button></div>}{activeItem === 'approval-center' && <div style={{ display: 'flex', gap: '8px', marginTop: '4px' }}><button type="button" disabled={saving} onClick={() => void handleOwnerApproval(row, 'approve')} style={{ padding: '8px 11px', border: '1px solid #86EFAC', borderRadius: '8px', color: '#166534', background: '#F0FDF4', fontSize: '12px', fontWeight: 900, cursor: 'pointer' }}>Approve</button><button type="button" disabled={saving} onClick={() => void handleOwnerApproval(row, 'reject')} style={{ padding: '8px 11px', border: '1px solid #FDA4AF', borderRadius: '8px', color: '#BE123C', background: '#FFF1F2', fontSize: '12px', fontWeight: 900, cursor: 'pointer' }}>Reject</button></div>}{activeItem === 'employee-oversight' && <div style={{ display: 'flex', flexWrap: 'wrap', gap: '7px', marginTop: '4px' }}><button type="button" onClick={() => setStaffDetails(staff.find((user: any) => String(user._id) === String(row._id)) || row)} style={{ padding: '8px 10px', border: '1px solid #C7D2FE', borderRadius: '8px', color: '#3730A3', background: '#EEF2FF', fontSize: '12px', fontWeight: 900, cursor: 'pointer' }}>Details</button><button type="button" onClick={() => { const user = staff.find((item: any) => String(item._id) === String(row._id)); if (user) openStaffEditor(user); }} style={{ padding: '8px 10px', border: '1px solid #BAE6FD', borderRadius: '8px', color: '#075985', background: '#F0F9FF', fontSize: '12px', fontWeight: 900, cursor: 'pointer' }}>Edit</button><button type="button" disabled={saving} onClick={() => { const user = staff.find((item: any) => String(item._id) === String(row._id)); if (user) { setDeleteStaffTarget(user); setDeleteStaffEmail(''); } }} style={{ padding: '8px 10px', border: '1px solid #FDA4AF', borderRadius: '8px', color: '#BE123C', background: '#FFF1F2', fontSize: '12px', fontWeight: 900, cursor: 'pointer' }}>Delete</button><button type="button" disabled={saving} onClick={() => setStaffAccessChange({ _id: row._id, name: row.Name, email: row.Email, activate: row.Status !== 'Approved' })} style={{ padding: '8px 10px', border: '1px solid #FDE68A', borderRadius: '8px', color: '#92400E', background: '#FFFBEB', fontSize: '12px', fontWeight: 900, cursor: 'pointer' }}>{row.Status === 'Approved' ? 'Suspend' : 'Activate'}</button></div>}</div></article>; })}{visibleOwnerRows.length === 0 && <div className="owner-empty" style={{ gridColumn: '1 / -1' }}>{recordSearch ? 'No records match your search.' : 'No company records available yet.'}</div>}</div>}
              <div style={{ marginTop: '10px', fontSize: '11px', color: '#64748B' }}>This view contains records belonging to {tenant.name || 'your company'} only. Use Sync to fetch the latest database data.</div>
            </section>
          )}
        </main>
      </div>

      {editingStaff && (
        <div role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget && !saving) setEditingStaff(null); }} style={{ position: 'fixed', inset: 0, zIndex: 82, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '14px', background: 'rgba(15,23,42,.68)', backdropFilter: 'blur(7px)' }}>
          <form onSubmit={(event) => { event.preventDefault(); setConfirmStaffUpdate(true); }} style={{ width: '100%', maxWidth: '900px', maxHeight: '94vh', overflow: 'auto', borderRadius: '20px', background: '#F8FAFF', boxShadow: '0 30px 90px rgba(15,23,42,.38)' }}>
            <div style={{ position: 'sticky', top: 0, zIndex: 2, display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px', padding: '19px 23px', color: '#FFF', background: 'linear-gradient(120deg,#1E1B4B,#3730A3 60%,#4F46E5)' }}><div><div style={{ color: '#FDE68A', fontSize: '11px', fontWeight: 900, letterSpacing: '.1em' }}>OWNER · STAFF RECORD</div><h2 style={{ margin: '4px 0', fontSize: '22px', fontWeight: 900 }}>Edit complete staff profile</h2><div style={{ color: '#E0E7FF', fontSize: '13px' }}>Review the fields, then confirm before saving them to the company database.</div></div><button type="button" onClick={() => setEditingStaff(null)} aria-label="Close staff editor" style={{ width: '38px', height: '38px', border: '1px solid #FFFFFF40', borderRadius: '11px', color: '#FFF', background: '#FFFFFF18', fontSize: '21px', cursor: 'pointer' }}>×</button></div>
            <div style={{ display: 'grid', gap: '15px', padding: '20px' }}>
              <section style={{ padding: '17px', border: '1px solid #C7D2FE', borderRadius: '15px', background: 'linear-gradient(145deg,#FFF,#F5F3FF)' }}><h3 style={{ margin: '0 0 13px', color: '#312E81', fontSize: '17px', fontWeight: 900 }}>Identity & access</h3><div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(220px,1fr))', gap: '12px' }}>
                {([['Full name','name','text'],['Work email','email','email'],['Mobile number','mobile','tel'],['Employee ID','employeeId','text'],['Avatar image URL','avatar','url']] as const).map(([label,field,type]) => <label key={field} style={{ display: 'grid', gap: '6px', color: '#334155', fontSize: '13px', fontWeight: 800 }}>{label}<input required={field === 'name' || field === 'email'} type={type} value={staffEditForm[field] || ''} onChange={(event) => setStaffEditForm((form: any) => ({ ...form, [field]: event.target.value }))} style={{ padding: '11px 12px', border: '1px solid #CBD5E1', borderRadius: '9px', color: '#1E293B', background: '#FFF', fontSize: '14px' }} /></label>)}
                <label style={{ display: 'grid', gap: '6px', color: '#334155', fontSize: '13px', fontWeight: 800 }}>Role<select value={staffEditForm.role} onChange={(event) => setStaffEditForm((form: any) => ({ ...form, role: event.target.value }))} style={{ padding: '11px 12px', border: '1px solid #CBD5E1', borderRadius: '9px', color: '#1E293B', background: '#FFF', fontSize: '14px' }}>{['Admin','Business Admin','Sales Manager','Sales Executive','Support Executive','Accounts User'].map((role) => <option key={role}>{role}</option>)}</select></label>
                <label style={{ display: 'grid', gap: '6px', color: '#334155', fontSize: '13px', fontWeight: 800 }}>Account status<select value={staffEditForm.accountStatus} onChange={(event) => setStaffEditForm((form: any) => ({ ...form, accountStatus: event.target.value }))} style={{ padding: '11px 12px', border: '1px solid #CBD5E1', borderRadius: '9px', color: '#1E293B', background: '#FFF', fontSize: '14px' }}>{['Approved','Pending','Rejected'].map((status) => <option key={status}>{status}</option>)}</select></label>
                <label style={{ display: 'flex', alignItems: 'center', gap: '9px', alignSelf: 'end', padding: '11px 12px', border: '1px solid #A7F3D0', borderRadius: '9px', color: '#047857', background: '#ECFDF5', fontSize: '13px', fontWeight: 900 }}><input type="checkbox" checked={Boolean(staffEditForm.isActive)} onChange={(event) => setStaffEditForm((form: any) => ({ ...form, isActive: event.target.checked }))} />Account enabled</label>
              </div></section>
              <section style={{ padding: '17px', border: '1px solid #BAE6FD', borderRadius: '15px', background: 'linear-gradient(145deg,#FFF,#F0F9FF)' }}><h3 style={{ margin: '0 0 13px', color: '#075985', fontSize: '17px', fontWeight: 900 }}>Position & team</h3><div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(220px,1fr))', gap: '12px' }}>{([['Department','department'],['Designation','designation'],['Reporting manager','reportingManagerName']] as const).map(([label,field]) => <label key={field} style={{ display: 'grid', gap: '6px', color: '#334155', fontSize: '13px', fontWeight: 800 }}>{label}<input value={staffEditForm[field] || ''} onChange={(event) => setStaffEditForm((form: any) => ({ ...form, [field]: event.target.value }))} style={{ padding: '11px 12px', border: '1px solid #CBD5E1', borderRadius: '9px', color: '#1E293B', background: '#FFF', fontSize: '14px' }} /></label>)}<label style={{ display: 'grid', gap: '6px', color: '#334155', fontSize: '13px', fontWeight: 800 }}>Joining date<input type="date" value={staffEditForm.joiningDate || ''} onChange={(event) => setStaffEditForm((form: any) => ({ ...form, joiningDate: event.target.value }))} style={{ padding: '11px 12px', border: '1px solid #CBD5E1', borderRadius: '9px', color: '#1E293B', background: '#FFF', fontSize: '14px' }} /></label><label style={{ display: 'grid', gap: '6px', color: '#334155', fontSize: '13px', fontWeight: 800 }}>Availability<select value={staffEditForm.availabilityStatus} onChange={(event) => setStaffEditForm((form: any) => ({ ...form, availabilityStatus: event.target.value }))} style={{ padding: '11px 12px', border: '1px solid #CBD5E1', borderRadius: '9px', color: '#1E293B', background: '#FFF', fontSize: '14px' }}>{['Available','Busy','On Leave','Offline'].map((status) => <option key={status}>{status}</option>)}</select></label><label style={{ display: 'grid', gap: '6px', color: '#334155', fontSize: '13px', fontWeight: 800 }}>Monthly sales target<input type="number" min="0" step="0.01" value={staffEditForm.monthlySalesTarget ?? 0} onChange={(event) => setStaffEditForm((form: any) => ({ ...form, monthlySalesTarget: event.target.value }))} style={{ padding: '11px 12px', border: '1px solid #CBD5E1', borderRadius: '9px', color: '#1E293B', background: '#FFF', fontSize: '14px' }} /></label></div></section>
              <section style={{ padding: '17px', border: '1px solid #FDE68A', borderRadius: '15px', background: 'linear-gradient(145deg,#FFF,#FFFBEB)' }}><h3 style={{ margin: '0 0 5px', color: '#92400E', fontSize: '17px', fontWeight: 900 }}>Permissions</h3><p style={{ margin: '0 0 12px', color: '#78716C', fontSize: '13px' }}>Choose what this account can do in the company workspace.</p><div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(130px,1fr))', gap: '8px' }}>{['view','create','edit','delete','export','import','assign','transfer','approve','verify','archive','restore'].map((permission) => <label key={permission} style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '9px 10px', border: `1px solid ${staffEditForm.permissions?.includes(permission) ? '#FBBF24' : '#E2E8F0'}`, borderRadius: '9px', color: staffEditForm.permissions?.includes(permission) ? '#78350F' : '#475569', background: staffEditForm.permissions?.includes(permission) ? '#FEF3C7' : '#FFF', fontSize: '12px', fontWeight: 800, textTransform: 'capitalize' }}><input type="checkbox" checked={Boolean(staffEditForm.permissions?.includes(permission))} onChange={(event) => setStaffEditForm((form: any) => ({ ...form, permissions: event.target.checked ? [...new Set([...(form.permissions || []), permission])] : (form.permissions || []).filter((item: string) => item !== permission) }))} />{permission}</label>)}</div></section>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '9px', flexWrap: 'wrap' }}><button type="button" onClick={() => setEditingStaff(null)} disabled={saving} style={{ padding: '11px 15px', border: '1px solid #CBD5E1', borderRadius: '9px', color: '#475569', background: '#FFF', fontSize: '13px', fontWeight: 800, cursor: 'pointer' }}>Cancel</button><button type="submit" disabled={saving} style={{ padding: '11px 17px', border: 0, borderRadius: '9px', color: '#FFF', background: 'linear-gradient(110deg,#30246D,#4F46E5)', boxShadow: '0 7px 15px #4338CA35', fontSize: '14px', fontWeight: 900, cursor: 'pointer' }}>Review changes</button></div>
            </div>
          </form>
        </div>
      )}

      {confirmStaffUpdate && editingStaff && <div role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget && !saving) setConfirmStaffUpdate(false); }} style={{ position: 'fixed', inset: 0, zIndex: 90, display: 'grid', placeItems: 'center', padding: '16px', background: '#0F172A99', backdropFilter: 'blur(5px)' }}><section role="dialog" aria-modal="true" aria-labelledby="confirm-staff-update-title" style={{ width: '100%', maxWidth: '480px', padding: '23px', border: '1px solid #C7D2FE', borderRadius: '18px', background: 'linear-gradient(145deg,#FFF,#F5F3FF)', boxShadow: '0 25px 70px #0F172A55' }}><div style={{ width: '44px', height: '44px', display: 'grid', placeItems: 'center', borderRadius: '13px', color: '#4338CA', background: '#E0E7FF' }}><Pencil size={21} /></div><h2 id="confirm-staff-update-title" style={{ margin: '13px 0 5px', color: '#1E1B4B', fontSize: '21px', fontWeight: 900 }}>Confirm staff profile update</h2><p style={{ margin: 0, color: '#475569', fontSize: '14px', lineHeight: 1.6 }}>Save the updated identity, role, employment information and permissions for <strong>{staffEditForm.name}</strong> ({staffEditForm.email}) to this company’s database?</p><div style={{ display: 'flex', justifyContent: 'flex-end', gap: '9px', marginTop: '21px' }}><button type="button" disabled={saving} onClick={() => setConfirmStaffUpdate(false)} style={{ padding: '10px 14px', border: '1px solid #CBD5E1', borderRadius: '9px', color: '#475569', background: '#FFF', fontSize: '13px', fontWeight: 800, cursor: 'pointer' }}>Go back</button><button type="button" disabled={saving} onClick={() => void handleUpdateStaff()} style={{ display: 'inline-flex', alignItems: 'center', gap: '7px', padding: '10px 15px', border: 0, borderRadius: '9px', color: '#FFF', background: '#4338CA', fontSize: '13px', fontWeight: 900, cursor: 'pointer' }}>{saving ? <RefreshCw size={15} className="owner-sync-spin" /> : <CheckCircle2 size={15} />}Confirm & save</button></div></section></div>}

      {staffAccessChange && <div role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget && !saving) setStaffAccessChange(null); }} style={{ position: 'fixed', inset: 0, zIndex: 86, display: 'grid', placeItems: 'center', padding: '16px', background: '#0F172A99', backdropFilter: 'blur(5px)' }}><section role="alertdialog" aria-modal="true" aria-labelledby="confirm-staff-access-title" style={{ width: '100%', maxWidth: '450px', padding: '22px', border: `1px solid ${staffAccessChange.activate ? '#86EFAC' : '#FDE68A'}`, borderRadius: '17px', background: staffAccessChange.activate ? 'linear-gradient(145deg,#FFF,#ECFDF5)' : 'linear-gradient(145deg,#FFF,#FFFBEB)', boxShadow: '0 24px 65px #0F172A55' }}><h2 id="confirm-staff-access-title" style={{ margin: 0, color: '#1E1B4B', fontSize: '20px', fontWeight: 900 }}>Confirm {staffAccessChange.activate ? 'account activation' : 'account suspension'}</h2><p style={{ margin: '9px 0 0', color: '#475569', fontSize: '14px', lineHeight: 1.6 }}>{staffAccessChange.activate ? 'Restore' : 'Pause'} sign-in access for <strong>{staffAccessChange.name}</strong> ({staffAccessChange.email})?</p><div style={{ display: 'flex', justifyContent: 'flex-end', gap: '9px', marginTop: '19px' }}><button type="button" disabled={saving} onClick={() => setStaffAccessChange(null)} style={{ padding: '9px 13px', border: '1px solid #CBD5E1', borderRadius: '9px', color: '#475569', background: '#FFF', fontSize: '13px', fontWeight: 800, cursor: 'pointer' }}>Cancel</button><button type="button" disabled={saving} onClick={() => { const change = staffAccessChange; setStaffAccessChange(null); void handleAdminActive(change._id, change.activate); }} style={{ padding: '9px 14px', border: 0, borderRadius: '9px', color: '#FFF', background: staffAccessChange.activate ? '#059669' : '#B45309', fontSize: '13px', fontWeight: 900, cursor: 'pointer' }}>Confirm {staffAccessChange.activate ? 'activate' : 'suspend'}</button></div></section></div>}

      {salesDetails && <div role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setSalesDetails(null); }} style={{ position: 'fixed', inset: 0, zIndex: 84, display: 'grid', placeItems: 'center', padding: '15px', background: '#0F172A99', backdropFilter: 'blur(6px)' }}><section role="dialog" aria-modal="true" style={{ width: '100%', maxWidth: '760px', maxHeight: '90vh', overflow: 'auto', borderRadius: '19px', background: '#FFF', boxShadow: '0 26px 80px #0F172A55' }}><header style={{ position: 'sticky', top: 0, zIndex: 1, display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '18px 21px', color: '#FFF', background: 'linear-gradient(120deg,#1E1B4B,#3730A3,#4F46E5)' }}><div><div style={{ color: '#FDE68A', fontSize: '10px', fontWeight: 900 }}>SALES RECORD · TENANT DATABASE</div><h2 style={{ margin: '4px 0 0', fontSize: '21px' }}>{salesDetails.dealName || salesDetails.customerName || 'Sales record'}</h2></div><button type="button" onClick={() => setSalesDetails(null)} style={{ padding: '8px 12px', border: '1px solid #FFFFFF44', borderRadius: '9px', color: '#FFF', background: '#FFFFFF18', cursor: 'pointer' }}>Close</button></header><div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(205px,1fr))', gap: '10px', padding: '20px' }}>{Object.entries(salesDetails).filter(([key,value]) => !['_id','tenantId','__v'].includes(key) && value !== null && value !== undefined && value !== '').map(([key,value]: any) => <div key={key} style={{ minWidth: 0, padding: '12px', border: '1px solid #E0E7FF', borderRadius: '11px', background: 'linear-gradient(145deg,#FFF,#F8FAFF)' }}><div style={{ color: '#64748B', fontSize: '10px', fontWeight: 900, textTransform: 'uppercase' }}>{key.replace(/([A-Z])/g,' $1')}</div><div style={{ marginTop: '5px', color: '#1E1B4B', fontSize: '13px', fontWeight: 750, overflowWrap: 'anywhere' }}>{typeof value === 'object' ? JSON.stringify(value) : /Date|At$/.test(key) && !Number.isNaN(new Date(value).getTime()) ? new Date(value).toLocaleString('en-IN') : String(value)}</div></div>)}</div></section></div>}

      {salesEditor && <div role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget && !saving) setSalesEditor(null); }} style={{ position: 'fixed', inset: 0, zIndex: 86, display: 'grid', placeItems: 'center', padding: '14px', background: '#0F172A99', backdropFilter: 'blur(6px)' }}><form onSubmit={handleSaveSalesRecord} role="dialog" aria-modal="true" style={{ width: '100%', maxWidth: '790px', maxHeight: '92vh', overflow: 'auto', borderRadius: '19px', background: '#FFF', boxShadow: '0 26px 80px #0F172A55' }}><header style={{ position: 'sticky', top: 0, zIndex: 2, display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '18px 21px', color: '#FFF', background: 'linear-gradient(120deg,#1E1B4B,#3730A3,#4F46E5)' }}><div><div style={{ color: '#FDE68A', fontSize: '10px', fontWeight: 900 }}>OWNER · SALES MANAGEMENT</div><h2 style={{ margin: '4px 0 0', fontSize: '20px' }}>{salesEditor.record ? 'Edit' : 'Create'} {salesEditor.recordType}</h2></div><button type="button" onClick={() => setSalesEditor(null)} style={{ padding: '7px 11px', border: '1px solid #FFFFFF44', borderRadius: '9px', color: '#FFF', background: '#FFFFFF18', cursor: 'pointer' }}>Close</button></header><div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(215px,1fr))', gap: '13px', padding: '21px' }}>
        {(salesEditor.recordType === 'lead' ? [['customerName','Lead name','text',true],['companyName','Company','text'],['phone','Phone','tel',true],['alternatePhone','Alternate phone','tel'],['email','Email','email'],['location','Location','text'],['address','Address','text'],['website','Website','url'],['designation','Contact designation','text'],['source','Source','select',['WhatsApp','Instagram','Facebook','LinkedIn','Website','Phone Call','Referral','Manual Entry','Campaign','Other External Integration']],['campaignName','Campaign','text'],['productInterestedIn','Product / service','text'],['estimatedBudget','Estimated budget','number'],['quantity','Quantity','number'],['expectedTimeline','Expected timeline','text'],['priority','Priority','select',['Low','Medium','High','Urgent']],['lifecycleStage','Lead stage','select',['New','Assigned','Contacted','Interested','Qualified','Proposal Sent','Negotiation','Won','Lost']],['activityOutcome','Activity outcome','select',['None','Follow-up Pending','Not Reachable','No Response','Call Back Requested','Not Interested','Invalid Contact']],['nextFollowUpAt','Next follow-up','date'],['lostReason','Lost reason','text'],['businessRequirements','Business requirements','textarea'],['specialInstructions','Special instructions','textarea']] : [['dealName','Deal name','text',true],['customerName','Customer name','text',true],['companyName','Company','text'],['productService','Product / service','text',true],['dealValue','Deal value','number',true],['probability','Win probability (%)','number'],['stage','Deal stage','select',['New Opportunity','Qualification','Requirement Analysis','Proposal','Negotiation','Verbal Confirmation','Won','Lost']],['expectedClosingDate','Expected close date','date'],['nextAction','Next action','text'],['lostReason','Lost reason','text']]).map(([name,label,type,required,options]: any) => <label key={name} style={{ display: 'grid', gap: '6px', color: '#334155', fontSize: '12px', fontWeight: 850 }}>{label}{type === 'select' ? <select required={required} value={salesForm[name] ?? ''} onChange={(event) => setSalesForm((form: any) => ({ ...form, [name]: event.target.value }))} style={{ minWidth: 0, padding: '11px', border: '1px solid #CBD5E1', borderRadius: '9px', background: '#FFF', color: '#1E1B4B' }}>{options.map((option: string) => <option key={option}>{option}</option>)}</select> : type === 'textarea' ? <textarea value={salesForm[name] ?? ''} onChange={(event) => setSalesForm((form: any) => ({ ...form, [name]: event.target.value }))} rows={3} style={{ minWidth: 0, padding: '11px', border: '1px solid #CBD5E1', borderRadius: '9px', color: '#1E1B4B', font: 'inherit' }} /> : <input required={required} type={type} min={type === 'number' ? 0 : undefined} max={name === 'probability' ? 100 : undefined} value={salesForm[name] ?? ''} onChange={(event) => setSalesForm((form: any) => ({ ...form, [name]: event.target.value }))} style={{ minWidth: 0, padding: '11px', border: '1px solid #CBD5E1', borderRadius: '9px', color: '#1E1B4B', fontSize: '13px' }} />}</label>)}
        <div style={{ gridColumn: '1 / -1', display: 'flex', justifyContent: 'flex-end', gap: '9px' }}><button type="button" disabled={saving} onClick={() => setSalesEditor(null)} style={{ padding: '10px 14px', border: '1px solid #CBD5E1', borderRadius: '9px', color: '#475569', background: '#FFF', fontWeight: 800 }}>Cancel</button><button type="submit" disabled={saving} style={{ display: 'inline-flex', alignItems: 'center', gap: '7px', padding: '10px 15px', border: 0, borderRadius: '9px', color: '#FFF', background: 'linear-gradient(110deg,#30246D,#4F46E5)', fontWeight: 900 }}>{saving ? <RefreshCw size={15} className="owner-sync-spin" /> : <CheckCircle2 size={15} />}{salesEditor.record ? 'Save changes to database' : 'Create in database'}</button></div>
      </div></form></div>}

      {salesUpdatePending && salesEditor && <div role="presentation" style={{ position: 'fixed', inset: 0, zIndex: 87, display: 'grid', placeItems: 'center', padding: '15px', background: '#0F172A99', backdropFilter: 'blur(6px)' }}><section role="alertdialog" aria-modal="true" style={{ width: '100%', maxWidth: '475px', padding: '23px', border: '1px solid #C7D2FE', borderRadius: '18px', background: 'linear-gradient(145deg,#FFF,#F5F3FF)', boxShadow: '0 25px 70px #0F172A55' }}><div style={{ width: '44px', height: '44px', display: 'grid', placeItems: 'center', borderRadius: '13px', color: '#4338CA', background: '#E0E7FF' }}><Pencil size={21} /></div><h2 style={{ margin: '13px 0 6px', color: '#1E1B4B', fontSize: '20px', fontWeight: 900 }}>Confirm sales record update</h2><p style={{ margin: 0, color: '#475569', fontSize: '14px', lineHeight: 1.6 }}>Save the edited {salesEditor.recordType} details to {tenant.name || 'your company'}’s database?</p><div style={{ display: 'flex', justifyContent: 'flex-end', gap: '9px', marginTop: '20px' }}><button type="button" disabled={saving} onClick={() => setSalesUpdatePending(false)} style={{ padding: '10px 13px', border: '1px solid #CBD5E1', borderRadius: '9px', color: '#475569', background: '#FFF', fontWeight: 800 }}>Review again</button><button type="button" disabled={saving} onClick={() => void persistSalesRecord()} style={{ display: 'inline-flex', alignItems: 'center', gap: '7px', padding: '10px 14px', border: 0, borderRadius: '9px', color: '#FFF', background: '#4338CA', fontWeight: 900 }}>{saving ? <RefreshCw size={15} className="owner-sync-spin" /> : <CheckCircle2 size={15} />}Confirm & save</button></div></section></div>}
      {salesDeleteTarget && <div role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget && !saving) { setSalesDeleteTarget(null); setSalesDeleteConfirm(''); } }} style={{ position: 'fixed', inset: 0, zIndex: 88, display: 'grid', placeItems: 'center', padding: '15px', background: '#0F172A99', backdropFilter: 'blur(6px)' }}><section role="alertdialog" aria-modal="true" aria-labelledby="sales-delete-title" style={{ width: '100%', maxWidth: '470px', padding: '23px', border: '1px solid #FDA4AF', borderRadius: '18px', background: 'linear-gradient(145deg,#FFF,#FFF1F2)', boxShadow: '0 25px 70px #0F172A55' }}><div style={{ width: '44px', height: '44px', display: 'grid', placeItems: 'center', borderRadius: '13px', color: '#BE123C', background: '#FFE4E6' }}><AlertTriangle size={21} /></div><h2 id="sales-delete-title" style={{ margin: '13px 0 6px', color: '#881337', fontSize: '20px', fontWeight: 900 }}>Delete this {salesDeleteTarget.recordType}?</h2><p style={{ margin: 0, color: '#475569', fontSize: '14px', lineHeight: 1.6 }}>This permanently removes <strong>{salesDeleteTarget.name}</strong> from the company pipeline. Type <strong>DELETE</strong> to confirm.</p><input aria-label="Type DELETE to confirm" value={salesDeleteConfirm} onChange={(event) => setSalesDeleteConfirm(event.target.value)} style={{ width: '100%', boxSizing: 'border-box', marginTop: '15px', padding: '11px 12px', border: '1px solid #FDA4AF', borderRadius: '9px', fontSize: '14px' }} /><div style={{ display: 'flex', justifyContent: 'flex-end', gap: '9px', marginTop: '18px' }}><button type="button" disabled={saving} onClick={() => { setSalesDeleteTarget(null); setSalesDeleteConfirm(''); }} style={{ padding: '10px 13px', border: '1px solid #CBD5E1', borderRadius: '9px', color: '#475569', background: '#FFF', fontWeight: 800 }}>Cancel</button><button type="button" disabled={saving || salesDeleteConfirm !== 'DELETE'} onClick={() => void handleDeleteSalesRecord()} style={{ padding: '10px 14px', border: 0, borderRadius: '9px', color: '#FFF', background: '#BE123C', fontWeight: 900, opacity: salesDeleteConfirm === 'DELETE' ? 1 : .55 }}>{saving ? 'Deleting…' : 'Confirm permanent delete'}</button></div></section></div>}
      {staffDetails && <div role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setStaffDetails(null); }} style={{ position: 'fixed', inset: 0, zIndex: 84, display: 'grid', placeItems: 'center', padding: '15px', background: '#0F172A99', backdropFilter: 'blur(6px)' }}><section role="dialog" aria-modal="true" aria-labelledby="staff-details-title" style={{ width: '100%', maxWidth: '740px', maxHeight: '90vh', overflow: 'auto', borderRadius: '19px', background: '#FFF', boxShadow: '0 26px 80px #0F172A55' }}><div style={{ position: 'sticky', top: 0, display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '10px', padding: '18px 21px', color: '#FFF', background: 'linear-gradient(120deg,#1E1B4B,#3730A3,#4F46E5)' }}><div><div style={{ color: '#FDE68A', fontSize: '10px', fontWeight: 900, letterSpacing: '.1em' }}>STAFF RECORD · COMPANY DATABASE</div><h2 id="staff-details-title" style={{ margin: '4px 0 0', fontSize: '21px', fontWeight: 900 }}>{staffDetails.name}</h2></div><button type="button" onClick={() => setStaffDetails(null)} style={{ padding: '8px 12px', border: '1px solid #FFFFFF44', borderRadius: '9px', color: '#FFF', background: '#FFFFFF18', fontWeight: 800, cursor: 'pointer' }}>Close</button></div><div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(220px,1fr))', gap: '10px', padding: '19px' }}>{[['Work email',staffDetails.email],['Mobile',staffDetails.mobile],['Employee ID',staffDetails.employeeId],['Avatar URL',staffDetails.avatar],['Role',staffDetails.role],['Department',staffDetails.department],['Designation',staffDetails.designation],['Reporting manager',staffDetails.reportingManagerName],['Monthly target',staffDetails.monthlySalesTarget],['Availability',staffDetails.availabilityStatus],['Account status',staffDetails.isActive === false ? 'Suspended' : staffDetails.accountStatus],['Joining date',staffDetails.joiningDate ? new Date(staffDetails.joiningDate).toLocaleDateString('en-IN') : '—'],['Last login',staffDetails.lastLogin ? new Date(staffDetails.lastLogin).toLocaleString('en-IN') : 'Never'],['Permissions',(staffDetails.permissions || []).join(', ') || 'Role defaults']].map(([label,value]) => <div key={String(label)} style={{ padding: '12px', border: '1px solid #E2E8F0', borderRadius: '11px', background: 'linear-gradient(145deg,#FFF,#F8FAFF)' }}><div style={{ color: '#64748B', fontSize: '11px', fontWeight: 900, textTransform: 'uppercase' }}>{label}</div><div style={{ marginTop: '5px', color: '#1E1B4B', fontSize: '14px', fontWeight: 800, overflowWrap: 'anywhere' }}>{value === undefined || value === null || value === '' ? '—' : String(value)}</div></div>)}</div><div style={{ display: 'flex', justifyContent: 'flex-end', gap: '9px', padding: '0 19px 19px' }}><button type="button" onClick={() => { openStaffEditor(staffDetails); setStaffDetails(null); }} style={{ padding: '10px 15px', border: 0, borderRadius: '9px', color: '#FFF', background: '#4338CA', fontWeight: 900, cursor: 'pointer' }}>Edit complete profile</button></div></section></div>}

      {deleteStaffTarget && <div role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget && !saving) { setDeleteStaffTarget(null); setDeleteStaffEmail(''); } }} style={{ position: 'fixed', inset: 0, zIndex: 88, display: 'grid', placeItems: 'center', padding: '16px', background: '#0F172AAB', backdropFilter: 'blur(6px)' }}><section role="alertdialog" aria-modal="true" aria-labelledby="delete-staff-title" style={{ width: '100%', maxWidth: '490px', padding: '23px', border: '1px solid #FDA4AF', borderRadius: '18px', background: 'linear-gradient(145deg,#FFF,#FFF1F2)', boxShadow: '0 26px 75px #0F172A66' }}><div style={{ width: '46px', height: '46px', display: 'grid', placeItems: 'center', borderRadius: '14px', color: '#BE123C', background: '#FFE4E6' }}><AlertTriangle size={23} /></div><h2 id="delete-staff-title" style={{ margin: '13px 0 6px', color: '#881337', fontSize: '21px', fontWeight: 900 }}>Permanently delete staff account?</h2><p style={{ margin: 0, color: '#4C2631', fontSize: '14px', lineHeight: 1.6 }}>This removes <strong>{deleteStaffTarget.name}</strong> ({deleteStaffTarget.email}) from the company staff directory and database. This cannot be undone. Existing CRM records are retained.</p><label style={{ display: 'grid', gap: '7px', marginTop: '16px', color: '#881337', fontSize: '12px', fontWeight: 900 }}>TYPE THE STAFF EMAIL TO CONFIRM<input autoComplete="off" value={deleteStaffEmail} onChange={(event) => setDeleteStaffEmail(event.target.value)} placeholder={deleteStaffTarget.email} style={{ width: '100%', boxSizing: 'border-box', padding: '11px 12px', border: '1px solid #FDA4AF', borderRadius: '9px', background: '#FFF', color: '#1E293B', fontSize: '14px' }} /></label><div style={{ display: 'flex', justifyContent: 'flex-end', gap: '9px', marginTop: '20px' }}><button type="button" disabled={saving} onClick={() => { setDeleteStaffTarget(null); setDeleteStaffEmail(''); }} style={{ padding: '10px 14px', border: '1px solid #CBD5E1', borderRadius: '9px', color: '#475569', background: '#FFF', fontSize: '13px', fontWeight: 800, cursor: 'pointer' }}>Cancel</button><button type="button" disabled={saving || deleteStaffEmail.trim().toLowerCase() !== String(deleteStaffTarget.email || '').toLowerCase()} onClick={() => void handleDeleteStaff()} style={{ padding: '10px 15px', border: 0, borderRadius: '9px', color: '#FFF', background: '#BE123C', fontSize: '13px', fontWeight: 900, cursor: saving || deleteStaffEmail.trim().toLowerCase() !== String(deleteStaffTarget.email || '').toLowerCase() ? 'not-allowed' : 'pointer', opacity: deleteStaffEmail.trim().toLowerCase() === String(deleteStaffTarget.email || '').toLowerCase() ? 1 : .55 }}>{saving ? 'Deleting…' : 'Confirm permanent delete'}</button></div></section></div>}

      {editingAdmin && (
        <div role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget && !saving) setEditingAdmin(null); }} style={{ position: 'fixed', inset: 0, zIndex: 68, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '16px', background: 'rgba(15,23,42,.6)', backdropFilter: 'blur(5px)' }}>
          <form onSubmit={handleSaveAdminProfile} style={{ width: '100%', maxWidth: '450px', overflow: 'hidden', borderRadius: '17px', background: '#FFF', boxShadow: '0 24px 58px rgba(30,27,75,.3)' }}>
            <div style={{ padding: '17px 20px', color: '#FFF', background: 'linear-gradient(120deg,#1E1B4B,#4338CA)', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}><div><div style={{ color: '#C7D2FE', fontSize: '9px', fontWeight: 900, letterSpacing: '.1em' }}>ADMIN DIRECTORY</div><h3 style={{ margin: '3px 0 0', fontSize: '15px', fontWeight: 900 }}>Edit administrator profile</h3></div><button type="button" disabled={saving} onClick={() => setEditingAdmin(null)} aria-label="Close editor" style={{ width: '30px', height: '30px', border: 0, borderRadius: '8px', color: '#FFF', background: 'rgba(255,255,255,.14)', fontSize: '18px', cursor: 'pointer' }}>×</button></div>
            <div style={{ padding: '19px 20px', display: 'flex', flexDirection: 'column', gap: '12px' }}><div style={{ padding: '10px 12px', borderRadius: '9px', background: '#F1F5F9' }}><strong style={{ display: 'block', color: '#1E1B4B', fontSize: '11px' }}>{editingAdmin.name}</strong><span style={{ color: '#64748B', fontSize: '10px' }}>{editingAdmin.email} · {editingAdmin.role}</span></div>
              <label style={{ display: 'flex', flexDirection: 'column', gap: '6px', color: '#475569', fontSize: '10px', fontWeight: 900 }}>DEPARTMENT<input value={adminEditForm.department} onChange={(event) => setAdminEditForm((form) => ({ ...form, department: event.target.value }))} placeholder="e.g. Administration" style={{ padding: '10px 11px', border: '1px solid #CBD5E1', borderRadius: '9px', color: '#1E1B4B', fontSize: '12px' }} /></label>
              <label style={{ display: 'flex', flexDirection: 'column', gap: '6px', color: '#475569', fontSize: '10px', fontWeight: 900 }}>DESIGNATION<input value={adminEditForm.designation} onChange={(event) => setAdminEditForm((form) => ({ ...form, designation: event.target.value }))} placeholder="e.g. Business Administrator" style={{ padding: '10px 11px', border: '1px solid #CBD5E1', borderRadius: '9px', color: '#1E1B4B', fontSize: '12px' }} /></label>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', marginTop: '3px' }}><button type="button" disabled={saving} onClick={() => setEditingAdmin(null)} style={{ padding: '9px 12px', border: '1px solid #CBD5E1', borderRadius: '8px', color: '#475569', background: '#FFF', fontSize: '10px', fontWeight: 800, cursor: 'pointer' }}>Cancel</button><button type="submit" disabled={saving} style={{ padding: '9px 13px', border: 0, borderRadius: '8px', color: '#FFF', background: 'linear-gradient(135deg,#3730A3,#4F46E5)', fontSize: '10px', fontWeight: 900, cursor: saving ? 'wait' : 'pointer' }}>{saving ? 'Saving…' : 'Save admin profile'}</button></div>
            </div>
          </form>
        </div>
      )}

      {resetTarget && (
        <div role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget && !saving) setResetTarget(null); }} style={{ position: 'fixed', inset: 0, background: 'rgba(15,23,42,.62)', backdropFilter: 'blur(6px)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 70, padding: '16px' }}>
          <form onSubmit={handleResetStaffPassword} style={{ width: '100%', maxWidth: '470px', overflow: 'hidden', borderRadius: '18px', background: '#FFF', boxShadow: '0 24px 60px rgba(30,27,75,.32)' }}>
            <div style={{ padding: '18px 21px', color: '#FFF', background: 'linear-gradient(120deg,#1E1B4B,#4338CA)', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px' }}><div style={{ display: 'flex', alignItems: 'center', gap: '11px' }}><div style={{ width: '38px', height: '38px', borderRadius: '11px', display: 'grid', placeItems: 'center', color: '#DDD6FE', background: 'rgba(255,255,255,.15)' }}><KeyRound size={19} /></div><div><h3 style={{ margin: 0, fontSize: '15px', fontWeight: 900 }}>Reset staff password</h3><div style={{ marginTop: '3px', color: '#C7D2FE', fontSize: '10.5px' }}>Company scoped owner action</div></div></div><button type="button" disabled={saving} onClick={() => setResetTarget(null)} aria-label="Close password reset" style={{ width: '30px', height: '30px', border: 0, borderRadius: '8px', color: '#FFF', background: 'rgba(255,255,255,.14)', fontSize: '18px', cursor: 'pointer' }}>×</button></div>
            <div style={{ padding: '19px 21px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <label style={{ display: 'flex', flexDirection: 'column', gap: '6px', color: '#475569', fontSize: '10px', fontWeight: 900 }}>STAFF ACCOUNT<select required value={resetTarget._id} onChange={(event) => { const selected = staff.find((user: any) => user._id === event.target.value); if (selected) setResetTarget(selected); }} style={{ width: '100%', boxSizing: 'border-box', padding: '10px 11px', border: '1px solid #CBD5E1', borderRadius: '9px', background: '#F8FAFC', color: '#1E1B4B', fontSize: '12px', fontWeight: 700 }}>{staff.map((user: any) => <option key={user._id} value={user._id}>{user.name} · {user.role} · {user.email}</option>)}</select></label>
              <label style={{ display: 'flex', flexDirection: 'column', gap: '6px', color: '#475569', fontSize: '10px', fontWeight: 900 }}>NEW PASSWORD<input required type="password" autoComplete="new-password" minLength={10} value={resetPassword} onChange={(event) => setResetPassword(event.target.value)} placeholder="At least 10 characters" style={{ width: '100%', boxSizing: 'border-box', padding: '10px 11px', border: '1px solid #CBD5E1', borderRadius: '9px', background: '#F8FAFC', color: '#1E1B4B', fontSize: '13px' }} /></label>
              <label style={{ display: 'flex', flexDirection: 'column', gap: '6px', color: '#475569', fontSize: '10px', fontWeight: 900 }}>CONFIRM NEW PASSWORD<input required type="password" autoComplete="new-password" minLength={10} value={confirmResetPassword} onChange={(event) => setConfirmResetPassword(event.target.value)} placeholder="Enter it again" style={{ width: '100%', boxSizing: 'border-box', padding: '10px 11px', border: '1px solid #CBD5E1', borderRadius: '9px', background: '#F8FAFC', color: '#1E1B4B', fontSize: '13px' }} /></label>
              <div style={{ padding: '10px 12px', borderRadius: '9px', color: '#475569', background: '#F1F5F9', fontSize: '10.5px', lineHeight: 1.55 }}>Use at least 10 characters with uppercase, lowercase, a number and a symbol. The staff member must sign in using this new password and the current company master key.</div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', marginTop: '3px' }}><button type="button" disabled={saving} onClick={() => setResetTarget(null)} style={{ padding: '9px 12px', border: '1px solid #CBD5E1', borderRadius: '8px', color: '#475569', background: '#FFF', fontSize: '11px', fontWeight: 800, cursor: 'pointer' }}>Cancel</button><button type="submit" disabled={saving || !resetTarget} style={{ padding: '9px 13px', border: 0, borderRadius: '8px', color: '#FFF', background: 'linear-gradient(135deg,#3730A3,#4F46E5)', fontSize: '11px', fontWeight: 900, cursor: saving ? 'wait' : 'pointer' }}>{saving ? 'Resetting…' : 'Save new password'}</button></div>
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
              <button type="button" onClick={() => setShowAddAdmin(false)} style={{ background: 'rgba(255,255,255,0.16)', color: '#FFF', border: 'none', borderRadius: '8px', width: '28px', height: '28px', cursor: 'pointer', fontWeight: 900 }}>✕</button>
            </div>
            <div style={{ padding: '18px 20px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
              <input required placeholder="Full Name *" value={newAdmin.name} onChange={(e) => setNewAdmin({ ...newAdmin, name: e.target.value })} style={{ padding: '9px 12px', borderRadius: '9px', border: '1.5px solid #CBD5E1', background: '#F8FAFC' }} />
              <input required type="email" placeholder="Work Email *" value={newAdmin.email} onChange={(e) => setNewAdmin({ ...newAdmin, email: e.target.value })} style={{ padding: '9px 12px', borderRadius: '9px', border: '1.5px solid #CBD5E1', background: '#F8FAFC' }} />
              <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
                <input required type={showStaffPwd ? 'text' : 'password'} placeholder="Password *" value={newAdmin.password} onChange={(e) => setNewAdmin({ ...newAdmin, password: e.target.value })} style={{ width: '100%', padding: '9px 56px 9px 12px', borderRadius: '9px', border: '1.5px solid #CBD5E1', background: '#F8FAFC' }} />
                <button type="button" onClick={() => setShowStaffPwd((v) => !v)} style={{ position: 'absolute', right: '8px', background: '#EEF2FF', color: '#4338CA', border: 'none', borderRadius: '6px', padding: '4px 8px', fontSize: '11px', fontWeight: 700, cursor: 'pointer' }}>{showStaffPwd ? 'Hide' : 'Show'}</button>
              </div>
              <input placeholder="Mobile Number" value={newAdmin.mobile} onChange={(e) => setNewAdmin({ ...newAdmin, mobile: e.target.value })} style={{ padding: '9px 12px', borderRadius: '9px', border: '1.5px solid #CBD5E1', background: '#F8FAFC' }} />
              <select value={newAdmin.role} onChange={(e) => { const r = e.target.value; setNewAdmin({ ...newAdmin, role: r, department: r === 'Admin' ? 'Administration' : 'Sales' }); }} style={{ padding: '9px 12px', borderRadius: '9px', border: '1.5px solid #C7D2FE', background: '#EEF2FF', fontWeight: 700 }}>
                <option value="Admin">Business Admin</option>
                <option value="Sales Manager">Sales Manager</option>
                <option value="Sales Executive">Sales Executive</option>
              </select>
              {newAdmin.role === 'Sales Executive' && (
                <select
                  required
                  value={(newAdmin as any).reportingManagerId || ''}
                  onChange={(e) => {
                    const mgr = staff.find((u: any) => u._id === e.target.value);
                    setNewAdmin({ ...newAdmin, reportingManagerId: mgr?._id || '', reportingManagerName: mgr?.name || '' } as any);
                  }}
                  style={{ padding: '9px 12px', borderRadius: '9px', border: '1.5px solid #A5B4FC', background: '#EEF2FF', fontWeight: 700, color: '#3730A3' }}
                >
                  <option value="">Select Sales Manager *</option>
                  {staff.filter((u: any) => u.role === 'Sales Manager').map((m: any) => (
                    <option key={m._id} value={m._id}>{m.name} ({m.email})</option>
                  ))}
                </select>
              )}
              <select value={newAdmin.department} onChange={(e) => setNewAdmin({ ...newAdmin, department: e.target.value })} style={{ padding: '9px 12px', borderRadius: '9px', border: '1.5px solid #CBD5E1', background: '#F8FAFC', fontWeight: 600 }}>
                <option value="Administration">Administration</option>
                <option value="Sales">Sales</option>
                <option value="Marketing">Marketing</option>
                <option value="Support">Support</option>
                <option value="Accounts">Accounts</option>
                <option value="Operations">Operations</option>
              </select>
              <button type="submit" disabled={saving} style={{ marginTop: '4px', padding: '11px', borderRadius: '10px', border: 'none', background: 'linear-gradient(135deg, #312E81 0%, #4F46E5 100%)', color: '#FFF', fontWeight: 800, cursor: 'pointer', boxShadow: '0 4px 12px rgba(79,70,229,0.28)' }}>
                {saving ? 'Creating...' : 'Create Team Account'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};

export default BusinessOwnerPortal;
