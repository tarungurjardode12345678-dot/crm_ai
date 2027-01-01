import React, { useMemo, useState } from 'react';
import { Building2, CheckCircle2, FileText, Globe, History, Lock, Mail, MapPin, Phone, Plus, RotateCcw, Save, Settings, ShieldCheck, Trash2, Upload } from 'lucide-react';

type Props = {
  tenant: any;
  auditLogs?: any[];
  apiBaseUrl: string;
  token: string;
  onSaved: () => Promise<void> | void;
};

type DocItem = { id: string; name: string; type: string; uploadDate: string; status: 'Verified' | 'Pending' | 'Expired'; url?: string };

const DEFAULT_CONFIG = {
  general: { timezone: 'Asia/Kolkata', country: 'India', currency: 'INR', dateFormat: 'DD/MM/YYYY', timeFormat: '12h', language: 'English', fyStartMonth: 'April' },
  lead: { prefix: 'LD', autoGenerate: true, defaultSource: 'Website', defaultPriority: 'Medium', defaultStatus: 'New', duplicateCheck: true, followUpReminderHours: 24, statuses: ['New', 'Assigned', 'Contacted', 'Interested', 'Qualified', 'Proposal Sent', 'Negotiation', 'Won', 'Lost'] },
  assignment: { hierarchy: 'Owner → Admin → Manager → Sales Employee', adminRequired: true, managerRequired: true, employeeRequired: true, autoAssign: false, notifyOnAssign: true, reasonRequired: true, pendingReminderHours: 4 },
  sales: { quotePrefix: 'QT', quoteValidityDays: 15, defaultTaxPercent: 18, quoteApprovalRequired: true, discountApprovalRequired: true, paymentTerms: 'Net 15 Days' },
  invoice: { invoicePrefix: 'INV', dueDays: 15, paymentMethods: ['UPI', 'Bank Transfer', 'Card', 'Cheque'], verificationRequired: true, paymentReminder: true, overdueReminder: true },
  notifications: { newLead: true, leadAssign: true, leadReassign: true, followUp: true, quotation: true, invoice: true, payment: true, teamAccount: true, securityAlert: true, channels: { inApp: true, email: true, push: false } },
  workingHours: { days: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'], startTime: '09:30', closeTime: '18:30', weeklyHoliday: 'Sunday', publicHolidays: 'Republic Day, Independence Day, Diwali' },
};

const maskValue = (val?: string) => {
  const s = String(val || '').trim();
  if (!s) return 'Not set';
  if (s.length <= 4) return '****';
  return `${s.slice(0, 2)}${'*'.repeat(Math.max(2, s.length - 4))}${s.slice(-2)}`;
};

export default function OwnerCompanyManagement({ tenant, auditLogs = [], apiBaseUrl, token, onSaved }: Props) {
  const [section, setSection] = useState<'profile' | 'business' | 'config' | 'history'>('profile');
  const [configTab, setConfigTab] = useState<'general' | 'lead' | 'assignment' | 'sales' | 'invoice' | 'notifications' | 'hours'>('general');
  const [saving, setSaving] = useState(false);
  const [banner, setBanner] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [showSensitive, setShowSensitive] = useState(false);
  const [historyQuery, setHistoryQuery] = useState('');
  const [sameAsRegistered, setSameAsRegistered] = useState(false);

  const savedProfile = tenant?.settings?.companyProfile || {};
  const savedBusiness = tenant?.settings?.businessInfo || {};
  const savedConfig = tenant?.settings?.companyConfig || {};

  const [form, setForm] = useState({
    name: tenant?.name || '',
    officialEmail: tenant?.officialEmail || '',
    officialMobile: tenant?.officialMobile || '',
    website: tenant?.website || '',
    industry: tenant?.industry || 'IT & Software',
    legalStructure: tenant?.legalStructure || 'Private Limited',
    description: savedProfile.description || '',
    establishedDate: savedProfile.establishedDate || '',
    logoUrl: savedProfile.logoUrl || '',
    registeredAddress: tenant?.address || '',
    officeAddress: savedProfile.officeAddress || tenant?.address || '',
    country: tenant?.country || 'India',
    state: tenant?.state || '',
    city: tenant?.city || '',
    postalCode: tenant?.postalCode || '',
    gstStateCode: savedProfile.gstStateCode || '',
    // Business Info
    legalName: savedBusiness.legalName || tenant?.name || '',
    tradeName: savedBusiness.tradeName || tenant?.name || '',
    registrationNumber: tenant?.registrationNumber || '',
    businessCategory: savedBusiness.businessCategory || 'B2B Services',
    employeesCount: savedBusiness.employeesCount || '',
    gstin: tenant?.gstin || '',
    pan: tenant?.pan || '',
    gstType: savedBusiness.gstType || 'Regular',
    taxStatus: savedBusiness.taxStatus || 'Active',
    taxAddress: savedBusiness.taxAddress || tenant?.address || '',
    secondaryEmail: savedBusiness.secondaryEmail || '',
    altMobile: savedBusiness.altMobile || '',
    supportEmail: savedBusiness.supportEmail || tenant?.officialEmail || '',
    supportMobile: savedBusiness.supportMobile || tenant?.officialMobile || '',
    senderName: savedBusiness.senderName || tenant?.name || '',
    senderEmail: savedBusiness.senderEmail || tenant?.officialEmail || '',
    emailSignature: savedBusiness.emailSignature || `Best regards,\n${tenant?.name || 'Team'}`,
    preferredLanguage: savedBusiness.preferredLanguage || 'English',
  });

  const [config, setConfig] = useState({
    general: { ...DEFAULT_CONFIG.general, ...(savedConfig.general || {}) },
    lead: { ...DEFAULT_CONFIG.lead, ...(savedConfig.lead || {}) },
    assignment: { ...DEFAULT_CONFIG.assignment, ...(savedConfig.assignment || {}) },
    sales: { ...DEFAULT_CONFIG.sales, ...(savedConfig.sales || {}) },
    invoice: { ...DEFAULT_CONFIG.invoice, ...(savedConfig.invoice || {}) },
    notifications: { ...DEFAULT_CONFIG.notifications, ...(savedConfig.notifications || {}) },
    workingHours: { ...DEFAULT_CONFIG.workingHours, ...(savedConfig.workingHours || {}) },
  });

  const [docs, setDocs] = useState<DocItem[]>(
    Array.isArray(tenant?.settings?.companyDocuments) && tenant.settings.companyDocuments.length
      ? tenant.settings.companyDocuments
      : [
          { id: 'doc-1', name: 'GST Registration Certificate', type: 'GST Certificate', uploadDate: new Date().toISOString().slice(0, 10), status: tenant?.gstin ? 'Verified' : 'Pending' },
          { id: 'doc-2', name: 'Company PAN Card', type: 'PAN Document', uploadDate: new Date().toISOString().slice(0, 10), status: tenant?.pan ? 'Verified' : 'Pending' },
        ]
  );
  const [newDocName, setNewDocName] = useState('');
  const [newDocType, setNewDocType] = useState('Incorporation Certificate');
  const [changeReason, setChangeReason] = useState('');

  const completionPct = useMemo(() => {
    const checks = [form.name, form.officialEmail, form.officialMobile, form.website, form.industry, form.legalStructure, form.registeredAddress, form.city, form.state, form.postalCode, form.gstin, form.pan, form.registrationNumber, form.description];
    const filled = checks.filter((v) => String(v || '').trim().length > 0).length;
    return Math.round((filled / checks.length) * 100);
  }, [form]);

  const companyAudit = useMemo(() => {
    const q = historyQuery.trim().toLowerCase();
    return (auditLogs || []).filter((log: any) => {
      const text = `${log.action || ''} ${log.actorName || ''} ${log.reason || ''} ${log.source || ''}`.toLowerCase();
      return (!q || text.includes(q));
    }).slice(0, 25);
  }, [auditLogs, historyQuery]);

  const saveAll = async (reasonLabel: string) => {
    if ((form.name !== tenant?.name || form.officialEmail !== tenant?.officialEmail) && !window.confirm('You changed Company Name or Official Email. Confirm updating your company identity?')) {
      return;
    }
    setSaving(true);
    setBanner(null);
    try {
      const res = await fetch(`${apiBaseUrl}/business-owner/company`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          name: form.name,
          officialEmail: form.officialEmail,
          officialMobile: form.officialMobile,
          website: form.website,
          industry: form.industry,
          legalStructure: form.legalStructure,
          registrationNumber: form.registrationNumber,
          address: form.registeredAddress,
          country: form.country,
          state: form.state,
          city: form.city,
          postalCode: form.postalCode,
          gstin: form.gstin,
          pan: form.pan,
          currency: config.general.currency,
          timezone: config.general.timezone,
          companyProfile: { description: form.description, establishedDate: form.establishedDate, logoUrl: form.logoUrl, officeAddress: sameAsRegistered ? form.registeredAddress : form.officeAddress, gstStateCode: form.gstStateCode },
          businessInfo: { legalName: form.legalName, tradeName: form.tradeName, businessCategory: form.businessCategory, employeesCount: form.employeesCount, gstType: form.gstType, taxStatus: form.taxStatus, taxAddress: form.taxAddress, secondaryEmail: form.secondaryEmail, altMobile: form.altMobile, supportEmail: form.supportEmail, supportMobile: form.supportMobile, senderName: form.senderName, senderEmail: form.senderEmail, emailSignature: form.emailSignature, preferredLanguage: form.preferredLanguage },
          companyConfig: config,
          documents: docs,
          changeReason: changeReason.trim() || reasonLabel,
        }),
      });
      const data = await res.json();
      if (!res.ok || data?.success === false) throw new Error(data?.message || 'Failed to save company settings.');
      setChangeReason('');
      setBanner({ type: 'success', text: 'Company data & configuration saved to database.' });
      await onSaved();
    } catch (err: any) {
      setBanner({ type: 'error', text: err?.message || 'Could not save company changes.' });
    } finally {
      setSaving(false);
    }
  };

  const addDocument = () => {
    if (!newDocName.trim()) return;
    setDocs((prev) => [...prev, { id: `doc-${Date.now()}`, name: newDocName.trim(), type: newDocType, uploadDate: new Date().toISOString().slice(0, 10), status: 'Pending' }]);
    setNewDocName('');
  };

  const cardStyle: React.CSSProperties = { background: '#FFFFFF', borderRadius: '16px', border: '1px solid #E2E8F0', padding: '20px', boxShadow: '0 6px 20px rgba(15,23,42,0.04)' };
  const inputStyle: React.CSSProperties = { width: '100%', boxSizing: 'border-box', padding: '10px 12px', borderRadius: '10px', border: '1px solid #CBD5E1', fontSize: '13.5px', color: '#0F172A', background: '#FFFFFF', outline: 'none' };
  const labelStyle: React.CSSProperties = { display: 'block', fontSize: '12px', fontWeight: 700, color: '#475569', marginBottom: '6px' };

  return (
    <div style={{ display: 'grid', gap: '16px' }}>
      {/* Section Navigation */}
      <nav style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', background: '#FFFFFF', padding: '8px', borderRadius: '14px', border: '1px solid #E2E8F0' }}>
        {[
          { id: 'profile', label: 'Company Profile', icon: <Building2 size={15} /> },
          { id: 'business', label: 'Business Information', icon: <ShieldCheck size={15} /> },
          { id: 'config', label: 'Company Configuration', icon: <Settings size={15} /> },
          { id: 'history', label: 'Change History', icon: <History size={15} /> },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setSection(t.id as any)}
            style={{ display: 'inline-flex', alignItems: 'center', gap: '7px', padding: '9px 15px', borderRadius: '10px', border: section === t.id ? '1px solid #C7D2FE' : '1px solid transparent', background: section === t.id ? '#EEF2FF' : 'transparent', color: section === t.id ? '#3730A3' : '#475569', fontSize: '13px', fontWeight: 800, cursor: 'pointer' }}
          >
            {t.icon} {t.label}
          </button>
        ))}
      </nav>

      {banner && (
        <div style={{ padding: '12px 16px', borderRadius: '12px', background: banner.type === 'success' ? '#ECFDF5' : '#FEF2F2', border: `1px solid ${banner.type === 'success' ? '#6EE7B7' : '#FCA5A5'}`, color: banner.type === 'success' ? '#065F46' : '#991B1B', fontSize: '13px', fontWeight: 700, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span>{banner.text}</span>
          <button type="button" onClick={() => setBanner(null)} style={{ border: 0, background: 'transparent', cursor: 'pointer', fontWeight: 900 }}>✕</button>
        </div>
      )}

      {/* 1. COMPANY PROFILE */}
      {section === 'profile' && (
        <div style={{ display: 'grid', gap: '16px' }}>
          <section style={cardStyle}>
            <h3 style={{ margin: '0 0 14px', fontSize: '16px', fontWeight: 900, color: '#3730A3' }}>Company Identity</h3>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '14px' }}>
              <div><label style={labelStyle}>Company Name *</label><input style={inputStyle} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></div>
              <div><label style={labelStyle}>Official Email *</label><input style={inputStyle} value={form.officialEmail} onChange={(e) => setForm({ ...form, officialEmail: e.target.value })} /></div>
              <div><label style={labelStyle}>Contact Number</label><input style={inputStyle} value={form.officialMobile} onChange={(e) => setForm({ ...form, officialMobile: e.target.value })} /></div>
              <div><label style={labelStyle}>Website URL</label><input style={inputStyle} value={form.website} onChange={(e) => setForm({ ...form, website: e.target.value })} placeholder="https://company.com" /></div>
              <div><label style={labelStyle}>Industry</label><input style={inputStyle} value={form.industry} onChange={(e) => setForm({ ...form, industry: e.target.value })} /></div>
              <div><label style={labelStyle}>Business Type</label><select style={inputStyle} value={form.legalStructure} onChange={(e) => setForm({ ...form, legalStructure: e.target.value })}><option>Private Limited</option><option>LLP</option><option>Proprietorship</option><option>Partnership</option><option>Public Limited</option></select></div>
              <div><label style={labelStyle}>Established Date</label><input type="date" style={inputStyle} value={form.establishedDate} onChange={(e) => setForm({ ...form, establishedDate: e.target.value })} /></div>
              <div><label style={labelStyle}>Company Description</label><input style={inputStyle} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} placeholder="Short description about your company" /></div>
            </div>
          </section>

          <section style={cardStyle}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px', marginBottom: '14px' }}>
              <h3 style={{ margin: 0, fontSize: '16px', fontWeight: 900, color: '#1E293B', display: 'flex', alignItems: 'center', gap: '7px' }}><MapPin size={17} /> Company Address</h3>
              <label style={{ display: 'inline-flex', alignItems: 'center', gap: '7px', fontSize: '12.5px', fontWeight: 700, color: '#334155', cursor: 'pointer' }}>
                <input type="checkbox" checked={sameAsRegistered} onChange={(e) => setSameAsRegistered(e.target.checked)} /> Same as Registered Address
              </label>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '14px' }}>
              <div><label style={labelStyle}>Registered Address</label><input style={inputStyle} value={form.registeredAddress} onChange={(e) => setForm({ ...form, registeredAddress: e.target.value })} /></div>
              <div><label style={labelStyle}>Office Address</label><input style={inputStyle} disabled={sameAsRegistered} value={sameAsRegistered ? form.registeredAddress : form.officeAddress} onChange={(e) => setForm({ ...form, officeAddress: e.target.value })} /></div>
              <div><label style={labelStyle}>Country</label><input style={inputStyle} value={form.country} onChange={(e) => setForm({ ...form, country: e.target.value })} /></div>
              <div><label style={labelStyle}>State</label><input style={inputStyle} value={form.state} onChange={(e) => setForm({ ...form, state: e.target.value })} /></div>
              <div><label style={labelStyle}>City</label><input style={inputStyle} value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} /></div>
              <div><label style={labelStyle}>Pincode</label><input style={inputStyle} value={form.postalCode} onChange={(e) => setForm({ ...form, postalCode: e.target.value })} /></div>
              <div><label style={labelStyle}>GST State Code</label><input style={inputStyle} value={form.gstStateCode} onChange={(e) => setForm({ ...form, gstStateCode: e.target.value })} placeholder="e.g. 27" /></div>
            </div>
          </section>

          <section style={cardStyle}>
            <h3 style={{ margin: '0 0 14px', fontSize: '16px', fontWeight: 900, color: '#1E293B', display: 'flex', alignItems: 'center', gap: '7px' }}><FileText size={17} /> Company Documents</h3>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px', marginBottom: '14px' }}>
              <input style={{ ...inputStyle, flex: '1 1 200px' }} value={newDocName} onChange={(e) => setNewDocName(e.target.value)} placeholder="Document title (e.g. Incorporation Certificate)" />
              <select style={{ ...inputStyle, width: 'auto', minWidth: '180px' }} value={newDocType} onChange={(e) => setNewDocType(e.target.value)}>
                <option>GST Certificate</option><option>PAN Document</option><option>Incorporation Certificate</option><option>Business Registration Certificate</option><option>Other Supporting Document</option>
              </select>
              <button type="button" onClick={addDocument} style={{ padding: '10px 16px', borderRadius: '10px', border: 'none', background: '#312E81', color: '#FFFFFF', fontWeight: 800, fontSize: '13px', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '6px' }}><Upload size={14} /> Add Document</button>
            </div>
            <div style={{ display: 'grid', gap: '10px' }}>
              {docs.map((d) => (
                <div key={d.id} style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: '10px', padding: '12px 14px', borderRadius: '12px', border: '1px solid #E2E8F0', background: '#F8FAFC' }}>
                  <div>
                    <div style={{ fontWeight: 800, fontSize: '13.5px', color: '#0F172A' }}>{d.name}</div>
                    <div style={{ fontSize: '12px', color: '#64748B' }}>{d.type} • Uploaded {d.uploadDate}</div>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <span style={{ padding: '4px 10px', borderRadius: '999px', fontSize: '11.5px', fontWeight: 800, background: d.status === 'Verified' ? '#ECFDF5' : '#FFFBEB', color: d.status === 'Verified' ? '#047857' : '#B45309' }}>{d.status}</span>
                    <button type="button" onClick={() => setDocs((prev) => prev.filter((x) => x.id !== d.id))} style={{ padding: '6px 10px', borderRadius: '8px', border: '1px solid #FCA5A5', background: '#FEF2F2', color: '#B91C1C', fontSize: '12px', fontWeight: 700, cursor: 'pointer' }}><Trash2 size={13} /></button>
                  </div>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}

      {/* 2. BUSINESS INFORMATION */}
      {section === 'business' && (
        <div style={{ display: 'grid', gap: '16px' }}>
          <section style={cardStyle}>
            <h3 style={{ margin: '0 0 14px', fontSize: '16px', fontWeight: 900, color: '#1E293B' }}>Business Details</h3>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '14px' }}>
              <div><label style={labelStyle}>Legal Business Name</label><input style={inputStyle} value={form.legalName} onChange={(e) => setForm({ ...form, legalName: e.target.value })} /></div>
              <div><label style={labelStyle}>Trade Name</label><input style={inputStyle} value={form.tradeName} onChange={(e) => setForm({ ...form, tradeName: e.target.value })} /></div>
              <div><label style={labelStyle}>Business Registration Number (CIN)</label><input style={inputStyle} value={form.registrationNumber} onChange={(e) => setForm({ ...form, registrationNumber: e.target.value })} /></div>
              <div><label style={labelStyle}>Business Category</label><input style={inputStyle} value={form.businessCategory} onChange={(e) => setForm({ ...form, businessCategory: e.target.value })} /></div>
              <div><label style={labelStyle}>Number of Employees</label><input style={inputStyle} value={form.employeesCount} onChange={(e) => setForm({ ...form, employeesCount: e.target.value })} placeholder="e.g. 25" /></div>
            </div>
          </section>

          <section style={cardStyle}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px' }}>
              <h3 style={{ margin: 0, fontSize: '16px', fontWeight: 900, color: '#1E293B', display: 'flex', alignItems: 'center', gap: '7px' }}><Lock size={16} /> Tax Information</h3>
              <button type="button" onClick={() => setShowSensitive((v) => !v)} style={{ padding: '6px 12px', borderRadius: '8px', border: '1px solid #CBD5E1', background: '#F8FAFC', fontSize: '12px', fontWeight: 700, cursor: 'pointer' }}>{showSensitive ? 'Mask Sensitive' : 'Reveal & Edit'}</button>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '14px' }}>
              <div><label style={labelStyle}>GST Number</label>{showSensitive ? <input style={inputStyle} value={form.gstin} onChange={(e) => setForm({ ...form, gstin: e.target.value })} /> : <div style={{ ...inputStyle, background: '#F8FAFC', color: '#475569' }}>{maskValue(form.gstin)}</div>}</div>
              <div><label style={labelStyle}>PAN Number</label>{showSensitive ? <input style={inputStyle} value={form.pan} onChange={(e) => setForm({ ...form, pan: e.target.value })} /> : <div style={{ ...inputStyle, background: '#F8FAFC', color: '#475569' }}>{maskValue(form.pan)}</div>}</div>
              <div><label style={labelStyle}>GST Registration Type</label><select style={inputStyle} value={form.gstType} onChange={(e) => setForm({ ...form, gstType: e.target.value })}><option>Regular</option><option>Composition</option><option>Unregistered</option></select></div>
              <div><label style={labelStyle}>Tax Registration Status</label><select style={inputStyle} value={form.taxStatus} onChange={(e) => setForm({ ...form, taxStatus: e.target.value })}><option>Active</option><option>Pending Verification</option><option>Inactive</option></select></div>
              <div><label style={labelStyle}>Tax Address</label><input style={inputStyle} value={form.taxAddress} onChange={(e) => setForm({ ...form, taxAddress: e.target.value })} /></div>
            </div>
          </section>

          <section style={cardStyle}>
            <h3 style={{ margin: '0 0 14px', fontSize: '16px', fontWeight: 900, color: '#1E293B', display: 'flex', alignItems: 'center', gap: '7px' }}><Mail size={16} /> Official Contact & Communication</h3>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '14px' }}>
              <div><label style={labelStyle}>Secondary Business Email</label><input style={inputStyle} value={form.secondaryEmail} onChange={(e) => setForm({ ...form, secondaryEmail: e.target.value })} /></div>
              <div><label style={labelStyle}>Alternate Contact Number</label><input style={inputStyle} value={form.altMobile} onChange={(e) => setForm({ ...form, altMobile: e.target.value })} /></div>
              <div><label style={labelStyle}>Support Email</label><input style={inputStyle} value={form.supportEmail} onChange={(e) => setForm({ ...form, supportEmail: e.target.value })} /></div>
              <div><label style={labelStyle}>Support Contact Number</label><input style={inputStyle} value={form.supportMobile} onChange={(e) => setForm({ ...form, supportMobile: e.target.value })} /></div>
              <div><label style={labelStyle}>Default Email Sender Name</label><input style={inputStyle} value={form.senderName} onChange={(e) => setForm({ ...form, senderName: e.target.value })} /></div>
              <div><label style={labelStyle}>Default Email Sender Address</label><input style={inputStyle} value={form.senderEmail} onChange={(e) => setForm({ ...form, senderEmail: e.target.value })} /></div>
            </div>
          </section>
        </div>
      )}

      {/* 3. COMPANY CONFIGURATION */}
      {section === 'config' && (
        <section style={cardStyle}>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', marginBottom: '18px', borderBottom: '1px solid #E2E8F0', paddingBottom: '12px' }}>
            {[
              { id: 'general', label: 'General' },
              { id: 'lead', label: 'Lead Rules' },
              { id: 'assignment', label: 'Assignment' },
              { id: 'sales', label: 'Sales & Quote' },
              { id: 'invoice', label: 'Invoice & Payment' },
              { id: 'notifications', label: 'Notifications' },
              { id: 'hours', label: 'Working Hours' },
            ].map((t) => (
              <button key={t.id} type="button" onClick={() => setConfigTab(t.id as any)} style={{ padding: '7px 13px', borderRadius: '999px', border: configTab === t.id ? '1px solid #4F46E5' : '1px solid #CBD5E1', background: configTab === t.id ? '#EEF2FF' : '#FFFFFF', color: configTab === t.id ? '#312E81' : '#475569', fontSize: '12px', fontWeight: 800, cursor: 'pointer' }}>{t.label}</button>
            ))}
          </div>

          {configTab === 'general' && (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: '14px' }}>
              <div><label style={labelStyle}>Default Time Zone</label><input style={inputStyle} value={config.general.timezone} onChange={(e) => setConfig({ ...config, general: { ...config.general, timezone: e.target.value } })} /></div>
              <div><label style={labelStyle}>Default Currency</label><select style={inputStyle} value={config.general.currency} onChange={(e) => setConfig({ ...config, general: { ...config.general, currency: e.target.value } })}><option>INR</option><option>USD</option><option>EUR</option><option>GBP</option></select></div>
              <div><label style={labelStyle}>Date Format</label><select style={inputStyle} value={config.general.dateFormat} onChange={(e) => setConfig({ ...config, general: { ...config.general, dateFormat: e.target.value } })}><option>DD/MM/YYYY</option><option>MM/DD/YYYY</option><option>YYYY-MM-DD</option></select></div>
              <div><label style={labelStyle}>Time Format</label><select style={inputStyle} value={config.general.timeFormat} onChange={(e) => setConfig({ ...config, general: { ...config.general, timeFormat: e.target.value } })}><option value="12h">12 Hours</option><option value="24h">24 Hours</option></select></div>
              <div><label style={labelStyle}>Financial Year Start</label><select style={inputStyle} value={config.general.fyStartMonth} onChange={(e) => setConfig({ ...config, general: { ...config.general, fyStartMonth: e.target.value } })}><option>April</option><option>January</option></select></div>
            </div>
          )}

          {configTab === 'lead' && (
            <div style={{ display: 'grid', gap: '14px' }}>
              <div style={{ padding: '10px 14px', borderRadius: '10px', background: '#FFFBEB', border: '1px solid #FDE68A', color: '#92400E', fontSize: '12px', fontWeight: 700 }}>
                Impact Notice: Changing Lead ID Prefix applies only to future leads; existing Lead IDs remain unchanged.
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: '14px' }}>
                <div><label style={labelStyle}>Lead ID Prefix</label><input style={inputStyle} value={config.lead.prefix} onChange={(e) => setConfig({ ...config, lead: { ...config.lead, prefix: e.target.value } })} /></div>
                <div><label style={labelStyle}>Default Lead Source</label><input style={inputStyle} value={config.lead.defaultSource} onChange={(e) => setConfig({ ...config, lead: { ...config.lead, defaultSource: e.target.value } })} /></div>
                <div><label style={labelStyle}>Default Priority</label><select style={inputStyle} value={config.lead.defaultPriority} onChange={(e) => setConfig({ ...config, lead: { ...config.lead, defaultPriority: e.target.value } })}><option>Low</option><option>Medium</option><option>High</option><option>Urgent</option></select></div>
                <div><label style={labelStyle}>Follow-up Reminder (Hours)</label><input type="number" style={inputStyle} value={config.lead.followUpReminderHours} onChange={(e) => setConfig({ ...config, lead: { ...config.lead, followUpReminderHours: Number(e.target.value) } })} /></div>
              </div>
            </div>
          )}

          {configTab === 'assignment' && (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '12px' }}>
              {[
                { key: 'adminRequired', label: 'Business Admin Assignment Required' },
                { key: 'managerRequired', label: 'Manager Assignment Required' },
                { key: 'employeeRequired', label: 'Sales Employee Assignment Required' },
                { key: 'autoAssign', label: 'Enable Auto-Assignment' },
                { key: 'notifyOnAssign', label: 'Send Assignment Notifications' },
                { key: 'reasonRequired', label: 'Require Reassignment Reason' },
              ].map((item) => (
                <label key={item.key} style={{ display: 'flex', alignItems: 'center', gap: '10px', padding: '12px', borderRadius: '10px', border: '1px solid #E2E8F0', background: '#F8FAFC', fontSize: '13px', fontWeight: 700, cursor: 'pointer' }}>
                  <input type="checkbox" checked={Boolean((config.assignment as any)[item.key])} onChange={(e) => setConfig({ ...config, assignment: { ...config.assignment, [item.key]: e.target.checked } })} />
                  {item.label}
                </label>
              ))}
            </div>
          )}

          {configTab === 'sales' && (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: '14px' }}>
              <div><label style={labelStyle}>Quotation Number Prefix</label><input style={inputStyle} value={config.sales.quotePrefix} onChange={(e) => setConfig({ ...config, sales: { ...config.sales, quotePrefix: e.target.value } })} /></div>
              <div><label style={labelStyle}>Default Validity (Days)</label><input type="number" style={inputStyle} value={config.sales.quoteValidityDays} onChange={(e) => setConfig({ ...config, sales: { ...config.sales, quoteValidityDays: Number(e.target.value) } })} /></div>
              <div><label style={labelStyle}>Default Tax (%)</label><input type="number" style={inputStyle} value={config.sales.defaultTaxPercent} onChange={(e) => setConfig({ ...config, sales: { ...config.sales, defaultTaxPercent: Number(e.target.value) } })} /></div>
              <div><label style={labelStyle}>Default Payment Terms</label><input style={inputStyle} value={config.sales.paymentTerms} onChange={(e) => setConfig({ ...config, sales: { ...config.sales, paymentTerms: e.target.value } })} /></div>
            </div>
          )}

          {configTab === 'invoice' && (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: '14px' }}>
              <div><label style={labelStyle}>Invoice Number Prefix</label><input style={inputStyle} value={config.invoice.invoicePrefix} onChange={(e) => setConfig({ ...config, invoice: { ...config.invoice, invoicePrefix: e.target.value } })} /></div>
              <div><label style={labelStyle}>Invoice Due Days</label><input type="number" style={inputStyle} value={config.invoice.dueDays} onChange={(e) => setConfig({ ...config, invoice: { ...config.invoice, dueDays: Number(e.target.value) } })} /></div>
              <label style={{ display: 'flex', alignItems: 'center', gap: '10px', padding: '12px', borderRadius: '10px', border: '1px solid #E2E8F0', background: '#F8FAFC', fontSize: '13px', fontWeight: 700 }}><input type="checkbox" checked={config.invoice.verificationRequired} onChange={(e) => setConfig({ ...config, invoice: { ...config.invoice, verificationRequired: e.target.checked } })} /> Payment Verification Required</label>
              <label style={{ display: 'flex', alignItems: 'center', gap: '10px', padding: '12px', borderRadius: '10px', border: '1px solid #E2E8F0', background: '#F8FAFC', fontSize: '13px', fontWeight: 700 }}><input type="checkbox" checked={config.invoice.overdueReminder} onChange={(e) => setConfig({ ...config, invoice: { ...config.invoice, overdueReminder: e.target.checked } })} /> Overdue Payment Reminder</label>
            </div>
          )}

          {configTab === 'notifications' && (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: '12px' }}>
              {[
                { key: 'newLead', label: 'New Lead Notification' },
                { key: 'leadAssign', label: 'Lead Assignment Notification' },
                { key: 'followUp', label: 'Follow-up Reminder' },
                { key: 'quotation', label: 'Quotation Notification' },
                { key: 'invoice', label: 'Invoice Notification' },
                { key: 'payment', label: 'Payment Notification' },
                { key: 'securityAlert', label: 'Security Alert Notification' },
              ].map((item) => (
                <label key={item.key} style={{ display: 'flex', alignItems: 'center', gap: '10px', padding: '12px', borderRadius: '10px', border: '1px solid #E2E8F0', background: '#F8FAFC', fontSize: '13px', fontWeight: 700, cursor: 'pointer' }}>
                  <input type="checkbox" checked={Boolean((config.notifications as any)[item.key])} onChange={(e) => setConfig({ ...config, notifications: { ...config.notifications, [item.key]: e.target.checked } })} />
                  {item.label}
                </label>
              ))}
            </div>
          )}

          {configTab === 'hours' && (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: '14px' }}>
              <div><label style={labelStyle}>Office Start Time</label><input type="time" style={inputStyle} value={config.workingHours.startTime} onChange={(e) => setConfig({ ...config, workingHours: { ...config.workingHours, startTime: e.target.value } })} /></div>
              <div><label style={labelStyle}>Office Closing Time</label><input type="time" style={inputStyle} value={config.workingHours.closeTime} onChange={(e) => setConfig({ ...config, workingHours: { ...config.workingHours, closeTime: e.target.value } })} /></div>
              <div><label style={labelStyle}>Weekly Holiday</label><input style={inputStyle} value={config.workingHours.weeklyHoliday} onChange={(e) => setConfig({ ...config, workingHours: { ...config.workingHours, weeklyHoliday: e.target.value } })} /></div>
              <div><label style={labelStyle}>Public Holidays</label><input style={inputStyle} value={config.workingHours.publicHolidays} onChange={(e) => setConfig({ ...config, workingHours: { ...config.workingHours, publicHolidays: e.target.value } })} /></div>
            </div>
          )}
        </section>
      )}

      {/* 4. CHANGE HISTORY */}
      {section === 'history' && (
        <section style={cardStyle}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px', marginBottom: '14px' }}>
            <h3 style={{ margin: 0, fontSize: '16px', fontWeight: 900, color: '#1E293B' }}>Company Change History ({companyAudit.length})</h3>
            <input style={{ ...inputStyle, maxWidth: '280px' }} value={historyQuery} onChange={(e) => setHistoryQuery(e.target.value)} placeholder="Search changes, user, reason..." />
          </div>
          <div style={{ display: 'grid', gap: '10px' }}>
            {companyAudit.map((log: any, idx: number) => (
              <div key={log._id || idx} style={{ padding: '12px 14px', borderRadius: '12px', border: '1px solid #E2E8F0', background: '#F8FAFC', display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px' }}>
                <div>
                  <div style={{ fontWeight: 800, fontSize: '13.5px', color: '#0F172A' }}>{log.action || 'Company Updated'}</div>
                  <div style={{ fontSize: '12px', color: '#64748B' }}>By {log.actorName || 'Business Owner'} • {log.reason || 'Updated company settings'}</div>
                </div>
                <div style={{ fontSize: '11.5px', color: '#64748B', fontWeight: 600 }}>{log.createdAt ? new Date(log.createdAt).toLocaleString('en-IN') : '—'}</div>
              </div>
            ))}
            {companyAudit.length === 0 && <div style={{ padding: '24px', textAlign: 'center', color: '#64748B', fontSize: '13px' }}>No company changes recorded yet.</div>}
          </div>
        </section>
      )}

      {/* Save Action Bar */}
      {section !== 'history' && (
        <div style={{ ...cardStyle, display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: '12px' }}>
          <input style={{ ...inputStyle, flex: '1 1 240px' }} value={changeReason} onChange={(e) => setChangeReason(e.target.value)} placeholder="Optional change reason for audit log..." />
          <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
            {section === 'config' && (
              <button type="button" onClick={() => setConfig(DEFAULT_CONFIG)} style={{ padding: '10px 15px', borderRadius: '10px', border: '1px solid #CBD5E1', background: '#FFFFFF', color: '#475569', fontWeight: 800, fontSize: '13px', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                <RotateCcw size={14} /> Reset Defaults
              </button>
            )}
            <button type="button" disabled={saving} onClick={() => void saveAll(`Updated ${section}`)} style={{ padding: '10px 20px', borderRadius: '10px', border: 'none', background: 'linear-gradient(135deg, #312E81 0%, #4F46E5 100%)', color: '#FFFFFF', fontWeight: 800, fontSize: '13px', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
              <Save size={14} /> {saving ? 'Saving...' : 'Save Changes'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
