import React, { useMemo, useState } from 'react';
import { Bell, CheckCircle2, Eye, EyeOff, KeyRound, Laptop, Lock, Mail, RotateCcw, Save, Shield, SlidersHorizontal, User } from 'lucide-react';

type Props = {
  apiBaseUrl: string;
  token: string;
  owner: any;
  tenant: any;
  onSaved: () => Promise<void> | void;
};

const DEFAULT_PREFS = {
  currency: 'INR',
  timezone: 'Asia/Kolkata',
  dateFormat: 'DD/MM/YYYY',
  timeFormat: '12h',
  language: 'English',
  country: 'India',
  defaultDashboard: 'Company Overview',
  defaultLandingPage: 'Dashboard',
  defaultTableRows: 10,
  defaultDateFilter: 'This Month',
  tableDensity: 'Comfortable',
  showSidebarLabels: true,
  theme: 'Light',
};

const DEFAULT_NOTIFS = {
  channels: { inApp: true, push: false, email: true },
  categories: {
    newEnquiry: true,
    leadAssigned: true,
    leadReassigned: true,
    pendingAssignments: true,
    overdueFollowUps: true,
    newTeamMember: true,
    teamDeactivated: true,
    quotationStatus: true,
    invoiceGenerated: true,
    paymentReceived: true,
    paymentOverdue: true,
    securityAlerts: true,
  },
  sound: true,
  quietHours: false,
  quietStart: '22:00',
  quietEnd: '08:00',
  summaryFrequency: 'Instant',
  deliverSecurityInQuiet: true,
};

export default function OwnerSettingsPanel({ apiBaseUrl, token, owner, tenant, onSaved }: Props) {
  const [tab, setTab] = useState<'profile' | 'preferences' | 'security' | 'notifications'>('profile');
  const [saving, setSaving] = useState(false);
  const [banner, setBanner] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [dirty, setDirty] = useState(false);

  const [profile, setProfile] = useState({
    name: owner?.name || '',
    email: owner?.email || '',
    mobile: owner?.mobile || '',
    photoUrl: owner?.photoUrl || '',
  });

  const [prefs, setPrefs] = useState({
    ...DEFAULT_PREFS,
    currency: tenant?.settings?.currency || 'INR',
    timezone: tenant?.settings?.timezone || 'Asia/Kolkata',
    ...(owner?.preferences || {}),
  });

  const [pwd, setPwd] = useState({ current: '', next: '', confirm: '' });
  const [showPwd, setShowPwd] = useState(false);
  const [invalidateSessions, setInvalidateSessions] = useState(true);
  const [twoFA, setTwoFA] = useState(Boolean(owner?.twoFactorEnabled));
  const [secAlerts, setSecAlerts] = useState({ newDevice: true, failedLogins: true, pwdChanged: true, twoFAChange: true });

  const [notifs, setNotifs] = useState({
    ...DEFAULT_NOTIFS,
    ...(owner?.notificationPreferences || {}),
  });

  const pwdStrength = useMemo(() => {
    const v = pwd.next;
    if (!v) return { label: 'None', color: '#94A3B8', pct: 0 };
    let score = 0;
    if (v.length >= 8) score++;
    if (/[A-Z]/.test(v) && /[a-z]/.test(v)) score++;
    if (/\d/.test(v)) score++;
    if (/[^A-Za-z0-9]/.test(v)) score++;
    if (score <= 1) return { label: 'Weak', color: '#EF4444', pct: 25 };
    if (score === 2) return { label: 'Fair', color: '#F59E0B', pct: 55 };
    if (score === 3) return { label: 'Good', color: '#3B82F6', pct: 80 };
    return { label: 'Strong', color: '#10B981', pct: 100 };
  }, [pwd.next]);

  const switchTab = (next: typeof tab) => {
    if (dirty && !window.confirm('You have unsaved changes. Do you want to leave without saving?')) return;
    setDirty(false);
    setTab(next);
  };

  const saveSettings = async (payload: Record<string, any>, successMsg: string) => {
    setSaving(true);
    setBanner(null);
    try {
      const response = await fetch(`${apiBaseUrl}/business-owner/settings`, {
        method: 'PATCH',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const body = await response.json().catch(() => ({}));
      if (!response.ok || body?.success === false) {
        throw new Error(body?.message || 'Could not save settings.');
      }
      setDirty(false);
      setBanner({ type: 'success', text: successMsg });
      await onSaved();
    } catch (err: any) {
      setBanner({ type: 'error', text: err?.message || 'Failed to update settings.' });
    } finally {
      setSaving(false);
    }
  };

  const handleSaveProfile = () => {
    if (!profile.name.trim() || !profile.email.trim()) {
      setBanner({ type: 'error', text: 'Full Name and Work Email are required.' });
      return;
    }
    if ((profile.email !== owner?.email || profile.mobile !== owner?.mobile) && !window.confirm('Changing Work Email or Mobile Number may require verification. Continue?')) {
      return;
    }
    void saveSettings({ name: profile.name.trim(), email: profile.email.trim(), mobile: profile.mobile.trim(), photoUrl: profile.photoUrl, currency: prefs.currency || 'INR', timezone: prefs.timezone || 'Asia/Kolkata' }, 'Profile updated successfully.');
  };

  const handleChangePassword = () => {
    if (!pwd.current || !pwd.next || !pwd.confirm) {
      setBanner({ type: 'error', text: 'Please fill Current, New, and Confirm Password.' });
      return;
    }
    if (pwd.next !== pwd.confirm) {
      setBanner({ type: 'error', text: 'New Password and Confirm Password do not match.' });
      return;
    }
    if (pwd.next.length < 8) {
      setBanner({ type: 'error', text: 'New Password must be at least 8 characters.' });
      return;
    }
    void saveSettings({ currentPassword: pwd.current, newPassword: pwd.next, invalidateSessions }, 'Password updated successfully.');
    setPwd({ current: '', next: '', confirm: '' });
  };

  const cardStyle: React.CSSProperties = { background: '#FFFFFF', borderRadius: '16px', border: '1px solid #E2E8F0', padding: '20px', boxShadow: '0 6px 20px rgba(15,23,42,0.04)' };
  const inputStyle: React.CSSProperties = { width: '100%', boxSizing: 'border-box', padding: '10px 12px', borderRadius: '10px', border: '1px solid #CBD5E1', fontSize: '13.5px', color: '#0F172A', background: '#FFFFFF', outline: 'none' };
  const labelStyle: React.CSSProperties = { display: 'block', fontSize: '12px', fontWeight: 700, color: '#475569', marginBottom: '6px' };

  return (
    <div style={{ display: 'grid', gap: '16px' }}>
      {/* Settings Navigation */}
      <nav style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', background: '#FFFFFF', padding: '8px', borderRadius: '14px', border: '1px solid #E2E8F0' }}>
        {[
          { id: 'profile', label: 'My Profile', icon: <User size={15} /> },
          { id: 'preferences', label: 'Account Preferences', icon: <SlidersHorizontal size={15} /> },
          { id: 'security', label: 'Security & Login', icon: <Shield size={15} /> },
          { id: 'notifications', label: 'Notification Preferences', icon: <Bell size={15} /> },
        ].map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => switchTab(item.id as any)}
            style={{ display: 'inline-flex', alignItems: 'center', gap: '7px', padding: '9px 15px', borderRadius: '10px', border: 'none', background: tab === item.id ? '#312E81' : 'transparent', color: tab === item.id ? '#FFFFFF' : '#475569', fontSize: '13px', fontWeight: 800, cursor: 'pointer' }}
          >
            {item.icon} {item.label}
          </button>
        ))}
      </nav>

      {banner && (
        <div style={{ padding: '12px 16px', borderRadius: '12px', background: banner.type === 'success' ? '#ECFDF5' : '#FEF2F2', border: `1px solid ${banner.type === 'success' ? '#6EE7B7' : '#FCA5A5'}`, color: banner.type === 'success' ? '#065F46' : '#991B1B', fontSize: '13px', fontWeight: 700, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span>{banner.text}</span>
          <button type="button" onClick={() => setBanner(null)} style={{ border: 0, background: 'transparent', cursor: 'pointer', fontWeight: 900 }}>✕</button>
        </div>
      )}

      {/* 1. MY PROFILE */}
      {tab === 'profile' && (
        <>
        <section style={cardStyle}>
          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '16px', paddingBottom: '18px', marginBottom: '18px', borderBottom: '1px solid #E2E8F0' }}>
            <div style={{ width: '64px', height: '64px', borderRadius: '16px', background: 'linear-gradient(135deg, #312E81, #4F46E5)', color: '#FDE68A', display: 'grid', placeItems: 'center', fontSize: '24px', fontWeight: 900 }}>
              {(profile.name || 'O').slice(0, 1).toUpperCase()}
            </div>
            <div style={{ flex: '1 1 200px' }}>
              <h3 style={{ margin: 0, fontSize: '17px', fontWeight: 900, color: '#0F172A' }}>{profile.name || 'Business Owner'}</h3>
              <div style={{ fontSize: '12.5px', color: '#64748B', marginTop: '2px' }}>Designation: Business Owner • Account ID: {owner?._id ? String(owner._id).slice(-8).toUpperCase() : 'OWNER'}</div>
            </div>
            <div style={{ fontSize: '12px', color: '#64748B', fontWeight: 600 }}>
              Created: {owner?.createdAt ? new Date(owner.createdAt).toLocaleDateString('en-IN') : 'Active Account'}
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '14px' }}>
            <div><label style={labelStyle}>Full Name *</label><input style={inputStyle} value={profile.name} onChange={(e) => { setProfile({ ...profile, name: e.target.value }); setDirty(true); }} /></div>
            <div><label style={labelStyle}>Work Email *</label><input style={inputStyle} value={profile.email} onChange={(e) => { setProfile({ ...profile, email: e.target.value }); setDirty(true); }} /></div>
            <div><label style={labelStyle}>Mobile Number</label><input style={inputStyle} value={profile.mobile} onChange={(e) => { setProfile({ ...profile, mobile: e.target.value }); setDirty(true); }} placeholder="+91 98XXXXXXXX" /></div>
            <div><label style={labelStyle}>Designation</label><input style={{ ...inputStyle, background: '#F8FAFC', color: '#64748B' }} readOnly value="Business Owner" /></div>
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '18px', flexWrap: 'wrap' }}>
            <button type="button" onClick={() => { setProfile({ name: owner?.name || '', email: owner?.email || '', mobile: owner?.mobile || '', photoUrl: owner?.photoUrl || '' }); setDirty(false); }} style={{ padding: '10px 16px', borderRadius: '10px', border: '1px solid #CBD5E1', background: '#FFFFFF', color: '#475569', fontWeight: 700, fontSize: '13px', cursor: 'pointer' }}>Cancel</button>
            <button type="button" disabled={saving} onClick={handleSaveProfile} style={{ padding: '10px 20px', borderRadius: '10px', border: 'none', background: '#312E81', color: '#FFFFFF', fontWeight: 800, fontSize: '13px', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '6px' }}><Save size={14} /> {saving ? 'Saving...' : 'Save Profile'}</button>
          </div>
        </section>

        <section style={{ ...cardStyle, marginTop: '16px' }}>
          <h3 style={{ margin: '0 0 6px', fontSize: '16px', fontWeight: 900, color: '#0F172A' }}>Company Logo (Organization-wide)</h3>
          <p style={{ margin: '0 0 14px', fontSize: '12.5px', color: '#64748B' }}>Upload or paste your company logo. It will appear on the dashboard of all Admins, Managers, and Sales Executives in your company.</p>
          <div style={{ display: 'flex', alignItems: 'center', gap: '14px', flexWrap: 'wrap' }}>
            <input
              type="file"
              accept="image/*"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (!file) return;
                const reader = new FileReader();
                reader.onload = () => {
                  const img = new Image();
                  img.onload = async () => {
                    const canvas = document.createElement('canvas');
                    const max = 160;
                    const scale = Math.min(1, max / Math.max(img.width, img.height));
                    canvas.width = Math.max(1, Math.round(img.width * scale));
                    canvas.height = Math.max(1, Math.round(img.height * scale));
                    const ctx = canvas.getContext('2d');
                    if (ctx) ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
                    const dataUrl = canvas.toDataURL('image/png');
                    try {
                      setSaving(true);
                      const r = await fetch(`${apiBaseUrl}/api/business-owner/company-logo`, {
                        method: 'PUT',
                        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
                        body: JSON.stringify({ logo: dataUrl }),
                      });
                      const d = await r.json().catch(() => ({}));
                      if (!r.ok || !d.success) throw new Error(d.message || 'Failed to save logo');
                      setProfile((p: any) => ({ ...p, companyLogoPreview: dataUrl }));
                      onSaved('Company logo updated for your organization! Refreshing...');
                      setTimeout(() => window.location.reload(), 400);
                    } catch (err: any) {
                      onError(err?.message || 'Could not update company logo');
                    } finally {
                      setSaving(false);
                    }
                  };
                  img.src = String(reader.result || '');
                };
                reader.readAsDataURL(file);
              }}
              style={{ fontSize: '12.5px' }}
            />
          </div>
        </section>
        </>
      )}

      {/* 2. ACCOUNT PREFERENCES */}
      {tab === 'preferences' && (
        <div style={{ display: 'grid', gap: '16px' }}>
          <section style={cardStyle}>
            <h3 style={{ margin: '0 0 14px', fontSize: '16px', fontWeight: 900, color: '#0F172A' }}>Regional & Display Preferences</h3>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: '14px' }}>
              <div><label style={labelStyle}>Currency (ISO)</label><select style={inputStyle} value={prefs.currency} onChange={(e) => { setPrefs({ ...prefs, currency: e.target.value }); setDirty(true); }}><option value="INR">INR (₹)</option><option value="USD">USD ($)</option><option value="EUR">EUR (€)</option><option value="GBP">GBP (£)</option></select></div>
              <div><label style={labelStyle}>Time Zone (IANA)</label><select style={inputStyle} value={prefs.timezone} onChange={(e) => { setPrefs({ ...prefs, timezone: e.target.value }); setDirty(true); }}><option value="Asia/Kolkata">Asia/Kolkata (IST)</option><option value="UTC">UTC</option><option value="America/New_York">America/New_York</option><option value="Europe/London">Europe/London</option><option value="Asia/Dubai">Asia/Dubai</option></select></div>
              <div><label style={labelStyle}>Date Format</label><select style={inputStyle} value={prefs.dateFormat} onChange={(e) => { setPrefs({ ...prefs, dateFormat: e.target.value }); setDirty(true); }}><option>DD/MM/YYYY</option><option>MM/DD/YYYY</option><option>YYYY-MM-DD</option></select></div>
              <div><label style={labelStyle}>Time Format</label><select style={inputStyle} value={prefs.timeFormat} onChange={(e) => { setPrefs({ ...prefs, timeFormat: e.target.value }); setDirty(true); }}><option value="12h">12 Hours</option><option value="24h">24 Hours</option></select></div>
              <div><label style={labelStyle}>Language</label><select style={inputStyle} value={prefs.language} onChange={(e) => { setPrefs({ ...prefs, language: e.target.value }); setDirty(true); }}><option>English</option><option>Hindi</option></select></div>
              <div><label style={labelStyle}>Default Table Rows</label><select style={inputStyle} value={prefs.defaultTableRows} onChange={(e) => { setPrefs({ ...prefs, defaultTableRows: Number(e.target.value) }); setDirty(true); }}><option value={10}>10 rows</option><option value={25}>25 rows</option><option value={50}>50 rows</option></select></div>
              <div><label style={labelStyle}>Default Date Filter</label><select style={inputStyle} value={prefs.defaultDateFilter} onChange={(e) => { setPrefs({ ...prefs, defaultDateFilter: e.target.value }); setDirty(true); }}><option>Today</option><option>Last 7 Days</option><option>This Month</option><option>This Quarter</option></select></div>
              <div><label style={labelStyle}>Theme</label><select style={inputStyle} value={prefs.theme} onChange={(e) => { setPrefs({ ...prefs, theme: e.target.value }); setDirty(true); }}><option>Light</option><option>System Default</option></select></div>
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '18px', flexWrap: 'wrap' }}>
              <button type="button" onClick={() => { setPrefs(DEFAULT_PREFS); setDirty(true); }} style={{ padding: '10px 15px', borderRadius: '10px', border: '1px solid #CBD5E1', background: '#FFFFFF', color: '#475569', fontWeight: 700, fontSize: '13px', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '6px' }}><RotateCcw size={14} /> Reset Default</button>
              <button type="button" disabled={saving} onClick={() => void saveSettings({ currency: prefs.currency, timezone: prefs.timezone, preferences: prefs }, 'Account preferences saved.')} style={{ padding: '10px 20px', borderRadius: '10px', border: 'none', background: '#312E81', color: '#FFFFFF', fontWeight: 800, fontSize: '13px', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '6px' }}><Save size={14} /> {saving ? 'Saving...' : 'Save Preferences'}</button>
            </div>
          </section>
        </div>
      )}

      {/* 3. SECURITY & LOGIN */}
      {tab === 'security' && (
        <div style={{ display: 'grid', gap: '16px' }}>
          <section style={cardStyle}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px' }}>
              <h3 style={{ margin: 0, fontSize: '16px', fontWeight: 900, color: '#0F172A', display: 'flex', alignItems: 'center', gap: '7px' }}><KeyRound size={16} /> Change Password</h3>
              <button type="button" onClick={() => setShowPwd((v) => !v)} style={{ border: '1px solid #CBD5E1', background: '#F8FAFC', borderRadius: '8px', padding: '5px 10px', fontSize: '12px', fontWeight: 700, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '5px' }}>{showPwd ? <EyeOff size={13} /> : <Eye size={13} />} {showPwd ? 'Hide' : 'Show'}</button>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: '14px' }}>
              <div><label style={labelStyle}>Current Password</label><input type={showPwd ? 'text' : 'password'} style={inputStyle} value={pwd.current} onChange={(e) => setPwd({ ...pwd, current: e.target.value })} /></div>
              <div><label style={labelStyle}>New Password</label><input type={showPwd ? 'text' : 'password'} style={inputStyle} value={pwd.next} onChange={(e) => setPwd({ ...pwd, next: e.target.value })} /></div>
              <div><label style={labelStyle}>Confirm New Password</label><input type={showPwd ? 'text' : 'password'} style={inputStyle} value={pwd.confirm} onChange={(e) => setPwd({ ...pwd, confirm: e.target.value })} /></div>
            </div>
            {pwd.next && (
              <div style={{ marginTop: '10px', display: 'flex', alignItems: 'center', gap: '10px' }}>
                <div style={{ flex: 1, height: '6px', borderRadius: '999px', background: '#E2E8F0', overflow: 'hidden' }}><div style={{ width: `${pwdStrength.pct}%`, height: '100%', background: pwdStrength.color }} /></div>
                <span style={{ fontSize: '12px', fontWeight: 800, color: pwdStrength.color }}>{pwdStrength.label}</span>
              </div>
            )}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px', marginTop: '14px' }}>
              <label style={{ display: 'inline-flex', alignItems: 'center', gap: '7px', fontSize: '12.5px', fontWeight: 700, color: '#334155', cursor: 'pointer' }}><input type="checkbox" checked={invalidateSessions} onChange={(e) => setInvalidateSessions(e.target.checked)} /> Logout other active sessions after password change</label>
              <button type="button" disabled={saving} onClick={handleChangePassword} style={{ padding: '10px 18px', borderRadius: '10px', border: 'none', background: '#312E81', color: '#FFFFFF', fontWeight: 800, fontSize: '13px', cursor: 'pointer' }}>Update Password</button>
            </div>
          </section>

          <section style={cardStyle}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
              <div>
                <h3 style={{ margin: 0, fontSize: '16px', fontWeight: 900, color: '#0F172A', display: 'flex', alignItems: 'center', gap: '7px' }}><Lock size={16} /> Two-Factor Authentication (2FA)</h3>
                <p style={{ margin: '4px 0 0', fontSize: '12.5px', color: '#64748B' }}>Add an extra layer of security to your Business Owner account.</p>
              </div>
              <button type="button" onClick={() => { setTwoFA((v) => !v); void saveSettings({ twoFactorEnabled: !twoFA }, !twoFA ? '2FA Enabled.' : '2FA Disabled.'); }} style={{ padding: '9px 16px', borderRadius: '10px', border: 'none', background: twoFA ? '#DC2626' : '#059669', color: '#FFFFFF', fontWeight: 800, fontSize: '12.5px', cursor: 'pointer' }}>{twoFA ? 'Disable 2FA' : 'Enable 2FA'}</button>
            </div>
          </section>

          <section style={cardStyle}>
            <h3 style={{ margin: '0 0 12px', fontSize: '16px', fontWeight: 900, color: '#0F172A', display: 'flex', alignItems: 'center', gap: '7px' }}><Laptop size={16} /> Active Sessions</h3>
            <div style={{ padding: '12px 14px', borderRadius: '12px', border: '1px solid #E2E8F0', background: '#F8FAFC', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
              <div>
                <div style={{ fontWeight: 800, fontSize: '13.5px', color: '#0F172A' }}>Current Browser Session • Windows / Chrome</div>
                <div style={{ fontSize: '12px', color: '#64748B' }}>Last active: Just now • Status: <strong style={{ color: '#059669' }}>Current Session</strong></div>
              </div>
              <span style={{ padding: '4px 10px', borderRadius: '999px', background: '#ECFDF5', color: '#047857', fontSize: '11.5px', fontWeight: 800 }}>Active</span>
            </div>
          </section>
        </div>
      )}

      {/* 4. NOTIFICATION PREFERENCES */}
      {tab === 'notifications' && (
        <div style={{ display: 'grid', gap: '16px' }}>
          <section style={cardStyle}>
            <h3 style={{ margin: '0 0 14px', fontSize: '16px', fontWeight: 900, color: '#0F172A' }}>Notification Channels</h3>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '12px' }}>
              {[
                { key: 'inApp', label: 'In-App Notifications' },
                { key: 'email', label: 'Email Notifications' },
                { key: 'push', label: 'Push Notifications' },
              ].map((ch) => (
                <label key={ch.key} style={{ display: 'flex', alignItems: 'center', gap: '10px', padding: '12px', borderRadius: '10px', border: '1px solid #E2E8F0', background: '#F8FAFC', fontSize: '13px', fontWeight: 700, cursor: 'pointer' }}>
                  <input type="checkbox" checked={Boolean((notifs.channels as any)[ch.key])} onChange={(e) => { setNotifs({ ...notifs, channels: { ...notifs.channels, [ch.key]: e.target.checked } }); setDirty(true); }} />
                  {ch.label}
                </label>
              ))}
            </div>
          </section>

          <section style={cardStyle}>
            <h3 style={{ margin: '0 0 14px', fontSize: '16px', fontWeight: 900, color: '#0F172A' }}>Notification Categories</h3>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '10px' }}>
              {[
                { key: 'newEnquiry', label: 'New Enquiry Received' },
                { key: 'leadAssigned', label: 'Lead Assigned' },
                { key: 'leadReassigned', label: 'Lead Reassigned' },
                { key: 'pendingAssignments', label: 'Pending Assignments' },
                { key: 'overdueFollowUps', label: 'Overdue Follow-ups' },
                { key: 'newTeamMember', label: 'New Team Member' },
                { key: 'quotationStatus', label: 'Quotation Approved/Rejected' },
                { key: 'invoiceGenerated', label: 'Invoice Generated' },
                { key: 'paymentReceived', label: 'Payment Received' },
                { key: 'paymentOverdue', label: 'Payment Overdue' },
                { key: 'securityAlerts', label: 'Security Alerts' },
              ].map((cat) => (
                <label key={cat.key} style={{ display: 'flex', alignItems: 'center', gap: '10px', padding: '10px 12px', borderRadius: '10px', border: '1px solid #E2E8F0', background: '#FFFFFF', fontSize: '13px', fontWeight: 600, cursor: 'pointer' }}>
                  <input type="checkbox" checked={Boolean((notifs.categories as any)[cat.key])} onChange={(e) => { setNotifs({ ...notifs, categories: { ...notifs.categories, [cat.key]: e.target.checked } }); setDirty(true); }} />
                  {cat.label}
                </label>
              ))}
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '18px', flexWrap: 'wrap' }}>
              <button type="button" onClick={() => { setNotifs(DEFAULT_NOTIFS); setDirty(true); }} style={{ padding: '10px 15px', borderRadius: '10px', border: '1px solid #CBD5E1', background: '#FFFFFF', color: '#475569', fontWeight: 700, fontSize: '13px', cursor: 'pointer' }}>Reset</button>
              <button type="button" disabled={saving} onClick={() => void saveSettings({ notificationPreferences: notifs }, 'Notification preferences saved.')} style={{ padding: '10px 20px', borderRadius: '10px', border: 'none', background: '#312E81', color: '#FFFFFF', fontWeight: 800, fontSize: '13px', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '6px' }}><Save size={14} /> {saving ? 'Saving...' : 'Save Notifications'}</button>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
