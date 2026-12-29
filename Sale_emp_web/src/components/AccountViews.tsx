import React, { useState } from 'react';
import {
  Bell,
  BookOpen,
  Check,
  CheckCheck,
  HelpCircle,
  KeyRound,
  LifeBuoy,
  Package,
  ShieldCheck,
  Trash2,
  UserCircle2,
} from 'lucide-react';
import type { AvailabilityStatus, SalesEmployeeProfile } from '../types/sales';

/* ---------------- 12. Notifications Center ---------------- */
interface NotificationsViewProps {
  notifications: any[];
  onNotificationAction: (action: 'read_all' | 'read_one' | 'delete', id?: string) => Promise<void>;
}

export const NotificationsView: React.FC<NotificationsViewProps> = ({ notifications, onNotificationAction }) => {
  const [catFilter, setCatFilter] = useState('All');
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [search, setSearch] = useState('');

  const unreadCount = notifications.filter((n) => !n.isRead).length;
  const leadCount = notifications.filter((n) => n.category === 'Lead').length;
  const followUpCount = notifications.filter((n) => n.category === 'Follow-up').length;

  const filtered = notifications.filter((n) => {
    if (catFilter !== 'All' && n.category !== catFilter) return false;
    if (unreadOnly && n.isRead) return false;
    if (search.trim()) {
      const q = search.toLowerCase();
      if (!`${n.title || ''} ${n.message || ''} ${n.category || ''}`.toLowerCase().includes(q)) return false;
    }
    return true;
  });

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
      <div className="sales-header-card sales-card-anim">
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
            <h2 style={{ margin: 0, fontSize: '20px', fontWeight: 900, color: '#0E1828' }}>Alerts & Real-time Notifications</h2>
            <span className="sales-live-chip" style={{ backgroundColor: '#ECFDF5', color: '#047857', border: '1px solid #A7F3D0', fontSize: '11px', fontWeight: 800, padding: '3px 10px', borderRadius: '999px' }}>
              Live Sync
            </span>
          </div>
          <p style={{ margin: '3px 0 0', fontSize: '12.5px', color: '#64748B' }}>New lead assignments, SLA warnings, follow-up reminders & quote approvals</p>
        </div>
        <button type="button" onClick={() => onNotificationAction('read_all')} className="sales-btn-primary">
          <CheckCheck size={14} /> Mark All Read ({unreadCount})
        </button>
      </div>

      {/* 4 KPI Summary Cards */}
      <div className="sales-hero-4 sales-stagger">
        <div className="sales-kpi-card sales-sheen-card" style={{ background: 'linear-gradient(135deg, #FDF6FA 0%, #FFFFFF 100%)', border: '1px solid #EAD5E2', borderLeft: '4px solid #803160', borderRadius: '16px', padding: '14px 16px' }}>
          <div style={{ fontSize: '10.5px', fontWeight: 800, color: '#803160', textTransform: 'uppercase' }}>TOTAL ALERTS</div>
          <div style={{ fontSize: '22px', fontWeight: 900, color: '#0E1828', marginTop: '4px' }}>{notifications.length}</div>
          <div style={{ fontSize: '11px', color: '#64748B', fontWeight: 600 }}>All synced notifications</div>
        </div>
        <div className="sales-kpi-card sales-sheen-card" style={{ background: 'linear-gradient(135deg, #FFF1F2 0%, #FFFFFF 100%)', border: '1px solid #FECDD3', borderLeft: '4px solid #E11D48', borderRadius: '16px', padding: '14px 16px' }}>
          <div style={{ fontSize: '10.5px', fontWeight: 800, color: '#BE123C', textTransform: 'uppercase' }}>UNREAD</div>
          <div style={{ fontSize: '22px', fontWeight: 900, color: '#BE123C', marginTop: '4px' }}>{unreadCount}</div>
          <div style={{ fontSize: '11px', color: '#64748B', fontWeight: 600 }}>Needs review</div>
        </div>
        <div className="sales-kpi-card sales-sheen-card" style={{ background: 'linear-gradient(135deg, #EFF6FF 0%, #FFFFFF 100%)', border: '1px solid #CFE2FF', borderLeft: '4px solid #2563EB', borderRadius: '16px', padding: '14px 16px' }}>
          <div style={{ fontSize: '10.5px', fontWeight: 800, color: '#1D4ED8', textTransform: 'uppercase' }}>LEAD & SLA</div>
          <div style={{ fontSize: '22px', fontWeight: 900, color: '#0E1828', marginTop: '4px' }}>{leadCount}</div>
          <div style={{ fontSize: '11px', color: '#64748B', fontWeight: 600 }}>Lead & recording alerts</div>
        </div>
        <div className="sales-kpi-card sales-sheen-card" style={{ background: 'linear-gradient(135deg, #FDF8EE 0%, #FFFFFF 100%)', border: '1px solid #F2DFB6', borderLeft: '4px solid #B58A45', borderRadius: '16px', padding: '14px 16px' }}>
          <div style={{ fontSize: '10.5px', fontWeight: 800, color: '#9A6715', textTransform: 'uppercase' }}>FOLLOW-UPS</div>
          <div style={{ fontSize: '22px', fontWeight: 900, color: '#9A6715', marginTop: '4px' }}>{followUpCount}</div>
          <div style={{ fontSize: '11px', color: '#64748B', fontWeight: 600 }}>Reminder alerts</div>
        </div>
      </div>

      {/* Search + Unread Filter + Category Pills */}
      <div className="sales-surface" style={{ padding: '12px 16px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px', alignItems: 'center', justifyContent: 'space-between' }}>
          <input
            type="text"
            className="sales-input"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search alerts by title, message, or category..."
            style={{ flex: '1 1 240px' }}
          />
          <button
            type="button"
            onClick={() => setUnreadOnly((v) => !v)}
            style={{
              padding: '7px 14px',
              borderRadius: '10px',
              border: unreadOnly ? '1px solid #BE123C' : '1px solid #E5D7E0',
              backgroundColor: unreadOnly ? '#FFF1F2' : '#FFFFFF',
              color: unreadOnly ? '#BE123C' : '#475569',
              fontSize: '12px',
              fontWeight: 800,
              cursor: 'pointer',
            }}
          >
            {unreadOnly ? 'Showing Unread Only' : 'Unread Only'}
          </button>
        </div>
        <div style={{ display: 'flex', gap: '8px', overflowX: 'auto', paddingBottom: '2px' }}>
          {['All', 'Lead', 'Follow-up', 'Customer', 'Task & Meeting', 'System'].map((c) => (
            <button key={c} type="button" onClick={() => setCatFilter(c)} className={`sales-chip ${catFilter === c ? 'active' : ''}`}>
              {c}
            </button>
          ))}
        </div>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }} className="sales-stagger">
        {filtered.map((n, idx) => {
          const catColors: Record<string, { accent: string; bg: string; badgeBg: string; border: string }> = {
            Lead: { accent: '#803160', bg: '#FDF7FB', badgeBg: '#F6E8F0', border: '#E8CEE0' },
            'Follow-up': { accent: '#B58A45', bg: '#FDF9F0', badgeBg: '#FEF3C7', border: '#F2DFB6' },
            Customer: { accent: '#059669', bg: '#F2FAF6', badgeBg: '#D1FAE5', border: '#BBF7D0' },
            'Task & Meeting': { accent: '#2563EB', bg: '#F4F7FB', badgeBg: '#DBEAFE', border: '#CFE2FF' },
            System: { accent: '#475569', bg: '#F8FAFC', badgeBg: '#E2E8F0', border: '#CBD5E1' },
          };
          const theme = catColors[n.category] || catColors.System;
          return (
          <div
            key={n._id}
            className="sales-card sales-card-anim sales-sheen-card"
            style={{
              padding: '15px 18px',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'flex-start',
              gap: '12px',
              border: `1px solid ${theme.border}`,
              borderLeft: `4px solid ${theme.accent}`,
              background: !n.isRead ? theme.bg : '#FFFFFF',
              animationDelay: `${idx * 45}ms`,
            }}
          >
            <div style={{ display: 'flex', gap: '12px', alignItems: 'flex-start' }}>
              <div style={{ padding: '10px', borderRadius: '12px', background: theme.badgeBg, color: theme.accent, flexShrink: 0 }}>
                <Bell size={16} />
              </div>
              <div>
                <div style={{ display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' }}>
                  <span style={{ fontSize: '10.5px', fontWeight: 800, padding: '2px 9px', borderRadius: '999px', background: theme.badgeBg, color: theme.accent, border: `1px solid ${theme.border}` }}>{n.category}</span>
                  {!n.isRead && <span style={{ fontSize: '10px', fontWeight: 900, padding: '2px 7px', borderRadius: '999px', background: '#BE123C', color: '#FFFFFF' }}>NEW</span>}
                  <span style={{ fontSize: '11px', color: '#64748B', fontWeight: 600 }}>{new Date(n.createdAt).toLocaleString()}</span>
                </div>
                <h4 style={{ margin: '5px 0 2px', fontSize: '14.5px', fontWeight: 900, color: '#0E1828' }}>{n.title}</h4>
                <p style={{ margin: 0, fontSize: '12.5px', color: '#475569' }}>{n.message}</p>
              </div>
            </div>
            <div style={{ display: 'flex', gap: '6px' }}>
              {!n.isRead && (
                <button type="button" onClick={() => onNotificationAction('read_one', n._id)} className="sales-btn-emerald" style={{ padding: '6px 9px' }}>
                  <Check size={14} />
                </button>
              )}
              <button type="button" onClick={() => onNotificationAction('delete', n._id)} className="sales-btn-danger" style={{ padding: '6px 9px' }}>
                <Trash2 size={14} />
              </button>
            </div>
          </div>
          );
        })}
        {filtered.length === 0 && (
          <div className="sales-card" style={{ padding: '32px', textAlign: 'center', fontSize: '12px', color: '#94A3B8' }}>
            All caught up! No alerts in this category.
          </div>
        )}
      </div>
    </div>
  );
};

/* ---------------- 13. My Profile, Availability & Role Governance ---------------- */
interface ProfileViewProps {
  employee: SalesEmployeeProfile & { avatar?: string };
  onUpdateProfile: (payload: { name?: string; mobile?: string; availabilityStatus?: AvailabilityStatus; avatar?: string }) => Promise<void>;
  onChangePassword: (payload: { currentPassword: string; newPassword: string }) => Promise<void>;
}

const PERMISSION_MATRIX = [
  { module: 'Assigned Leads & 360° Timeline', access: 'Full View & Activity Update', restricted: 'Cannot delete leads or reassign owners unilaterally' },
  { module: 'Sales Pipeline & Deals', access: 'Create & Progress Stages', restricted: 'Mandatory Lost Reason governance on closure' },
  { module: 'Commercial Quotations', access: 'Prepare Draft & Submit', restricted: 'Manager Approval required before customer dispatch' },
  { module: 'Monthly Sales Target & Role', access: 'Read-Only Quota Visibility', restricted: 'Only Admin / Sales Manager can modify quota or permissions' },
  { module: 'Export Personal Report', access: 'Authorized CSV (Own Leads)', restricted: 'Company-wide tenant database export blocked' },
];

export const ProfileView: React.FC<ProfileViewProps> = ({ employee, onUpdateProfile, onChangePassword }) => {
  const [name, setName] = useState(employee.name || '');
  const [mobile, setMobile] = useState(employee.mobile || '');
  const [availability, setAvailability] = useState<AvailabilityStatus>(employee.availabilityStatus || 'Available');
  const [avatar, setAvatar] = useState<string>(employee.avatar || '');
  const [curPwd, setCurPwd] = useState('');
  const [newPwd, setNewPwd] = useState('');
  const [msg, setMsg] = useState('');

  const handleAvatarChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') setAvatar(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    await onUpdateProfile({ name, mobile, availabilityStatus: availability, avatar });
    setMsg('Profile & working availability updated successfully.');
  };

  const handlePwdSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await onChangePassword({ currentPassword: curPwd, newPassword: newPwd });
    setCurPwd('');
    setNewPwd('');
    setMsg('Password changed securely.');
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      {msg && (
        <div style={{ padding: '12px 16px', borderRadius: '12px', background: '#ECFDF5', border: '1px solid #A7F3D0', fontSize: '12px', fontWeight: 800, color: '#065F46' }}>
          {msg}
        </div>
      )}

      {/* Executive Profile Hero Banner */}
      <div
        className="sales-card-anim"
        style={{
          background: 'linear-gradient(135deg, #2B072B 0%, #5B194D 55%, #803160 100%)',
          borderRadius: '18px',
          padding: '18px 22px',
          color: '#FFFFFF',
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: '12px',
          boxShadow: '0 10px 26px rgba(43, 7, 43, 0.22)',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
          <div style={{ width: '54px', height: '54px', borderRadius: '15px', background: 'rgba(253, 230, 138, 0.18)', border: '1px solid rgba(253, 230, 138, 0.35)', color: '#FDE68A', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 900, fontSize: '20px', overflow: 'hidden' }}>
            {avatar ? (
              <img src={avatar} alt={employee.name} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
            ) : (
              (employee.name || 'SE').slice(0, 2).toUpperCase()
            )}
          </div>
          <div>
            <div style={{ fontSize: '11px', fontWeight: 800, color: '#FDE68A', letterSpacing: '0.05em' }}>
              {employee.employeeId} • {employee.department}
            </div>
            <h2 style={{ margin: '2px 0 0', fontSize: '20px', fontWeight: 900 }}>{employee.name}</h2>
            <div style={{ fontSize: '12px', opacity: 0.85 }}>{employee.designation} • Reports to {employee.reportingManagerName || 'Regional Sales Head'}</div>
          </div>
        </div>
        <span style={{ backgroundColor: availability === 'Available' ? '#16A36A' : '#B58A45', color: '#FFFFFF', fontSize: '11.5px', fontWeight: 900, padding: '6px 14px', borderRadius: '999px' }}>
          ● {availability}
        </span>
      </div>

      <div className="sales-grid-2">
        <form onSubmit={handleSaveProfile} className="sales-card sales-card-anim" style={{ padding: '20px', display: 'flex', flexDirection: 'column', gap: '14px', borderTop: '4px solid #803160' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px', borderBottom: '1px solid #F1E8EE', paddingBottom: '12px' }}>
            <label style={{ cursor: 'pointer', position: 'relative', display: 'inline-block' }} title="Click to upload profile photo">
              <div style={{ width: '48px', height: '48px', borderRadius: '14px', background: '#3E103E', color: '#FFFFFF', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 900, fontSize: '18px', overflow: 'hidden' }}>
                {avatar ? (
                  <img src={avatar} alt={employee.name} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                ) : (
                  (employee.name || 'SE').slice(0, 2).toUpperCase()
                )}
              </div>
              <input type="file" accept="image/*" onChange={handleAvatarChange} style={{ display: 'none' }} />
            </label>
            <div>
              <h3 style={{ margin: 0, fontSize: '16px', fontWeight: 900 }}>{employee.name}</h3>
              <p style={{ margin: '2px 0 0', fontSize: '12px', color: '#64748B' }}>
                {employee.employeeId} • {employee.designation} • {employee.department}
              </p>
              <p style={{ margin: '2px 0 0', fontSize: '11px', color: '#803160', fontWeight: 700 }}>
                Reporting Manager: {employee.reportingManagerName || 'Regional Sales Head'}
              </p>
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
            <div>
              <label style={{ fontSize: '11px', fontWeight: 800, color: '#64748B' }}>Full Name</label>
              <input value={name} onChange={(e) => setName(e.target.value)} className="sales-input" />
            </div>
            <div>
              <label style={{ fontSize: '11px', fontWeight: 800, color: '#64748B' }}>Mobile Number</label>
              <input value={mobile} onChange={(e) => setMobile(e.target.value)} className="sales-input" />
            </div>
            <div>
              <label style={{ fontSize: '11px', fontWeight: 800, color: '#64748B' }}>Availability Status</label>
              <select value={availability} onChange={(e) => setAvailability(e.target.value as AvailabilityStatus)} className="sales-input" style={{ fontWeight: 800 }}>
                <option value="Available">Available</option>
                <option value="Busy">Busy</option>
                <option value="On Leave">On Leave</option>
                <option value="Offline">Offline</option>
              </select>
            </div>
            <div>
              <label style={{ fontSize: '11px', fontWeight: 800, color: '#64748B' }}>Monthly Target (Locked)</label>
              <input disabled value={`₹${Number(employee.monthlySalesTarget || 0).toLocaleString('en-IN')}`} className="sales-input" style={{ background: '#F1F5F9', color: '#64748B', fontWeight: 800 }} />
            </div>
          </div>

          <div>
            <button type="submit" className="sales-btn-primary">
              <UserCircle2 size={14} /> Save Profile & Status
            </button>
          </div>
        </form>

        <form onSubmit={handlePwdSubmit} className="sales-card" style={{ padding: '20px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontWeight: 900, fontSize: '15px', borderBottom: '1px solid #F1E8EE', paddingBottom: '12px' }}>
            <KeyRound size={16} color="#803160" /> Security & Password Update
          </div>
          <div>
            <label style={{ fontSize: '11px', fontWeight: 800, color: '#64748B' }}>Current Password</label>
            <input type="password" required value={curPwd} onChange={(e) => setCurPwd(e.target.value)} className="sales-input" />
          </div>
          <div>
            <label style={{ fontSize: '11px', fontWeight: 800, color: '#64748B' }}>New Password (min 6 chars)</label>
            <input type="password" required minLength={6} value={newPwd} onChange={(e) => setNewPwd(e.target.value)} className="sales-input" />
          </div>
          <div>
            <button type="submit" className="sales-btn-primary">Update Password</button>
          </div>
        </form>
      </div>

      <div className="sales-card" style={{ padding: '20px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontWeight: 900, fontSize: '15px', marginBottom: '12px' }}>
          <ShieldCheck size={16} color="#803160" /> Enterprise Role Governance Matrix ({employee.role})
        </div>
        <div style={{ overflowX: 'auto' }}>
          <table className="sales-table">
            <thead>
              <tr>
                <th>Module</th>
                <th>Permitted Operations</th>
                <th>Compliance / Admin Guardrails</th>
              </tr>
            </thead>
            <tbody>
              {PERMISSION_MATRIX.map((row) => (
                <tr key={row.module}>
                  <td style={{ fontWeight: 800 }}>{row.module}</td>
                  <td style={{ color: '#15803D', fontWeight: 700 }}>{row.access}</td>
                  <td style={{ color: '#64748B' }}>{row.restricted}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

/* ---------------- 14. Help, Support & Enterprise Product Catalogue ---------------- */
interface HelpAndCatalogViewProps {
  products: any[];
  reportingManagerName: string;
}

export const HelpAndCatalogView: React.FC<HelpAndCatalogViewProps> = ({ products, reportingManagerName }) => {
  const [ticketSubmitted, setTicketSubmitted] = useState(false);
  const [skuSearch, setSkuSearch] = useState('');

  const filteredProducts = products.filter((p) => {
    if (!skuSearch.trim()) return true;
    const q = skuSearch.toLowerCase();
    return `${p.sku || ''} ${p.name || ''} ${p.description || ''}`.toLowerCase().includes(q);
  });

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      <div className="sales-card sales-card-anim" style={{ padding: '20px', display: 'flex', flexDirection: 'column', gap: '14px', borderTop: '4px solid #803160' }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: '10px' }}>
          <div>
            <h2 style={{ margin: 0, fontSize: '18px', fontWeight: 900, display: 'flex', alignItems: 'center', gap: '8px' }}>
              <Package size={18} color="#803160" /> Approved Product & Service Catalogue ({filteredProducts.length})
            </h2>
            <p style={{ margin: '3px 0 0', fontSize: '12px', color: '#64748B' }}>
              Live tenant SKUs, list pricing & GST slabs synced with Quotation Builder
            </p>
          </div>
          <input
            type="text"
            className="sales-input"
            value={skuSearch}
            onChange={(e) => setSkuSearch(e.target.value)}
            placeholder="Search SKU or product..."
            style={{ width: '240px' }}
          />
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '12px' }}>
          {filteredProducts.map((p) => (
            <div key={p._id} style={{ borderRadius: '14px', border: '1px solid #EFE4EA', padding: '14px', background: '#FAF7F9', display: 'flex', flexDirection: 'column', gap: '8px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '11px' }}>
                <span style={{ fontWeight: 900, color: '#803160' }}>{p.sku}</span>
                <span style={{ padding: '2px 8px', borderRadius: '999px', background: '#DCFCE7', color: '#166534', fontWeight: 800 }}>
                  {p.isAvailable ? 'Active SKU' : 'Paused'}
                </span>
              </div>
              <h4 style={{ margin: 0, fontSize: '14px', fontWeight: 800 }}>{p.name}</h4>
              <p style={{ margin: 0, fontSize: '12px', color: '#475569' }}>{p.description}</p>
              <div style={{ borderTop: '1px solid #E8DCE4', paddingTop: '8px', display: 'flex', justifyContent: 'space-between', fontSize: '12px', fontWeight: 800 }}>
                <span style={{ color: '#3E103E' }}>₹{Number(p.unitPrice || 0).toLocaleString('en-IN')} / {p.unit}</span>
                <span style={{ color: '#64748B' }}>GST {p.taxPercent}%</span>
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="sales-grid-2">
        <div className="sales-card" style={{ padding: '20px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
          <h3 style={{ margin: 0, fontSize: '15px', fontWeight: 900, display: 'flex', alignItems: 'center', gap: '8px' }}>
            <BookOpen size={16} color="#803160" /> CRM Playbook & SLA Standards
          </h3>
          <ul style={{ margin: 0, paddingLeft: '18px', fontSize: '12px', color: '#475569', display: 'flex', flexDirection: 'column', gap: '8px' }}>
            <li><strong>First Contact SLA:</strong> Reach every new assigned lead within 30 minutes via Call or WhatsApp.</li>
            <li><strong>Mandatory Lost Reasons:</strong> Always capture accurate buyer reason before closing a Lead or Deal as Lost.</li>
            <li><strong>Discount Governance:</strong> Quotations above standard slabs require Manager Approval before dispatch.</li>
            <li><strong>Escalation Owner:</strong> {reportingManagerName || 'Enterprise Sales Manager'} (Approvals & Lead Reassignment).</li>
          </ul>
        </div>

        <div className="sales-card" style={{ padding: '20px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
          <h3 style={{ margin: 0, fontSize: '15px', fontWeight: 900, display: 'flex', alignItems: 'center', gap: '8px' }}>
            <LifeBuoy size={16} color="#803160" /> Raise Internal IT / Sales Ops Request
          </h3>
          {ticketSubmitted ? (
            <div style={{ padding: '14px', borderRadius: '12px', background: '#ECFDF5', color: '#065F46', fontSize: '12px', fontWeight: 800 }}>
              Internal desk ticket logged with Sales Ops & {reportingManagerName || 'Manager'}.
            </div>
          ) : (
            <form onSubmit={(e) => { e.preventDefault(); setTicketSubmitted(true); }} style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              <select className="sales-input">
                <option>CRM Bug / Integration Issue</option>
                <option>Approval Exception Request</option>
                <option>Lead Routing / Reassignment Query</option>
              </select>
              <textarea required rows={3} placeholder="Describe the issue or customer deal code..." className="sales-input" />
              <div>
                <button type="submit" className="sales-btn-primary"><HelpCircle size={14} /> Submit Request</button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
