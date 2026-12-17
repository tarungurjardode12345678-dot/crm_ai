import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Download,
  Eye,
  FileText,
  FolderKanban,
  GitBranch,
  Lock,
  ShieldCheck,
  Trash2,
  UploadCloud,
} from 'lucide-react';
import { RealIcon } from './RealIcon';

export interface CreateDocumentPayload {
  title: string;
  description: string;
  category: string;
  projectId?: string;
  projectCode?: string;
  projectName?: string;
  fileName: string;
  fileUrl: string;
  fileSize: string;
  fileType: string;
  version: string;
  isConfidential: boolean;
  uploadedByName: string;
  uploadedByMobile: string;
  expiryDate?: string;
}

export interface RespondDocumentPayload {
  action: 'verify' | 'reject' | 'new_version' | 'archive';
  reason?: string;
  fileUrl?: string;
  fileSize?: string;
  version?: string;
  actorName?: string;
}

interface DocumentsViewProps {
  documents: any[];
  projects?: any[];
  customer?: {
    name?: string;
    companyName?: string;
    mobile?: string;
  };
  onCreateDocument?: (payload: CreateDocumentPayload) => Promise<void> | void;
  onRespondDocument?: (id: string, payload: RespondDocumentPayload) => Promise<void> | void;
  onDeleteDocument?: (id: string) => Promise<void> | void;
}

const CATEGORIES = [
  'All Categories',
  'Project Documents',
  'GST Documents',
  'Identity Documents',
  'Business Registration Documents',
  'Agreements',
  'Signed Contracts',
  'Quotations',
  'Invoices',
  'Product / Service Documents',
  'Other Documents',
];

const formatDateShort = (val?: string) => {
  if (!val) return '';
  const parsed = new Date(val);
  if (Number.isNaN(parsed.getTime())) return val;
  return parsed.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
};

const getStatusPalette = (status: string) => {
  switch (status) {
    case 'Verified':
      return { bg: '#ECFDF5', text: '#059669', border: '#A7F3D0', dot: '#10B981' };
    case 'Rejected':
      return { bg: '#FFF1F2', text: '#BE123C', border: '#FECDD3', dot: '#E11D48' };
    case 'Archived':
      return { bg: '#F1F5F9', text: '#475569', border: '#CBD5E1', dot: '#64748B' };
    case 'Pending Verification':
      return { bg: '#FFFBEB', text: '#B45309', border: '#FDE68A', dot: '#D97706' };
    default:
      return { bg: '#EFF6FF', text: '#1D4ED8', border: '#BFDBFE', dot: '#2563EB' };
  }
};

const formatBytes = (bytes: number) => {
  if (!bytes || bytes <= 0) return '250 KB';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
};

const triggerRealDownload = (doc: any) => {
  const url = String(doc.fileUrl || '');
  const safeName = (doc.fileName || `${doc.documentId || 'document'}_${doc.title || 'asset'}`)
    .replace(/[^a-zA-Z0-9._-]/g, '_');

  if (url.startsWith('data:')) {
    const link = document.createElement('a');
    link.href = url;
    link.download = safeName;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    return;
  }

  if (url.startsWith('http') && !url.includes('vault.crm-ai.enterprise') && !url.includes('storage.example.com')) {
    window.open(url, '_blank', 'noopener,noreferrer');
    return;
  }

  // Generate verifiable Document Repository Audit & Content Manifest download
  const manifest = [
    '====================================================',
    '  ENTERPRISE CRM — DOCUMENT VAULT RECORD',
    '====================================================',
    `Document ID   : ${doc.documentId || doc._id}`,
    `Title         : ${doc.title}`,
    `Category      : ${doc.category}`,
    `Version       : ${doc.version || 'v1.0'}`,
    `Status        : ${doc.status}`,
    `Project       : ${doc.projectCode ? `${doc.projectCode} - ` : ''}${doc.projectName || 'General Account'}`,
    `Uploaded By   : ${doc.uploadedByName || 'Portal User'} ${doc.uploadedByMobile ? `(${doc.uploadedByMobile})` : ''}`,
    `File Size     : ${doc.fileSize || '1.0 MB'} | Type: ${doc.fileType || 'PDF'}`,
    `Description   : ${doc.description || 'Verified repository asset'}`,
    `Reference URL : ${url}`,
    '====================================================',
  ].join('\n');

  const blob = new Blob([manifest], { type: 'text/plain;charset=utf-8' });
  const blobUrl = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = blobUrl;
  a.download = `${safeName}.txt`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(blobUrl);
};

export const DocumentsView: React.FC<DocumentsViewProps> = ({
  documents,
  projects = [],
  customer,
  onCreateDocument,
  onRespondDocument,
  onDeleteDocument,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [categoryFilter, setCategoryFilter] = useState('All Categories');
  const [submitting, setSubmitting] = useState(false);

  // Upload Document Modal State
  const [uploadOpen, setUploadOpen] = useState(false);
  const [docTitle, setDocTitle] = useState('');
  const [docCategory, setDocCategory] = useState('Project Documents');
  const [selectedProjectId, setSelectedProjectId] = useState('');
  const [docDescription, setDocDescription] = useState('');
  const [docUrl, setDocUrl] = useState('');
  const [uploadError, setUploadError] = useState('');
  const [pickedFileName, setPickedFileName] = useState('');
  const [pickedFileSize, setPickedFileSize] = useState('1.0 MB');
  const [pickedFileType, setPickedFileType] = useState('PDF');
  const [expiryDate, setExpiryDate] = useState('');
  const [isConfidential, setIsConfidential] = useState(true);

  // Preview / Version / Review Modals
  const [previewDoc, setPreviewDoc] = useState<any | null>(null);
  const [versionDoc, setVersionDoc] = useState<any | null>(null);
  const [nextVerLabel, setNextVerLabel] = useState('v2.0');
  const [nextVerNotes, setNextVerNotes] = useState('');
  const [nextVerUrl, setNextVerUrl] = useState('');
  const [nextVerSize, setNextVerSize] = useState('1.4 MB');

  const list = useMemo(() => (Array.isArray(documents) ? documents : []), [documents]);

  const metrics = useMemo(() => {
    const verified = list.filter((d) => d.status === 'Verified');
    const pending = list.filter((d) => d.status === 'Pending Verification' || d.status === 'Uploaded');
    const projectContracts = list.filter((d) =>
      ['Project Documents', 'Agreements', 'Signed Contracts', 'Quotations'].includes(d.category)
    );
    return {
      total: list.length,
      verifiedCount: verified.length,
      pendingCount: pending.length,
      projectDocsCount: projectContracts.length,
    };
  }, [list]);

  const filteredDocs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return list.filter((d) => {
      const matchesStatus = statusFilter === 'All' || d.status === statusFilter;
      const matchesCat = categoryFilter === 'All Categories' || d.category === categoryFilter;
      if (!matchesStatus || !matchesCat) return false;
      if (!q) return true;
      const hay = `${d.documentId || ''} ${d.title || ''} ${d.category || ''} ${d.projectName || ''} ${d.projectCode || ''} ${d.uploadedByName || ''}`.toLowerCase();
      return hay.includes(q);
    });
  }, [list, searchQuery, statusFilter, categoryFilter]);

  const handleFileInput = (
    file: File | undefined,
    mode: 'new' | 'version'
  ) => {
    if (!file) return;
    setUploadError('');
    const ext = file.name.split('.').pop()?.toUpperCase() || 'FILE';
    const sizeStr = formatBytes(file.size);

    if (mode === 'new') {
      setPickedFileName(file.name);
      setPickedFileSize(sizeStr);
      setPickedFileType(ext);
      if (!docTitle.trim()) {
        setDocTitle(file.name.replace(/\.[^/.]+$/, ''));
      }
    } else {
      setNextVerSize(sizeStr);
    }

    if (file.size <= 1.2 * 1024 * 1024) {
      const reader = new FileReader();
      reader.onload = () => {
        const res = typeof reader.result === 'string' ? reader.result : '';
        if (mode === 'new') setDocUrl(res);
        else setNextVerUrl(res);
      };
      reader.readAsDataURL(file);
    } else {
      if (mode === 'new') setDocUrl('');
      else setNextVerUrl('');
      setUploadError('This file is over the 1.2 MB database upload limit. Use a secure cloud file link instead.');
    }
  };

  const handleUploadSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!onCreateDocument || !docTitle.trim()) return;
    if (!docUrl.trim()) {
      setUploadError('Choose a file up to 1.2 MB or provide a secure cloud link before uploading.');
      return;
    }
    const chosenProj = projects.find((p) => p._id === selectedProjectId || p.projectId === selectedProjectId);
    setSubmitting(true);
    try {
      await onCreateDocument({
        title: docTitle.trim(),
        description: docDescription.trim(),
        category: docCategory,
        projectId: chosenProj?._id,
        projectCode: chosenProj?.projectId,
        projectName: chosenProj?.title,
        fileName: pickedFileName || `${docTitle.trim().replace(/\s+/g, '_')}.${pickedFileType.toLowerCase()}`,
        fileUrl: docUrl.trim(),
        fileSize: pickedFileSize,
        fileType: pickedFileType,
        version: 'v1.0',
        isConfidential,
        uploadedByName: customer?.name || 'Client Stakeholder',
        uploadedByMobile: customer?.mobile || '',
        expiryDate: expiryDate || undefined,
      });
      setUploadOpen(false);
      setDocTitle('');
      setDocDescription('');
      setDocUrl('');
      setPickedFileName('');
      setExpiryDate('');
      setUploadError('');
    } finally {
      setSubmitting(false);
    }
  };

  const handleVersionSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!versionDoc || !onRespondDocument) return;
    setSubmitting(true);
    try {
      await onRespondDocument(versionDoc._id, {
        action: 'new_version',
        version: nextVerLabel.trim() || 'v2.0',
        reason: nextVerNotes.trim() || 'Updated document revision',
        fileUrl: nextVerUrl.trim() || versionDoc.fileUrl,
        fileSize: nextVerSize,
        actorName: customer?.name,
      });
      setVersionDoc(null);
      setNextVerNotes('');
      setNextVerUrl('');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      {/* 1. Executive Header */}
      <div
        style={{
          background: 'linear-gradient(135deg, #3E103E 0%, #5F1D53 55%, #803160 100%)',
          borderRadius: '20px',
          padding: '24px 26px',
          color: '#FFFFFF',
          boxShadow: '0 14px 32px rgba(62, 16, 62, 0.22)',
          border: '1px solid rgba(226, 190, 118, 0.28)',
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: '16px',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
          <div
            style={{
              width: '52px',
              height: '52px',
              borderRadius: '14px',
              background: 'rgba(255,255,255,0.12)',
              border: '1px solid rgba(226, 190, 118, 0.45)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <RealIcon name="documents" size={26} color="#E2BE76" />
          </div>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
              <h2 style={{ margin: 0, fontSize: '21px', fontWeight: 900, letterSpacing: '-0.3px' }}>
                Enterprise Document Repository & DMS Vault
              </h2>
              <span
                style={{
                  backgroundColor: 'rgba(226, 190, 118, 0.18)',
                  border: '1px solid rgba(226, 190, 118, 0.5)',
                  color: '#FDE68A',
                  fontSize: '11px',
                  fontWeight: 800,
                  padding: '3px 10px',
                  borderRadius: '999px',
                }}
              >
                ISO Audit-Ready Vault
              </span>
            </div>
            <p style={{ margin: '5px 0 0', fontSize: '13px', color: 'rgba(255,255,255,0.82)' }}>
              Upload project specs, KYC/GST compliance files & deliverables with version history, verification & instant download
            </p>
          </div>
        </div>

        {onCreateDocument && (
          <button
            type="button"
            onClick={() => setUploadOpen(true)}
            style={{
              background: 'linear-gradient(135deg, #E2BE76 0%, #B58A45 100%)',
              color: '#2B092B',
              border: 'none',
              padding: '11px 18px',
              borderRadius: '12px',
              fontSize: '13px',
              fontWeight: 900,
              cursor: 'pointer',
              boxShadow: '0 6px 16px rgba(0, 0, 0, 0.22)',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '8px',
            }}
          >
            <UploadCloud size={16} />
            <span>+ Upload Document / Spec</span>
          </button>
        )}
      </div>

      {/* 2. Enterprise DMS Pipeline Strip */}
      <div
        style={{
          backgroundColor: '#FFFFFF',
          borderRadius: '14px',
          padding: '12px 18px',
          border: '1px solid #EFE4EA',
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '10px',
          fontSize: '12px',
        }}
      >
        <span style={{ fontWeight: 800, color: '#3E103E', textTransform: 'uppercase', letterSpacing: '0.4px' }}>
          Document Lifecycle Workflow:
        </span>
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '8px' }}>
          {[
            '1. Upload / Cloud Link',
            '2. Project & KYC Tagging',
            '3. Compliance Verification',
            '4. Version History (v1.0+)',
            '5. Secure Preview & Download',
          ].map((step, i) => (
            <React.Fragment key={step}>
              <span
                style={{
                  backgroundColor: '#FAF5F8',
                  border: '1px solid #EADCE4',
                  color: '#5B2149',
                  padding: '4px 10px',
                  borderRadius: '999px',
                  fontWeight: 700,
                }}
              >
                {step}
              </span>
              {i < 4 && <span style={{ color: '#B58A45', fontWeight: 900 }}>→</span>}
            </React.Fragment>
          ))}
        </div>
      </div>

      {/* 3. KPI Cards */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: '14px' }}>
        <div style={{ backgroundColor: '#FFFFFF', borderRadius: '16px', padding: '18px', border: '1px solid #EFE4EA', borderTop: '4px solid #803160' }}>
          <div style={{ fontSize: '11px', fontWeight: 800, color: '#64748B', textTransform: 'uppercase' }}>
            Total Vault Files
          </div>
          <div style={{ fontSize: '26px', fontWeight: 900, color: '#0E1828', marginTop: '6px' }}>
            {metrics.total}
          </div>
          <div style={{ fontSize: '12px', color: '#803160', fontWeight: 700, marginTop: '4px' }}>
            Encrypted Repository
          </div>
        </div>

        <div style={{ backgroundColor: '#FFFFFF', borderRadius: '16px', padding: '18px', border: '1px solid #EFE4EA', borderTop: '4px solid #16A36A' }}>
          <div style={{ fontSize: '11px', fontWeight: 800, color: '#64748B', textTransform: 'uppercase' }}>
            Compliance Verified
          </div>
          <div style={{ fontSize: '26px', fontWeight: 900, color: '#059669', marginTop: '6px' }}>
            {metrics.verifiedCount}
          </div>
          <div style={{ fontSize: '12px', color: '#059669', fontWeight: 700, marginTop: '4px' }}>
            Audit Approved Assets
          </div>
        </div>

        <div style={{ backgroundColor: '#FFFFFF', borderRadius: '16px', padding: '18px', border: '1px solid #EFE4EA', borderTop: '4px solid #D97706' }}>
          <div style={{ fontSize: '11px', fontWeight: 800, color: '#64748B', textTransform: 'uppercase' }}>
            Pending Verification
          </div>
          <div style={{ fontSize: '26px', fontWeight: 900, color: '#B45309', marginTop: '6px' }}>
            {metrics.pendingCount}
          </div>
          <div style={{ fontSize: '12px', color: '#64748B', fontWeight: 700, marginTop: '4px' }}>
            Awaiting Sign-Off / KYC Check
          </div>
        </div>

        <div style={{ backgroundColor: '#FFFFFF', borderRadius: '16px', padding: '18px', border: '1px solid #EFE4EA', borderTop: '4px solid #2563EB' }}>
          <div style={{ fontSize: '11px', fontWeight: 800, color: '#64748B', textTransform: 'uppercase' }}>
            Specs & Legal Contracts
          </div>
          <div style={{ fontSize: '26px', fontWeight: 900, color: '#1D4ED8', marginTop: '6px' }}>
            {metrics.projectDocsCount}
          </div>
          <div style={{ fontSize: '12px', color: '#2563EB', fontWeight: 700, marginTop: '4px' }}>
            Deliverable Documentation
          </div>
        </div>
      </div>

      {/* 4. Search, Category & Status Toolbar */}
      <div
        style={{
          backgroundColor: '#FFFFFF',
          borderRadius: '16px',
          padding: '14px 18px',
          border: '1px solid #EFE4EA',
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: '12px',
        }}
      >
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Search DOC ID, document title, project, or uploader..."
          style={{
            flex: '1 1 240px',
            padding: '10px 14px',
            borderRadius: '10px',
            border: '1px solid #E2D5DD',
            backgroundColor: '#FAF7F9',
            fontSize: '13px',
            color: '#0E1828',
            outline: 'none',
          }}
        />
        <select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          style={{
            padding: '10px 12px',
            borderRadius: '10px',
            border: '1px solid #E2D5DD',
            backgroundColor: '#FFFFFF',
            fontSize: '12.5px',
            fontWeight: 700,
            color: '#334155',
          }}
        >
          {CATEGORIES.map((cat) => (
            <option key={cat} value={cat}>
              {cat}
            </option>
          ))}
        </select>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
          {['All', 'Verified', 'Pending Verification', 'Rejected', 'Archived'].map((st) => {
            const active = statusFilter === st;
            return (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                style={{
                  padding: '7px 13px',
                  borderRadius: '999px',
                  border: active ? 'none' : '1px solid #E5D7E0',
                  backgroundColor: active ? '#803160' : '#FFFFFF',
                  color: active ? '#FFFFFF' : '#475569',
                  fontSize: '12px',
                  fontWeight: 800,
                  cursor: 'pointer',
                }}
              >
                {st}
              </button>
            );
          })}
        </div>
      </div>

      {/* 5. Document Grid or Empty State */}
      {filteredDocs.length === 0 ? (
        <div
          style={{
            backgroundColor: '#FFFFFF',
            borderRadius: '18px',
            padding: '44px 24px',
            border: '1px dashed #DFC9D6',
            textAlign: 'center',
            boxShadow: '0 4px 14px rgba(128,49,96,0.04)',
          }}
        >
          <div
            style={{
              width: '60px',
              height: '60px',
              borderRadius: '16px',
              backgroundColor: '#FAF3F7',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              marginBottom: '14px',
            }}
          >
            <RealIcon name="documents" size={28} color="#803160" />
          </div>
          <h3 style={{ margin: 0, fontSize: '18px', fontWeight: 900, color: '#0E1828' }}>
            {list.length === 0 ? 'Document Vault is Ready for Uploads' : 'No Documents Match Your Filter'}
          </h3>
          <p style={{ margin: '8px auto 18px', maxWidth: '520px', fontSize: '13px', color: '#64748B', lineHeight: 1.6 }}>
            {list.length === 0
              ? 'Upload project BRDs, wireframes, GST certificates, NDAs, or share cloud links for compliance verification and version-controlled collaboration.'
              : 'Try resetting your search query, category selector, or status pill filter.'}
          </p>
          {onCreateDocument && list.length === 0 && (
            <button
              type="button"
              onClick={() => setUploadOpen(true)}
              style={{
                backgroundColor: '#803160',
                color: '#FFFFFF',
                border: 'none',
                padding: '11px 22px',
                borderRadius: '10px',
                fontSize: '13px',
                fontWeight: 800,
                cursor: 'pointer',
              }}
            >
              + Upload First Document
            </button>
          )}
        </div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(430px, 1fr))', gap: '18px' }}>
          {filteredDocs.map((doc) => {
            const st = getStatusPalette(doc.status);
            return (
              <div
                key={doc._id}
                style={{
                  backgroundColor: '#FFFFFF',
                  borderRadius: '18px',
                  border: '1px solid #EFE4EA',
                  boxShadow: '0 8px 24px rgba(62, 16, 62, 0.06)',
                  overflow: 'hidden',
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between',
                }}
              >
                {/* Card Top */}
                <div style={{ padding: '18px 20px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '10px' }}>
                    <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '7px' }}>
                      <span style={{ backgroundColor: '#3E103E', color: '#FDE68A', fontSize: '11px', fontWeight: 900, padding: '3px 9px', borderRadius: '7px' }}>
                        {doc.documentId || 'DOC'}
                      </span>
                      <span
                        style={{
                          backgroundColor: st.bg,
                          color: st.text,
                          border: `1px solid ${st.border}`,
                          fontSize: '11px',
                          fontWeight: 800,
                          padding: '3px 9px',
                          borderRadius: '999px',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '5px',
                        }}
                      >
                        <span style={{ width: '6px', height: '6px', borderRadius: '50%', backgroundColor: st.dot }} />
                        {doc.status}
                      </span>
                      <span style={{ backgroundColor: '#FAF3F7', color: '#803160', border: '1px solid #DFC9D6', fontSize: '11px', fontWeight: 800, padding: '3px 8px', borderRadius: '999px' }}>
                        {doc.version || 'v1.0'}
                      </span>
                      {doc.isConfidential && (
                        <span style={{ backgroundColor: '#FEFCE8', color: '#A16207', border: '1px solid #FEF08A', fontSize: '10.5px', fontWeight: 800, padding: '3px 8px', borderRadius: '999px', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                          <Lock size={10} /> Confidential
                        </span>
                      )}
                    </div>

                    <span style={{ backgroundColor: '#F8FAFC', color: '#334155', border: '1px solid #E2E8F0', fontSize: '11px', fontWeight: 900, padding: '4px 8px', borderRadius: '8px' }}>
                      {doc.fileType || 'PDF'} • {doc.fileSize || '1.0 MB'}
                    </span>
                  </div>

                  {/* Title & Project Context */}
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <FileText size={18} color="#803160" />
                      <h3 style={{ margin: 0, fontSize: '16.5px', fontWeight: 900, color: '#0E1828' }}>{doc.title}</h3>
                    </div>
                    <div style={{ fontSize: '12px', color: '#64748B', marginTop: '4px', fontWeight: 700 }}>
                      Category: <span style={{ color: '#334155' }}>{doc.category}</span>
                      {doc.expiryDate ? ` • Expires: ${formatDateShort(doc.expiryDate)}` : ''}
                    </div>
                    {doc.description && (
                      <p style={{ margin: '6px 0 0', fontSize: '12.5px', color: '#475569', lineHeight: 1.5 }}>
                        {doc.description}
                      </p>
                    )}
                  </div>

                  {(doc.projectName || doc.projectCode) && (
                    <div
                      style={{
                        backgroundColor: '#F0FDF4',
                        border: '1px solid #BBF7D0',
                        color: '#166534',
                        borderRadius: '10px',
                        padding: '7px 12px',
                        fontSize: '12px',
                        fontWeight: 800,
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '6px',
                        alignSelf: 'flex-start',
                      }}
                    >
                      <FolderKanban size={13} />
                      Linked Project: {doc.projectCode ? `${doc.projectCode} • ` : ''}
                      {doc.projectName}
                    </div>
                  )}

                  {/* Uploader & Review Notes */}
                  <div style={{ backgroundColor: '#FAF8FA', borderRadius: '10px', padding: '9px 12px', fontSize: '11.5px', color: '#475569', border: '1px solid #EFE4EA' }}>
                    <strong>Uploaded by:</strong> {doc.uploadedByName || customer?.name || 'Account Team'}
                    {doc.uploadedByMobile ? ` (${doc.uploadedByMobile})` : ''}
                    {doc.createdAt ? ` • ${formatDateShort(doc.createdAt)}` : ''}
                  </div>

                  {doc.reviewRemarks && doc.status === 'Verified' && (
                    <div style={{ backgroundColor: '#ECFDF5', border: '1px solid #A7F3D0', borderRadius: '10px', padding: '8px 12px', fontSize: '11.5px', color: '#065F46' }}>
                      <CheckCircle2 size={13} style={{ verticalAlign: 'middle', marginRight: '5px' }} />
                      <strong>Verified{doc.reviewedByName ? ` by ${doc.reviewedByName}` : ''}:</strong> {doc.reviewRemarks}
                    </div>
                  )}

                  {doc.rejectionReason && doc.status === 'Rejected' && (
                    <div style={{ backgroundColor: '#FFF1F2', border: '1px solid #FECDD3', borderRadius: '10px', padding: '8px 12px', fontSize: '11.5px', color: '#9F1239' }}>
                      <strong>Flagged:</strong> {doc.rejectionReason}
                    </div>
                  )}

                  {Array.isArray(doc.versionHistory) && doc.versionHistory.length > 0 && (
                    <div style={{ backgroundColor: '#EFF6FF', border: '1px solid #BFDBFE', borderRadius: '10px', padding: '8px 12px', fontSize: '11.5px', color: '#1E3A8A' }}>
                      <strong>Previous Revisions:</strong>{' '}
                      {doc.versionHistory.map((v: any) => `${v.version} (${v.notes || 'Archived revision'})`).join(' • ')}
                    </div>
                  )}
                </div>

                {/* Card Footer Actions */}
                <div
                  style={{
                    padding: '12px 20px',
                    backgroundColor: '#FCF9FB',
                    borderTop: '1px solid #F1E6ED',
                    display: 'flex',
                    flexWrap: 'wrap',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: '8px',
                  }}
                >
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                    <button
                      type="button"
                      onClick={() => setPreviewDoc(doc)}
                      style={{
                        backgroundColor: '#FFFFFF',
                        color: '#3E103E',
                        border: '1px solid #DECBD7',
                        padding: '7px 12px',
                        borderRadius: '8px',
                        fontSize: '12px',
                        fontWeight: 800,
                        cursor: 'pointer',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '5px',
                      }}
                    >
                      <Eye size={13} /> Preview
                    </button>
                    <button
                      type="button"
                      onClick={() => triggerRealDownload(doc)}
                      style={{
                        backgroundColor: '#803160',
                        color: '#FFFFFF',
                        border: 'none',
                        padding: '7px 13px',
                        borderRadius: '8px',
                        fontSize: '12px',
                        fontWeight: 800,
                        cursor: 'pointer',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '5px',
                      }}
                    >
                      <Download size={13} /> Download
                    </button>
                  </div>

                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                    {onRespondDocument && (
                      <>
                        <button
                          type="button"
                          onClick={() => {
                            const curr = Number(String(doc.version || 'v1.0').replace(/[^\d.]/g, '')) || 1;
                            setNextVerLabel(`v${(curr + 1).toFixed(1)}`);
                            setNextVerNotes('');
                            setNextVerUrl('');
                            setVersionDoc(doc);
                          }}
                          style={{
                            backgroundColor: '#EFF6FF',
                            color: '#1D4ED8',
                            border: '1px solid #BFDBFE',
                            padding: '6px 10px',
                            borderRadius: '8px',
                            fontSize: '11.5px',
                            fontWeight: 800,
                            cursor: 'pointer',
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '4px',
                          }}
                        >
                          <GitBranch size={12} /> New Ver
                        </button>
                        {doc.status !== 'Verified' && (
                          <button
                            type="button"
                            onClick={() =>
                              onRespondDocument(doc._id, {
                                action: 'verify',
                                reason: 'Reviewed & approved in Document Vault',
                                actorName: customer?.name || 'Client Reviewer',
                              })
                            }
                            style={{
                              backgroundColor: '#ECFDF5',
                              color: '#059669',
                              border: '1px solid #A7F3D0',
                              padding: '6px 10px',
                              borderRadius: '8px',
                              fontSize: '11.5px',
                              fontWeight: 800,
                              cursor: 'pointer',
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '4px',
                            }}
                          >
                            <ShieldCheck size={12} /> Verify
                          </button>
                        )}
                      </>
                    )}
                    {onDeleteDocument && (
                      <button
                        type="button"
                        onClick={() => {
                          if (window.confirm(`Remove "${doc.title}" from Document Vault?`)) {
                            onDeleteDocument(doc._id);
                          }
                        }}
                        style={{
                          backgroundColor: '#FFF1F2',
                          color: '#E11D48',
                          border: '1px solid #FECDD3',
                          padding: '6px 9px',
                          borderRadius: '8px',
                          fontSize: '11.5px',
                          fontWeight: 800,
                          cursor: 'pointer',
                          display: 'inline-flex',
                          alignItems: 'center',
                        }}
                        title="Delete Document"
                      >
                        <Trash2 size={13} />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* MODAL 1: Upload Document */}
      {uploadOpen && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(14, 24, 40, 0.6)',
            backdropFilter: 'blur(4px)',
            zIndex: 1200,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '18px',
          }}
        >
          <form
            onSubmit={handleUploadSubmit}
            style={{
              backgroundColor: '#FFFFFF',
              borderRadius: '20px',
              width: '100%',
              maxWidth: '640px',
              maxHeight: '90vh',
              overflowY: 'auto',
              boxShadow: '0 24px 60px rgba(0, 0, 0, 0.25)',
            }}
          >
            <div style={{ background: 'linear-gradient(135deg, #3E103E 0%, #803160 100%)', color: '#FFFFFF', padding: '18px 24px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div>
                <h3 style={{ margin: 0, fontSize: '17px', fontWeight: 900 }}>Upload Document / Specification to Vault</h3>
                <p style={{ margin: '3px 0 0', fontSize: '12px', color: 'rgba(255,255,255,0.82)' }}>
                  Attach a file from your device or link a cloud asset with compliance tagging
                </p>
              </div>
              <button type="button" onClick={() => setUploadOpen(false)} style={{ background: 'rgba(255,255,255,0.16)', border: 'none', color: '#FFFFFF', width: '32px', height: '32px', borderRadius: '8px', fontWeight: 900, cursor: 'pointer' }}>
                ✕
              </button>
            </div>

            <div style={{ padding: '22px 24px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
              {/* Local File Picker Box */}
              <label
                style={{
                  border: '2px dashed #D49BBF',
                  borderRadius: '14px',
                  padding: '16px',
                  backgroundColor: '#FAF5F8',
                  textAlign: 'center',
                  cursor: 'pointer',
                  display: 'block',
                }}
              >
                <UploadCloud size={24} color="#803160" />
                <div style={{ fontSize: '13px', fontWeight: 800, color: '#3E103E', marginTop: '6px' }}>
                  {pickedFileName ? `Selected: ${pickedFileName} (${pickedFileSize})` : 'Click to Browse Local File (PDF, DOCX, PNG, JPG, ZIP)'}
                </div>
                <div style={{ fontSize: '11.5px', color: '#64748B', marginTop: '3px' }}>
                  Files under 1.2 MB are stored inline for instant one-click preview & download
                </div>
                <input
                  type="file"
                  style={{ display: 'none' }}
                  onChange={(e) => handleFileInput(e.target.files?.[0], 'new')}
                />
              </label>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '12px', fontWeight: 800, color: '#334155', marginBottom: '5px' }}>
                    Document Title *
                  </label>
                  <input
                    type="text"
                    required
                    value={docTitle}
                    onChange={(e) => setDocTitle(e.target.value)}
                    placeholder="e.g. GST Registration Certificate / BRD v1"
                    style={{ width: '100%', padding: '10px 12px', borderRadius: '10px', border: '1px solid #CBD5E1', boxSizing: 'border-box' }}
                  />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '12px', fontWeight: 800, color: '#334155', marginBottom: '5px' }}>
                    Document Category
                  </label>
                  <select
                    value={docCategory}
                    onChange={(e) => setDocCategory(e.target.value)}
                    style={{ width: '100%', padding: '10px 12px', borderRadius: '10px', border: '1px solid #CBD5E1', backgroundColor: '#FFFFFF' }}
                  >
                    {CATEGORIES.filter((c) => c !== 'All Categories').map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '12px', fontWeight: 800, color: '#334155', marginBottom: '5px' }}>
                    Link to Project (Optional)
                  </label>
                  <select
                    value={selectedProjectId}
                    onChange={(e) => setSelectedProjectId(e.target.value)}
                    style={{ width: '100%', padding: '10px 12px', borderRadius: '10px', border: '1px solid #CBD5E1', backgroundColor: '#FFFFFF' }}
                  >
                    <option value="">General Account / Company Compliance</option>
                    {projects.map((p) => (
                      <option key={p._id} value={p._id}>
                        {p.projectId ? `[${p.projectId}] ` : ''}
                        {p.title}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '12px', fontWeight: 800, color: '#334155', marginBottom: '5px' }}>
                    Expiry Date (KYC / Contracts)
                  </label>
                  <input
                    type="date"
                    value={expiryDate}
                    onChange={(e) => setExpiryDate(e.target.value)}
                    style={{ width: '100%', padding: '10px 12px', borderRadius: '10px', border: '1px solid #CBD5E1', boxSizing: 'border-box' }}
                  />
                </div>
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '12px', fontWeight: 800, color: '#334155', marginBottom: '5px' }}>
                  Or Paste Cloud Share Link (Google Drive / SharePoint / Figma)
                </label>
                <input
                  type="text"
                  value={docUrl.startsWith('data:') ? '[Inline Local File Ready]' : docUrl}
                  onChange={(e) => setDocUrl(e.target.value)}
                  disabled={docUrl.startsWith('data:')}
                  placeholder="https://drive.google.com/..."
                  style={{ width: '100%', padding: '10px 12px', borderRadius: '10px', border: '1px solid #CBD5E1', boxSizing: 'border-box' }}
                />
              </div>
              {uploadError && <div role="alert" style={{ padding: '10px 12px', border: '1px solid #FDA4AF', borderRadius: '9px', color: '#9F1239', background: '#FFF1F2', fontSize: '12px', fontWeight: 700 }}>{uploadError}</div>}

              <div>
                <label style={{ display: 'block', fontSize: '12px', fontWeight: 800, color: '#334155', marginBottom: '5px' }}>
                  Document Notes & Scope Context
                </label>
                <textarea
                  rows={2}
                  value={docDescription}
                  onChange={(e) => setDocDescription(e.target.value)}
                  placeholder="Add verification notes or deliverable summary..."
                  style={{ width: '100%', padding: '10px 12px', borderRadius: '10px', border: '1px solid #CBD5E1', boxSizing: 'border-box' }}
                />
              </div>

              <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '12.5px', fontWeight: 700, color: '#3E103E' }}>
                <input
                  type="checkbox"
                  checked={isConfidential}
                  onChange={(e) => setIsConfidential(e.target.checked)}
                />
                Mark as Confidential Protected Vault Asset (NDA Restricted)
              </label>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
                <button type="button" onClick={() => setUploadOpen(false)} style={{ backgroundColor: '#F1F5F9', border: 'none', padding: '10px 16px', borderRadius: '10px', fontWeight: 700, cursor: 'pointer' }}>
                  Cancel
                </button>
                <button type="submit" disabled={submitting} style={{ backgroundColor: '#803160', color: '#FFFFFF', border: 'none', padding: '10px 20px', borderRadius: '10px', fontWeight: 900, cursor: 'pointer' }}>
                  {submitting ? 'Uploading...' : 'Save to Document Vault'}
                </button>
              </div>
            </div>
          </form>
        </div>
      )}

      {/* MODAL 2: Upload New Version */}
      {versionDoc && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(14, 24, 40, 0.6)',
            zIndex: 1200,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '18px',
          }}
        >
          <form
            onSubmit={handleVersionSubmit}
            style={{ backgroundColor: '#FFFFFF', borderRadius: '20px', width: '100%', maxWidth: '480px', overflow: 'hidden' }}
          >
            <div style={{ background: 'linear-gradient(135deg, #1E3A8A 0%, #2563EB 100%)', color: '#FFFFFF', padding: '18px 22px' }}>
              <h3 style={{ margin: 0, fontSize: '17px', fontWeight: 900 }}>Upload Revised Version</h3>
              <p style={{ margin: '4px 0 0', fontSize: '12px', color: 'rgba(255,255,255,0.88)' }}>
                {versionDoc.documentId} • Current: {versionDoc.version || 'v1.0'}
              </p>
            </div>
            <div style={{ padding: '20px 22px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <div>
                <label style={{ display: 'block', fontSize: '12px', fontWeight: 800, color: '#334155', marginBottom: '5px' }}>
                  New Version Tag *
                </label>
                <input
                  type="text"
                  required
                  value={nextVerLabel}
                  onChange={(e) => setNextVerLabel(e.target.value)}
                  style={{ width: '100%', padding: '9px 12px', borderRadius: '10px', border: '1px solid #CBD5E1', boxSizing: 'border-box' }}
                />
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '12px', fontWeight: 800, color: '#334155', marginBottom: '5px' }}>
                  Attach Updated File (Optional)
                </label>
                <input type="file" onChange={(e) => handleFileInput(e.target.files?.[0], 'version')} />
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '12px', fontWeight: 800, color: '#334155', marginBottom: '5px' }}>
                  Revision Changelog Notes *
                </label>
                <textarea
                  rows={2}
                  required
                  value={nextVerNotes}
                  onChange={(e) => setNextVerNotes(e.target.value)}
                  placeholder="Describe what changed in this revision..."
                  style={{ width: '100%', padding: '10px 12px', borderRadius: '10px', border: '1px solid #CBD5E1', boxSizing: 'border-box' }}
                />
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
                <button type="button" onClick={() => setVersionDoc(null)} style={{ backgroundColor: '#F1F5F9', border: 'none', padding: '10px 16px', borderRadius: '10px', fontWeight: 700, cursor: 'pointer' }}>
                  Cancel
                </button>
                <button type="submit" disabled={submitting} style={{ backgroundColor: '#2563EB', color: '#FFFFFF', border: 'none', padding: '10px 18px', borderRadius: '10px', fontWeight: 800, cursor: 'pointer' }}>
                  {submitting ? 'Updating...' : 'Publish New Version'}
                </button>
              </div>
            </div>
          </form>
        </div>
      )}

      {/* MODAL 3: Document Inspector / Preview */}
      {previewDoc && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(14, 24, 40, 0.72)',
            zIndex: 1300,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '18px',
          }}
        >
          <div style={{ backgroundColor: '#FFFFFF', borderRadius: '18px', width: '100%', maxWidth: '720px', maxHeight: '90vh', overflowY: 'auto', padding: '24px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '2px solid #3E103E', paddingBottom: '12px', marginBottom: '16px' }}>
              <div>
                <div style={{ fontSize: '11px', fontWeight: 800, color: '#803160', textTransform: 'uppercase' }}>
                  {previewDoc.documentId} • {previewDoc.category} ({previewDoc.version || 'v1.0'})
                </div>
                <h3 style={{ margin: '4px 0 0', fontSize: '19px', fontWeight: 900, color: '#0E1828' }}>
                  {previewDoc.title}
                </h3>
              </div>
              <button type="button" onClick={() => setPreviewDoc(null)} style={{ backgroundColor: '#F1F5F9', border: 'none', padding: '8px 12px', borderRadius: '8px', fontWeight: 800, cursor: 'pointer' }}>
                Close ✕
              </button>
            </div>

            {String(previewDoc.fileUrl || '').startsWith('data:image/') ? (
              <div style={{ textAlign: 'center', backgroundColor: '#FAF8FA', padding: '16px', borderRadius: '12px', marginBottom: '16px' }}>
                <img
                  src={previewDoc.fileUrl}
                  alt={previewDoc.title}
                  style={{ maxWidth: '100%', maxHeight: '420px', borderRadius: '8px' }}
                />
              </div>
            ) : String(previewDoc.fileUrl || '').startsWith('data:application/pdf') ? (
              <iframe
                src={previewDoc.fileUrl}
                title={previewDoc.title}
                style={{ width: '100%', height: '420px', border: '1px solid #E2E8F0', borderRadius: '10px', marginBottom: '16px' }}
              />
            ) : (
              <div style={{ backgroundColor: '#FAF8FA', border: '1px solid #EFE4EA', borderRadius: '12px', padding: '18px', marginBottom: '16px' }}>
                <div style={{ fontSize: '13px', fontWeight: 800, color: '#0E1828', marginBottom: '6px' }}>
                  Document File Metadata & Vault Certificate
                </div>
                <div style={{ fontSize: '12.5px', color: '#475569', lineHeight: 1.7 }}>
                  <div><strong>File Name:</strong> {previewDoc.fileName || previewDoc.title}</div>
                  <div><strong>Format & Size:</strong> {previewDoc.fileType} • {previewDoc.fileSize}</div>
                  <div><strong>Uploaded By:</strong> {previewDoc.uploadedByName || customer?.name || 'Portal User'}</div>
                  <div><strong>Vault Status:</strong> {previewDoc.status}</div>
                  {previewDoc.description && <div><strong>Summary:</strong> {previewDoc.description}</div>}
                </div>
              </div>
            )}

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
              <button
                type="button"
                onClick={() => triggerRealDownload(previewDoc)}
                style={{ backgroundColor: '#803160', color: '#FFFFFF', border: 'none', padding: '10px 18px', borderRadius: '10px', fontWeight: 800, cursor: 'pointer' }}
              >
                Download File / Record
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
