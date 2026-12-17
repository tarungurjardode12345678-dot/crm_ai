import { useCallback, useEffect, useMemo, useState } from 'react';
import { Download, FileText, RefreshCw, Search, ShieldCheck, X } from 'lucide-react';

type Props = { apiBaseUrl: string; token: string; title?: string };
const dateLabel = (value?: string) => value && !Number.isNaN(Date.parse(value))
  ? new Date(value).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : '—';
const customerLabel = (customer: any) => customer?.companyName || customer?.name || 'Customer';

export default function DocumentsRepositoryPanel({ apiBaseUrl, token, title = 'Customer document repository' }: Props) {
  const [documents, setDocuments] = useState<any[]>([]);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('all');
  const [status, setStatus] = useState('all');
  const [selected, setSelected] = useState<any>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setBusy(true); setError('');
    try {
      const response = await fetch(`${apiBaseUrl}/crm/documents`, { headers: { Authorization: `Bearer ${token}` } });
      const json = await response.json().catch(() => ({}));
      if (!response.ok || !json.success) throw new Error(json.message || 'Could not load documents.');
      setDocuments(Array.isArray(json.data) ? json.data : []);
    } catch (err: any) { setError(err?.message || 'Could not load documents.'); }
    finally { setBusy(false); }
  }, [apiBaseUrl, token]);
  useEffect(() => { void load(); }, [load]);

  const categories = useMemo(() => [...new Set(documents.map((doc) => doc.category).filter(Boolean))].sort(), [documents]);
  const filtered = useMemo(() => documents.filter((doc) => {
    const haystack = [doc.documentId, doc.title, doc.fileName, doc.category, doc.status, doc.customer?.customerId, doc.customer?.name, doc.customer?.companyName, doc.uploadedByName, doc.uploadedBy?.name, doc.uploadedBy?.email].join(' ').toLowerCase();
    return (!search || haystack.includes(search.toLowerCase())) && (category === 'all' || doc.category === category) && (status === 'all' || doc.status === status);
  }), [documents, search, category, status]);

  const openDetails = async (doc: any) => {
    setSelected({ ...doc, loadingDetail: true });
    try {
      const response = await fetch(`${apiBaseUrl}/crm/documents/${encodeURIComponent(doc._id)}`, { headers: { Authorization: `Bearer ${token}` } });
      const json = await response.json().catch(() => ({}));
      if (!response.ok || !json.success) throw new Error(json.message || 'Could not load document details.');
      setSelected(json.data);
    } catch (err: any) { setSelected({ ...doc, detailError: err?.message || 'Could not load document details.' }); }
  };

  const statusColor = (value: string) => /verified/i.test(value) ? ['#047857', '#ECFDF5'] : /reject|expired/i.test(value) ? ['#BE123C', '#FFF1F2'] : ['#B45309', '#FFFBEB'];
  return <main style={{ padding: '24px clamp(16px, 2vw, 34px)', color: '#17213A' }}>
    <section style={{ padding: '24px 26px', borderRadius: 20, color: '#fff', background: 'radial-gradient(circle at 85% 15%,rgba(45,212,191,.45),transparent 30%),linear-gradient(115deg,#102F46,#0F766E 65%,#0D9488)', boxShadow: '0 16px 35px #0F766E24' }}>
      <div style={{ fontSize: 11, fontWeight: 900, letterSpacing: '.13em', color: '#A7F3D0' }}>SECURE CUSTOMER FILES · COMPANY SCOPE</div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 16, flexWrap: 'wrap', marginTop: 8 }}>
        <div><h1 style={{ margin: 0, fontSize: 27, fontWeight: 900 }}>{title}</h1><p style={{ margin: '7px 0 0', color: '#D1FAE5' }}>Customer-linked files, verification status and uploader details in one view.</p></div>
        <button onClick={() => void load()} disabled={busy} style={{ display: 'flex', alignItems: 'center', gap: 8, border: '1px solid #ffffff66', borderRadius: 10, padding: '10px 14px', color: '#fff', background: '#ffffff1c', fontWeight: 800, cursor: 'pointer' }}><RefreshCw size={15} />{busy ? 'Syncing…' : 'Refresh'}</button>
      </div>
    </section>
    <section style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(180px,1fr))', gap: 12, margin: '16px 0' }}>
      {[['Total files', documents.length, '#4F46E5'], ['Verified', documents.filter((d) => d.status === 'Verified').length, '#059669'], ['Pending review', documents.filter((d) => ['Pending Verification', 'Uploaded'].includes(d.status)).length, '#D97706'], ['Customers represented', new Set(documents.map((d) => d.customer?._id).filter(Boolean)).size, '#0284C7']].map(([label, value, color]) => <article key={String(label)} style={{ padding: '16px 18px', borderRadius: 15, background: '#fff', border: '1px solid #E1E8F0', borderTop: `3px solid ${String(color)}`, boxShadow: '0 8px 22px #1E293B0A' }}><div style={{ color: '#64748B', fontSize: 11, fontWeight: 900, letterSpacing: '.07em', textTransform: 'uppercase' }}>{label}</div><div style={{ marginTop: 7, color: String(color), fontSize: 26, fontWeight: 900 }}>{value}</div></article>)}
    </section>
    <section style={{ padding: 16, marginBottom: 14, border: '1px solid #E2E8F0', borderRadius: 16, background: '#FFFFFF', display: 'grid', gridTemplateColumns: 'minmax(220px,1fr) minmax(170px,240px) minmax(170px,220px)', gap: 10 }}>
      <label style={{ display: 'flex', alignItems: 'center', gap: 9, padding: '0 12px', minHeight: 44, border: '1px solid #D8E0EC', borderRadius: 10, color: '#64748B' }}><Search size={17} /><input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search document, customer, ID…" style={{ width: '100%', border: 0, outline: 0, font: 'inherit' }} /></label>
      <select aria-label="Filter by category" value={category} onChange={(e) => setCategory(e.target.value)} style={{ padding: '0 12px', minHeight: 44, border: '1px solid #D8E0EC', borderRadius: 10, background: '#fff', color: '#26334D', fontWeight: 700 }}><option value="all">All categories</option>{categories.map((value) => <option key={value}>{value}</option>)}</select>
      <select aria-label="Filter by verification status" value={status} onChange={(e) => setStatus(e.target.value)} style={{ padding: '0 12px', minHeight: 44, border: '1px solid #D8E0EC', borderRadius: 10, background: '#fff', color: '#26334D', fontWeight: 700 }}><option value="all">All statuses</option>{['Pending Verification', 'Verified', 'Rejected', 'Expired', 'Archived', 'Uploaded'].map((value) => <option key={value}>{value}</option>)}</select>
    </section>
    {error && <div role="alert" style={{ margin: '10px 0', padding: 12, borderRadius: 10, color: '#9F1239', background: '#FFF1F2', border: '1px solid #FECDD3' }}>{error}</div>}
    <section style={{ overflow: 'hidden', border: '1px solid #DCE5EF', borderRadius: 16, background: '#fff', boxShadow: '0 12px 28px #1E293B0B' }}>
      <div style={{ padding: '15px 18px', borderBottom: '1px solid #E7EDF4', display: 'flex', justifyContent: 'space-between', gap: 10, color: '#52627A', fontSize: 13 }}><strong style={{ color: '#17213A' }}>Document register</strong><span>{filtered.length} of {documents.length} files</span></div>
      <div style={{ overflowX: 'auto' }}><table style={{ width: '100%', borderCollapse: 'collapse', minWidth: 900 }}><thead><tr style={{ textAlign: 'left', background: '#F3F6FA', color: '#53637C', fontSize: 10, letterSpacing: '.06em' }}>{['DOCUMENT', 'CUSTOMER / ID', 'CATEGORY', 'UPLOADED BY', 'DATE', 'STATUS', ''].map((heading) => <th key={heading} style={{ padding: '12px 14px' }}>{heading}</th>)}</tr></thead><tbody>{filtered.map((doc) => { const [color, bg] = statusColor(doc.status || 'Pending'); return <tr key={doc._id} onClick={() => void openDetails(doc)} tabIndex={0} onKeyDown={(e) => { if (e.key === 'Enter') void openDetails(doc); }} style={{ cursor: 'pointer', borderTop: '1px solid #EDF1F6' }}>
        <td style={{ padding: '13px 14px' }}><strong style={{ display: 'block', color: '#1E1B4B' }}>{doc.title}</strong><span style={{ color: '#687990', fontSize: 11 }}>{doc.documentId} · {doc.fileName || 'File name unavailable'}</span></td>
        <td style={{ padding: '13px 14px' }}><strong style={{ display: 'block' }}>{customerLabel(doc.customer)}</strong><span style={{ color: '#687990', fontSize: 11 }}>{doc.customer?.customerId || 'Customer ID unavailable'}</span></td>
        <td style={{ padding: '13px 14px', color: '#52627A' }}>{doc.category || 'Other Documents'}</td>
        <td style={{ padding: '13px 14px' }}>{doc.uploadedBy?.name || doc.uploadedByName || '—'}<div style={{ color: '#687990', fontSize: 11 }}>{doc.uploadedBy?.role || 'Customer'}</div></td>
        <td style={{ padding: '13px 14px', whiteSpace: 'nowrap', color: '#52627A' }}>{dateLabel(doc.createdAt)}</td>
        <td style={{ padding: '13px 14px' }}><span style={{ padding: '5px 9px', borderRadius: 99, color, background: bg, fontSize: 11, fontWeight: 800 }}>{doc.status || 'Pending Verification'}</span></td>
        <td style={{ padding: '13px 14px', color: '#4F46E5', fontSize: 12, fontWeight: 800, whiteSpace: 'nowrap' }}><ShieldCheck size={15} style={{ verticalAlign: 'middle' }} /> Details</td>
      </tr>; })}</tbody></table></div>
      {!busy && filtered.length === 0 && <div style={{ padding: '42px 18px', textAlign: 'center' }}><FileText size={30} color="#94A3B8" /><h3 style={{ margin: '9px 0 4px', color: '#26334D' }}>{error ? 'Repository could not be loaded' : 'No customer documents found'}</h3><p style={{ margin: 0, color: '#718096', fontSize: 13 }}>{error ? 'Check the API connection and try refreshing.' : 'Files appear here after customers or authorized staff upload them.'}</p></div>}
    </section>
    {selected && <div role="presentation" onClick={() => setSelected(null)} style={{ position: 'fixed', inset: 0, zIndex: 1000, background: '#11182788', display: 'grid', placeItems: 'center', padding: 18 }}><article role="dialog" aria-modal="true" aria-label="Document details" onClick={(e) => e.stopPropagation()} style={{ width: 'min(720px,100%)', maxHeight: '90vh', overflow: 'auto', borderRadius: 18, background: '#fff', boxShadow: '0 24px 70px #11182755' }}>
      <header style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', padding: 20, color: '#fff', background: 'linear-gradient(115deg,#102F46,#0F766E)' }}><div><div style={{ fontSize: 11, color: '#A7F3D0', fontWeight: 900 }}>{selected.documentId}</div><h2 style={{ margin: '5px 0 0', fontSize: 21 }}>{selected.title}</h2></div><button onClick={() => setSelected(null)} aria-label="Close details" style={{ border: 0, background: 'transparent', color: '#fff', cursor: 'pointer' }}><X /></button></header>
      <div style={{ padding: 20 }}>
        {selected.loadingDetail && <p>Loading secure file details…</p>}{selected.detailError && <p role="alert" style={{ color: '#BE123C' }}>{selected.detailError}</p>}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(190px,1fr))', gap: 10 }}>{[['Customer', customerLabel(selected.customer)], ['Customer ID', selected.customer?.customerId || '—'], ['Category', selected.category], ['Status', selected.status], ['File', selected.fileName], ['File type / size', `${selected.fileType || '—'} · ${selected.fileSize || '—'}`], ['Version', selected.version || 'v1.0'], ['Uploaded', dateLabel(selected.createdAt)], ['Uploaded by', selected.uploadedBy?.name || selected.uploadedByName || '—'], ['Assigned sales employee', selected.customer?.assignedEmployee?.name || '—'], ['Project', selected.projectName || selected.projectCode || '—'], ['Expiry date', dateLabel(selected.expiryDate)]].map(([label, value]) => <div key={String(label)} style={{ padding: 12, borderRadius: 11, background: '#F5F8FB' }}><div style={{ color: '#6B7B91', fontSize: 10, fontWeight: 900, textTransform: 'uppercase' }}>{label}</div><div style={{ marginTop: 5, color: '#24334B', fontSize: 13, fontWeight: 700, overflowWrap: 'anywhere' }}>{value || '—'}</div></div>)}</div>
        {selected.description && <div style={{ padding: 13, marginTop: 12, borderRadius: 11, background: '#F5F8FB' }}><strong>Description</strong><p style={{ marginBottom: 0, color: '#52627A' }}>{selected.description}</p></div>}
        {selected.reviewRemarks && <div style={{ padding: 13, marginTop: 12, borderRadius: 11, background: '#ECFDF5', color: '#166534' }}><strong>Review notes</strong><p style={{ marginBottom: 0 }}>{selected.reviewRemarks}</p></div>}
        {selected.rejectionReason && <div style={{ padding: 13, marginTop: 12, borderRadius: 11, background: '#FFF1F2', color: '#9F1239' }}><strong>Rejection reason</strong><p style={{ marginBottom: 0 }}>{selected.rejectionReason}</p></div>}
        {selected.fileUrl && <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 16 }}><a href={selected.fileUrl} target="_blank" rel="noreferrer" download={selected.fileName || true} style={{ display: 'inline-flex', alignItems: 'center', gap: 8, padding: '10px 14px', borderRadius: 10, color: '#fff', background: '#0F766E', textDecoration: 'none', fontWeight: 800 }}><Download size={16} /> Open / download file</a></div>}
      </div>
    </article></div>}
  </main>;
}
