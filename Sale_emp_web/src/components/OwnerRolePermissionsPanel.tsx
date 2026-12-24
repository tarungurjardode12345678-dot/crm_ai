import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Check, History, LockKeyhole, RefreshCw, RotateCcw, Save, Search, Shield, Users, X } from 'lucide-react';
import './OwnerRolePermissionsPanel.css';

type Props = { apiBaseUrl: string; token: string };
type Grant = { actions: string[]; scope: string };
type User = { _id: string; name?: string; email?: string; mobile?: string; employeeId?: string; role: string; department?: string; designation?: string; accountStatus?: string; invitationStatus?: string; isActive?: boolean; modulePermissions?: Record<string, Grant>; updatedAt?: string; createdAt?: string; lastLogin?: string };
type RoleConfig = { _id: string; role: string; modulePermissions?: Record<string, Grant>; updatedAt?: string; updatedBy?: string };
type AuditRow = { _id: string; actorName?: string; action?: string; targetLabel?: string; targetId?: string; targetType?: string; reason?: string; createdAt?: string };
type Payload = { roles: string[]; modules: string[]; actions: string[]; scopes: string[]; users: User[]; rolePermissions: RoleConfig[]; audit: AuditRow[] };
type PendingChange = { kind: 'role'; user: User; nextRole: string; reason: string } | { kind: 'profile'; role: string; reason: string } | null;

const moduleNames: Record<string, string> = { dashboard: 'Dashboard', leads: 'Lead management', team: 'Team management', assignments: 'Assignments', reports: 'Reports', activity: 'Activity', company: 'Company', settings: 'Settings' };
const actionNames: Record<string, string> = { view: 'View', create: 'Create', edit: 'Edit', delete: 'Delete', export: 'Export', import: 'Import', approve: 'Approve', assign: 'Assign' };
const emptyData: Payload = { roles: [], modules: [], actions: [], scopes: [], users: [], rolePermissions: [], audit: [] };
const protectedRoles = new Set(['business owner', 'owner']);
const recommendedPermissions = (role: string): Record<string, Grant> => {
  const grants: Record<string, Record<string, string[]>> = {
    Admin: { dashboard: ['view'], leads: ['view', 'create', 'edit', 'export', 'import', 'approve', 'assign'], team: ['view', 'create', 'edit', 'assign'], assignments: ['view', 'create', 'edit', 'assign'], reports: ['view', 'export'], activity: ['view'], company: ['view', 'edit'], settings: ['view'] },
    'Sales Manager': { dashboard: ['view'], leads: ['view', 'create', 'edit', 'export', 'assign'], team: ['view'], assignments: ['view', 'create', 'edit', 'assign'], reports: ['view', 'export'], activity: ['view'] },
    'Sales Executive': { dashboard: ['view'], leads: ['view', 'create', 'edit'], assignments: ['view', 'create', 'edit'], reports: ['view'] },
    'Support Executive': { dashboard: ['view'], leads: ['view', 'edit'], activity: ['view'] },
    'Accounts User': { dashboard: ['view'], reports: ['view', 'export'], company: ['view'] },
    'Customer Portal User': {},
  };
  const roleGrants = grants[role] || {};
  return Object.fromEntries(Object.entries(roleGrants).map(([module, actions]) => [module, {
    actions,
    scope: role === 'Admin' ? 'company' : role === 'Sales Manager' ? (module === 'team' || module === 'assignments' || module === 'leads' ? 'team' : 'assigned') : role === 'Customer Portal User' ? 'own' : 'assigned',
  }]));
};
function readMessage(body: any, fallback: string) { return body?.message || body?.error || fallback; }
function dateText(value?: string) { if (!value) return 'Not recorded'; const date = new Date(value); return Number.isNaN(date.getTime()) ? 'Not recorded' : date.toLocaleString(); }
function isActive(user: User) { return user.isActive !== false && !['inactive', 'suspended', 'disabled', 'rejected'].includes(String(user.accountStatus || '').toLowerCase()); }
function userPermissionState(user: User) { return user.modulePermissions && Object.keys(user.modulePermissions).length ? 'custom' : 'role'; }
function permissionLabels(profile: Record<string, Grant> | undefined) { return Object.entries(profile || {}).flatMap(([module, grant]) => (grant.actions || []).map(action => `${moduleNames[module] || module}: ${actionNames[action] || action}`)); }

export default function OwnerRolePermissionsPanel({ apiBaseUrl, token }: Props) {
  const [data, setData] = useState<Payload>(emptyData);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [tab, setTab] = useState<'users' | 'roles' | 'history'>('users');
  const [query, setQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState('all');
  const [departmentFilter, setDepartmentFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [permissionFilter, setPermissionFilter] = useState('all');
  const [sortBy, setSortBy] = useState('name');
  const [pageSize, setPageSize] = useState(10);
  const [page, setPage] = useState(1);
  const [selectedUserId, setSelectedUserId] = useState('');
  const [selectedRole, setSelectedRole] = useState('');
  const [showRoleDetails, setShowRoleDetails] = useState(false);
  const [draft, setDraft] = useState<Record<string, Grant>>({});
  const [reason, setReason] = useState('');
  const [userRoles, setUserRoles] = useState<Record<string, string>>({});
  const [userReasons, setUserReasons] = useState<Record<string, string>>({});
  const [pending, setPending] = useState<PendingChange>(null);

  const request = useCallback(async (path: string, init: RequestInit = {}) => {
    const response = await fetch(`${apiBaseUrl}${path}`, { ...init, headers: { Authorization: `Bearer ${token}`, ...(init.body ? { 'Content-Type': 'application/json' } : {}), ...(init.headers || {}) } });
    let body: any = {};
    try { body = await response.json(); } catch { /* response may be empty */ }
    if (!response.ok || body?.success === false) throw new Error(readMessage(body, `Request failed (${response.status}).`));
    return body?.data ?? body;
  }, [apiBaseUrl, token]);

  const load = useCallback(async () => {
    setLoading(true); setError('');
    try {
      const result = await request('/business-owner/role-access');
      const next = { ...emptyData, ...result } as Payload;
      setData(next);
      setUserRoles(Object.fromEntries(next.users.map(user => [user._id, user.role])));
      setSelectedRole(current => current && next.roles.includes(current) ? current : (next.roles[0] || ''));
      setSelectedUserId(current => next.users.some(user => user._id === current) ? current : '');
    } catch (err: any) { setError(err.message || 'Could not load role access.'); }
    finally { setLoading(false); }
  }, [request]);
  useEffect(() => { void load(); }, [load]);

  const selectedConfig = data.rolePermissions.find(item => item.role === selectedRole);
  const baseProfile = selectedConfig?.modulePermissions || recommendedPermissions(selectedRole);
  useEffect(() => { setDraft(JSON.parse(JSON.stringify(selectedConfig?.modulePermissions || recommendedPermissions(selectedRole)))); setReason(''); }, [selectedRole, selectedConfig?._id, selectedConfig?.updatedAt]);
  const departments = useMemo(() => [...new Set(data.users.map(user => user.department).filter(Boolean) as string[])].sort(), [data.users]);
  const visibleUsers = useMemo(() => {
    const filtered = data.users.filter(user => {
      const text = `${user.name || ''} ${user.email || ''} ${user.mobile || ''} ${user.employeeId || ''}`.toLowerCase();
      return (!query.trim() || text.includes(query.trim().toLowerCase())) && (roleFilter === 'all' || user.role === roleFilter) && (departmentFilter === 'all' || user.department === departmentFilter) && (statusFilter === 'all' || (statusFilter === 'active' ? isActive(user) : !isActive(user))) && (permissionFilter === 'all' || userPermissionState(user) === permissionFilter);
    });
    return filtered.sort((a, b) => sortBy === 'recent' ? new Date(b.updatedAt || b.createdAt || 0).getTime() - new Date(a.updatedAt || a.createdAt || 0).getTime() : sortBy === 'role' ? a.role.localeCompare(b.role) : sortBy === 'name-desc' ? (b.name || '').localeCompare(a.name || '') : (a.name || '').localeCompare(b.name || ''));
  }, [data.users, query, roleFilter, departmentFilter, statusFilter, permissionFilter, sortBy]);
  useEffect(() => { setPage(1); }, [query, roleFilter, departmentFilter, statusFilter, permissionFilter, sortBy, pageSize]);
  const pageCount = Math.max(1, Math.ceil(visibleUsers.length / pageSize));
  const pagedUsers = visibleUsers.slice((page - 1) * pageSize, page * pageSize);
  const selectedUser = data.users.find(user => user._id === selectedUserId);
  const activeCount = data.users.filter(isActive).length;
  const pendingCount = data.users.filter(user => /pending|invited/i.test(`${user.accountStatus || ''} ${user.invitationStatus || ''}`)).length;
  const savedCount = data.rolePermissions.length;
  const isCustomer = selectedRole.toLowerCase() === 'customer portal user';
  const isProtected = protectedRoles.has(selectedRole.toLowerCase());
  const roleUsers = data.users.filter(user => user.role === selectedRole);
  const profileDiffers = JSON.stringify(draft) !== JSON.stringify(baseProfile);
  const auditForUser = selectedUser ? data.audit.filter(item => item.targetId === selectedUser._id || item.targetLabel === selectedUser.name || item.targetLabel === selectedUser.email) : [];
  const allowedForSelected = selectedUser ? permissionLabels(selectedUser.modulePermissions || data.rolePermissions.find(item => item.role === selectedUser.role)?.modulePermissions) : [];

  const toggleAction = (module: string, action: string) => setDraft(current => {
    const previous = current[module] || { actions: [], scope: data.scopes[0] || 'own' };
    const actions = previous.actions.includes(action) ? previous.actions.filter(item => item !== action) : [...previous.actions, action];
    const next = { ...current };
    if (actions.length) next[module] = { ...previous, actions }; else delete next[module];
    return next;
  });
  const setScope = (module: string, scope: string) => setDraft(current => ({ ...current, [module]: { ...(current[module] || { actions: [] }), scope } }));
  const selectAll = () => setDraft(Object.fromEntries(data.modules.map(module => [module, { actions: [...data.actions], scope: data.scopes[0] || 'own' }])));

  const confirmPending = async () => {
    if (!pending) return;
    setSaving(true); setNotice('');
    try {
      if (pending.kind === 'role') {
        await request(`/business-owner/role-access/users/${encodeURIComponent(pending.user._id)}`, { method: 'PATCH', body: JSON.stringify({ role: pending.nextRole, reason: pending.reason }) });
        setNotice(`Role updated for ${pending.user.name || pending.user.email}.`);
      } else {
        await request(`/business-owner/role-access/roles/${encodeURIComponent(pending.role)}`, { method: 'PATCH', body: JSON.stringify({ modulePermissions: pending.role.toLowerCase() === 'customer portal user' ? {} : draft, reason: pending.reason }) });
        setNotice(`Saved access profile for ${pending.role}.`);
      }
      setPending(null); await load();
    } catch (err: any) { setNotice(err.message || 'The change could not be saved.'); }
    finally { setSaving(false); }
  };
  const requestRoleChange = (user: User) => {
    const nextRole = userRoles[user._id] || user.role;
    const why = (userReasons[user._id] || '').trim() || `Updated role to ${nextRole}`;
    if (nextRole === user.role) { setNotice('Choose a different role before saving.'); return; }
    if (protectedRoles.has(nextRole.toLowerCase())) { setNotice('Business Owner access cannot be assigned from this page.'); return; }
    setPending({ kind: 'role', user, nextRole, reason: why });
  };
  const requestProfileSave = () => {
    if (!selectedRole || isProtected) return;
    const why = reason.trim() || `Updated ${selectedRole} permissions profile`;
    setPending({ kind: 'profile', role: selectedRole, reason: why });
  };
  const resetProfile = async () => {
    if (!selectedRole || !selectedConfig || isProtected) return;
    if (reason.trim().length < 5) { setNotice('Add a reason with at least 5 characters before resetting.'); return; }
    if (!window.confirm(`Reset the saved access profile for ${selectedRole}?`)) return;
    setSaving(true); setNotice('');
    try { await request(`/business-owner/role-access/roles/${encodeURIComponent(selectedRole)}`, { method: 'DELETE', body: JSON.stringify({ reason: reason.trim() }) }); setNotice(`Reset saved profile for ${selectedRole}.`); await load(); }
    catch (err: any) { setNotice(err.message || 'Could not reset this profile.'); }
    finally { setSaving(false); }
  };

  return <section className="orp-page" aria-label="Role and permission management">
    <div className="orp-summary" aria-label="Access summary"><article><Users/><span>Team accounts</span><strong>{data.users.length}</strong></article><article><Check/><span>Active accounts</span><strong>{activeCount}</strong></article><article><History/><span>Pending invitations</span><strong>{pendingCount}</strong></article><article><Shield/><span>Saved role profiles</span><strong>{savedCount}</strong></article></div>
    <nav className="orp-tabs" aria-label="Role access sections"><button className={tab === 'users' ? 'active' : ''} onClick={() => setTab('users')}>Team access</button><button className={tab === 'roles' ? 'active' : ''} onClick={() => setTab('roles')}>Role profiles</button><button className={tab === 'history' ? 'active' : ''} onClick={() => setTab('history')}>Access history</button><button type="button" className="orp-tabs-refresh" disabled={loading || saving} onClick={() => void load()}><RefreshCw size={14} className={loading ? 'orp-spinning' : ''}/>{loading ? 'Refreshing' : 'Refresh'}</button></nav>
    {notice && <div className="orp-notice" role="status" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px' }}><span>{notice}</span><button type="button" className="orp-icon-button" aria-label="Dismiss notice" onClick={() => setNotice('')}><X size={15}/></button></div>}
    {error ? <div className="orp-state orp-error"><strong>Access data could not be loaded.</strong><span>{error}</span><button className="orp-button" onClick={() => void load()}>Try again</button></div> : loading ? <div className="orp-state" role="status">Loading company access data...</div> : <>
      {tab === 'users' && <section className="orp-panel"><div className="orp-panel-head"><div><h2>Team access</h2><p>Search team members, review their current access, or propose a role change.</p></div><span className="orp-count">{visibleUsers.length} accounts</span></div>
        <div className="orp-filters"><label className="orp-search"><Search size={17}/><input value={query} onChange={event => setQuery(event.target.value)} placeholder="Name, email, phone or employee ID" aria-label="Search team accounts"/></label><select aria-label="Filter by role" value={roleFilter} onChange={event => setRoleFilter(event.target.value)}><option value="all">All roles</option>{data.roles.map(role => <option key={role}>{role}</option>)}</select><select aria-label="Filter by department" value={departmentFilter} onChange={event => setDepartmentFilter(event.target.value)}><option value="all">All departments</option>{departments.map(department => <option key={department}>{department}</option>)}</select><select aria-label="Filter by account status" value={statusFilter} onChange={event => setStatusFilter(event.target.value)}><option value="all">All statuses</option><option value="active">Active</option><option value="inactive">Inactive</option></select><select aria-label="Filter by permission status" value={permissionFilter} onChange={event => setPermissionFilter(event.target.value)}><option value="all">All permission types</option><option value="custom">Custom permissions</option><option value="role">Role permissions</option></select><select aria-label="Sort accounts" value={sortBy} onChange={event => setSortBy(event.target.value)}><option value="name">Name A-Z</option><option value="name-desc">Name Z-A</option><option value="recent">Recently updated</option><option value="role">Role</option></select></div>
        <div className="orp-table-wrap"><table><thead><tr><th>Team member</th><th>Role</th><th>Department</th><th>Account</th><th>Permission source</th><th>Change role</th></tr></thead><tbody>{pagedUsers.map(user => <React.Fragment key={user._id}><tr><td><button className="orp-text-button" onClick={() => setSelectedUserId(current => current === user._id ? '' : user._id)} aria-expanded={selectedUserId === user._id}>{user.name || 'Unnamed team member'}</button><small>{user.employeeId || 'No employee ID'} · {user.email || 'No email'}</small>{user.mobile && <small>{user.mobile}</small>}</td><td>{user.role}</td><td>{user.department || 'Not set'}</td><td><span className={`orp-status ${isActive(user) ? 'good' : 'muted'}`}>{isActive(user) ? 'Active' : 'Inactive'}</span><small>{user.invitationStatus || 'Invitation status not recorded'}</small></td><td><span className="orp-source">{userPermissionState(user) === 'custom' ? 'Custom' : 'Role profile'}</span></td><td><div className="orp-role-edit"><select aria-label={`New role for ${user.name || user.email}`} value={userRoles[user._id] || user.role} disabled={protectedRoles.has(user.role.toLowerCase())} onChange={event => setUserRoles(current => ({ ...current, [user._id]: event.target.value }))}>{data.roles.map(role => <option key={role} disabled={protectedRoles.has(role.toLowerCase())}>{role}</option>)}</select><input aria-label={`Reason for changing ${user.name || user.email} role`} value={userReasons[user._id] || ''} onChange={event => setUserReasons(current => ({ ...current, [user._id]: event.target.value }))} placeholder="Reason (5+ chars)"/><button className="orp-button orp-button-primary" disabled={saving || protectedRoles.has(user.role.toLowerCase()) || (userRoles[user._id] || user.role) === user.role} onClick={() => requestRoleChange(user)}>Review</button></div></td></tr>
          {selectedUserId === user._id && <tr className="orp-detail-row"><td colSpan={6}><section className="orp-user-detail"><div className="orp-detail-heading"><div><span className="orp-kicker">TEAM MEMBER ACCESS</span><h3>{user.name || user.email || 'Team member'}</h3><p>{user.employeeId || 'No employee ID'} · {user.email || 'No email'} · Updated {dateText(user.updatedAt)}</p></div><button className="orp-icon-button" aria-label="Close team member details" onClick={() => setSelectedUserId('')}><X size={17}/></button></div><div className="orp-detail-grid"><div><span>Role</span><strong>{user.role}</strong></div><div><span>Department</span><strong>{user.department || 'Not set'}</strong></div><div><span>Account status</span><strong>{isActive(user) ? 'Active' : 'Inactive'}</strong></div><div><span>Last login</span><strong>{dateText(user.lastLogin)}</strong></div></div><div className="orp-permission-columns"><div><h4>Granted permissions <span>{allowedForSelected.length}</span></h4>{allowedForSelected.length ? <ul>{allowedForSelected.map(item => <li key={item}>{item}</li>)}</ul> : <p>No explicit permissions are recorded for this account.</p>}</div><div><h4>Recent access changes <span>{auditForUser.length}</span></h4>{auditForUser.length ? <ul>{auditForUser.slice(0, 5).map((item, index) => <li key={item._id || index}><strong>{item.action || 'Access updated'}</strong><small>{dateText(item.createdAt)} · {item.reason || 'No reason recorded'}</small></li>)}</ul> : <p>No matching access changes are recorded.</p>}</div></div></section></td></tr>}</React.Fragment>)}{!pagedUsers.length && <tr><td className="orp-empty" colSpan={6}>No team accounts match these filters.</td></tr>}</tbody></table></div>
        <div className="orp-pagination"><span>Showing {visibleUsers.length ? (page - 1) * pageSize + 1 : 0}-{Math.min(page * pageSize, visibleUsers.length)} of {visibleUsers.length}</span><label>Rows<select value={pageSize} onChange={event => setPageSize(Number(event.target.value))}><option>10</option><option>25</option><option>50</option></select></label><button className="orp-button" disabled={page <= 1} onClick={() => setPage(value => Math.max(1, value - 1))}>Previous</button><strong>{page} / {pageCount}</strong><button className="orp-button" disabled={page >= pageCount} onClick={() => setPage(value => Math.min(pageCount, value + 1))}>Next</button></div>
      </section>}
      {tab === 'roles' && <section className="orp-panel"><div className="orp-panel-head"><div><h2>Role profiles</h2><p>Configure module access for a role.</p></div><div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}><button type="button" className="orp-button" onClick={() => setShowRoleDetails(v => !v)}>{showRoleDetails ? 'Hide role details' : `Role details (${roleUsers.length} users)`}</button><label className="orp-role-picker">Role<select value={selectedRole} onChange={event => setSelectedRole(event.target.value)}>{data.roles.map(role => <option key={role}>{role}</option>)}</select></label></div></div>
        {showRoleDetails && <>
          <div className="orp-role-overview"><div><span>Assigned users</span><strong>{roleUsers.length}</strong></div><div><span>Profile</span><strong>{selectedConfig ? 'Custom profile saved' : 'No custom profile'}</strong></div><div><span>Last changed</span><strong>{dateText(selectedConfig?.updatedAt)}</strong></div></div>
          <div className="orp-assigned-users"><h3>Users with this role</h3>{roleUsers.length ? <div className="orp-assigned-list">{roleUsers.map(user => <button key={user._id} onClick={() => { setTab('users'); setSelectedUserId(user._id); setRoleFilter('all'); setQuery(user.name || user.email || ''); }}><strong>{user.name || user.email}</strong><span>{user.department || 'Department not set'} · {isActive(user) ? 'Active' : 'Inactive'}</span></button>)}</div> : <p>No users currently have this role.</p>}</div>
        </>}
        {!selectedConfig && !isProtected && <div className="orp-callout orp-recommended-callout"><Shield size={18}/><span>Recommended starting access is selected for {selectedRole}. Review the permissions and save to apply this role profile to your company.</span></div>}
        {isProtected && <div className="orp-callout"><LockKeyhole size={18}/><span>Business Owner permissions are protected and cannot be changed here.</span></div>}
        {isCustomer && <div className="orp-callout"><LockKeyhole size={18}/><span>Customer Portal User cannot receive internal company module permissions.</span></div>}
        <div className="orp-matrix-tools"><div className="orp-matrix-title"><strong>Module permissions</strong><span>{Object.values(draft).reduce((count, grant) => count + (grant.actions?.length || 0), 0)} permissions selected</span></div><div><button type="button" className="orp-button" disabled={saving || isProtected || isCustomer} onClick={selectAll}>Select all</button><button type="button" className="orp-button" disabled={saving || isProtected} onClick={() => setDraft({})}>Clear all</button><button type="button" className="orp-button" disabled={saving || isProtected || !profileDiffers} onClick={() => setDraft(JSON.parse(JSON.stringify(selectedConfig?.modulePermissions || {})))}>Cancel changes</button></div></div>
        <div className="orp-table-wrap"><table className="orp-permission-table"><thead><tr><th>Module</th>{data.actions.map(action => <th key={action}>{actionNames[action] || action}</th>)}<th>Data scope</th></tr></thead><tbody>{data.modules.map(module => { const grant = draft[module]; return <tr key={module}><th>{moduleNames[module] || module}</th>{data.actions.map(action => <td key={action} data-action={actionNames[action] || action}><input type="checkbox" aria-label={`${actionNames[action] || action} ${moduleNames[module] || module}`} checked={!!grant?.actions?.includes(action)} disabled={isCustomer || isProtected || saving} onChange={() => toggleAction(module, action)}/></td>)}<td><select aria-label={`${moduleNames[module] || module} data scope`} disabled={isCustomer || isProtected || saving || !grant?.actions?.length} value={grant?.scope || data.scopes[0] || 'own'} onChange={event => setScope(module, event.target.value)}>{data.scopes.map(scope => <option key={scope} value={scope}>{scope[0].toUpperCase() + scope.slice(1)}</option>)}</select></td></tr>; })}</tbody></table></div>
        <div className="orp-save-row"><label>Reason for change<input value={reason} onChange={event => setReason(event.target.value)} placeholder="Required, at least 5 characters" disabled={isProtected}/></label><div><button className="orp-button" disabled={saving || !selectedConfig || isProtected} onClick={() => void resetProfile()}><RotateCcw size={15}/> Reset to recommended access</button><button className="orp-button orp-button-primary" disabled={saving || !selectedRole || isProtected || (!!selectedConfig && !profileDiffers)} onClick={requestProfileSave}><Save size={15}/>{saving ? 'Saving...' : 'Review and save'}</button></div></div>
      </section>}
      {tab === 'history' && <section className="orp-panel"><div className="orp-panel-head"><div><h2>Access history</h2><p>Recorded role and permission changes for this company.</p></div><span className="orp-count">{data.audit.length} records</span></div><div className="orp-table-wrap"><table><thead><tr><th>Change</th><th>Role or team member</th><th>Changed by</th><th>Reason</th><th>Date</th></tr></thead><tbody>{data.audit.map((item, index) => <tr key={item._id || `${item.createdAt}-${index}`}><td><strong>{item.action || 'Access updated'}</strong></td><td>{item.targetLabel || 'Not recorded'}</td><td>{item.actorName || 'Not recorded'}</td><td>{item.reason || 'Not recorded'}</td><td>{dateText(item.createdAt)}</td></tr>)}{!data.audit.length && <tr><td colSpan={5} className="orp-empty">No access changes have been recorded.</td></tr>}</tbody></table></div></section>}
    </>}
    <footer className="orp-footnote"><LockKeyhole size={15}/> Access changes use the company role access API and are recorded in the audit history.</footer>
    {pending && <div className="orp-modal-backdrop" role="presentation" onMouseDown={event => { if (event.target === event.currentTarget && !saving) setPending(null); }}><section className="orp-confirm" role="dialog" aria-modal="true" aria-labelledby="orp-confirm-title"><div className="orp-confirm-head"><div><span className="orp-kicker">REVIEW ACCESS CHANGE</span><h2 id="orp-confirm-title">Confirm permissions update</h2></div><button className="orp-icon-button" aria-label="Close review" disabled={saving} onClick={() => setPending(null)}><X size={17}/></button></div>{pending.kind === 'role' ? <><p>Change <strong>{pending.user.name || pending.user.email}</strong> from <strong>{pending.user.role}</strong> to <strong>{pending.nextRole}</strong>?</p><div className="orp-preview"><h3>Role profile preview: {pending.nextRole}</h3>{permissionLabels(data.rolePermissions.find(item => item.role === pending.nextRole)?.modulePermissions).length ? <ul>{permissionLabels(data.rolePermissions.find(item => item.role === pending.nextRole)?.modulePermissions).map(item => <li key={item}>{item}</li>)}</ul> : <p>No custom permission profile is saved for this role.</p>}</div><p className="orp-reason-preview"><strong>Reason:</strong> {pending.reason}</p></> : <><p>Save the reviewed module permissions for <strong>{pending.role}</strong>?</p><div className="orp-preview"><h3>Permissions in this profile</h3>{permissionLabels(draft).length ? <ul>{permissionLabels(draft).map(item => <li key={item}>{item}</li>)}</ul> : <p>No module permissions selected.</p>}</div><p className="orp-reason-preview"><strong>Reason:</strong> {pending.reason}</p></>}<div className="orp-confirm-actions"><button className="orp-button" disabled={saving} onClick={() => setPending(null)}>Cancel</button><button className="orp-button orp-button-primary" disabled={saving} onClick={() => void confirmPending()}>{saving ? 'Saving...' : 'Confirm and save'}</button></div></section></div>}
  </section>;
}
