import React, { useMemo, useState } from 'react';
import {
  Building2,
  CheckCheck,
  FileText,
  Image as ImageIcon,
  LayoutGrid,
  Lock,
  Mail,
  Maximize2,
  MessageCircle,
  MessageSquare,
  Minimize2,
  PhoneCall,
  Plus,
  Search,
  Send,
  Sparkles,
  Table2,
  X,
} from 'lucide-react';

interface InboxViewProps {
  conversations: any[];
  leads: any[];
  onCreateConversation: (payload: any) => Promise<void>;
  onSendMessage: (convId: string, payload: any) => Promise<void>;
  onAiAssist: (payload: { conversationId: string; ticketId?: string }) => Promise<any>;
}

const PLATFORMS = [
  'All',
  'WhatsApp Business',
  'Instagram',
  'Facebook Messenger',
  'LinkedIn',
  'Website Inquiry',
  'Email',
  'Manual Communication Log',
];

const QUICK_TEMPLATES = [
  'Namaste! Thank you for reaching out. Could you confirm a convenient 15-min slot for a product walkthrough today?',
  'Hi, sharing the updated commercial proposal & GST breakdown as discussed. Let us know if any line item needs customization.',
  'Checking in regarding your upcoming onboarding timeline — our solutions team can reserve a priority deployment slot this week.',
];

const fmtTime = (iso?: string) => {
  if (!iso) return 'Recently';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return 'Recently';
  return d.toLocaleString('en-IN', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });
};

export const InboxView: React.FC<InboxViewProps> = ({
  conversations,
  leads,
  onCreateConversation,
  onSendMessage,
  onAiAssist,
}) => {
  const [viewMode, setViewMode] = useState<'table' | 'cards'>('table');
  const [platformFilter, setPlatformFilter] = useState('All');
  const [readFilter, setReadFilter] = useState<'all' | 'unread'>('all');
  const [search, setSearch] = useState('');
  const [selectedId, setSelectedId] = useState<string>('');
  const [chatModalOpen, setChatModalOpen] = useState(false);
  const [isChatExpanded, setIsChatExpanded] = useState(false);
  const [replyText, setReplyText] = useState('');
  const [attachment, setAttachment] = useState<{ name: string; mimeType: string; dataUrl: string } | null>(null);
  const [isInternalNote, setIsInternalNote] = useState(false);
  const [sending, setSending] = useState(false);
  const [aiDraftLoading, setAiDraftLoading] = useState(false);
  const [aiDraftApplied, setAiDraftApplied] = useState(false);
  const [aiInsight, setAiInsight] = useState<{ summary?: string; suggestedReply?: string; nextBestAction?: string } | null>(null);
  const [showNewModal, setShowNewModal] = useState(false);
  const [newForm, setNewForm] = useState({
    customerName: '',
    companyName: '',
    phone: '',
    email: '',
    platform: 'WhatsApp Business',
    leadId: '',
    initialMessage: '',
  });

  const kpis = useMemo(() => {
    const total = conversations.length;
    const unread = conversations.filter((c) => !c.isRead).length;
    const social = conversations.filter((c) =>
      ['WhatsApp Business', 'Instagram', 'Facebook Messenger', 'LinkedIn'].includes(c.platform)
    ).length;
    const emailWeb = conversations.filter((c) => ['Email', 'Website Inquiry'].includes(c.platform)).length;
    return { total, unread, social, emailWeb };
  }, [conversations]);

  const filtered = useMemo(() => {
    return conversations.filter((c) => {
      if (platformFilter !== 'All' && c.platform !== platformFilter) return false;
      if (readFilter === 'unread' && c.isRead) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        const hay = `${c.customerName || ''} ${c.companyName || ''} ${c.phone || ''} ${c.email || ''} ${c.lastMessagePreview || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [conversations, platformFilter, readFilter, search]);

  const activeConv = useMemo(
    () => conversations.find((c) => c._id === selectedId) || null,
    [conversations, selectedId]
  );

  const handleOpenThread = async (conv: any) => {
    setSelectedId(conv._id);
    setAiInsight(null);
    setAiDraftApplied(false);
    setChatModalOpen(true);
    if (!conv.isRead && conv._sourceType !== 'SupportTicket') {
      await onSendMessage(conv._id, { action: 'mark_read' });
    }
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setAttachment({ name: file.name, mimeType: file.type, dataUrl: reader.result });
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeConv || (!replyText.trim() && !attachment) || sending) return;
    setSending(true);
    try {
      await onSendMessage(activeConv._id, {
        text: replyText.trim() || `[Attachment: ${attachment?.name}]`,
        isInternalNote,
        ...(activeConv._sourceType === 'SupportTicket' ? { sourceType: 'SupportTicket', ticketId: activeConv.ticketId } : {}),
        ...(aiDraftApplied && !isInternalNote ? { templateUsed: 'AI-assisted draft' } : {}),
        ...(attachment ? { attachment } : {}),
      });
      setReplyText('');
      setAttachment(null);
      setAiDraftApplied(false);
    } finally {
      setSending(false);
    }
  };

  const handleAiAssist = async () => {
    if (!activeConv || aiDraftLoading) return;
    setAiDraftLoading(true);
    try {
      const res = await onAiAssist(activeConv._sourceType === 'SupportTicket'
        ? { conversationId: activeConv._id, ticketId: activeConv.ticketId }
        : { conversationId: activeConv._id });
      setAiInsight(res);
      if (res?.suggestedReply) { setReplyText(res.suggestedReply); setAiDraftApplied(true); }
    } finally {
      setAiDraftLoading(false);
    }
  };

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newForm.customerName.trim() || !newForm.initialMessage.trim()) return;
    await onCreateConversation(newForm);
    setShowNewModal(false);
    setNewForm({
      customerName: '',
      companyName: '',
      phone: '',
      email: '',
      platform: 'WhatsApp Business',
      leadId: '',
      initialMessage: '',
    });
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', width: '100%', minWidth: 0, boxSizing: 'border-box' }}>
      {/* Executive Header & View Switcher */}
      <div
        className="sales-surface sales-card-anim"
        style={{
          padding: '14px 18px',
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: '12px',
          boxSizing: 'border-box',
        }}
      >
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
            <h2 style={{ margin: 0, fontSize: '20px', fontWeight: 900, color: '#0E1828', letterSpacing: '-0.02em' }}>
              Omnichannel Customer Inbox ({filtered.length})
            </h2>
            <span
              className="sales-live-chip"
              style={{
                backgroundColor: '#ECFDF5',
                color: '#047857',
                border: '1px solid #A7F3D0',
                fontSize: '11px',
                fontWeight: 800,
                padding: '3px 10px',
                borderRadius: '999px',
              }}
            >
              Live Database Sync
            </span>
          </div>
          <p style={{ margin: '4px 0 0', fontSize: '12.5px', color: '#64748B', fontWeight: 500 }}>
            WhatsApp, Instagram, LinkedIn, Email & Website inquiries synced in real time with AI Draft & Summary
          </p>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
          <div
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '4px',
              backgroundColor: '#F5EEF2',
              padding: '4px',
              borderRadius: '12px',
              border: '1px solid #E7D6E0',
            }}
          >
            <button
              type="button"
              onClick={() => setViewMode('table')}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                padding: '7px 14px',
                borderRadius: '9px',
                border: 'none',
                backgroundColor: viewMode === 'table' ? '#FFFFFF' : 'transparent',
                color: viewMode === 'table' ? '#3E103E' : '#64748B',
                fontSize: '12px',
                fontWeight: 800,
                cursor: 'pointer',
                boxShadow: viewMode === 'table' ? '0 2px 8px rgba(62, 16, 62, 0.12)' : 'none',
              }}
            >
              <Table2 size={14} />
              Table Analysis
            </button>
            <button
              type="button"
              onClick={() => setViewMode('cards')}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                padding: '7px 14px',
                borderRadius: '9px',
                border: 'none',
                backgroundColor: viewMode === 'cards' ? '#FFFFFF' : 'transparent',
                color: viewMode === 'cards' ? '#3E103E' : '#64748B',
                fontSize: '12px',
                fontWeight: 800,
                cursor: 'pointer',
                boxShadow: viewMode === 'cards' ? '0 2px 8px rgba(62, 16, 62, 0.12)' : 'none',
              }}
            >
              <LayoutGrid size={14} />
              Cards View
            </button>
          </div>

          <button type="button" onClick={() => setShowNewModal(true)} className="sales-btn-primary">
            <Plus size={15} /> Start Thread
          </button>
        </div>
      </div>

      {/* 4 Colorful Analytical KPI Cards */}
      <div className="sales-hero-4 sales-stagger">
        <div
          className="sales-kpi-card sales-sheen-card"
          style={{
            background: 'linear-gradient(135deg, #FDF6FA 0%, #FFFFFF 100%)',
            border: '1px solid #EAD5E2',
            borderLeft: '4px solid #803160',
            borderRadius: '16px',
            padding: '15px 17px',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div>
              <div style={{ fontSize: '10.5px', fontWeight: 800, color: '#803160', letterSpacing: '0.05em', textTransform: 'uppercase' }}>
                TOTAL THREADS
              </div>
              <div style={{ fontSize: '23px', fontWeight: 900, color: '#0E1828', marginTop: '4px' }}>
                {kpis.total}
              </div>
              <div style={{ fontSize: '11.5px', color: '#64748B', fontWeight: 600, marginTop: '2px' }}>
                All synced conversations
              </div>
            </div>
            <div style={{ width: '40px', height: '40px', borderRadius: '12px', backgroundColor: '#F6E8F0', color: '#803160', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <MessageSquare size={19} />
            </div>
          </div>
        </div>

        <div
          className="sales-kpi-card sales-sheen-card"
          style={{
            background: 'linear-gradient(135deg, #FFF1F2 0%, #FFFFFF 100%)',
            border: '1px solid #FECDD3',
            borderLeft: '4px solid #E11D48',
            borderRadius: '16px',
            padding: '15px 17px',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div>
              <div style={{ fontSize: '10.5px', fontWeight: 800, color: '#BE123C', letterSpacing: '0.05em', textTransform: 'uppercase' }}>
                UNREAD INQUIRIES
              </div>
              <div style={{ fontSize: '23px', fontWeight: 900, color: '#BE123C', marginTop: '4px' }}>
                {kpis.unread}
              </div>
              <div style={{ fontSize: '11.5px', color: '#64748B', fontWeight: 600, marginTop: '2px' }}>
                Requires immediate reply
              </div>
            </div>
            <div style={{ width: '40px', height: '40px', borderRadius: '12px', backgroundColor: '#FFE4E6', color: '#BE123C', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <Sparkles size={19} />
            </div>
          </div>
        </div>

        <div
          className="sales-kpi-card sales-sheen-card"
          style={{
            background: 'linear-gradient(135deg, #ECFDF5 0%, #FFFFFF 100%)',
            border: '1px solid #BBF7D0',
            borderLeft: '4px solid #059669',
            borderRadius: '16px',
            padding: '15px 17px',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div>
              <div style={{ fontSize: '10.5px', fontWeight: 800, color: '#047857', letterSpacing: '0.05em', textTransform: 'uppercase' }}>
                WHATSAPP & SOCIAL
              </div>
              <div style={{ fontSize: '23px', fontWeight: 900, color: '#059669', marginTop: '4px' }}>
                {kpis.social}
              </div>
              <div style={{ fontSize: '11.5px', color: '#64748B', fontWeight: 600, marginTop: '2px' }}>
                WhatsApp, IG, FB & LinkedIn
              </div>
            </div>
            <div style={{ width: '40px', height: '40px', borderRadius: '12px', backgroundColor: '#D1FAE5', color: '#047857', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <MessageCircle size={19} />
            </div>
          </div>
        </div>

        <div
          className="sales-kpi-card sales-sheen-card"
          style={{
            background: 'linear-gradient(135deg, #EFF6FF 0%, #FFFFFF 100%)',
            border: '1px solid #CFE2FF',
            borderLeft: '4px solid #2563EB',
            borderRadius: '16px',
            padding: '15px 17px',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div>
              <div style={{ fontSize: '10.5px', fontWeight: 800, color: '#1D4ED8', letterSpacing: '0.05em', textTransform: 'uppercase' }}>
                EMAIL & WEB LEADS
              </div>
              <div style={{ fontSize: '23px', fontWeight: 900, color: '#0E1828', marginTop: '4px' }}>
                {kpis.emailWeb}
              </div>
              <div style={{ fontSize: '11.5px', color: '#64748B', fontWeight: 600, marginTop: '2px' }}>
                Direct email & portal threads
              </div>
            </div>
            <div style={{ width: '40px', height: '40px', borderRadius: '12px', backgroundColor: '#DBEAFE', color: '#1D4ED8', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <Mail size={19} />
            </div>
          </div>
        </div>
      </div>

      {/* Search, Read Status & Platform Filter Bar */}
      <div className="sales-surface sales-card-anim" style={{ padding: '12px 16px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px', alignItems: 'center', justifyContent: 'space-between' }}>
          <div
            style={{
              flex: '1 1 260px',
              display: 'flex',
              alignItems: 'center',
              gap: '9px',
              backgroundColor: '#FAF7FA',
              border: '1.5px solid #E6D8E1',
              borderRadius: '12px',
              padding: '9px 13px',
            }}
          >
            <Search size={15} color="#803160" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search customer, company, phone, email, or message preview..."
              style={{ border: 'none', background: 'transparent', outline: 'none', width: '100%', fontSize: '12.5px', fontWeight: 600, color: '#0E1828' }}
            />
          </div>

          <div style={{ display: 'inline-flex', backgroundColor: '#F5EEF2', padding: '4px', borderRadius: '10px', border: '1px solid #E7D6E0' }}>
            <button
              type="button"
              onClick={() => setReadFilter('all')}
              style={{
                padding: '6px 12px',
                borderRadius: '8px',
                border: 'none',
                backgroundColor: readFilter === 'all' ? '#3E103E' : 'transparent',
                color: readFilter === 'all' ? '#FFFFFF' : '#475569',
                fontSize: '11.5px',
                fontWeight: 800,
                cursor: 'pointer',
              }}
            >
              All ({kpis.total})
            </button>
            <button
              type="button"
              onClick={() => setReadFilter('unread')}
              style={{
                padding: '6px 12px',
                borderRadius: '8px',
                border: 'none',
                backgroundColor: readFilter === 'unread' ? '#BE123C' : 'transparent',
                color: readFilter === 'unread' ? '#FFFFFF' : '#475569',
                fontSize: '11.5px',
                fontWeight: 800,
                cursor: 'pointer',
              }}
            >
              Unread ({kpis.unread})
            </button>
          </div>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '7px' }}>
          {PLATFORMS.map((p) => {
            const active = platformFilter === p;
            return (
              <button
                key={p}
                type="button"
                onClick={() => setPlatformFilter(p)}
                style={{
                  padding: '6px 12px',
                  borderRadius: '999px',
                  border: active ? '1px solid #3E103E' : '1px solid #E5D7E0',
                  backgroundColor: active ? '#3E103E' : '#FFFFFF',
                  color: active ? '#FFFFFF' : '#475569',
                  fontSize: '11.5px',
                  fontWeight: 800,
                  cursor: 'pointer',
                }}
              >
                {p}
              </button>
            );
          })}
        </div>
      </div>

      {/* Empty State */}
      {filtered.length === 0 ? (
        <div className="sales-surface sales-card-anim" style={{ padding: '42px 24px', textAlign: 'center', border: '1.5px dashed #DFC9D6', color: '#64748B' }}>
          <div style={{ fontSize: '15px', fontWeight: 900, color: '#0E1828' }}>No matching conversations</div>
          <p style={{ margin: '4px 0 0', fontSize: '12.5px' }}>
            Adjust your platform/unread filter or click <strong>+ Start Thread</strong> to initiate a conversation.
          </p>
        </div>
      ) : viewMode === 'table' ? (
        /* DEFAULT EXECUTIVE TABLE VIEW */
        <div className="sales-table-wrap sales-card-anim">
          <table className="sales-table">
            <thead>
              <tr>
                <th>Customer & Organization</th>
                <th>Channel</th>
                <th>Latest Message Preview</th>
                <th>Status</th>
                <th>Last Activity</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((c) => (
                <tr key={c._id}>
                  <td>
                    <div style={{ fontSize: '14px', fontWeight: 900, color: '#0E1828' }}>{c.customerName}</div>
                    <div style={{ fontSize: '11.5px', color: '#803160', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '4px', marginTop: '2px' }}>
                      <Building2 size={12} /> {c.companyName || c.phone || 'Direct Prospect'}
                    </div>
                  </td>
                  <td>
                    <span style={{ backgroundColor: '#FAF3F8', color: '#803160', border: '1px solid #E8CEE0', fontSize: '11px', fontWeight: 800, padding: '3px 9px', borderRadius: '999px' }}>
                      {c.platform}
                    </span>
                  </td>
                  <td style={{ maxWidth: '300px' }}>
                    <div style={{ fontSize: '12px', color: '#475569', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {c.lastMessagePreview || 'No messages yet'}
                    </div>
                  </td>
                  <td>
                    {c.isRead ? (
                      <span style={{ backgroundColor: '#ECFDF5', color: '#047857', border: '1px solid #A7F3D0', fontSize: '11px', fontWeight: 800, padding: '2.5px 9px', borderRadius: '999px' }}>
                        Read
                      </span>
                    ) : (
                      <span style={{ backgroundColor: '#FFF1F2', color: '#BE123C', border: '1px solid #FECDD3', fontSize: '11px', fontWeight: 900, padding: '2.5px 9px', borderRadius: '999px' }}>
                        Unread
                      </span>
                    )}
                  </td>
                  <td>
                    <span style={{ fontSize: '11.5px', fontWeight: 700, color: '#64748B' }}>
                      {fmtTime(c.lastMessageAt || c.updatedAt)}
                    </span>
                  </td>
                  <td>
                    <button
                      type="button"
                      onClick={() => handleOpenThread(c)}
                      className="sales-action-pill"
                      style={{
                        background: 'linear-gradient(135deg, #3E103E 0%, #803160 100%)',
                        color: '#FDE68A',
                        padding: '6px 12px',
                      }}
                    >
                      <MessageSquare size={12} /> Open Chat
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        /* EXECUTIVE CARDS VIEW */
        <div className="sales-customer-grid sales-stagger">
          {filtered.map((c, idx) => (
            <div
              key={c._id}
              className="sales-card-anim sales-sheen-card"
              style={{
                backgroundColor: '#FFFFFF',
                borderRadius: '16px',
                padding: '15px 16px',
                border: '1px solid #E8DCE4',
                borderTop: '4px solid #803160',
                display: 'flex',
                flexDirection: 'column',
                gap: '10px',
                width: '100%',
                minWidth: 0,
                boxSizing: 'border-box',
                boxShadow: '0 6px 20px rgba(62, 16, 62, 0.06)',
                animationDelay: `${idx * 55}ms`,
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
                <span style={{ backgroundColor: '#FAF3F8', color: '#803160', border: '1px solid #E8CEE0', fontSize: '10.5px', fontWeight: 800, padding: '2.5px 9px', borderRadius: '999px' }}>
                  {c.platform}
                </span>
                {!c.isRead && (
                  <span style={{ backgroundColor: '#FFF1F2', color: '#BE123C', border: '1px solid #FECDD3', fontSize: '10.5px', fontWeight: 900, padding: '2px 8px', borderRadius: '999px' }}>
                    Unread
                  </span>
                )}
              </div>

              <div>
                <h3 style={{ margin: 0, fontSize: '15.5px', fontWeight: 900, color: '#0E1828' }}>{c.customerName}</h3>
                <div style={{ fontSize: '12px', color: '#803160', fontWeight: 700, marginTop: '2px' }}>
                  {c.companyName || c.phone || 'Direct Prospect'}
                </div>
              </div>

              <div style={{ backgroundColor: '#FAF7FA', border: '1px solid #F1E8EE', borderRadius: '10px', padding: '9px 11px', fontSize: '12px', color: '#475569' }}>
                {c.lastMessagePreview || 'No messages yet'}
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
                <span style={{ fontSize: '11px', color: '#64748B', fontWeight: 700 }}>{fmtTime(c.lastMessageAt || c.updatedAt)}</span>
                <button
                  type="button"
                  onClick={() => handleOpenThread(c)}
                  className="sales-action-pill"
                  style={{ background: 'linear-gradient(135deg, #3E103E 0%, #803160 100%)', color: '#FDE68A', padding: '7px 12px' }}
                >
                  <MessageSquare size={12} /> Open Chat
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Live Chat Thread & AI Draft Modal */}
      {chatModalOpen && activeConv && (
        <div
          className="sales-modal-backdrop"
          style={{
            zIndex: 99999,
            padding: isChatExpanded ? '78px 16px 14px' : '20px 16px',
            alignItems: isChatExpanded ? 'stretch' : 'center',
          }}
        >
          <div
            className="sales-modal-card"
            style={{
              maxWidth: isChatExpanded ? '1180px' : '720px',
              width: '100%',
              height: isChatExpanded ? '100%' : undefined,
              maxHeight: isChatExpanded ? '100%' : '88vh',
              padding: 0,
              overflow: 'hidden',
              display: 'flex',
              flexDirection: 'column',
              transition: 'all 0.2s ease',
              boxShadow: '0 24px 60px rgba(43, 7, 43, 0.28)',
            }}
          >
            <div style={{ background: 'linear-gradient(135deg, #2B072B 0%, #803160 100%)', color: '#FFFFFF', padding: '15px 20px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '10px' }}>
              <div>
                <div style={{ fontSize: '11px', fontWeight: 800, color: '#FDE68A' }}>{activeConv.platform}</div>
                <h3 style={{ margin: '2px 0 0', fontSize: '17px', fontWeight: 900 }}>{activeConv.customerName}</h3>
                <div style={{ fontSize: '11.5px', opacity: 0.85 }}>{activeConv.companyName} • {activeConv.phone}</div>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                {activeConv.phone && (
                  <a
                    href={`tel:${activeConv.phone}`}
                    title={`Call ${activeConv.phone}`}
                    style={{ backgroundColor: 'rgba(16,185,129,0.22)', color: '#A7F3D0', border: '1px solid rgba(16,185,129,0.4)', borderRadius: '8px', padding: '6px 9px', fontSize: '11px', fontWeight: 800, textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: '4px' }}
                  >
                    <PhoneCall size={12} /> Call
                  </a>
                )}
                {activeConv.phone && (
                  <a
                    href={`https://wa.me/${String(activeConv.phone).replace(/\D/g, '').length === 10 ? `91${String(activeConv.phone).replace(/\D/g, '')}` : String(activeConv.phone).replace(/\D/g, '')}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    title="Open in WhatsApp"
                    style={{ backgroundColor: 'rgba(20,184,166,0.22)', color: '#99F6E4', border: '1px solid rgba(20,184,166,0.4)', borderRadius: '8px', padding: '6px 9px', fontSize: '11px', fontWeight: 800, textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: '4px' }}
                  >
                    <MessageCircle size={12} /> WhatsApp
                  </a>
                )}
                {activeConv.email && (
                  <a
                    href={`mailto:${activeConv.email}`}
                    title={`Email ${activeConv.email}`}
                    style={{ backgroundColor: 'rgba(59,130,246,0.22)', color: '#BFDBFE', border: '1px solid rgba(59,130,246,0.4)', borderRadius: '8px', padding: '6px 9px', fontSize: '11px', fontWeight: 800, textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: '4px' }}
                  >
                    <Mail size={12} /> Email
                  </a>
                )}
                <button
                  type="button"
                  onClick={handleAiAssist}
                  disabled={aiDraftLoading}
                  style={{ backgroundColor: '#FEFCE8', color: '#9A6715', border: 'none', borderRadius: '8px', padding: '6px 10px', fontSize: '11.5px', fontWeight: 800, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '5px' }}
                >
                  <Sparkles size={13} /> {aiDraftLoading ? 'Drafting...' : 'AI Draft'}
                </button>
                <button
                  type="button"
                  onClick={() => setIsChatExpanded((prev) => !prev)}
                  title={isChatExpanded ? 'Restore Window Size' : 'Expand Full Screen'}
                  style={{ background: 'rgba(255,255,255,0.14)', border: '1px solid rgba(255,255,255,0.22)', borderRadius: '8px', width: '30px', height: '30px', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#FFFFFF', cursor: 'pointer' }}
                >
                  {isChatExpanded ? <Minimize2 size={15} /> : <Maximize2 size={15} />}
                </button>
                <button type="button" onClick={() => setChatModalOpen(false)} style={{ background: 'rgba(255,255,255,0.14)', border: '1px solid rgba(255,255,255,0.22)', borderRadius: '8px', width: '30px', height: '30px', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#FFFFFF', cursor: 'pointer' }}>
                  <X size={16} />
                </button>
              </div>
            </div>

            {aiInsight && (
              <div style={{ backgroundColor: '#FFFBEB', borderBottom: '1px solid #FDE68A', padding: '10px 18px', fontSize: '12px', color: '#78350F' }}>
                <strong>AI Summary:</strong> {aiInsight.summary}
              </div>
            )}

            <div style={{ flex: 1, overflowY: 'auto', padding: '18px 22px', display: 'flex', flexDirection: 'column', gap: '12px', background: 'linear-gradient(180deg, #FAF6FA 0%, #F4EDF4 100%)', minHeight: '240px' }}>
              {(activeConv.messages || []).map((m: any, idx: number) => {
                const isEmp = m.senderType === 'Employee';
                const isAi = m.senderType === 'AI';
                return (
                  <div
                    key={m._id || idx}
                    style={{
                      alignSelf: isEmp ? 'flex-end' : 'flex-start',
                      maxWidth: '76%',
                      background: m.isInternalNote
                        ? 'linear-gradient(135deg, #FEF3C7 0%, #FDE68A 100%)'
                        : isAi
                          ? 'linear-gradient(135deg, #F5F3FF 0%, #EDE9FE 100%)'
                        : isEmp
                          ? 'linear-gradient(135deg, #3E103E 0%, #6D2258 100%)'
                          : '#FFFFFF',
                      color: m.isInternalNote ? '#78350F' : isEmp ? '#FFFFFF' : '#0E1828',
                      border: isEmp ? 'none' : `1px solid ${isAi ? '#C4B5FD' : '#E5D9E2'}`,
                      borderRadius: isEmp ? '16px 16px 4px 16px' : '16px 16px 16px 4px',
                      padding: '10px 14px',
                      fontSize: '13px',
                      lineHeight: 1.45,
                      boxShadow: isEmp ? '0 4px 14px rgba(62, 16, 62, 0.22)' : '0 2px 8px rgba(15, 23, 42, 0.06)',
                    }}
                  >
                    <div style={{ fontSize: '10px', fontWeight: 800, opacity: 0.8, marginBottom: '3px', display: 'flex', alignItems: 'center', gap: '5px' }}>
                      {m.isInternalNote && <Lock size={10} />}
                      {m.isInternalNote ? 'Internal note' : isAi ? 'AI Assistant' : m.senderName || (isEmp ? 'Team reply' : 'Customer')} • {fmtTime(m.sentAt || m.timestamp || m.createdAt)}
                      {isEmp && <CheckCheck size={11} />}
                    </div>
                    <div>{m.text || m.message}</div>
                    {m.attachment?.dataUrl && (
                      <div style={{ marginTop: '6px' }}>
                        {String(m.attachment.mimeType || '').startsWith('image/') ? (
                          <img
                            src={m.attachment.dataUrl}
                            alt={m.attachment.name}
                            style={{ maxWidth: '220px', maxHeight: '160px', borderRadius: '8px', display: 'block' }}
                          />
                        ) : (
                          <a
                            href={m.attachment.dataUrl}
                            download={m.attachment.name || 'document.pdf'}
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '5px',
                              padding: '5px 9px',
                              borderRadius: '7px',
                              backgroundColor: isEmp ? 'rgba(255,255,255,0.16)' : '#F1F5F9',
                              color: isEmp ? '#FDE68A' : '#1E3A8A',
                              fontSize: '11px',
                              fontWeight: 800,
                              textDecoration: 'none',
                            }}
                          >
                            <FileText size={12} /> {m.attachment.name || 'Download PDF'}
                          </a>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            <form onSubmit={handleSend} style={{ padding: '12px 16px', borderTop: '1px solid #E9DCE4', backgroundColor: '#FFFFFF', display: 'flex', flexDirection: 'column', gap: '8px' }}>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', alignItems: 'center', justifyContent: 'space-between' }}>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '5px', alignItems: 'center' }}>
                  {QUICK_TEMPLATES.map((tpl, i) => (
                    <button
                      key={i}
                      type="button"
                      onClick={() => setReplyText(tpl)}
                      style={{ backgroundColor: '#FAF3F8', color: '#803160', border: '1px solid #E8CEE0', borderRadius: '999px', padding: '3px 9px', fontSize: '10.5px', fontWeight: 700, cursor: 'pointer' }}
                    >
                      Template {i + 1}
                    </button>
                  ))}
                  {['👍', '🙏', '✅', '📄', '📞'].map((em) => (
                    <button
                      key={em}
                      type="button"
                      onClick={() => setReplyText((prev) => `${prev}${prev ? ' ' : ''}${em}`)}
                      style={{ backgroundColor: '#F8FAFC', border: '1px solid #E2E8F0', borderRadius: '999px', padding: '2px 7px', fontSize: '11.5px', cursor: 'pointer' }}
                    >
                      {em}
                    </button>
                  ))}
                </div>
                <label style={{ fontSize: '11px', fontWeight: 800, color: '#64748B', display: 'inline-flex', alignItems: 'center', gap: '4px', cursor: 'pointer' }}>
                  <input type="checkbox" checked={isInternalNote} onChange={(e) => setIsInternalNote(e.target.checked)} />
                  Internal Note
                </label>
              </div>
              {attachment && (
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', backgroundColor: '#FAF3F8', border: '1px solid #E8CEE0', borderRadius: '8px', padding: '5px 10px', fontSize: '11.5px', fontWeight: 700, color: '#3E103E' }}>
                  <span>Attached: {attachment.name}</span>
                  <button type="button" onClick={() => setAttachment(null)} style={{ background: 'none', border: 'none', color: '#BE123C', cursor: 'pointer', fontWeight: 900 }}>✕</button>
                </div>
              )}
              <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                <label title="Upload Photo" style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', width: '36px', height: '36px', borderRadius: '10px', backgroundColor: '#FAF3F8', border: '1px solid #E8CEE0', color: '#803160', cursor: 'pointer', flexShrink: 0 }}>
                  <ImageIcon size={16} />
                  <input type="file" accept="image/*" onChange={handleFileSelect} style={{ display: 'none' }} />
                </label>
                <label title="Upload PDF" style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', width: '36px', height: '36px', borderRadius: '10px', backgroundColor: '#EFF6FF', border: '1px solid #BFDBFE', color: '#1D4ED8', cursor: 'pointer', flexShrink: 0 }}>
                  <FileText size={16} />
                  <input type="file" accept="application/pdf" onChange={handleFileSelect} style={{ display: 'none' }} />
                </label>
                <input
                  type="text"
                  className="sales-input"
                  value={replyText}
                  onChange={(e) => setReplyText(e.target.value)}
                  placeholder={isInternalNote ? 'Write internal team note...' : `Reply on ${activeConv.platform}...`}
                  style={{ flex: 1 }}
                />
                <button type="submit" disabled={sending || (!replyText.trim() && !attachment)} className="sales-btn-primary">
                  <Send size={13} /> {sending ? 'Sending...' : 'Send'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Start New Thread Modal */}
      {showNewModal && (
        <div className="sales-modal-backdrop">
          <form onSubmit={handleCreateSubmit} className="sales-modal-card" style={{ maxWidth: '500px', padding: 0, overflow: 'hidden' }}>
            <div style={{ background: 'linear-gradient(135deg, #2B072B 0%, #803160 100%)', color: '#FFFFFF', padding: '15px 20px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h3 style={{ margin: 0, fontSize: '17px', fontWeight: 900 }}>Start Customer Conversation</h3>
              <button type="button" onClick={() => setShowNewModal(false)} style={{ background: 'none', border: 'none', color: '#FFFFFF', cursor: 'pointer' }}>
                <X size={18} />
              </button>
            </div>
            <div style={{ padding: '18px 20px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
              <select
                className="sales-input"
                value={newForm.leadId}
                onChange={(e) => {
                  const ld = leads.find((x) => x._id === e.target.value);
                  setNewForm({
                    ...newForm,
                    leadId: e.target.value,
                    customerName: ld ? ld.customerName : newForm.customerName,
                    companyName: ld ? (ld.companyName || '') : newForm.companyName,
                    phone: ld ? (ld.phone || '') : newForm.phone,
                    email: ld ? (ld.email || '') : newForm.email,
                  });
                }}
              >
                <option value="">-- Link Assigned Lead (Optional) --</option>
                {leads.map((l) => (
                  <option key={l._id} value={l._id}>{l.leadId} — {l.customerName}</option>
                ))}
              </select>
              <input type="text" required className="sales-input" placeholder="Customer Name *" value={newForm.customerName} onChange={(e) => setNewForm({ ...newForm, customerName: e.target.value })} />
              <select className="sales-input" value={newForm.platform} onChange={(e) => setNewForm({ ...newForm, platform: e.target.value })}>
                {PLATFORMS.filter((p) => p !== 'All').map((p) => <option key={p} value={p}>{p}</option>)}
              </select>
              <textarea required rows={3} className="sales-input" placeholder="Initial message *" value={newForm.initialMessage} onChange={(e) => setNewForm({ ...newForm, initialMessage: e.target.value })} />
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', paddingTop: '6px' }}>
                <button type="button" onClick={() => setShowNewModal(false)} className="sales-btn-secondary">Cancel</button>
                <button type="submit" className="sales-btn-primary">Send & Create Thread</button>
              </div>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
