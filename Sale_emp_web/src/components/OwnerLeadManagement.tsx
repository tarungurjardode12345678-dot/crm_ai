import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Fragment } from 'react';
import type { ReactNode } from 'react';
import {
  ArrowRight, BellRing, CalendarDays, CheckCircle2, ChevronDown, CircleHelp,
  Clock3, Download, ExternalLink, Filter, History, Search,
  Target, UserRound, Users, X, Trophy, ListFilter,
} from 'lucide-react';
import './OwnerLeadManagement.css';

export type OwnerLeadPage = 'lead-all' | 'lead-new' | 'lead-pending' | 'lead-assigned' | 'lead-managers' | 'lead-activity' | 'lead-reports' | 'lead-details' | 'assignment-management';
type StaffOption = { _id: string; name: string; email?: string; employeeId?: string; reportingManagerName?: string; department?: string };
type Lead = Record<string, any>;
type LeadData = {
  leads: Lead[];
  admins: StaffOption[];
  managers: StaffOption[];
  employees: StaffOption[];
  summary: { total: number; newEnquiries?: number; pendingAssignment: number; pendingReview?: number; pendingAdmin?: number; pendingManager?: number; pendingEmployee?: number; assigned: number; active?: number; converted: number; lost?: number; today?: number; thisWeek?: number; pendingOverdue?: number; pendingLong?: number; overdueFollowups?: number; assignedAdmin?: number; assignedManager?: number; assignedEmployee?: number; fullyAssigned?: number; partiallyAssigned?: number; reassigned?: number };
  lifecycleCounts: Record<string, number>;
  managerPerformance: Array<{ manager: StaffOption; assigned: number; converted: number; pending: number }>;
  activities: Array<Record<string, any>>;
  pagination: { page: number; limit: number; total: number; pages: number };
};

const emptyData: LeadData = {
  leads: [], admins: [], managers: [], employees: [],
  summary: { total: 0, pendingAssignment: 0, assigned: 0, converted: 0 }, lifecycleCounts: {},
  managerPerformance: [], activities: [],
  pagination: { page: 1, limit: 10, total: 0, pages: 1 },
};

const stages = ['New', 'Under Review', 'Assigned', 'Contacted', 'Requirement Gathering', 'Interested', 'Qualified', 'Proposal Sent', 'Negotiation', 'Won', 'Lost', 'On Hold'];
function companyLabel(lead: Lead): string {
  const company = String(lead.companyName || lead.customer?.companyName || '').trim();
  const customer = String(lead.customerName || '').trim();
  if (!company) return '';
  const generatedCompany = `${customer} Corp`;
  return customer && company.toLowerCase() === generatedCompany.toLowerCase() ? '' : company;
}
function conciseRequirements(value: unknown): string {
  const text = String(value || '').trim();
  const labels = ['Target Industry', 'Scope', 'Requirements'];
  if (!text || !/(?:Target Industry|Contact Person|Email|Mobile|Budget|Timeline):/i.test(text)) return text;
  const values = labels.flatMap((label) => {
    const escaped = label.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const nextLabel = '(?:Target Industry|Scope|Contact Person|Company|Email|Mobile|Budget|Timeline|Requirements)';
    const match = text.match(new RegExp(`(?:^|[|\\s])${escaped}:\\s*([\\s\\S]*?)(?=\\s*(?:\\|\\s*|\\s+)${nextLabel}:|$)`, 'i'));
    const content = match?.[1]?.trim().replace(/\s*\|\s*$/, '');
    return content ? [`${label === 'Target Industry' ? 'Industry' : label}: ${content}`] : [];
  });
  return values.join(' | ') || text;
}
const dateLabel = (value?: string | Date) => value ? new Date(value).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata' }) : '—';
const timeLabel = (value?: string | Date) => value ? `${new Date(value).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: true, timeZone: 'Asia/Kolkata' })} IST` : '—';
const dateTimeLabel = (value?: string | Date) => value ? `${dateLabel(value)}, ${timeLabel(value)}` : '—';
const moneyLabel = (value?: number) => Number(value) > 0 ? `₹${Number(value).toLocaleString('en-IN')}` : 'Not specified';
const personName = (value: any, fallback = 'Unassigned') => typeof value === 'object' ? value?.name || fallback : value || fallback;
const platformValue = (lead: Lead) => Array.isArray(lead.projectPlatforms) ? lead.projectPlatforms.join(', ') : lead.projectPlatforms || lead.requiredPlatforms || (/web|android|ios|desktop|custom software/i.test(String(lead.sourcePlatform || '')) ? lead.sourcePlatform : 'Not provided');
const pendingReason = (lead: Lead) => !lead.assignedAdminId ? 'Admin assignment pending' : !lead.assignedManagerId ? 'Manager assignment pending' : !lead.assignedTo ? 'Sales employee assignment pending' : 'Pending review';
const pendingDuration = (value?: string | Date) => { if (!value) return '—'; const hours = Math.max(0, Math.floor((Date.now() - new Date(value).getTime()) / 3_600_000)); return hours < 24 ? `${hours}h` : `${Math.floor(hours / 24)}d ${hours % 24}h`; };

type Props = {
  apiBaseUrl: string;
  token: string;
  page: OwnerLeadPage;
  leadId?: string;
  onNavigate: (page: OwnerLeadPage, leadId?: string) => void;
};

export default function OwnerLeadManagement({ apiBaseUrl, token, page, leadId, onNavigate }: Props) {
  const [data, setData] = useState<LeadData>(emptyData);
  const [detail, setDetail] = useState<Lead | null>(null);
  const [expandedAssignmentId, setExpandedAssignmentId] = useState('');
  const [expandedAssignmentDetail, setExpandedAssignmentDetail] = useState<Lead | null>(null);
  const [expandedAssignmentLoading, setExpandedAssignmentLoading] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [status, setStatus] = useState('');
  const [managerId, setManagerId] = useState('');
  const [adminId, setAdminId] = useState('');
  const [employeeId, setEmployeeId] = useState('');
  const [assignment, setAssignment] = useState('');
  const [pendingLevel, setPendingLevel] = useState('');
  const [datePreset, setDatePreset] = useState('all');
  const [priority, setPriority] = useState('');
  const [source, setSource] = useState('');
  const [sort, setSort] = useState('newest');
  // Keep the first view focused on the fields owners use most. The column
  // picker still exposes the complete assignment and audit columns on demand.
  const [visibleColumns, setVisibleColumns] = useState<string[]>(['Customer', 'Project', 'Platform', 'Budget', 'Received', 'Manager', 'Sales employee', 'Status']);
  const [showColumnPicker, setShowColumnPicker] = useState(false);
  const [showAdvancedFilters, setShowAdvancedFilters] = useState(false);
  const [pageSize, setPageSize] = useState(10);
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [assigningLead, setAssigningLead] = useState<Lead | null>(null);
  const [assignManagerId, setAssignManagerId] = useState('');
  const [assignEmployeeId, setAssignEmployeeId] = useState('');
  const [assignAdminId, setAssignAdminId] = useState('');
  const [assignRole, setAssignRole] = useState<'admin' | 'manager' | 'employee' | 'unassigned'>('manager');
  const [assignReason, setAssignReason] = useState('');
  const [assignmentSubview, setAssignmentSubview] = useState<'all' | 'pending' | 'assigned' | 'history'>('all');
  const [assignmentHistory, setAssignmentHistory] = useState<any[]>([]);
  const [historyTotal, setHistoryTotal] = useState(0);
  const [historyPage, setHistoryPage] = useState(1);
  const [historySearch, setHistorySearch] = useState('');
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyRefresh, setHistoryRefresh] = useState(0);
  const [notifyAssignee, setNotifyAssignee] = useState(true);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState('');
  const [newLeadAlert, setNewLeadAlert] = useState<{ count: number; leads: Lead[] } | null>(null);
  const leadsRequestRef = useRef<AbortController | null>(null);
  const newLeadCursorRef = useRef(new Date().toISOString());
  const newLeadPollBusyRef = useRef(false);

  useEffect(() => {
    const timer = window.setTimeout(() => { setSearchTerm(search.trim()); setCurrentPage(1); }, 250);
    return () => window.clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    setVisibleColumns(page === 'assignment-management'
      ? ['Customer', 'Project', 'Assignment chain', 'Priority', 'Status', 'Updated']
      : ['Customer', 'Project', 'Platform', 'Budget', 'Received', 'Manager', 'Sales employee', 'Status']);
    setShowColumnPicker(false);
    setShowAdvancedFilters(false);
    if (page !== 'assignment-management') setAdminId('');
  }, [page]);

  const loadLeads = useCallback(async (silent = false) => {
    leadsRequestRef.current?.abort();
    const controller = new AbortController();
    leadsRequestRef.current = controller;
    if (!silent && (page === 'lead-details' || !leadId)) setLoading(true);
    setError('');
    try {
      if (page === 'lead-details' && leadId) {
        const headers = { Authorization: `Bearer ${token}` };
        const [detailResponse, optionsResponse] = await Promise.all([
          fetch(`${apiBaseUrl}/business-owner/leads/${encodeURIComponent(leadId)}`, { headers, cache: 'no-store', signal: controller.signal }),
          fetch(`${apiBaseUrl}/business-owner/leads?limit=10`, { headers, signal: controller.signal }),
        ]);
        const [json, optionsJson] = await Promise.all([detailResponse.json().catch(() => ({})), optionsResponse.json().catch(() => ({}))]);
        if (controller.signal.aborted) return;
        if (!detailResponse.ok || !json.success) throw new Error(json.message || 'Unable to load lead details.');
        setDetail(json.data);
        if (json.data?.leadId && json.data.leadId !== leadId) window.history.replaceState({ ...(window.history.state || {}), ownerPortal: true }, '', `/businessowner/leads/${encodeURIComponent(json.data.leadId)}`);
        if (optionsResponse.ok && optionsJson.success) setData({ ...emptyData, ...optionsJson.data });
        return;
      }
      const params = new URLSearchParams({ page: String(currentPage), limit: String(pageSize) });
      if (searchTerm) params.set('search', searchTerm);
      if (status) params.set('status', status);
      if (managerId) params.set('managerId', managerId);
      if (adminId) params.set('adminId', adminId);
      if (employeeId) params.set('employeeId', employeeId);
      if (page === 'lead-new') params.set('view', 'new');
      else if (page === 'lead-pending') params.set('view', 'pending');
      else if (page === 'lead-assigned') params.set('view', 'assigned');
      if (pendingLevel) params.set('pendingLevel', pendingLevel);
      if (from) params.set('from', from);
      if (to) params.set('to', to);
      if (assignment) params.set('assignment', assignment);
      if (priority) params.set('priority', priority);
      if (source) params.set('source', source);
      if (page === 'assignment-management') params.set('sort', sort);
      const response = await fetch(`${apiBaseUrl}/business-owner/leads?${params.toString()}`, { headers: { Authorization: `Bearer ${token}` }, signal: controller.signal });
      const json = await response.json().catch(() => ({}));
      if (controller.signal.aborted) return;
      if (!response.ok || !json.success) throw new Error(json.message || 'Unable to load company enquiries.');
      setData({ ...emptyData, ...json.data });
    } catch (err: any) {
      if (!controller.signal.aborted) setError(err.message || 'Unable to connect to lead management.');
    } finally {
      if (!controller.signal.aborted && leadsRequestRef.current === controller) {
        leadsRequestRef.current = null;
        setLoading(false);
      }
    }
  }, [apiBaseUrl, token, page, leadId, currentPage, pageSize, searchTerm, status, managerId, adminId, employeeId, assignment, pendingLevel, from, to, priority, source, sort]);

  useEffect(() => {
    void loadLeads();
    return () => leadsRequestRef.current?.abort();
  }, [loadLeads]);
  useEffect(() => {
    if (page !== 'lead-details' || !leadId) return;
    const refreshCurrentLead = () => {
      if (document.visibilityState === 'visible') void loadLeads(true);
    };
    const timer = window.setInterval(refreshCurrentLead, 12000);
    window.addEventListener('focus', refreshCurrentLead);
    document.addEventListener('visibilitychange', refreshCurrentLead);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('focus', refreshCurrentLead);
      document.removeEventListener('visibilitychange', refreshCurrentLead);
    };
  }, [loadLeads, page, leadId]);
  useEffect(() => {
    let active = true;
    const pollForNewLeads = async () => {
      if (newLeadPollBusyRef.current) return;
      newLeadPollBusyRef.current = true;
      try {
        const params = new URLSearchParams({ since: newLeadCursorRef.current });
        const response = await fetch(`${apiBaseUrl}/business-owner/leads/notifications/new?${params}`, { headers: { Authorization: `Bearer ${token}` } });
        const json = await response.json().catch(() => ({}));
        if (!active || !response.ok || !json.success) return;
        newLeadCursorRef.current = json.data.checkedAt || new Date().toISOString();
        const count = Number(json.data.count) || 0;
        const leads = Array.isArray(json.data.leads) ? json.data.leads : [];
        if (count > 0) setNewLeadAlert((current) => ({ count: (current?.count || 0) + count, leads: [...leads, ...(current?.leads || [])].filter((lead, index, all) => all.findIndex((item) => item._id === lead._id) === index).slice(0, 10) }));
      } catch {
        // Keep the current cursor; the next poll retries this window.
      } finally {
        newLeadPollBusyRef.current = false;
      }
    };
    const timer = window.setInterval(() => { void pollForNewLeads(); }, 30_000);
    return () => { active = false; window.clearInterval(timer); };
  }, [apiBaseUrl, token]);
  const clearFilters = () => {
    setSearch(''); setStatus(''); setAdminId(''); setManagerId(''); setEmployeeId(''); setAssignment(''); setPendingLevel(''); setPageSize(10); setFrom(''); setTo(''); setPriority(''); setSource(''); setSort('newest'); setDatePreset('all'); setCurrentPage(1);
    setAssignmentSubview('all'); setShowAdvancedFilters(false); setShowColumnPicker(false);
  };
  const setReceivedPreset = (preset: string) => {
    setDatePreset(preset);
    setCurrentPage(1);
    if (preset === 'all' || preset === 'custom') { if (preset === 'all') { setFrom(''); setTo(''); } return; }
    const end = new Date(); end.setHours(23, 59, 59, 999);
    const start = new Date(); start.setHours(0, 0, 0, 0);
    if (preset === 'yesterday') { start.setDate(start.getDate() - 1); end.setDate(end.getDate() - 1); end.setHours(23, 59, 59, 999); }
    if (preset === '7days') start.setDate(start.getDate() - 6);
    if (preset === '30days') start.setDate(start.getDate() - 29);
    if (preset === 'thisMonth') start.setDate(1);
    if (preset === 'previousMonth') { start.setMonth(start.getMonth() - 1, 1); end.setDate(0); end.setHours(23, 59, 59, 999); }
    const localDate = (date: Date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
    setFrom(localDate(start)); setTo(localDate(end));
  };
  const advancedFilterCount = [adminId, managerId, employeeId, priority, source, from, to, ...(page === 'assignment-management' && assignmentSubview === 'all' ? [assignment] : [])].filter(Boolean).length;
  const openAssignment = (lead: Lead) => {
    const admin = lead.assignedAdminId;
    const manager = lead.assignedManagerId;
    const employee = lead.assignedTo;
    setAssigningLead(lead);
    setAssignAdminId(typeof admin === 'object' ? admin?._id || '' : admin || '');
    setAssignManagerId(typeof manager === 'object' ? manager?._id || '' : manager || '');
    setAssignEmployeeId(typeof employee === 'object' ? employee?._id || '' : employee || '');
    setAssignRole(lead.assignedTo ? 'employee' : lead.assignedManagerId ? 'manager' : lead.assignedAdminId ? 'admin' : 'admin');
    setAssignReason('');
    setNotifyAssignee(true);
  };

  const toggleAssignmentDetails = async (lead: Lead) => {
    if (expandedAssignmentId === lead._id) {
      setExpandedAssignmentId('');
      return;
    }
    setExpandedAssignmentId(lead._id);
    setExpandedAssignmentDetail(null);
    setExpandedAssignmentLoading(true);
    setError('');
    try {
      const response = await fetch(`${apiBaseUrl}/business-owner/leads/${encodeURIComponent(lead._id)}`, { headers: { Authorization: `Bearer ${token}` } });
      const json = await response.json().catch(() => ({}));
      if (!response.ok || !json.success) throw new Error(json.message || 'Unable to load lead details.');
      setExpandedAssignmentDetail(json.data);
    } catch (err: any) {
      setError(err.message || 'Unable to load lead details.');
      setExpandedAssignmentId('');
    } finally {
      setExpandedAssignmentLoading(false);
    }
  };

  const eligibleEmployees = useMemo(() => {
    const selectedManager = data.managers.find((manager) => manager._id === assignManagerId);
    return selectedManager ? data.employees.filter((employee: any) => String(employee.reportingManagerId?._id || employee.reportingManagerId || '') === String(selectedManager._id) || employee.reportingManagerName === selectedManager.name) : [];
  }, [data.managers, data.employees, assignManagerId]);
  const eligibleManagers = useMemo(() => {
    if (!assignAdminId) return data.managers;
    const selectedAdmin = data.admins.find((admin) => admin._id === assignAdminId);
    return data.managers.filter((manager: any) => {
      const managerAdminId = String(manager.reportingAdminId?._id || manager.reportingAdminId || '');
      return managerAdminId ? managerAdminId === String(assignAdminId) : Boolean(selectedAdmin && manager.reportingAdminName === selectedAdmin.name);
    });
  }, [data.admins, data.managers, assignAdminId]);

  useEffect(() => {
    if (page !== 'assignment-management' || assignmentSubview !== 'history') return;
    const controller = new AbortController();
    const params = new URLSearchParams({ page: String(historyPage), limit: String(pageSize) });
    if (historySearch.trim()) params.set('search', historySearch.trim());
    setHistoryLoading(true);
    fetch(`${apiBaseUrl}/business-owner/assignment-history?${params}`, { headers: { Authorization: `Bearer ${token}` }, signal: controller.signal })
      .then(async (response) => { const body = await response.json().catch(() => ({})); if (!response.ok || !body.success) throw new Error(body.message || 'Could not load reassignment history.'); return body.data; })
      .then((result) => { if (!controller.signal.aborted) { setAssignmentHistory(result.records || []); setHistoryTotal(result.pagination?.total || 0); } })
      .catch((err: any) => { if (!controller.signal.aborted) setError(err.message || 'Could not load reassignment history.'); })
      .finally(() => { if (!controller.signal.aborted) setHistoryLoading(false); });
    return () => controller.abort();
  }, [apiBaseUrl, token, page, assignmentSubview, historyPage, pageSize, historySearch, historyRefresh]);

  const saveAssignment = async () => {
    if (!assigningLead || assignReason.trim().length < 4) return;
    setSaving(true);
    try {
      const response = await fetch(`${apiBaseUrl}/business-owner/leads/${assigningLead._id}/assignment`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ assigneeRole: assignRole, adminId: assignRole !== 'unassigned' ? assignAdminId || null : null, managerId: ['manager', 'employee'].includes(assignRole) ? assignManagerId || null : null, employeeId: assignRole === 'employee' ? assignEmployeeId || null : null, notifyAssignee, reason: assignReason.trim() }),
      });
      const json = await response.json().catch(() => ({}));
      if (!response.ok || !json.success) throw new Error(json.message || 'Assignment could not be updated.');
      setAssigningLead(null);
      setNotice(json.message || 'Lead assignment updated.');
      await loadLeads(page === 'lead-details');
      if (page === 'assignment-management' && expandedAssignmentId === assigningLead._id) {
        const detailResponse = await fetch(`${apiBaseUrl}/business-owner/leads/${encodeURIComponent(assigningLead._id)}`, { headers: { Authorization: `Bearer ${token}` } });
        const detailJson = await detailResponse.json().catch(() => ({}));
        if (detailResponse.ok && detailJson.success) setExpandedAssignmentDetail(detailJson.data);
      }
    } catch (err: any) {
      setError(err.message || 'Assignment could not be updated.');
    } finally {
      setSaving(false);
    }
  };

  const exportFilteredEnquiries = async () => {
    setSaving(true); setError('');
    try {
      const params = new URLSearchParams({ page: '1', limit: '100' });
      if (searchTerm) params.set('search', searchTerm);
      if (status) params.set('status', status);
      if (managerId) params.set('managerId', managerId);
      if (adminId) params.set('adminId', adminId);
      if (employeeId) params.set('employeeId', employeeId);
      if (assignment) params.set('assignment', assignment);
      if (page === 'lead-new') params.set('view', 'new');
      else if (page === 'lead-pending') params.set('view', 'pending');
      else if (page === 'lead-assigned') params.set('view', 'assigned');
      if (pendingLevel) params.set('pendingLevel', pendingLevel);
      if (from) params.set('from', from);
      if (to) params.set('to', to);
      if (priority) params.set('priority', priority);
      if (source) params.set('source', source);
      if (page === 'assignment-management') params.set('sort', sort);
      const query = params.toString();
      const firstResponse = await fetch(`${apiBaseUrl}/business-owner/leads?${query}`, { headers: { Authorization: `Bearer ${token}` } });
      const firstJson = await firstResponse.json().catch(() => ({}));
      if (!firstResponse.ok || !firstJson.success) throw new Error(firstJson.message || 'Unable to export enquiries.');
      let rows: Lead[] = firstJson.data.leads || [];
      const pages = firstJson.data.pagination?.pages || 1;
      for (let nextPage = 2; nextPage <= pages; nextPage += 1) {
        const nextParams = new URLSearchParams(query); nextParams.set('page', String(nextPage));
        const response = await fetch(`${apiBaseUrl}/business-owner/leads?${nextParams}`, { headers: { Authorization: `Bearer ${token}` } });
        const json = await response.json().catch(() => ({}));
        if (!response.ok || !json.success) throw new Error(json.message || `Export stopped at page ${nextPage}.`);
        rows = rows.concat(json.data.leads || []);
      }
      const audit = await fetch(`${apiBaseUrl}/business-owner/leads/export-log`, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` }, body: JSON.stringify({ count: rows.length, format: 'CSV - Filtered Leads', filters: Object.fromEntries(params.entries()) }) });
      const auditJson = await audit.json().catch(() => ({}));
      if (!audit.ok || !auditJson.success) throw new Error(auditJson.message || 'Export authorization could not be recorded.');
      const lines = [
        ['Lead ID', 'Customer Name', 'Mobile', 'Email', 'Company', 'Project', 'Project Type', 'Platform', 'Budget', 'Received At (IST)', 'Admin', 'Manager', 'Sales Employee', 'Priority', 'Status', 'Last Updated'],
        ...rows.map((lead) => [lead.leadId, lead.customerName, lead.phone, lead.email, lead.companyName, lead.projectName || lead.productInterestedIn, lead.projectType || lead.productInterestedIn, platformValue(lead), lead.estimatedBudget, dateTimeLabel(lead.createdAt), personName(lead.assignedAdminId, lead.assignedAdminName || 'Unassigned'), personName(lead.assignedManagerId, lead.assignedManagerName || 'Unassigned'), personName(lead.assignedTo, lead.assignedToName || 'Unassigned'), lead.priority, lead.lifecycleStage, dateTimeLabel(lead.updatedAt)]),
      ];
      const csv = lines.map((row) => row.map((value) => {
        const safeValue = String(value ?? '').replace(/^[\s]*([=+@-])/, "'$1");
        return `"${safeValue.replace(/"/g, '""')}"`;
      }).join(',')).join('\r\n');
      const link = document.createElement('a'); link.href = URL.createObjectURL(new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8' }));
      link.download = `company-enquiries-${new Date().toISOString().slice(0, 10)}.csv`; link.click(); window.setTimeout(() => URL.revokeObjectURL(link.href), 1000);
      setNotice(`${rows.length.toLocaleString('en-IN')} filtered enquiries exported.`);
    } catch (err: any) { setError(err.message || 'Unable to export enquiries.'); }
    finally { setSaving(false); }
  };

  const titleByPage: Record<OwnerLeadPage, string> = {
    'lead-all': 'All Enquiries', 'lead-new': 'New Enquiries', 'lead-pending': 'Pending Enquiries', 'lead-assigned': 'Assigned Leads', 'lead-managers': 'Manager-wise Leads', 'assignment-management': 'Assignment Management',
    'lead-activity': 'Lead Activity', 'lead-reports': 'Lead Reports', 'lead-details': 'Lead Details',
  };
  const leadColumns = useMemo<Array<{ key: string; title: string; render: (lead: Lead) => ReactNode }>>(() => [
    { key: 'Customer', title: 'Customer / Lead ID', render: (lead) => <><button className="owner-lead-id" type="button" disabled={!lead.leadId} onClick={() => lead.leadId && onNavigate('lead-details', lead.leadId)}>{lead.leadId || 'Lead ID unavailable'}</button><strong>{lead.customerName || 'Unnamed customer'}</strong><small>{companyLabel(lead) || lead.phone || lead.email || 'Contact details unavailable'}</small></> },
    { key: 'Project', title: 'Project / Type', render: (lead) => <><strong>{lead.projectName || lead.productInterestedIn || 'Project not specified'}</strong><small>{lead.projectType || lead.productInterestedIn || 'Project type not specified'}</small></> },
    { key: 'Platform', title: 'Platform / Source', render: (lead) => <>{platformValue(lead)}<small>{lead.source ? `Source: ${lead.source}` : ''}</small></> },
    { key: 'Budget', title: 'Budget', render: (lead) => <span className="owner-lead-nowrap">{moneyLabel(lead.estimatedBudget)}</span> },
    { key: 'Received', title: 'Received at', render: (lead) => <span className="owner-lead-received"><strong>{dateLabel(lead.createdAt)}</strong><small>{timeLabel(lead.createdAt)}</small>{page === 'lead-pending' && <small>{pendingReason(lead)} · {pendingDuration(lead.createdAt)}</small>}</span> },
    { key: 'Admin', title: 'Admin', render: (lead) => <span className="owner-lead-nowrap">{personName(lead.assignedAdminId, lead.assignedAdminName || 'Unassigned')}</span> },
    { key: 'Manager', title: 'Manager', render: (lead) => <span className="owner-lead-nowrap">{personName(lead.assignedManagerId, lead.assignedManagerName || 'Unassigned')}</span> },
    { key: 'Sales employee', title: 'Sales employee', render: (lead) => <span className="owner-lead-nowrap">{personName(lead.assignedTo, lead.assignedToName || 'Unassigned')}</span> },
    { key: 'Assignment chain', title: 'Assignment chain', render: (lead) => <div className="owner-assignment-chain"><span><small>Admin</small>{personName(lead.assignedAdminId, lead.assignedAdminName || 'Unassigned')}</span><span><small>Manager</small>{personName(lead.assignedManagerId, lead.assignedManagerName || 'Unassigned')}</span><span><small>Employee</small>{personName(lead.assignedTo, lead.assignedToName || 'Unassigned')}</span></div> },
    { key: 'Priority', title: 'Priority', render: (lead) => <PriorityBadge priority={lead.priority || 'Medium'} /> },
    { key: 'Status', title: 'Lead status', render: (lead) => <StatusBadge status={lead.lifecycleStage || 'New'} /> },
    { key: 'Updated', title: 'Last updated', render: (lead) => <span className="owner-lead-received"><strong>{dateLabel(lead.updatedAt)}</strong><small>{timeLabel(lead.updatedAt)}</small></span> },
  ], [page, onNavigate]);
  const visibleLeadColumns = useMemo(() => leadColumns.filter((column) => visibleColumns.includes(column.key)), [leadColumns, visibleColumns]);
  const canAssignLeadFromList = ['lead-all', 'lead-new', 'lead-pending', 'lead-assigned', 'assignment-management'].includes(page);
  return (
    <section className={`owner-leads ${['lead-all', 'lead-new', 'lead-pending', 'lead-assigned'].includes(page) ? 'owner-leads-list' : ''} ${page === 'lead-all' ? 'owner-leads-all' : ''}`} aria-labelledby={page === 'lead-details' || page === 'lead-all' ? undefined : 'owner-leads-title'} aria-label={page === 'lead-details' ? 'Lead details' : page === 'lead-all' ? 'Lead management' : undefined}>
      {page !== 'lead-all' && <div className="owner-leads-heading">
        {page !== 'lead-details' && page !== 'assignment-management' && <div>
          <div className="owner-leads-eyebrow"><Target size={14} /> COMPANY-WIDE LEAD GOVERNANCE</div>
          <h2 id="owner-leads-title">{titleByPage[page]}</h2>
          <p>Monitor every enquiry across your company and step in when an assignment needs an owner override.</p>
        </div>}
        {['lead-new', 'lead-pending', 'lead-assigned'].includes(page) ? (
          <button className="owner-leads-secondary" type="button" disabled={saving} onClick={() => void exportFilteredEnquiries()}><Download size={15} /> Export filtered</button>
        ) : null}
      </div>}

      {error && <div className="owner-leads-alert" role="alert"><CircleHelp size={16} />{error}<button type="button" aria-label="Dismiss" onClick={() => setError('')}><X size={15} /></button></div>}
      {notice && <div className="owner-leads-success" role="status"><CheckCircle2 size={16} />{notice}<button type="button" aria-label="Dismiss" onClick={() => setNotice('')}><X size={15} /></button></div>}
      {newLeadAlert && <div className="owner-new-lead-alert" role="status"><span className="owner-new-lead-alert-icon"><BellRing size={18} /></span><div className="owner-new-lead-alert-copy"><strong>{newLeadAlert.count} new {newLeadAlert.count === 1 ? 'enquiry' : 'enquiries'} received</strong><span>{newLeadAlert.leads.map((lead) => `${lead.leadId || 'New lead'} · ${lead.customerName || 'Customer'}`).join('  |  ') || 'Open New Enquiries to review the latest customer requests.'}</span></div><button type="button" className="owner-new-lead-alert-review" onClick={() => { setNewLeadAlert(null); onNavigate('lead-new'); }}>Review new leads <ArrowRight size={14} /></button><button type="button" className="owner-new-lead-alert-dismiss" aria-label="Dismiss new lead notification" onClick={() => setNewLeadAlert(null)}><X size={16} /></button></div>}

      {['lead-all', 'lead-new', 'lead-pending', 'lead-assigned', 'assignment-management'].includes(page) && (
        <>
          <div className={`owner-leads-metrics ${page === 'assignment-management' ? 'is-assignment-metrics' : ''}`}>
            {page === 'assignment-management' ? <>
              <Metric icon={<Users size={18} />} label="Total enquiries" value={data.summary.total} tone="violet" caption="All company enquiries" />
              <Metric icon={<CheckCircle2 size={18} />} label="Fully assigned" value={data.summary.fullyAssigned || 0} tone="violet" caption="Admin, manager and employee" />
              <Metric icon={<UserRound size={18} />} label="Partially assigned" value={data.summary.partiallyAssigned || 0} tone="indigo" caption="Assignment chain needs completion" />
              <Metric icon={<Clock3 size={18} />} label="Pending assignment" value={data.summary.pendingAssignment} tone="violet" caption="Waiting for team ownership" />
              <Metric icon={<UserRound size={18} />} label="Reassigned" value={data.summary.reassigned || 0} tone="violet" caption="Owner changes recorded" />
              <Metric icon={<Clock3 size={18} />} label="Overdue" value={data.summary.pendingOverdue || 0} tone="rose" caption="Past explicit assignment deadline" />
            </> : <>
              <Metric icon={<Users size={18} />} label="Total enquiries" value={data.summary.total} tone="violet" caption="All company enquiries" />
              <Metric icon={<Clock3 size={18} />} label="Pending assignment" value={data.summary.pendingAssignment} tone="violet" caption="Waiting for team ownership" />
              <Metric icon={<UserRound size={18} />} label="Assigned leads" value={data.summary.assigned} tone="violet" caption="Assigned to a manager or employee" />
              <Metric icon={<Trophy size={18} />} label="Converted leads" value={data.summary.converted} tone="violet" caption="Successfully won" />
            </>}
          </div>
          {page === 'assignment-management' ? <div className="owner-leads-tabs" aria-label="Assignment views">
            {([['all', 'All assignments'], ['pending', 'Pending'], ['assigned', 'Assigned'], ['history', 'Assignment history']] as const).map(([view, label]) => <button key={view} type="button" className={assignmentSubview === view ? 'is-active' : ''} onClick={() => { setAssignmentSubview(view); setShowAdvancedFilters(false); setShowColumnPicker(false); setHistoryPage(1); setCurrentPage(1); setAssignment(view === 'pending' ? 'pending' : view === 'assigned' ? 'assigned' : ''); setPendingLevel(''); }}>{label}{view === 'pending' && data.summary.pendingAssignment > 0 && <span>{data.summary.pendingAssignment}</span>}</button>)}
          </div> : <div className="owner-leads-tabs" aria-label="Lead management pages">
            {([
              ['lead-all', 'All enquiries'], ['lead-new', 'New enquiries'], ['lead-pending', 'Pending enquiries'], ['lead-assigned', 'Assigned leads'],
            ] as Array<[OwnerLeadPage, string]>).map(([tab, label]) => <button key={tab} type="button" className={page === tab ? 'is-active' : ''} onClick={() => onNavigate(tab)}>{label}{tab === 'lead-pending' && data.summary.pendingAssignment > 0 && <span>{data.summary.pendingAssignment}</span>}</button>)}
          </div>}
        </>
      )}

      {(page === 'lead-all' || page === 'lead-new' || page === 'lead-pending' || page === 'lead-assigned' || page === 'assignment-management') && (
        <>
          {page === 'lead-pending' && <div className="owner-pending-levels">{[
            ['review', 'Pending review', data.summary.pendingReview || 0],
            ['admin', 'Admin assignment', data.summary.pendingAdmin || 0],
            ['manager', 'Manager assignment', data.summary.pendingManager || 0],
            ['employee', 'Employee assignment', data.summary.pendingEmployee || 0],
            ['overdue', 'Overdue pending', data.summary.pendingOverdue || 0],
            ['long', 'Long pending', data.summary.pendingLong || 0],
            ['followup', 'Overdue follow-ups', data.summary.overdueFollowups || 0],
          ].map(([key, label, count]) => <button key={key} type="button" className={pendingLevel === key ? 'is-selected' : ''} onClick={() => { setPendingLevel(pendingLevel === key ? '' : String(key)); setCurrentPage(1); }}><span>{label}</span><strong>{count}</strong></button>)}</div>}
          {page === 'lead-new' && <div className="owner-lead-new-summary"><span><strong>{data.summary.newEnquiries || 0}</strong> New / under review</span><span><strong>{data.summary.today || 0}</strong> Received today</span><span><strong>{data.summary.thisWeek || 0}</strong> Received this week</span><span><strong>{data.summary.pendingAdmin || 0}</strong> Pending initial assignment</span></div>}
          {page === 'lead-assigned' && <div className="owner-assignment-shortcuts">{[
            ['All assignment levels', ''], ['Admin', 'admin'], ['Manager', 'manager'], ['Sales employee', 'assigned'], ['Fully assigned', 'fully'], ['Partial', 'partial'], ['Reassigned', 'reassigned'],
          ].map(([label, value]) => <button key={value || 'all'} type="button" className={assignment === value ? 'is-selected' : ''} onClick={() => { setAssignment(String(value)); setCurrentPage(1); }}>{label}{value === '' && <strong>{data.summary.assigned}</strong>}{value === 'fully' && <strong>{data.summary.fullyAssigned || 0}</strong>}{value === 'partial' && <strong>{data.summary.partiallyAssigned || 0}</strong>}{value === 'reassigned' && <strong>{data.summary.reassigned || 0}</strong>}</button>)}</div>}
          {page === 'assignment-management' && assignmentSubview === 'history' ? <section className="owner-leads-table-card owner-assignment-history-card" aria-busy={historyLoading}>
            <div className="owner-leads-table-top"><div><strong>Assignment history</strong><span>Owner changes and assignment reasons, newest first</span></div><div className="owner-leads-table-tools"><label className="owner-leads-search"><Search size={15} /><input value={historySearch} onChange={(event) => { setHistorySearch(event.target.value); setHistoryPage(1); }} placeholder="Search lead, assignee or reason" /></label><button type="button" disabled={historyLoading} onClick={() => setHistoryRefresh((value) => value + 1)}><History size={14} /> Refresh</button></div></div>
            <div className="owner-leads-table-scroll"><table className="owner-leads-table"><thead><tr><th>Lead</th><th>Assignment change</th><th>Changed by</th><th>Reason</th><th>Date</th><th>Action</th></tr></thead><tbody>{assignmentHistory.map((record) => { const item = record.history || {}; const before = item.fromEmployee || item.fromManager || item.fromAdmin || 'Unassigned'; const after = item.toEmployee || item.toManager || item.toAdmin || 'Unassigned'; return <tr key={`${record.leadMongoId}-${record.historyIndex}`}><td><strong>{record.customerName || 'Customer'}</strong><small>{record.leadId || 'Lead reference unavailable'}{record.projectName ? ` · ${record.projectName}` : ''}</small></td><td><span>{before} <ArrowRight size={12} /> {after}</span><small>{item.assigneeRole ? `${item.assigneeRole[0].toUpperCase()}${item.assigneeRole.slice(1)} assignment` : 'Assignment updated'}</small></td><td>{item.assignedBy || 'Business Owner'}</td><td>{item.note || 'No reason recorded'}</td><td>{dateTimeLabel(item.timestamp)}</td><td><button className="owner-history-open" type="button" onClick={() => onNavigate('lead-details', record.leadId)} disabled={!record.leadId}>View lead</button></td></tr>; })}{!historyLoading && assignmentHistory.length === 0 && <tr><td colSpan={6} className="owner-leads-empty">No assignment changes match this search.</td></tr>}</tbody></table></div>
            <div className="owner-leads-pagination"><span>{historyTotal.toLocaleString('en-IN')} assignment changes</span><div><button type="button" disabled={historyPage <= 1 || historyLoading} onClick={() => setHistoryPage((value) => value - 1)}>Previous</button><span>Page {historyPage} of {Math.max(1, Math.ceil(historyTotal / pageSize))}</span><button type="button" disabled={historyPage >= Math.ceil(historyTotal / pageSize) || historyLoading} onClick={() => setHistoryPage((value) => value + 1)}>Next</button></div></div>
          </section> : <>
          <div className={`owner-leads-filterbar ${page === 'assignment-management' ? 'is-assignment-filters' : ''}`}>
            <label className="owner-leads-search"><Search size={16} /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search lead ID, customer, phone or email" /></label>
            <label><span>Status</span><span className="owner-select-wrap"><select value={status} onChange={(event) => { setStatus(event.target.value); setCurrentPage(1); }}><option value="">All statuses</option>{stages.map((stage) => <option key={stage}>{stage}</option>)}</select><ChevronDown size={14} /></span></label>
            {page !== 'assignment-management' && <label><span>Assignment</span><span className="owner-select-wrap"><select value={assignment} onChange={(event) => { setAssignment(event.target.value); setCurrentPage(1); }}><option value="">All assignment levels</option><option value="unassigned">Unassigned</option><option value="admin">Assigned to Admin</option><option value="manager">Assigned to Manager</option><option value="assigned">Assigned to employee</option><option value="fully">Fully assigned</option><option value="partial">Partially assigned</option><option value="reassigned">Reassigned</option></select><ChevronDown size={14} /></span></label>}
            {page !== 'assignment-management' && <label><span>Received</span><span className="owner-select-wrap"><select value={datePreset} onChange={(event) => setReceivedPreset(event.target.value)}><option value="all">Any date</option><option value="today">Today</option><option value="yesterday">Yesterday</option><option value="7days">Last 7 days</option><option value="30days">Last 30 days</option><option value="thisMonth">This month</option><option value="previousMonth">Previous month</option><option value="custom">Custom range</option></select><ChevronDown size={14} /></span></label>}
            <button className={`owner-filter-toggle ${showAdvancedFilters ? 'is-open' : ''}`} type="button" aria-expanded={showAdvancedFilters} onClick={() => setShowAdvancedFilters((open) => !open)}><Filter size={14} /> More filters {advancedFilterCount > 0 && <span>{advancedFilterCount}</span>}<ChevronDown size={14} /></button>
            {showAdvancedFilters && <div className="owner-leads-advanced-filters">
              {page === 'assignment-management' && <label><span>Admin</span><span className="owner-select-wrap"><select value={adminId} onChange={(event) => { setAdminId(event.target.value); setCurrentPage(1); }}><option value="">All admins</option>{data.admins.map((admin) => <option key={admin._id} value={admin._id}>{admin.name}</option>)}</select><ChevronDown size={14} /></span></label>}
              {page === 'assignment-management' && <>
                <label><span>Assignment level</span><span className="owner-select-wrap"><select value={assignment} onChange={(event) => { setAssignment(event.target.value); setAssignmentSubview('all'); setCurrentPage(1); }}><option value="">All levels</option><option value="pending">Pending assignment</option><option value="unassigned">Unassigned</option><option value="admin">Admin assigned</option><option value="manager">Manager assigned</option><option value="assigned">Employee assigned</option><option value="fully">Fully assigned</option><option value="partial">Partially assigned</option><option value="reassigned">Reassigned</option><option value="overdue">Overdue</option></select><ChevronDown size={14} /></span></label>
                <label><span>Received</span><span className="owner-select-wrap"><select value={datePreset} onChange={(event) => setReceivedPreset(event.target.value)}><option value="all">Any date</option><option value="today">Today</option><option value="yesterday">Yesterday</option><option value="7days">Last 7 days</option><option value="30days">Last 30 days</option><option value="thisMonth">This month</option><option value="previousMonth">Previous month</option><option value="custom">Custom range</option></select><ChevronDown size={14} /></span></label>
                <label><span>Sort by</span><span className="owner-select-wrap"><select value={sort} onChange={(event) => { setSort(event.target.value); setCurrentPage(1); }}><option value="newest">Newest received</option><option value="oldest">Oldest received</option><option value="updated">Recently updated</option><option value="priorityHigh">Highest priority</option><option value="latestFollowup">Latest follow-up</option><option value="longestPending">Longest pending</option></select><ChevronDown size={14} /></span></label>
              </>}
              <label><span>Manager</span><span className="owner-select-wrap"><select value={managerId} onChange={(event) => { setManagerId(event.target.value); setCurrentPage(1); }}><option value="">All managers</option>{data.managers.map((manager) => <option key={manager._id} value={manager._id}>{manager.name}</option>)}</select><ChevronDown size={14} /></span></label>
              <label><span>Sales employee</span><span className="owner-select-wrap"><select value={employeeId} onChange={(event) => { setEmployeeId(event.target.value); setCurrentPage(1); }}><option value="">All employees</option>{data.employees.map((employee) => <option key={employee._id} value={employee._id}>{employee.name}</option>)}</select><ChevronDown size={14} /></span></label>
              <label><span>Priority</span><span className="owner-select-wrap"><select value={priority} onChange={(event) => { setPriority(event.target.value); setCurrentPage(1); }}><option value="">Any priority</option>{['Urgent', 'High', 'Medium', 'Low'].map((item) => <option key={item}>{item}</option>)}</select><ChevronDown size={14} /></span></label>
              <label><span>Lead source</span><span className="owner-select-wrap"><select value={source} onChange={(event) => { setSource(event.target.value); setCurrentPage(1); }}><option value="">Any source</option>{['Website', 'Referral', 'WhatsApp', 'Instagram', 'Facebook', 'LinkedIn', 'Phone Call', 'Campaign', 'Manual Entry', 'Other External Integration'].map((item) => <option key={item}>{item}</option>)}</select><ChevronDown size={14} /></span></label>
              {datePreset === 'custom' && <><label><span>Received from</span><span className="owner-date-wrap"><CalendarDays size={14} /><input type="date" value={from} onChange={(event) => { setFrom(event.target.value); setCurrentPage(1); }} /></span></label><label><span>Received to</span><span className="owner-date-wrap"><CalendarDays size={14} /><input type="date" value={to} onChange={(event) => { setTo(event.target.value); setCurrentPage(1); }} /></span></label></>}
            </div>}
            <button className="owner-filter-clear" type="button" onClick={clearFilters}><X size={14} /> Clear all</button>
          </div>
          <div className={`owner-leads-table-card ${loading ? 'is-loading' : ''}`} aria-busy={loading}>
            <div className="owner-leads-table-top"><div><strong>{page === 'lead-new' ? 'Recently received enquiries' : page === 'lead-pending' ? 'Enquiries requiring attention' : page === 'lead-assigned' ? 'Assignment tracking' : page === 'assignment-management' ? 'Company assignment records' : 'All company enquiries'}</strong><span>{loading ? 'Updating enquiries…' : `${data.pagination.total.toLocaleString('en-IN')} live records · page ${data.pagination.page} of ${data.pagination.pages}`}</span></div><div className="owner-leads-table-tools">{page === 'lead-all' && <button type="button" disabled={saving} onClick={() => void exportFilteredEnquiries()}><Download size={14} /> Export filtered</button>}{page === 'assignment-management' && <button type="button" className="owner-assignment-export" disabled={saving} onClick={() => void exportFilteredEnquiries()}><Download size={14} /> Export</button>}<label>Rows <select value={pageSize} onChange={(event) => { setPageSize(Number(event.target.value)); setCurrentPage(1); }}>{[10, 25, 50, 100].map((size) => <option key={size}>{size}</option>)}</select></label><button type="button" disabled={loading} onClick={() => void loadLeads()}><History size={14} /> Refresh</button></div></div>
            <div className="owner-leads-table-scroll owner-leads-responsive-scroll"><table className="owner-leads-table owner-leads-responsive-table"><thead><tr>{visibleLeadColumns.map((column) => <th key={column.key}>{column.title}</th>)}<th>Actions</th></tr></thead>
              <tbody>{loading && data.leads.length === 0 ? <tr><td colSpan={visibleColumns.length + 1} className="owner-leads-empty">Loading company enquiries…</td></tr> : data.leads.map((lead) => <Fragment key={lead._id}><tr className={`owner-lead-row ${page === 'assignment-management' && expandedAssignmentId === lead._id ? 'is-expanded' : ''}`} style={page === 'assignment-management' ? undefined : { display: 'flex', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '12px', padding: '12px 16px' }} tabIndex={lead.leadId ? 0 : -1} aria-label={`${expandedAssignmentId === lead._id ? 'Close' : 'Open'} lead ${lead.leadId || lead.customerName}`} title={lead.leadId ? (page === 'assignment-management' ? 'Expand or collapse lead details' : 'Open lead details') : 'Lead reference unavailable'} onClick={(event) => { if (lead.leadId && !(event.target as HTMLElement).closest('button, a, input, select')) { if (page === 'assignment-management') void toggleAssignmentDetails(lead); else onNavigate('lead-details', lead.leadId); } }} onKeyDown={(event) => { if (lead.leadId && event.target === event.currentTarget && (event.key === 'Enter' || event.key === ' ')) { event.preventDefault(); if (page === 'assignment-management') void toggleAssignmentDetails(lead); else onNavigate('lead-details', lead.leadId); } }}>
                {visibleLeadColumns.map((column) => <td key={column.key} data-label={column.title}>{column.render(lead)}</td>)}
                <td data-label="Actions"><div className={`owner-lead-actions ${canAssignLeadFromList ? 'is-assignment-actions' : ''}`} style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', alignItems: 'center' }}>{(lead.phone || lead.mobile) && <a href={`tel:${lead.phone || lead.mobile}`} style={{ height: '28px', padding: '0 10px', borderRadius: '8px', background: '#059669', color: '#FFF', fontSize: '11.5px', fontWeight: 700, textDecoration: 'none', display: 'inline-flex', alignItems: 'center' }}>Call</a>}{(lead.phone || lead.mobile) && <a href={`https://wa.me/${String(lead.phone || lead.mobile).replace(/\D/g, '')}`} target="_blank" rel="noreferrer" style={{ height: '28px', padding: '0 10px', borderRadius: '8px', background: '#0D9488', color: '#FFF', fontSize: '11.5px', fontWeight: 700, textDecoration: 'none', display: 'inline-flex', alignItems: 'center' }}>Chat</a>}{lead.email ? <a href={`mailto:${lead.email}`} style={{ height: '28px', minWidth: '58px', padding: '0 10px', borderRadius: '8px', background: '#2563EB', color: '#FFF', fontSize: '11.5px', fontWeight: 700, textDecoration: 'none', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', boxSizing: 'border-box' }}>Email</a> : <button type="button" onClick={async () => { const nextEmail = window.prompt(`Add email for ${lead.customerName || 'Lead'}:`, ''); if (!nextEmail || !nextEmail.trim()) return; await fetch(`${apiBaseUrl}/business-admin/leads/${lead._id}`, { method: 'PUT', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ email: nextEmail.trim() }) }); await loadLeads(); }} style={{ height: '28px', minWidth: '58px', padding: '0 10px', borderRadius: '8px', border: '1px solid #93C5FD', background: '#EFF6FF', color: '#1D4ED8', fontSize: '11.5px', fontWeight: 700, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', boxSizing: 'border-box' }}>+ Email</button>}{canAssignLeadFromList && <button type="button" disabled={!lead.leadId || saving} onClick={() => openAssignment(lead)} style={{ height: '28px', minWidth: '72px', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', boxSizing: 'border-box' }}>{lead.assignedAdminId || lead.assignedManagerId || lead.assignedTo ? 'Reassign' : 'Assign'}</button>}<button type="button" disabled={!lead.leadId} onClick={() => page === 'assignment-management' ? void toggleAssignmentDetails(lead) : lead.leadId && onNavigate('lead-details', lead.leadId)} style={{ height: '28px', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>{page === 'assignment-management' && expandedAssignmentId === lead._id ? 'Hide details' : 'View details'} {page !== 'assignment-management' && <ArrowRight size={13} />}</button></div></td>
              </tr>{page === 'assignment-management' && expandedAssignmentId === lead._id && <tr className="owner-assignment-detail-row"><td colSpan={visibleLeadColumns.length + 1}><div className="owner-assignment-inline-detail" style={{ width: '100%' }}>{expandedAssignmentLoading ? <div className="owner-leads-empty">Loading full lead record…</div> : <LeadDetails lead={expandedAssignmentDetail} loading={false} onAssign={openAssignment} />}</div></td></tr>}</Fragment>)}
                {!loading && data.leads.length === 0 && <tr><td colSpan={visibleColumns.length + 1} className="owner-leads-empty">{page === 'lead-pending' ? 'No enquiries are waiting for review or assignment.' : page === 'lead-new' ? 'No new enquiries need initial review.' : 'No enquiries match these filters.'}</td></tr>}
              </tbody></table></div>            <div className="owner-leads-pagination"><span>Showing {data.pagination.total ? (data.pagination.page - 1) * data.pagination.limit + 1 : 0}–{Math.min(data.pagination.page * data.pagination.limit, data.pagination.total)} of {data.pagination.total}</span><div><button type="button" disabled={currentPage <= 1 || loading} onClick={() => setCurrentPage((value) => Math.max(1, value - 1))}>Previous</button><span>Page {data.pagination.page} of {data.pagination.pages}</span><button type="button" disabled={currentPage >= data.pagination.pages || loading} onClick={() => setCurrentPage((value) => value + 1)}>Next</button></div></div>
          </div>
          </>}
        </>
      )}

      {page === 'lead-managers' && <ManagerPerformance data={data} />}
      {page === 'lead-activity' && <ActivityFeed activities={data.activities} onOpenLead={(id) => onNavigate('lead-details', id)} />}
      {page === 'lead-reports' && <LeadReports data={data} />}
      {page === 'lead-details' && <LeadDetails lead={detail} loading={loading} onAssign={openAssignment} />}

      {assigningLead && <AssignmentDialog
        lead={assigningLead} admins={data.admins} managers={eligibleManagers} employees={eligibleEmployees}
        role={assignRole} onRoleChange={(value) => { setAssignRole(value); if (value === 'admin' || value === 'unassigned') { setAssignManagerId(''); setAssignEmployeeId(''); } }} adminId={assignAdminId} onAdminChange={(value) => { setAssignAdminId(value); setAssignManagerId(''); setAssignEmployeeId(''); }}
        managerId={assignManagerId} employeeId={assignEmployeeId} reason={assignReason} saving={saving}
        notifyAssignee={notifyAssignee} onNotifyChange={setNotifyAssignee}
        onManagerChange={(value) => { setAssignManagerId(value); setAssignEmployeeId(''); const manager = data.managers.find((item: any) => item._id === value); const reportingAdminId = (manager as any)?.reportingAdminId; if (reportingAdminId) setAssignAdminId(String(typeof reportingAdminId === 'object' ? reportingAdminId._id : reportingAdminId)); }}
        onEmployeeChange={setAssignEmployeeId} onReasonChange={setAssignReason}
        onClose={() => setAssigningLead(null)} onSave={() => void saveAssignment()}
      />}
    </section>
  );
}

function Metric({ icon, label, value, tone, caption }: { icon: ReactNode; label: string; value: number; tone: string; caption: string }) {
  return <article className={`owner-lead-metric tone-${tone}`}><span className="owner-lead-metric-icon">{icon}</span><span className="owner-lead-metric-copy"><small>{label}</small><strong>{value.toLocaleString('en-IN')}</strong><em>{caption}</em></span></article>;
}

function StatusBadge({ status }: { status: string }) {
  const tone = status === 'Won' ? 'green' : status === 'Lost' ? 'red' : ['New', 'Assigned'].includes(status) ? 'amber' : 'blue';
  return <span className={`owner-lead-status status-${tone}`}><i />{status}</span>;
}

function PriorityBadge({ priority }: { priority: string }) {
  const tone = priority.toLowerCase();
  return <span className={`owner-priority-badge priority-${tone}`}><i />{priority}</span>;
}

function ManagerPerformance({ data }: { data: LeadData }) {
  const max = Math.max(1, ...data.managerPerformance.map((row) => row.assigned));
  return <div className="owner-lead-performance-layout"><section className="owner-lead-panel"><div className="owner-lead-panel-heading"><div><h3>Manager workload</h3><p>Company-wide assignments and outcomes by manager.</p></div><Users size={19} /></div><div className="owner-manager-table-scroll"><table className="owner-leads-table owner-manager-table"><thead><tr><th>Manager</th><th>Assigned</th><th>Converted</th><th>Pending</th><th>Conversion rate</th></tr></thead><tbody>{data.managerPerformance.map((row) => <tr key={row.manager._id}><td><strong>{row.manager.name}</strong><small>{row.manager.email || row.manager.employeeId || 'Sales Manager'}</small></td><td>{row.assigned}</td><td><span className="owner-count-green">{row.converted}</span></td><td>{row.pending}</td><td>{row.assigned ? `${Math.round(row.converted / row.assigned * 100)}%` : '—'}</td></tr>)}{data.managerPerformance.length === 0 && <tr><td className="owner-leads-empty" colSpan={5}>No active Sales Managers found.</td></tr>}</tbody></table></div></section>
    <section className="owner-lead-panel"><div className="owner-lead-panel-heading"><div><h3>Assignment coverage</h3><p>Current workload share across your managers.</p></div><Target size={19} /></div><div className="owner-manager-bars">{data.managerPerformance.map((row) => <div key={row.manager._id}><div><strong>{row.manager.name}</strong><span>{row.assigned} leads · {row.pending} active</span></div><div className="owner-manager-track"><i style={{ width: `${Math.max(row.assigned ? 4 : 0, row.assigned / max * 100)}%` }} /></div></div>)}</div></section>
    <section className="owner-lead-panel owner-manager-pending"><div className="owner-lead-panel-heading"><div><h3>Unassigned enquiries</h3><p>Lead records with no manager owner yet.</p></div><Clock3 size={19} /></div><p className="owner-manager-pending-value">{data.summary.pendingAssignment}</p><p>These leads need an owner before the team can start follow-up.</p><span className="owner-manager-queue-note">Open Pending Assignment from the page tabs to review the queue.</span></section>
  </div>;
}

function ActivityFeed({ activities, onOpenLead }: { activities: LeadData['activities']; onOpenLead: (id: string) => void }) {
  const [actQuery, setActQuery] = useState('');
  const [actFilter, setActFilter] = useState('All');
  const filtered = useMemo(() => {
    const q = actQuery.trim().toLowerCase();
    return activities.filter((item) => {
      const title = String(item.title || item.type || '').toLowerCase();
      const matchFilter = actFilter === 'All'
        || (actFilter === 'Assignments' && (item.type === 'Assigned' || title.includes('assign')))
        || (actFilter === 'Follow-ups' && title.includes('follow'))
        || (actFilter === 'Quotations' && title.includes('quot'))
        || (actFilter === 'Enquiries' && (title.includes('enquir') || title.includes('website')));
      const text = `${item.title || ''} ${item.customerName || ''} ${item.leadId || ''} ${item.actorName || ''} ${item.description || ''}`.toLowerCase();
      return matchFilter && (!q || text.includes(q));
    });
  }, [activities, actQuery, actFilter]);

  return <section className="owner-lead-panel">
    <div className="owner-lead-panel-heading">
      <div><h3>Recent lead activity ({filtered.length})</h3><p>Assignment, status, quotation and follow-up events across the company.</p></div>
      <History size={19} />
    </div>
    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', alignItems: 'center', marginBottom: '14px' }}>
      <input
        value={actQuery}
        onChange={(e) => setActQuery(e.target.value)}
        placeholder="Search customer, lead ID, or team member..."
        style={{ flex: '1 1 220px', minWidth: 0, padding: '8px 12px', borderRadius: '9px', border: '1px solid #CBD5E1', fontSize: '13px', outline: 'none' }}
      />
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
        {['All', 'Assignments', 'Enquiries', 'Follow-ups', 'Quotations'].map((f) => (
          <button
            key={f}
            type="button"
            onClick={() => setActFilter(f)}
            style={{ padding: '7px 12px', borderRadius: '999px', border: actFilter === f ? '1px solid #4F46E5' : '1px solid #CBD5E1', background: actFilter === f ? '#EEF2FF' : '#FFFFFF', color: actFilter === f ? '#3730A3' : '#475569', fontSize: '12px', fontWeight: 700, cursor: 'pointer' }}
          >
            {f}
          </button>
        ))}
      </div>
    </div>
    <div className="owner-lead-activity-list">{filtered.map((item, index) => <article key={`${item.leadId}-${item.createdAt}-${index}`} style={{ flexWrap: 'wrap' }}><span className={`owner-activity-dot ${item.type === 'Assigned' ? 'is-assigned' : ''}`} /><div style={{ minWidth: '180px', flex: 1 }}><div className="owner-activity-top" style={{ flexWrap: 'wrap', gap: '6px' }}><strong>{item.title || item.type || 'Lead activity'}</strong><time>{dateTimeLabel(item.createdAt)}</time></div><p>{item.customerName || 'Customer'} · {item.leadId || 'Lead'}{item.actorName ? ` · by ${item.actorName}` : ''}</p>{item.description && <small>{item.description}</small>}</div><button type="button" onClick={() => onOpenLead(item.leadId || '')}>Open <ExternalLink size={13} /></button></article>)}{filtered.length === 0 && <div className="owner-leads-empty">No matching activity has been recorded yet.</div>}</div>
  </section>;
}

function LeadReports({ data }: { data: LeadData }) {
  const convertedRate = data.summary.total ? Math.round(data.summary.converted / data.summary.total * 100) : 0;
  const stageCounts = stages.map((stage) => ({ stage, count: data.lifecycleCounts[stage] || 0 })).filter((item) => item.count > 0);
  const maxStage = Math.max(1, ...stageCounts.map((item) => item.count));
  return <div className="owner-lead-reports"><section className="owner-lead-report-hero"><span>CONVERSION OVERVIEW</span><strong>{convertedRate}%</strong><p>{data.summary.converted.toLocaleString('en-IN')} converted from {data.summary.total.toLocaleString('en-IN')} total enquiries</p><div><i style={{ width: `${convertedRate}%` }} /></div></section>
    <section className="owner-lead-panel"><div className="owner-lead-panel-heading"><div><h3>Lead lifecycle</h3><p>Company-wide stage distribution from all enquiries.</p></div><Target size={19} /></div><div className="owner-stage-bars">{stageCounts.map((item) => <div key={item.stage}><span>{item.stage}</span><div><i style={{ width: `${item.count / maxStage * 100}%` }} /></div><strong>{item.count}</strong></div>)}{stageCounts.length === 0 && <div className="owner-leads-empty">No lead stages are available yet.</div>}</div></section>
    <ManagerPerformance data={data} />
  </div>;
}

function LeadDetails({ lead, loading, onAssign }: { lead: Lead | null; loading: boolean; onAssign: (lead: Lead) => void }) {
  if (loading) return <div className="owner-lead-panel owner-leads-empty">Loading lead…</div>;
  if (!lead) return <div className="owner-lead-panel owner-leads-empty">Lead not found.</div>;
  const manager = personName(lead.assignedManagerId, lead.assignedManagerName || 'Unassigned');
  const employee = personName(lead.assignedTo, lead.assignedToName || 'Unassigned');
  const admin = personName(lead.assignedAdminId, lead.assignedAdminName || 'Unassigned');
  const communicationEvents = (lead.communications || []).flatMap((thread: any) => (thread.messages || []).map((message: any) => ({ type: 'Communication', title: `${thread.platform || 'Message'} · ${message.senderType || 'Update'}`, actorName: message.senderName || personName(thread.employee, 'Team member'), description: message.text || thread.lastMessagePreview, createdAt: message.timestamp || thread.lastMessageAt })));
  const noteEvents = (lead.notes || []).map((note: any) => ({ type: 'Note', title: note.isInternal ? 'Internal note' : 'Lead note', actorName: note.authorName, description: note.content, createdAt: note.createdAt }));
  const dealEvents = (lead.deals || []).flatMap((deal: any) => (deal.stageHistory || []).map((item: any) => ({ type: 'Deal stage', title: `${deal.dealId || 'Deal'} · ${item.fromStage || 'Created'} → ${item.toStage}`, actorName: item.actorName, description: item.note, createdAt: item.timestamp })));
  const events = [...(lead.timeline || []), ...noteEvents, ...communicationEvents, ...dealEvents, ...(lead.assignmentHistory || []).map((item: any) => ({ ...item, type: 'Assignment', title: `Assignment: ${item.fromAdmin || item.fromManager || item.fromEmployee || 'Unassigned'} → ${item.toAdmin || item.toManager || item.toEmployee || 'Unassigned'}`, actorName: item.assignedBy, description: item.note, createdAt: item.timestamp }))].sort((a: any, b: any) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime());
  const currentStage = lead.lifecycleStage || 'New';
  const stageEvents = (lead.timeline || []).filter((item: any) => item.type === 'StatusChange').sort((a: any, b: any) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime());
  const reachedStages = new Set([currentStage, ...stageEvents.map((item: any) => stages.find((stage) => String(item.title || '').toLowerCase().includes(stage.toLowerCase()))).filter(Boolean)]);
  const platforms = Array.isArray(lead.projectPlatforms) ? lead.projectPlatforms.join(', ') : lead.projectPlatforms || lead.requiredPlatforms;
  const relatedRecordCount = Number(Boolean(lead.nextFollowUpAt)) + (lead.followUps?.length || 0) + (lead.calls?.length || 0) + (lead.quotations?.length || 0) + (lead.deals?.length || 0) + events.length + (lead.attachments?.length || 0);
  const customerRows: Array<[string, any]> = [
    ['Customer', lead.customerName || 'Unnamed customer'], ['Lead ID', lead.leadId], ['Received', dateTimeLabel(lead.createdAt)],
    ['Mobile', lead.phone || lead.customer?.mobile], ['Email', lead.email || lead.customer?.email],
    ['Lead source', lead.source], ['Location', [lead.city, lead.state, lead.country].filter(Boolean).join(', ') || lead.location],
  ];
  const projectRows: Array<[string, any]> = [
    ['Project', lead.projectName || lead.productInterestedIn], ['Type', lead.projectType], ['Platforms', platforms],
    ['Requirements', conciseRequirements(lead.originalInquiryMessage || lead.businessRequirements)], ['Budget', lead.estimatedBudget ? moneyLabel(lead.estimatedBudget) : null],
    ['Timeline', lead.expectedTimeline], ['Priority', lead.priority],
  ];
  const phoneVal = lead.phone || lead.customer?.mobile || '';
  const emailVal = lead.email || lead.customer?.email || '';
  return <div className="owner-lead-detail-layout">
    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', alignItems: 'center', marginBottom: '12px', padding: '12px 16px', background: '#FFFFFF', borderRadius: '14px', border: '1px solid #E2E8F0' }}>
      {phoneVal && <a href={`tel:${phoneVal}`} style={{ padding: '8px 14px', borderRadius: '9px', background: '#059669', color: '#FFFFFF', fontWeight: 800, fontSize: '12.5px', textDecoration: 'none' }}>📞 Direct Call</a>}
      {emailVal && <a href={`mailto:${emailVal}`} style={{ padding: '8px 14px', borderRadius: '9px', background: '#2563EB', color: '#FFFFFF', fontWeight: 800, fontSize: '12.5px', textDecoration: 'none' }}>✉️ Email</a>}
      {phoneVal && <a href={`https://wa.me/${String(phoneVal).replace(/\D/g, '')}`} target="_blank" rel="noreferrer" style={{ padding: '8px 14px', borderRadius: '9px', background: '#16A34A', color: '#FFFFFF', fontWeight: 800, fontSize: '12.5px', textDecoration: 'none' }}>💬 WhatsApp</a>}
      <button type="button" onClick={() => onAssign(lead)} style={{ padding: '8px 14px', borderRadius: '9px', border: '1px solid #CBD5E1', background: '#F8FAFC', color: '#1E293B', fontWeight: 800, fontSize: '12.5px', cursor: 'pointer' }}>👤 Reassign</button>
    </div>
    <div className="owner-lead-detail-columns">
      <section className="owner-lead-panel owner-lead-progress-panel">
        <div className="owner-lead-progress-heading"><div><span>LEAD STATUS</span><StatusBadge status={currentStage} /><button className="owner-lead-inline-reassign" type="button" onClick={() => onAssign(lead)}>Reassign</button></div><p>{lead.customer ? 'Converted to customer' : currentStage === 'Won' || lead.convertedDealId ? 'Won · customer record pending' : 'Not converted'}</p></div>
        <div className="owner-assignment-path owner-assignment-vertical"><strong className="owner-assignment-title">Assigned team</strong><AssignmentStep label="Admin" name={admin} /><AssignmentStep label="Manager" name={manager} /><AssignmentStep label="Sales employee" name={employee} /></div>
        <div className="owner-lead-stage-journey owner-lead-stage-vertical"><div className="owner-lead-stage-heading"><strong>Lead progress</strong></div><ol aria-label="Lead status stages">{stages.map((stage) => <li key={stage} className={stage === currentStage ? 'is-current' : reachedStages.has(stage) ? 'is-reached' : ''}><i aria-hidden="true" /><span>{stage}</span></li>)}</ol></div>
        {stageEvents.length > 0 && <details className="owner-lead-stage-history"><summary>Stage history <span>{stageEvents.length}</span></summary><div>{stageEvents.map((item: any, index: number) => <article key={`${item.createdAt}-${index}`}><strong>{item.title || 'Stage updated'}</strong><time>{dateTimeLabel(item.createdAt)}</time>{item.actorName && !String(item.title || '').toLowerCase().includes(String(item.actorName).toLowerCase()) && <small>Updated by {item.actorName}</small>}{item.description && <p>{item.description}</p>}</article>)}</div></details>}
      </section>
      <div className="owner-lead-detail-grid">
      <section className="owner-lead-panel"><PanelTitle icon={<UserRound size={17} />} title="Customer" /><DetailRows rows={customerRows} /></section>
      <section className="owner-lead-panel"><PanelTitle icon={<Target size={17} />} title="Project requirements" /><DetailRows rows={projectRows} /></section>
      {relatedRecordCount > 0 && <details className="owner-lead-related" open><summary>Related records & activity <span>{relatedRecordCount}</span></summary><div className="owner-lead-related-grid">
      {lead.nextFollowUpAt && <section className="owner-lead-panel"><PanelTitle icon={<CalendarDays size={17} />} title="Next follow-up" /><DetailRows rows={[["Due", dateTimeLabel(lead.nextFollowUpAt)], ["Owner", employee], ["Status", new Date(lead.nextFollowUpAt) < new Date() ? 'Overdue' : 'Upcoming']]} /></section>}
      {lead.followUps?.length ? <section className="owner-lead-panel"><PanelTitle icon={<CalendarDays size={17} />} title={`Follow-ups · ${lead.followUps.length}`} /><div className="owner-detail-record-list">{lead.followUps.map((item: any) => <article key={item._id || item.followUpId}><strong>{item.followUpType || 'Follow-up'} · {item.status || 'Scheduled'}</strong><span>{dateTimeLabel(item.followUpDate)}{item.followUpTime ? ` · ${item.followUpTime}` : ''}</span>{item.employeeName && <small>Owner: {item.employeeName}</small>}{item.completionDetails && <small>{typeof item.completionDetails === 'string' ? item.completionDetails : (item.completionDetails.summary || item.completionDetails.customerResponse || item.completionDetails.nextAction || '')}</small>}</article>)}</div></section> : null}
      {lead.calls?.length ? <section className="owner-lead-panel"><PanelTitle icon={<History size={17} />} title={`Calls · ${lead.calls.length}`} /><div className="owner-detail-record-list">{lead.calls.map((item: any) => <article key={item._id || item.callId}><strong>{item.direction || 'Call'} · {item.callStatus || item.outcome || 'Recorded'}</strong><span>{dateTimeLabel(item.calledAt || item.createdAt)}{Number.isFinite(Number(item.durationSeconds)) ? ` · ${Math.floor(Number(item.durationSeconds) / 60)}m ${Number(item.durationSeconds) % 60}s` : ''}</span>{item.employeeName && <small>Owner: {item.employeeName}</small>}{item.notes && <small>{item.notes}</small>}</article>)}</div></section> : null}
      {lead.quotations?.length ? <section className="owner-lead-panel"><PanelTitle icon={<ExternalLink size={17} />} title={`Quotations · ${lead.quotations.length}`} /><div className="owner-detail-record-list">{lead.quotations.map((item: any) => <article key={item._id}><strong>{item.quotationNumber || item.title || 'Quotation'}</strong><span>{moneyLabel(item.totalAmount)} · {item.status}</span>{item.pdfUrl && <a href={item.pdfUrl} target="_blank" rel="noreferrer">Open quotation <ExternalLink size={12} /></a>}</article>)}</div></section> : null}
      {lead.deals?.length ? <section className="owner-lead-panel"><PanelTitle icon={<Trophy size={17} />} title="Linked deals" /><div className="owner-detail-record-list">{lead.deals.map((deal: any) => <article key={deal._id}><strong>{deal.dealId || deal.dealName}</strong><span>{moneyLabel(deal.dealValue)} · {deal.stage}</span></article>)}</div></section> : null}
      {events.length > 0 && <section className="owner-lead-panel owner-lead-history"><PanelTitle icon={<History size={17} />} title="Recent activity" /><div className="owner-lead-detail-timeline">{events.slice(0, 8).map((item: any, index: number) => <article key={`${item.createdAt}-${index}`}><i /><div><strong>{item.title || item.type || 'Lead activity'}</strong><time>{dateTimeLabel(item.createdAt)}</time>{item.description && <p>{item.description}</p>}{item.actorName && <small>{item.actorName}</small>}</div></article>)}</div></section>}
      {lead.attachments?.length ? <section className="owner-lead-panel owner-lead-attachments"><PanelTitle icon={<ExternalLink size={17} />} title={`Attachments · ${lead.attachments.length}`} /><div>{lead.attachments.map((attachment: any, index: number) => <a key={`${attachment.fileUrl}-${index}`} href={attachment.fileUrl} target="_blank" rel="noreferrer"><span><strong>{attachment.fileName || `Attachment ${index + 1}`}</strong><small>{attachment.fileType || 'Customer file'} · {dateLabel(attachment.uploadedAt)}</small></span><ExternalLink size={14} /></a>)}</div></section> : null}
      </div></details>}
      </div>
    </div>
  </div>;
}
function PanelTitle({ icon, title }: { icon: ReactNode; title: string }) { return <div className="owner-lead-panel-heading"><div className="owner-panel-title">{icon}<h3>{title}</h3></div></div>; }
function AssignmentStep({ label, name }: { label: string; name: string }) { const assigned = name !== 'Unassigned'; return <div className={`owner-assignment-step ${assigned ? 'is-assigned' : 'is-unassigned'}`}><span>{label}</span><strong>{assigned ? name : '—'}</strong><small>{assigned ? 'Assigned' : 'Unassigned'}</small></div>; }
function formatDetailValue(value: any): string {
  if (value === undefined || value === null || value === '') return '—';
  if (typeof value === 'boolean') return value ? 'Yes' : 'No';
  if (Array.isArray(value)) return value.map((item) => typeof item === 'object' && item !== null ? item.name || item.label || item.title || JSON.stringify(item) : String(item)).join(', ') || '—';
  if (typeof value === 'object') return value.name || value.label || value.title || JSON.stringify(value);
  return String(value);
}
function DetailRows({ rows }: { rows: Array<[string, any]> }) {
  const populatedRows = rows.filter(([, value]) => value !== undefined && value !== null && value !== '' && value !== '—' && value !== 'None');
  if (!populatedRows.length) return <p className="owner-detail-empty">No details provided.</p>;
  return <dl className="owner-lead-detail-rows">{populatedRows.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{formatDetailValue(value)}</dd></div>)}</dl>;
}

function AssignmentDialog({ lead, admins, managers, employees, role, onRoleChange, adminId, onAdminChange, managerId, employeeId, reason, notifyAssignee, onNotifyChange, saving, onManagerChange, onEmployeeChange, onReasonChange, onClose, onSave }: {
  lead: Lead; admins: StaffOption[]; managers: StaffOption[]; employees: StaffOption[]; role: 'admin' | 'manager' | 'employee' | 'unassigned'; onRoleChange: (value: 'admin' | 'manager' | 'employee' | 'unassigned') => void;
  adminId: string; onAdminChange: (value: string) => void; managerId: string; employeeId: string; reason: string; notifyAssignee: boolean; onNotifyChange: (value: boolean) => void; saving: boolean;
  onManagerChange: (value: string) => void; onEmployeeChange: (value: string) => void; onReasonChange: (value: string) => void; onClose: () => void; onSave: () => void;
}) {
  return <div className="owner-lead-modal-backdrop" style={{ position: 'fixed', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 2000, padding: '16px' }} role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget && !saving) onClose(); }}><section className="owner-lead-assign-modal" style={{ maxHeight: '88vh', overflowY: 'auto' }} role="dialog" aria-modal="true" aria-labelledby="owner-assignment-title"><header><div><span>OWNER OVERRIDE · {lead.leadId || 'LEAD'}</span><h3 id="owner-assignment-title">Update lead assignment</h3></div><button type="button" aria-label="Close" disabled={saving} onClick={onClose}><X size={18} /></button></header>
    <div className="owner-assignment-content"><div className="owner-assignment-readonly"><span>{lead.leadId || 'Lead'}</span><strong>{lead.customerName || 'Customer'} · {lead.projectName || lead.productInterestedIn || 'Project not specified'}</strong></div><p>Current chain: Admin {personName(lead.assignedAdminId, lead.assignedAdminName || 'Unassigned')} → Manager {personName(lead.assignedManagerId, lead.assignedManagerName || 'Unassigned')} → Employee {personName(lead.assignedTo, lead.assignedToName || 'Unassigned')}</p><label>Assign to<select value={role} onChange={(event) => onRoleChange(event.target.value as typeof role)}><option value="admin">Admin</option><option value="manager">Manager</option><option value="employee">Sales employee</option><option value="unassigned">Unassigned</option></select></label>{role !== 'unassigned' && <label>Company Admin<select required value={adminId} onChange={(event) => onAdminChange(event.target.value)}><option value="">Keep current / select Admin</option>{admins.map((admin) => <option key={admin._id} value={admin._id}>{admin.name} · {admin.email}</option>)}</select></label>}{['manager', 'employee'].includes(role) && <label>Sales Manager<select required value={managerId} onChange={(event) => onManagerChange(event.target.value)}><option value="">Select Manager</option>{managers.map((manager) => <option key={manager._id} value={manager._id}>{manager.name} · {manager.employeeId || manager.email}</option>)}</select></label>}{role === 'employee' && <label>Sales Employee<small>Must report to the selected manager</small><select required value={employeeId} disabled={!managerId} onChange={(event) => onEmployeeChange(event.target.value)}><option value="">Select employee</option>{employees.map((employee) => <option key={employee._id} value={employee._id}>{employee.name} · {employee.employeeId || employee.email}</option>)}</select></label>}<label>Reason for owner override<textarea value={reason} onChange={(event) => onReasonChange(event.target.value)} placeholder="Why does this lead need reassignment?" rows={3} maxLength={500} /></label><label className="owner-notify-toggle"><input type="checkbox" checked={notifyAssignee} onChange={(event) => onNotifyChange(event.target.checked)} /> Notify the new assignee</label></div>
    <footer><button type="button" disabled={saving} onClick={onClose}>Cancel</button><button type="button" disabled={saving || reason.trim().length < 4 || (role === 'admin' && !adminId) || (role === 'manager' && !managerId) || (role === 'employee' && (!managerId || !employeeId))} onClick={onSave}>{saving ? 'Saving assignment…' : 'Save assignment'}<ArrowRight size={15} /></button></footer>
  </section></div>;
}
