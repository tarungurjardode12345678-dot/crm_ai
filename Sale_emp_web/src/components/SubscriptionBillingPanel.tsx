import React, { useMemo } from 'react';
import { ArrowUpRight, Building2, CalendarDays, CheckCircle2, Clock3, CreditCard, Download, Globe2, Mail, ShieldCheck, Users, WalletCards } from 'lucide-react';

type Props = { tenant: any; users: any[]; customers: any[]; onEditCompany?: () => void };
const labelize = (value: unknown) => String(value || 'Not specified').replace(/[-_]/g, ' ').replace(/\b\w/g, (letter) => letter.toUpperCase());
const dateLabel = (value: unknown) => value && !Number.isNaN(new Date(String(value)).getTime()) ? new Date(String(value)).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : 'Not available';

const SubscriptionBillingPanel: React.FC<Props> = ({ tenant, users, customers, onEditCompany }) => {
  const activeUsers = users.filter((user) => user.isActive !== false && !['Rejected', 'Suspended', 'Pending'].includes(user.accountStatus || '')).length;
  const pendingUsers = users.filter((user) => user.accountStatus === 'Pending').length;
  const roles = useMemo(() => {
    const counts = new Map<string, number>();
    users.forEach((user) => { const role = user.role || 'Other'; counts.set(role, (counts.get(role) || 0) + 1); });
    return [...counts.entries()].map(([role, count]) => ({ role, count })).sort((a, b) => b.count - a.count);
  }, [users]);
  const maxRoleCount = Math.max(1, ...roles.map((item) => item.count));
  const status = String(tenant.status || tenant.accountStatus || 'active');
  const isActive = status.toLowerCase() === 'active';
  const plan = labelize(tenant.plan || 'Enterprise');

  const exportSnapshot = () => {
    const rows = [
      ['Company', tenant.name || ''], ['Company ID', tenant.slug || tenant._id || ''], ['Plan', plan], ['Account status', status],
      ['Registered on', dateLabel(tenant.createdAt)], ['Official email', tenant.officialEmail || ''], ['Official mobile', tenant.officialMobile || ''],
      ['Website', tenant.website || ''], ['Country', tenant.country || ''], ['Currency', tenant.settings?.currency || 'INR'],
      ['Timezone', tenant.settings?.timezone || 'Asia/Kolkata'], ['Team accounts', users.length], ['Active accounts', activeUsers], ['Pending accounts', pendingUsers], ['Customers', customers.length],
      ['Renewal date', 'Not configured'], ['Subscription charge history', 'Not available in this workspace'],
    ];
    const csv = rows.map((row) => row.map((value) => `"${String(value ?? '').replace(/"/g, '""')}"`).join(',')).join('\r\n');
    const url = URL.createObjectURL(new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8' })); const link = document.createElement('a'); link.href = url; link.download = 'company-plan-and-billing-profile.csv'; link.click(); URL.revokeObjectURL(url);
  };

  const statusTone = isActive ? { color: '#087D60', bg: '#DFF8EF', text: 'Active workspace' } : { color: '#B83251', bg: '#FFF0F3', text: labelize(status) };
  const stats = [
    { label: 'Team accounts', value: users.length, caption: 'Company user profiles', color: '#5145D3', icon: <Users size={18} /> },
    { label: 'Active accounts', value: activeUsers, caption: `${pendingUsers} pending approval`, color: '#078568', icon: <ShieldCheck size={18} /> },
    { label: 'Customer records', value: customers.length, caption: 'In this company workspace', color: '#1684C7', icon: <Building2 size={18} /> },
  ];

  return <section style={{ display: 'grid', gap: 18, color: '#263451' }}>
    <header style={{ position: 'relative', overflow: 'hidden', padding: '26px 29px 23px', borderRadius: 23, color: '#fff', background: 'radial-gradient(circle at 90% 10%,#F6C86A88,transparent 28%),radial-gradient(ellipse at 70% 110%,#42CBA277,transparent 42%),linear-gradient(115deg,#171946,#31277F 58%,#5648D8)', boxShadow: '0 18px 38px #2D277D2B' }}>
      <div style={{ position: 'absolute', right: -38, top: -90, width: 300, height: 300, border: '1px solid #FFFFFF26', borderRadius: '50%', boxShadow: '0 0 0 23px #FFFFFF0B,0 0 0 48px #FFFFFF08' }} />
      <div style={{ position: 'relative', display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 18, flexWrap: 'wrap' }}>
        <div><div style={{ display: 'flex', alignItems: 'center', gap: 8, color: '#D5F8EA', fontSize: 10, fontWeight: 900, letterSpacing: '.12em', textTransform: 'uppercase' }}><WalletCards size={15} /> Workspace plan · account overview</div><h2 style={{ margin: '9px 0 5px', fontSize: 'clamp(23px,3vw,31px)', letterSpacing: '-.035em' }}>Subscription &amp; billing</h2><p style={{ margin: 0, color: '#E4E6FF', fontSize: 12 }}>Plan status and company account details for {tenant.name || 'your workspace'}.</p></div>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}><span style={{ display: 'inline-flex', alignItems: 'center', gap: 7, padding: '9px 12px', border: '1px solid #FFFFFF42', borderRadius: 99, color: '#fff', background: '#FFFFFF16', fontSize: 10, fontWeight: 900 }}><i style={{ width: 8, height: 8, borderRadius: 99, background: isActive ? '#4DE0AE' : '#FF8096', boxShadow: `0 0 10px ${isActive ? '#4DE0AE' : '#FF8096'}` }} />{statusTone.text}</span>{onEditCompany && <button type="button" onClick={onEditCompany} style={{ display: 'inline-flex', alignItems: 'center', gap: 6, padding: '9px 12px', border: '1px solid #FFFFFF59', borderRadius: 11, color: '#fff', background: '#FFFFFF20', fontSize: 10, fontWeight: 900, cursor: 'pointer' }}>Edit company profile <ArrowUpRight size={13} /></button>}</div>
      </div>
      <div style={{ position: 'relative', display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(155px,1fr))', gap: 0, marginTop: 23, paddingTop: 16, borderTop: '1px solid #FFFFFF2B' }}>{stats.map((stat, index) => <div key={stat.label} style={{ display: 'flex', alignItems: 'center', gap: 11, padding: '2px 17px 2px 0', marginRight: 16, borderRight: index < stats.length - 1 ? '1px solid #FFFFFF2B' : 0 }}><span style={{ display: 'grid', placeItems: 'center', width: 34, height: 34, flexShrink: 0, borderRadius: 11, color: stat.color, background: '#FFFFFF' }}>{stat.icon}</span><div><div style={{ color: '#D8DCF7', fontSize: 8, fontWeight: 900, letterSpacing: '.08em', textTransform: 'uppercase' }}>{stat.label}</div><strong style={{ display: 'block', marginTop: 2, color: '#fff', fontSize: 18, fontWeight: 950 }}>{stat.value}</strong><span style={{ display: 'block', color: '#C6CBE9', fontSize: 8 }}>{stat.caption}</span></div></div>)}</div>
    </header>

    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(min(100%,320px),1fr))', gap: 16 }}>
      <article style={{ position: 'relative', overflow: 'hidden', padding: 23, border: '1px solid #E6EAF2', borderRadius: 20, background: 'linear-gradient(135deg,#fff,#FAF9FF)', boxShadow: '0 9px 23px #2638580A' }}>
        <div style={{ position: 'absolute', right: -35, bottom: -75, width: 190, height: 190, borderRadius: '50%', background: 'radial-gradient(circle,#DDD9FF99,transparent 70%)' }} />
        <div style={{ position: 'relative', display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 14 }}><div><span style={{ color: '#7771B7', fontSize: 9, fontWeight: 900, letterSpacing: '.1em', textTransform: 'uppercase' }}>CURRENT PLAN</span><h3 style={{ margin: '8px 0 2px', color: '#302878', fontSize: 27, fontWeight: 950, letterSpacing: '-.035em' }}>{plan}</h3><p style={{ margin: 0, color: '#7D879B', fontSize: 10 }}>Plan recorded on the company account</p></div><span style={{ display: 'grid', placeItems: 'center', width: 45, height: 45, borderRadius: 15, color: '#5648D8', background: '#EEECFF' }}><CreditCard size={22} /></span></div>
        <div style={{ position: 'relative', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, marginTop: 21, padding: '12px 14px', borderRadius: 13, color: statusTone.color, background: statusTone.bg }}><span style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 11, fontWeight: 900 }}><CheckCircle2 size={16} />{statusTone.text}</span><span style={{ fontSize: 9, fontWeight: 800 }}>Workspace account status</span></div>
        <div style={{ position: 'relative', display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginTop: 13 }}><div style={{ padding: '12px 13px', borderRadius: 13, background: '#F3F2FF' }}><div style={{ color: '#817BAE', fontSize: 8, fontWeight: 900, letterSpacing: '.08em', textTransform: 'uppercase' }}>COMPANY ID</div><strong style={{ display: 'block', marginTop: 5, color: '#40389B', fontSize: 12, overflowWrap: 'anywhere' }}>{tenant.slug || tenant._id || 'Not available'}</strong></div><div style={{ padding: '12px 13px', borderRadius: 13, background: '#F1F8FF' }}><div style={{ color: '#728DAA', fontSize: 8, fontWeight: 900, letterSpacing: '.08em', textTransform: 'uppercase' }}>REGISTERED</div><strong style={{ display: 'block', marginTop: 5, color: '#2E638F', fontSize: 12 }}>{dateLabel(tenant.createdAt)}</strong></div></div>
      </article>

      <article style={{ padding: 22, border: '1px solid #E2EBF1', borderRadius: 20, background: 'linear-gradient(145deg,#F3FBFF,#fff 68%,#F2FCF8)', boxShadow: '0 9px 23px #2638580A' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 9 }}><span style={{ display: 'grid', placeItems: 'center', width: 34, height: 34, borderRadius: 11, color: '#1884A4', background: '#E0F6FB' }}><Globe2 size={17} /></span><div><h3 style={{ margin: 0, color: '#254459', fontSize: 14, fontWeight: 900 }}>Billing profile</h3><p style={{ margin: '3px 0 0', color: '#8292A1', fontSize: 9 }}>Company-level contact and locale</p></div></div>
        <div style={{ display: 'grid', gap: 11, marginTop: 18 }}><div style={{ display: 'flex', gap: 9, alignItems: 'center', color: '#1C7892' }}><Mail size={14} /><span style={{ color: '#43566D', fontSize: 10, fontWeight: 800, overflowWrap: 'anywhere' }}>{tenant.officialEmail || 'Official email not added'}</span></div><div style={{ display: 'flex', gap: 9, alignItems: 'center', color: '#1C7892' }}><Globe2 size={14} /><span style={{ color: '#43566D', fontSize: 10, fontWeight: 800 }}>{tenant.country || 'Country not set'} · {tenant.settings?.currency || 'INR'} · {tenant.settings?.timezone || 'Asia/Kolkata'}</span></div><div style={{ display: 'flex', gap: 9, alignItems: 'center', color: '#1C7892' }}><CalendarDays size={14} /><span style={{ color: '#43566D', fontSize: 10, fontWeight: 800 }}>Renewal date not configured</span></div></div>
        {onEditCompany && <button type="button" onClick={onEditCompany} style={{ marginTop: 17, padding: 0, border: 0, color: '#167C98', background: 'transparent', fontSize: 10, fontWeight: 900, cursor: 'pointer' }}>Update billing contact in company profile <ArrowUpRight size={12} style={{ verticalAlign: 'middle' }} /></button>}
      </article>
    </div>

    <section style={{ overflow: 'hidden', border: '1px solid #E5EAF2', borderRadius: 20, background: '#fff', boxShadow: '0 9px 25px #2638580A' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12, padding: '18px 21px', borderBottom: '1px solid #EBEFF5', background: 'linear-gradient(100deg,#FCFBFF,#F5FAFF)' }}><div style={{ display: 'flex', alignItems: 'center', gap: 10 }}><span style={{ display: 'grid', placeItems: 'center', width: 34, height: 34, borderRadius: 11, color: '#694BC3', background: '#F1EAFF' }}><Users size={17} /></span><div><h3 style={{ margin: 0, color: '#29334E', fontSize: 14, fontWeight: 900 }}>Workspace access profile</h3><p style={{ margin: '4px 0 0', color: '#8792A6', fontSize: 9 }}>Role distribution from live company accounts · {users.length} profiles</p></div></div><button type="button" onClick={exportSnapshot} style={{ display: 'inline-flex', alignItems: 'center', gap: 7, height: 37, padding: '0 12px', border: '1px solid #DAD4FA', borderRadius: 10, color: '#5B49B5', background: '#F7F4FF', fontSize: 9, fontWeight: 900, cursor: 'pointer' }}><Download size={14} />Export account summary</button></div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(min(100%,280px),1fr))', gap: 22, padding: '19px 21px 22px' }}>
        <div style={{ display: 'grid', alignContent: 'start', gap: 13 }}>{roles.length ? roles.map((item, index) => { const colors = ['#6558E8', '#1686C9', '#0B9A75', '#E48B19', '#D94A6A', '#8052C9']; const color = colors[index % colors.length]; return <div key={item.role} style={{ display: 'grid', gridTemplateColumns: 'minmax(90px,150px) 1fr 28px', alignItems: 'center', gap: 10 }}><span style={{ overflow: 'hidden', color: '#58657D', fontSize: 10, fontWeight: 800, textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{item.role}</span><div style={{ height: 9, overflow: 'hidden', borderRadius: 99, background: '#EDF0F5' }}><div style={{ width: `${item.count / maxRoleCount * 100}%`, height: '100%', borderRadius: 99, background: `linear-gradient(90deg,${color},${color}A6)` }} /></div><strong style={{ color, fontSize: 10, textAlign: 'right' }}>{item.count}</strong></div>; }) : <div style={{ padding: 18, borderRadius: 13, color: '#8792A6', background: '#F7F8FC', fontSize: 10 }}>No staff account profiles are available.</div>}</div>
        <aside style={{ display: 'grid', alignContent: 'center', gap: 12, padding: '14px 17px', borderRadius: 15, color: '#5E6B82', background: 'linear-gradient(135deg,#F6F4FF,#F0FAFF)' }}><div style={{ display: 'flex', alignItems: 'center', gap: 8, color: '#5145B7', fontSize: 10, fontWeight: 900 }}><Clock3 size={15} />Billing cycle details unavailable</div><p style={{ margin: 0, fontSize: 10, lineHeight: 1.65 }}>This company record stores the plan and account status, but has no renewal date, subscription charge, payment method, or billing history configured. Those details will appear here when a billing provider is connected.</p><span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, color: '#7A84A0', fontSize: 9 }}><ShieldCheck size={13} />No billing amount or renewal date has been assumed.</span></aside>
      </div>
    </section>
  </section>;
};

export default SubscriptionBillingPanel;
