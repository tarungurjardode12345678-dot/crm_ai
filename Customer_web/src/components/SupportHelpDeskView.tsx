import React, { useState, useEffect, useRef } from 'react';
import {
  Headphones,
  Send,
  Clock,
  ShieldCheck,
  User,
  Phone,
  Plus,
  Search,
  MessageSquare,
  X,
  Check,
  Sparkles,
  CheckCircle2,
  Tag,
  Briefcase,
  Link2
} from 'lucide-react';

export interface SupportTicketPayload {
  subject: string;
  category: string;
  priority: string;
  description: string;
  contactName: string;
  contactMobile: string;
  projectId?: string;
  projectCode?: string;
  projectName?: string;
  relatedEnquiryRef?: string;
  relatedEnquiryTitle?: string;
}

interface SupportHelpDeskViewProps {
  customerName: string;
  customerMobile?: string;
  companyName: string;
  tickets?: any[];
  projects?: any[];
  onCreateSupportTicket?: (payload: SupportTicketPayload) => Promise<any> | any;
  onReplyTicket?: (
    ticketId: string,
    message: string,
    senderName: string,
    senderMobile: string
  ) => Promise<void> | void;
  onUpdateTicketStatus?: (ticket: any, nextStatus: string) => Promise<void> | void;
  onLinkTicketContext?: (
    ticketId: string,
    context: {
      projectId?: string;
      projectCode?: string;
      projectName?: string;
      relatedEnquiryRef?: string;
      relatedEnquiryTitle?: string;
    }
  ) => Promise<void> | void;
}

export const SupportHelpDeskView: React.FC<SupportHelpDeskViewProps> = ({
  customerName,
  customerMobile = '',
  companyName,
  tickets = [],
  projects = [],
  onCreateSupportTicket,
  onReplyTicket,
  onUpdateTicketStatus,
  onLinkTicketContext,
}) => {
  const safeCustomerName = customerName && customerName !== 'Na' ? customerName : 'Customer';
  const safeCompany = companyName && companyName !== 'Na' && companyName !== 'N/A' ? companyName : 'Enterprise Workspace';
  const safeMobile = customerMobile && customerMobile !== 'Na' ? customerMobile : '';

  // Support ticket queue filters
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'All' | 'Open' | 'Resolved'>('All');
  const [selectedTicketId, setSelectedTicketId] = useState<string>('');

  // Create Support Ticket Modal state
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [ticketName, setTicketName] = useState(safeCustomerName);
  const [ticketMobile, setTicketMobile] = useState(safeMobile);
  const [ticketSubject, setTicketSubject] = useState('');
  const [ticketCategory, setTicketCategory] = useState('Technical');
  const [ticketPriority, setTicketPriority] = useState('High');
  const [ticketProjectId, setTicketProjectId] = useState('');
  const [ticketEnquiryRef, setTicketEnquiryRef] = useState('');
  const [ticketMessage, setTicketMessage] = useState('');
  const [submittingTicket, setSubmittingTicket] = useState(false);

  // Live Chat Composer state
  const [chatInput, setChatInput] = useState('');
  const [chatSenderName, setChatSenderName] = useState(safeCustomerName);
  const [chatSenderMobile, setChatSenderMobile] = useState(safeMobile);
  const [sendingChat, setSendingChat] = useState(false);
  const [aiTyping, setAiTyping] = useState(false);

  const chatEndRef = useRef<HTMLDivElement | null>(null);

  const enquiryList = (tickets || []).filter((t) => t.category === 'General Enquiry');
  // Filter support tickets (keep Enquiry RFPs separate unless no support tickets exist yet)
  const supportTickets = (tickets || []).filter((t) => t.category !== 'General Enquiry');
  const visiblePool = supportTickets.length > 0 ? supportTickets : tickets || [];

  const filteredTickets = visiblePool.filter((t) => {
    const q = searchQuery.trim().toLowerCase();
    const matchesSearch =
      !q ||
      (t.title || t.subject || '').toLowerCase().includes(q) ||
      (t.ticketId || t.ticketNumber || '').toLowerCase().includes(q) ||
      (t.projectName || '').toLowerCase().includes(q) ||
      (t.projectCode || '').toLowerCase().includes(q) ||
      (t.raisedByName || '').toLowerCase().includes(q) ||
      (t.raisedByMobile || '').toLowerCase().includes(q);

    const isRes = (t.status || '').toLowerCase() === 'resolved' || (t.status || '').toLowerCase() === 'closed';
    const matchesStatus =
      statusFilter === 'All' ? true : statusFilter === 'Resolved' ? isRes : !isRes;

    return matchesSearch && matchesStatus;
  });

  // Derive active ticket cleanly without cascading effect renders
  const activeTicket =
    filteredTickets.find((t) => (t._id || t.ticketId) === selectedTicketId) ||
    filteredTickets[0] ||
    null;

  // Sync chat scroll to bottom on new reply
  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [activeTicket?.replies?.length, selectedTicketId]);

  const formatTime = (raw?: string) => {
    if (!raw || raw === 'Just now') return 'Just now';
    const d = new Date(raw);
    if (Number.isNaN(d.getTime())) return raw;
    return (
      d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' }) +
      ', ' +
      d.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true })
    );
  };

  const handleOpenCreateModal = () => {
    setTicketName(safeCustomerName);
    setTicketMobile(safeMobile);
    setTicketSubject('');
    setTicketCategory('Technical');
    setTicketPriority('High');
    setTicketProjectId(projects[0]?._id || '');
    setTicketEnquiryRef('');
    setTicketMessage('');
    setCreateModalOpen(true);
  };

  const handleSubmitNewSupportTicket = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ticketSubject.trim() || !ticketMessage.trim() || !ticketName.trim() || !ticketMobile.trim()) {
      return;
    }

    const matchedProject = (projects || []).find(
      (p) => p._id === ticketProjectId || p.projectId === ticketProjectId
    );
    const matchedEnquiry = enquiryList.find(
      (eq) => (eq.ticketId || eq.ticketNumber || eq._id) === ticketEnquiryRef
    );

    setSubmittingTicket(true);
    try {
      const created = await onCreateSupportTicket?.({
        subject: ticketSubject.trim(),
        category: ticketCategory,
        priority: ticketPriority,
        description: ticketMessage.trim(),
        contactName: ticketName.trim(),
        contactMobile: ticketMobile.trim(),
        ...(matchedProject
          ? {
              projectId: matchedProject._id,
              projectCode: matchedProject.projectId,
              projectName: matchedProject.name,
            }
          : {}),
        ...(matchedEnquiry
          ? {
              relatedEnquiryRef: matchedEnquiry.ticketId || matchedEnquiry.ticketNumber,
              relatedEnquiryTitle: matchedEnquiry.title || matchedEnquiry.subject,
            }
          : {}),
      });
      setChatSenderName(ticketName.trim());
      setChatSenderMobile(ticketMobile.trim());
      if (created?._id || created?.ticketId) {
        setSelectedTicketId(created._id || created.ticketId);
      }
      setCreateModalOpen(false);
    } finally {
      setSubmittingTicket(false);
    }
  };

  const handleSendChat = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatInput.trim() || !activeTicket || !onReplyTicket) return;

    const msg = chatInput.trim();
    const targetId = activeTicket._id || activeTicket.ticketId;
    const senderNm = (chatSenderName || safeCustomerName).trim();
    const senderMob = (chatSenderMobile || activeTicket.raisedByMobile || safeMobile || 'Not Provided').trim();

    setChatInput('');
    setSendingChat(true);
    try {
      await onReplyTicket(targetId, msg, senderNm, senderMob);
      setAiTyping(true);
      const token = window.localStorage.getItem('crm_customer_token') || '';
      const base = (import.meta as any).env?.VITE_API_URL || 'http://localhost:5000';
      fetch(`${base}/api/v1/crm/ai-chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
        body: JSON.stringify({ message: msg, ticketId: activeTicket.ticketId, ticketTitle: activeTicket.title || activeTicket.subject, enquiriesCount: tickets.length, customerName: safeCustomerName })
      })
        .then((r) => r.json())
        .then(async (data) => {
          if (data?.success && data?.reply) {
            await onReplyTicket(targetId, `🤖 AI Support Assistant:\n${data.reply}`, 'AI Support Assistant', 'Support Bot');
          }
        })
        .catch(() => {})
        .finally(() => setAiTyping(false));
    } finally {
      setSendingChat(false);
    }
  };

  // Build chat messages list cleanly from DB ticket + replies
  const activeReplies = activeTicket
    ? (() => {
        const list = Array.isArray(activeTicket.replies) ? [...activeTicket.replies] : [];
        // If ticket was created without pushing description into replies (e.g. legacy ticket), show opening description first
        if (list.length === 0 && activeTicket.description) {
          list.push({
            _id: 'initial-desc',
            senderRole: 'Customer',
            senderName: activeTicket.raisedByName || safeCustomerName,
            senderMobile: activeTicket.raisedByMobile || safeMobile,
            message: activeTicket.description,
            createdAt: activeTicket.createdAt || 'Just now',
          });
        }
        return list;
      })()
    : [];

  const openTicketCount = visiblePool.filter(
    (t) => (t.status || '').toLowerCase() !== 'resolved' && (t.status || '').toLowerCase() !== 'closed'
  ).length;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      {/* 1. LUXURY EXECUTIVE HEADER BANNER */}
      <div
        className="dashboard-animate-card"
        style={{
          background: 'linear-gradient(135deg, #FFFFFF 0%, #FAF2F7 65%, #FAF5EA 100%)',
          borderRadius: '18px',
          padding: '20px 24px',
          border: '1px solid #EBDCE6',
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '16px',
          boxShadow: '0 4px 18px rgba(62, 16, 62, 0.05)',
          position: 'relative',
          overflow: 'hidden',
        }}
      >
        <div
          style={{
            position: 'absolute',
            top: 0,
            left: 0,
            right: 0,
            height: '3px',
            background: 'linear-gradient(90deg, #3E103E 0%, #803160 55%, #B58A45 100%)',
          }}
        />

        <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
          <div
            style={{
              width: '46px',
              height: '46px',
              borderRadius: '12px',
              background: 'linear-gradient(135deg, #3E103E 0%, #803160 100%)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: '#FAF5EA',
              boxShadow: '0 4px 12px rgba(62, 16, 62, 0.25)',
              flexShrink: 0,
            }}
          >
            <Headphones size={22} />
          </div>

          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
              <h2 style={{ fontSize: '20px', fontWeight: 900, color: '#0F172A', margin: 0, letterSpacing: '-0.3px' }}>
                Enterprise Support &amp; Live Ticket Desk
              </h2>
              <span
                style={{
                  backgroundColor: '#ECFDF5',
                  border: '1px solid #A7F3D0',
                  color: '#059669',
                  padding: '3px 10px',
                  borderRadius: '12px',
                  fontSize: '11px',
                  fontWeight: 800,
                  display: 'inline-flex',
                  alignItems: 'center',
                }}
              >
                <span className="pulse-status-dot" style={{ backgroundColor: '#16A36A' }} />
                24/7 Cloud Support Live
              </span>
            </div>
            <p style={{ margin: '4px 0 0', fontSize: '12.5px', color: '#475569', fontWeight: 500 }}>
              Create support tickets for {safeCompany} and chat directly with persistent user name &amp; mobile audit trail
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={handleOpenCreateModal}
          className="btn-hover-lift"
          style={{
            background: 'linear-gradient(135deg, #9C3E77 0%, #3E103E 100%)',
            border: '1px solid rgba(181, 138, 69, 0.45)',
            color: '#FFFFFF',
            borderRadius: '12px',
            padding: '11px 20px',
            fontSize: '13px',
            fontWeight: 800,
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            boxShadow: '0 4px 14px rgba(62, 16, 62, 0.28)',
          }}
        >
          <Plus size={16} color="#F5E8CD" />
          <span>Create Support Ticket</span>
        </button>
      </div>

      {/* 2. SAAS USER IDENTITY & SLA STRIP */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))',
          gap: '16px',
        }}
      >
        {/* Card 1: Logged-In SaaS User Identity */}
        <div
          className="enquiry-metric-pill"
          style={{
            background: 'linear-gradient(145deg, #FFFFFF 0%, #FAF2F7 100%)',
            borderRadius: '16px',
            border: '1px solid #EBDCE6',
            padding: '16px 18px',
            display: 'flex',
            alignItems: 'flex-start',
            gap: '12px',
            position: 'relative',
            overflow: 'hidden',
          }}
        >
          <div style={{ position: 'absolute', top: 0, left: 0, right: 0, height: '3px', background: 'linear-gradient(90deg, #3E103E, #803160)' }} />
          <div style={{ width: '38px', height: '38px', borderRadius: '10px', backgroundColor: '#FAF2F7', border: '1px solid #E8D2E2', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#803160', flexShrink: 0 }}>
            <User size={18} />
          </div>
          <div style={{ minWidth: 0 }}>
            <span style={{ fontSize: '11px', fontWeight: 800, color: '#64748B', textTransform: 'uppercase' }}>
              Active SaaS Chat Identity
            </span>
            <div style={{ fontSize: '14px', fontWeight: 900, color: '#3E103E', marginTop: '2px' }}>
              {chatSenderName || safeCustomerName}
            </div>
            <span style={{ fontSize: '11.5px', color: '#803160', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '4px', marginTop: '3px' }}>
              <Phone size={11} /> {chatSenderMobile || safeMobile || 'Add mobile in ticket / below'}
            </span>
          </div>
        </div>

        {/* Card 2: Active Support Queue */}
        <div
          className="enquiry-metric-pill"
          style={{
            background: 'linear-gradient(145deg, #FFFFFF 0%, #ECFDF5 100%)',
            borderRadius: '16px',
            border: '1px solid #BBF7D0',
            padding: '16px 18px',
            display: 'flex',
            alignItems: 'flex-start',
            gap: '12px',
            position: 'relative',
            overflow: 'hidden',
          }}
        >
          <div style={{ position: 'absolute', top: 0, left: 0, right: 0, height: '3px', background: 'linear-gradient(90deg, #16A36A, #34D399)' }} />
          <div style={{ width: '38px', height: '38px', borderRadius: '10px', backgroundColor: '#D1FAE5', border: '1px solid #A7F3D0', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#059669', flexShrink: 0 }}>
            <Clock size={18} />
          </div>
          <div>
            <span style={{ fontSize: '11px', fontWeight: 800, color: '#065F46', textTransform: 'uppercase' }}>
              15-Min SLA Support Queue
            </span>
            <div style={{ fontSize: '15px', fontWeight: 900, color: '#065F46', marginTop: '2px' }}>
              {openTicketCount} Active Ticket{openTicketCount === 1 ? '' : 's'}
            </div>
            <span style={{ fontSize: '11px', color: '#059669', fontWeight: 700, display: 'block', marginTop: '3px' }}>
              ✓ Assigned Lead: Vikram Mehta
            </span>
          </div>
        </div>

        {/* Card 3: SaaS DB Audit */}
        <div
          className="enquiry-metric-pill"
          style={{
            background: 'linear-gradient(145deg, #FFFFFF 0%, #FFFDF5 100%)',
            borderRadius: '16px',
            border: '1px solid #FDE68A',
            padding: '16px 18px',
            display: 'flex',
            alignItems: 'flex-start',
            gap: '12px',
            position: 'relative',
            overflow: 'hidden',
          }}
        >
          <div style={{ position: 'absolute', top: 0, left: 0, right: 0, height: '3px', background: 'linear-gradient(90deg, #B58A45, #E2BE76)' }} />
          <div style={{ width: '38px', height: '38px', borderRadius: '10px', backgroundColor: '#FEF3C7', border: '1px solid #FDE68A', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#B45309', flexShrink: 0 }}>
            <ShieldCheck size={18} />
          </div>
          <div>
            <span style={{ fontSize: '11px', fontWeight: 800, color: '#92400E', textTransform: 'uppercase' }}>
              SaaS Database Storage
            </span>
            <div style={{ fontSize: '14px', fontWeight: 900, color: '#92400E', marginTop: '2px' }}>
              User-Bound History
            </div>
            <span style={{ fontSize: '11px', color: '#B58A45', fontWeight: 700, display: 'block', marginTop: '3px' }}>
              Stored with Name, Mobile &amp; Tenant ID
            </span>
          </div>
        </div>
      </div>

      {/* 3. SPLIT WORKSPACE: LEFT TICKET QUEUE + RIGHT LIVE SAAS CHAT ROOM */}
      <div className="helpdesk-split-grid">
        {/* LEFT PANEL: TICKET LIST */}
        <div
          style={{
            backgroundColor: '#FFFFFF',
            borderRadius: '18px',
            border: '1px solid #EBDCE6',
            boxShadow: '0 6px 20px rgba(62, 16, 62, 0.04)',
            display: 'flex',
            flexDirection: 'column',
            height: '540px',
            overflow: 'hidden',
          }}
        >
          <div style={{ padding: '14px 16px', borderBottom: '1px solid #F2E8EE', backgroundColor: '#FCFAFC' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
              <span style={{ fontSize: '13px', fontWeight: 900, color: '#3E103E' }}>
                Support Tickets ({filteredTickets.length})
              </span>
              <div style={{ display: 'flex', gap: '4px' }}>
                {(['All', 'Open', 'Resolved'] as const).map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setStatusFilter(st)}
                    style={{
                      border: 'none',
                      borderRadius: '7px',
                      padding: '4px 8px',
                      fontSize: '10.5px',
                      fontWeight: 800,
                      cursor: 'pointer',
                      backgroundColor: statusFilter === st ? '#803160' : '#F1E8EE',
                      color: statusFilter === st ? '#FFFFFF' : '#64748B',
                    }}
                  >
                    {st}
                  </button>
                ))}
              </div>
            </div>

            <div
              className="input-focus-glow"
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                backgroundColor: '#FFFFFF',
                border: '1px solid #EFE4EC',
                borderRadius: '9px',
                padding: '7px 10px',
              }}
            >
              <Search size={14} color="#803160" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search ticket ID, issue, name..."
                style={{ border: 'none', outline: 'none', fontSize: '12px', width: '100%', background: 'transparent' }}
              />
            </div>
          </div>

          <div style={{ flex: 1, overflowY: 'auto', padding: '10px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
            {filteredTickets.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '40px 16px', color: '#64748B' }}>
                <MessageSquare size={32} color="#D1B4C9" style={{ marginBottom: '8px' }} />
                <div style={{ fontSize: '13px', fontWeight: 800, color: '#3E103E' }}>No Support Tickets Yet</div>
                <p style={{ fontSize: '11.5px', margin: '4px 0 14px' }}>
                  Create a formal support ticket to start a persistent live chat.
                </p>
                <button
                  type="button"
                  onClick={handleOpenCreateModal}
                  style={{
                    backgroundColor: '#803160',
                    color: '#FFFFFF',
                    border: 'none',
                    borderRadius: '8px',
                    padding: '7px 14px',
                    fontSize: '11.5px',
                    fontWeight: 800,
                    cursor: 'pointer',
                  }}
                >
                  + Create Ticket
                </button>
              </div>
            ) : (
              filteredTickets.map((tck) => {
                const tKey = tck._id || tck.ticketId;
                const isSelected = (activeTicket?._id || activeTicket?.ticketId) === tKey;
                const isRes = (tck.status || '').toLowerCase() === 'resolved' || (tck.status || '').toLowerCase() === 'closed';
                const msgCount = (tck.replies || []).length || (tck.description ? 1 : 0);

                return (
                  <button
                    key={tKey}
                    type="button"
                    onClick={() => setSelectedTicketId(tKey)}
                    style={{
                      textAlign: 'left',
                      width: '100%',
                      padding: '12px 14px',
                      borderRadius: '12px',
                      border: isSelected ? '1.5px solid #803160' : '1px solid #F0E4EC',
                      backgroundColor: isSelected ? '#FAF2F7' : '#FFFFFF',
                      cursor: 'pointer',
                      boxShadow: isSelected ? '0 4px 12px rgba(128, 49, 96, 0.1)' : 'none',
                      transition: 'all 0.2s ease',
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '4px' }}>
                      <span style={{ fontSize: '11px', fontWeight: 900, color: '#803160' }}>
                        {tck.ticketId || tck.ticketNumber}
                      </span>
                      <span
                        style={{
                          fontSize: '10px',
                          fontWeight: 800,
                          padding: '2px 8px',
                          borderRadius: '10px',
                          backgroundColor: isRes ? '#ECFDF5' : '#FFF1F2',
                          color: isRes ? '#059669' : '#E11D48',
                        }}
                      >
                        ● {tck.status || 'Open'}
                      </span>
                    </div>

                    <div style={{ fontSize: '13px', fontWeight: 800, color: '#0F172A', marginBottom: '6px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {tck.title || tck.subject}
                    </div>

                    {(tck.projectName || tck.projectCode || tck.relatedEnquiryTitle || tck.category === 'General Enquiry') && (
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px', marginBottom: '6px' }}>
                        {(tck.projectName || tck.projectCode) && (
                          <span style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '4px',
                            backgroundColor: '#EFF6FF',
                            border: '1px solid #BFDBFE',
                            color: '#1D4ED8',
                            fontSize: '10px',
                            fontWeight: 800,
                            padding: '2px 7px',
                            borderRadius: '6px'
                          }}>
                            <Briefcase size={10} /> {tck.projectCode ? `${tck.projectCode} • ` : ''}{tck.projectName}
                          </span>
                        )}
                        {(tck.relatedEnquiryTitle || tck.relatedEnquiryRef) && (
                          <span style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '4px',
                            backgroundColor: '#FAF5EA',
                            border: '1px solid #E8D5B0',
                            color: '#92400E',
                            fontSize: '10px',
                            fontWeight: 800,
                            padding: '2px 7px',
                            borderRadius: '6px'
                          }}>
                            Enquiry: {tck.relatedEnquiryRef || tck.relatedEnquiryTitle}
                          </span>
                        )}
                      </div>
                    )}

                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: '10.5px', color: '#64748B', fontWeight: 600 }}>
                      <span style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                        <Tag size={10} color="#B58A45" /> {tck.category || 'Technical'}
                      </span>
                      <span>{msgCount} msg{msgCount === 1 ? '' : 's'}</span>
                    </div>

                    {(tck.raisedByName || tck.raisedByMobile) && (
                      <div style={{ marginTop: '6px', paddingTop: '6px', borderTop: '1px dashed #EADBE5', fontSize: '10.5px', color: '#475569', display: 'flex', alignItems: 'center', gap: '6px' }}>
                        <User size={10} color="#803160" />
                        <span>{tck.raisedByName || safeCustomerName}</span>
                        {tck.raisedByMobile && <span>• {tck.raisedByMobile}</span>}
                      </div>
                    )}
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* RIGHT PANEL: LIVE TICKET CHAT ROOM */}
        <div
          style={{
            backgroundColor: '#FFFFFF',
            borderRadius: '18px',
            border: '1px solid #EBDCE6',
            display: 'flex',
            flexDirection: 'column',
            height: '540px',
            boxShadow: '0 6px 22px rgba(62, 16, 62, 0.05)',
            overflow: 'hidden',
          }}
        >
          {activeTicket ? (
            <>
              {/* Chat Room Top Bar */}
              <div
                style={{
                  background: 'linear-gradient(135deg, #3E103E 0%, #581845 100%)',
                  borderBottom: '2.5px solid #B58A45',
                  padding: '14px 20px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '12px',
                  flexWrap: 'wrap',
                  color: '#FFFFFF',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                  <div
                    style={{
                      width: '38px',
                      height: '38px',
                      borderRadius: '12px',
                      backgroundColor: '#803160',
                      border: '1.5px solid #E2BE76',
                      color: '#FAF5EA',
                      fontWeight: 900,
                      fontSize: '12px',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    {(activeTicket.raisedByName || safeCustomerName).slice(0, 2).toUpperCase()}
                  </div>
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                      <span style={{ fontSize: '14.5px', fontWeight: 900, color: '#FFFFFF' }}>
                        {activeTicket.title || activeTicket.subject}
                      </span>
                      <span
                        style={{
                          fontSize: '10.5px',
                          fontWeight: 800,
                          backgroundColor: 'rgba(212, 175, 55, 0.22)',
                          border: '1px solid rgba(212, 175, 55, 0.45)',
                          color: '#F5E8CD',
                          padding: '2px 8px',
                          borderRadius: '8px',
                        }}
                      >
                        {activeTicket.ticketId || activeTicket.ticketNumber}
                      </span>
                    </div>
                    <div style={{ fontSize: '11px', color: '#E4CFDF', marginTop: '2px', display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                      <span>User: <strong style={{ color: '#FFFFFF' }}>{activeTicket.raisedByName || chatSenderName}</strong></span>
                      {(activeTicket.raisedByMobile || chatSenderMobile) && (
                        <span>• Mobile: <strong style={{ color: '#F5E8CD' }}>{activeTicket.raisedByMobile || chatSenderMobile}</strong></span>
                      )}
                      <span>• {activeTicket.category || 'Technical'}</span>
                    </div>
                  </div>
                </div>

                {onUpdateTicketStatus && (
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateTicketStatus(
                        activeTicket,
                        activeTicket.status === 'Resolved' ? 'Open' : 'Resolved'
                      )
                    }
                    style={{
                      backgroundColor: activeTicket.status === 'Resolved' ? 'rgba(255,255,255,0.14)' : '#16A36A',
                      border: '1px solid rgba(255,255,255,0.25)',
                      color: '#FFFFFF',
                      padding: '6px 12px',
                      borderRadius: '10px',
                      fontSize: '11px',
                      fontWeight: 800,
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '5px',
                    }}
                  >
                    <CheckCircle2 size={13} />
                    <span>{activeTicket.status === 'Resolved' ? 'Reopen Ticket' : 'Mark Resolved'}</span>
                  </button>
                )}
              </div>

              {/* PROMINENT PROJECT & ENQUIRY CONTEXT BANNER ABOVE CHAT */}
              <div
                style={{
                  background: 'linear-gradient(90deg, #EFF6FF 0%, #FAF2F7 55%, #FAF5EA 100%)',
                  borderBottom: '1px solid #EBDCE6',
                  padding: '9px 18px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  flexWrap: 'wrap',
                  gap: '10px',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap', fontSize: '12px' }}>
                  <span style={{ fontWeight: 800, color: '#3E103E', display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                    <Briefcase size={14} color="#2563EB" /> Related Project:
                  </span>
                  {activeTicket.projectName || activeTicket.projectCode ? (
                    <span
                      style={{
                        backgroundColor: '#DBEAFE',
                        border: '1px solid #93C5FD',
                        color: '#1E3A8A',
                        fontWeight: 900,
                        padding: '3px 10px',
                        borderRadius: '8px',
                        fontSize: '12px',
                      }}
                    >
                      {activeTicket.projectCode ? `${activeTicket.projectCode} — ` : ''}
                      {activeTicket.projectName}
                    </span>
                  ) : (
                    <span
                      style={{
                        backgroundColor: '#FAF5EA',
                        border: '1px solid #E8D5B0',
                        color: '#92400E',
                        fontWeight: 800,
                        padding: '3px 10px',
                        borderRadius: '8px',
                        fontSize: '11.5px',
                      }}
                    >
                      {activeTicket.relatedEnquiryTitle ||
                        (activeTicket.category === 'General Enquiry'
                          ? `Project Enquiry: ${activeTicket.title || activeTicket.subject}`
                          : 'General Account Discussion (Select Project →)')}
                    </span>
                  )}

                  {activeTicket.relatedEnquiryTitle && (
                    <span
                      style={{
                        backgroundColor: '#FAF2F7',
                        border: '1px solid #E8D2E2',
                        color: '#803160',
                        fontWeight: 800,
                        padding: '3px 9px',
                        borderRadius: '8px',
                        fontSize: '11px',
                      }}
                    >
                      Enquiry: {activeTicket.relatedEnquiryRef ? `${activeTicket.relatedEnquiryRef} • ` : ''}
                      {activeTicket.relatedEnquiryTitle}
                    </span>
                  )}
                </div>

                {onLinkTicketContext && projects.length > 0 && (
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <Link2 size={13} color="#803160" />
                    <select
                      value={activeTicket.projectCode || activeTicket.project || ''}
                      onChange={(e) => {
                        const val = e.target.value;
                        const prj = projects.find((p) => p.projectId === val || p._id === val);
                        onLinkTicketContext(activeTicket._id || activeTicket.ticketId, {
                          projectId: prj?._id || '',
                          projectCode: prj?.projectId || '',
                          projectName: prj?.name || '',
                        });
                      }}
                      style={{
                        backgroundColor: '#FFFFFF',
                        border: '1px solid #E2D2DD',
                        borderRadius: '8px',
                        padding: '4px 9px',
                        fontSize: '11.5px',
                        fontWeight: 700,
                        color: '#3E103E',
                        outline: 'none',
                        cursor: 'pointer',
                      }}
                    >
                      <option value="">Link to Project...</option>
                      {projects.map((p) => (
                        <option key={p._id || p.projectId} value={p.projectId || p._id}>
                          {p.projectId} — {p.name}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </div>

              {/* Chat Messages Container */}
              <div
                style={{
                  flex: 1,
                  overflowY: 'auto',
                  padding: '20px',
                  backgroundColor: '#FAF7F9',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '14px',
                }}
              >
                {activeReplies.map((msg: any, mIdx: number) => {
                  const isAiMsg = msg.senderName === 'AI Support Assistant' || String(msg.message || msg.text || '').startsWith('🤖');
                  const isUser = (!msg.senderRole || msg.senderRole === 'Customer') && !isAiMsg;
                  const displaySender = msg.senderName || (isUser ? safeCustomerName : 'Vikram Mehta (Support Lead)');
                  const displayMob = msg.senderMobile || (isUser ? activeTicket.raisedByMobile || safeMobile : '');

                  return (
                    <div
                      key={msg._id || mIdx}
                      style={{
                        display: 'flex',
                        justifyContent: isUser ? 'flex-end' : 'flex-start',
                        alignItems: 'flex-end',
                        gap: '10px',
                      }}
                    >
                      {!isUser && (
                        <div
                          style={{
                            width: '32px',
                            height: '32px',
                            borderRadius: '50%',
                            backgroundColor: '#3E103E',
                            color: '#F5E8CD',
                            fontWeight: 900,
                            fontSize: '11px',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            flexShrink: 0,
                          }}
                        >
                          {displaySender.slice(0, 2).toUpperCase()}
                        </div>
                      )}

                      <div
                        style={{
                          maxWidth: '75%',
                          background: isUser
                            ? 'linear-gradient(135deg, #803160 0%, #5B1E43 100%)'
                            : '#FFFFFF',
                          color: isUser ? '#FFFFFF' : '#0F172A',
                          padding: '12px 16px',
                          borderRadius: isUser ? '16px 16px 4px 16px' : '16px 16px 16px 4px',
                          border: isUser ? 'none' : '1px solid #EFE4EC',
                          boxShadow: '0 3px 12px rgba(62, 16, 62, 0.06)',
                        }}
                      >
                        <div
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: '8px',
                            flexWrap: 'wrap',
                            fontSize: '10.5px',
                            fontWeight: 800,
                            marginBottom: '5px',
                            color: isUser ? '#F5E8CD' : '#803160',
                          }}
                        >
                          <span>{displaySender}</span>
                          {displayMob && (
                            <span
                              style={{
                                backgroundColor: isUser ? 'rgba(255,255,255,0.16)' : '#FAF2F7',
                                padding: '1px 6px',
                                borderRadius: '6px',
                                fontSize: '10px',
                              }}
                            >
                              {displayMob}
                            </span>
                          )}
                          <span style={{ opacity: 0.75, fontWeight: 600 }}>• {formatTime(msg.createdAt)}</span>
                        </div>
                        <div style={{ fontSize: '13px', lineHeight: '1.5', whiteSpace: 'pre-wrap' }}>{msg.message}</div>
                      </div>
                    </div>
                  );
                })}
                {aiTyping && (
                  <div style={{ display: 'flex', justifyContent: 'flex-start', marginBottom: '12px' }}>
                    <div style={{ background: '#F5F3FF', border: '1px solid #C7D2FE', borderRadius: '14px', padding: '9px 14px', fontSize: '12px', fontWeight: 700, color: '#4338CA' }}>
                      ✨ AI Support Assistant is typing...
                    </div>
                  </div>
                )}
                <div ref={chatEndRef} />
              </div>

              {/* Chat Input Bar with Name + Mobile Audit Controls */}
              <form
                onSubmit={handleSendChat}
                style={{
                  padding: '12px 16px',
                  backgroundColor: '#FFFFFF',
                  borderTop: '1px solid #F0E4EC',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '8px',
                }}
              >
                {/* Compact Identity Strip */}
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap', fontSize: '11px' }}>
                  <span style={{ fontWeight: 800, color: '#803160' }}>Logged Chat User:</span>
                  <input
                    type="text"
                    value={chatSenderName}
                    onChange={(e) => setChatSenderName(e.target.value)}
                    placeholder="Your Name"
                    required
                    style={{
                      backgroundColor: '#FAF7F9',
                      border: '1px solid #EFE4EC',
                      borderRadius: '6px',
                      padding: '3px 8px',
                      fontSize: '11.5px',
                      fontWeight: 700,
                      color: '#0F172A',
                      width: '140px',
                      outline: 'none',
                    }}
                  />
                  <input
                    type="text"
                    value={chatSenderMobile}
                    onChange={(e) => setChatSenderMobile(e.target.value)}
                    placeholder="Mobile Number *"
                    required
                    style={{
                      backgroundColor: '#FAF7F9',
                      border: '1px solid #EFE4EC',
                      borderRadius: '6px',
                      padding: '3px 8px',
                      fontSize: '11.5px',
                      fontWeight: 700,
                      color: '#0F172A',
                      width: '145px',
                      outline: 'none',
                    }}
                  />
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                  <input
                    type="text"
                    value={chatInput}
                    onChange={(e) => setChatInput(e.target.value)}
                    placeholder={`Reply on ${activeTicket.ticketId || 'ticket'} as ${chatSenderName || safeCustomerName}...`}
                    className="input-focus-glow"
                    style={{
                      flex: 1,
                      backgroundColor: '#FAF7F9',
                      border: '1px solid #EFE4EC',
                      borderRadius: '10px',
                      padding: '10px 14px',
                      fontSize: '13px',
                      outline: 'none',
                      color: '#0F172A',
                    }}
                  />

                  <button
                    type="submit"
                    disabled={sendingChat}
                    className="btn-hover-lift"
                    style={{
                      background: 'linear-gradient(135deg, #9C3E77 0%, #3E103E 100%)',
                      color: '#FFFFFF',
                      border: 'none',
                      borderRadius: '10px',
                      padding: '10px 18px',
                      fontSize: '12.5px',
                      fontWeight: 800,
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '6px',
                      boxShadow: '0 4px 12px rgba(62, 16, 62, 0.28)',
                    }}
                  >
                    <Send size={14} />
                    <span>{sendingChat ? 'Sending...' : 'Send'}</span>
                  </button>
                </div>
              </form>
            </>
          ) : (
            <div style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '32px', textAlign: 'center', backgroundColor: '#FAF7F9' }}>
              <div style={{ width: '64px', height: '64px', borderRadius: '18px', background: 'linear-gradient(135deg, #FAF2F7 0%, #FAF5EA 100%)', border: '1px solid #E8D5B0', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#803160', marginBottom: '14px' }}>
                <Headphones size={30} />
              </div>
              <h3 style={{ margin: '0 0 6px', fontSize: '18px', fontWeight: 900, color: '#3E103E' }}>
                Create a Support Ticket to Start Live Chat
              </h3>
              <p style={{ margin: '0 0 18px', fontSize: '13px', color: '#64748B', maxWidth: '420px', lineHeight: '1.5' }}>
                Every ticket and chat message is permanently linked to your user Name, Mobile Number, and SaaS Tenant ID in MongoDB Atlas.
              </p>
              <button
                type="button"
                onClick={handleOpenCreateModal}
                className="btn-hover-lift"
                style={{
                  background: 'linear-gradient(135deg, #9C3E77 0%, #3E103E 100%)',
                  color: '#FFFFFF',
                  border: 'none',
                  borderRadius: '12px',
                  padding: '11px 22px',
                  fontSize: '13px',
                  fontWeight: 800,
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                }}
              >
                <Plus size={16} />
                <span>Create First Support Ticket</span>
              </button>
            </div>
          )}
        </div>
      </div>

      {/* 4. CREATE SUPPORT TICKET MODAL */}
      {createModalOpen && (
        <div
          onClick={() => setCreateModalOpen(false)}
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(28, 6, 28, 0.68)',
            backdropFilter: 'blur(6px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 170,
            padding: '16px',
            boxSizing: 'border-box',
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="auth-card-anim"
            style={{
              backgroundColor: '#FFFFFF',
              borderRadius: '20px',
              maxWidth: '620px',
              width: '100%',
              maxHeight: '90vh',
              display: 'flex',
              flexDirection: 'column',
              overflow: 'hidden',
              boxShadow: '0 24px 60px rgba(62, 16, 62, 0.35)',
              border: '1px solid #F0E4EC',
            }}
          >
            <div
              style={{
                background: 'linear-gradient(135deg, #3E103E 0%, #581845 100%)',
                borderBottom: '2.5px solid #B58A45',
                padding: '16px 22px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                color: '#FFFFFF',
              }}
            >
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <Sparkles size={13} color="#D4AF37" />
                  <span style={{ fontSize: '11px', fontWeight: 900, color: '#D4AF37', textTransform: 'uppercase' }}>
                    Enterprise Support Desk
                  </span>
                </div>
                <h3 style={{ margin: '3px 0 0', fontSize: '17px', fontWeight: 900 }}>
                  Raise Support Ticket &amp; Start Live Chat
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setCreateModalOpen(false)}
                style={{
                  background: 'rgba(255,255,255,0.12)',
                  border: '1px solid rgba(255,255,255,0.2)',
                  borderRadius: '10px',
                  color: '#FFFFFF',
                  width: '34px',
                  height: '34px',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <X size={18} />
              </button>
            </div>

            <form
              onSubmit={handleSubmitNewSupportTicket}
              style={{ overflowY: 'auto', padding: '22px', display: 'flex', flexDirection: 'column', gap: '14px' }}
            >
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '12px' }}>
                <div>
                  <label style={{ display: 'flex', alignItems: 'center', gap: '5px', fontSize: '11.5px', fontWeight: 800, color: '#334155', marginBottom: '5px' }}>
                    <User size={13} color="#803160" />
                    <span>Your Name *</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={ticketName}
                    onChange={(e) => setTicketName(e.target.value)}
                    placeholder="Enter your full name"
                    className="input-focus-glow"
                    style={{ width: '100%', boxSizing: 'border-box', backgroundColor: '#FAF7F9', border: '1px solid #F0E4EC', borderRadius: '10px', padding: '9px 12px', fontSize: '12.5px', fontWeight: 700, outline: 'none' }}
                  />
                </div>

                <div>
                  <label style={{ display: 'flex', alignItems: 'center', gap: '5px', fontSize: '11.5px', fontWeight: 800, color: '#334155', marginBottom: '5px' }}>
                    <Phone size={13} color="#16A36A" />
                    <span>Mobile Number *</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={ticketMobile}
                    onChange={(e) => setTicketMobile(e.target.value)}
                    placeholder="e.g. +91 98765 43210"
                    className="input-focus-glow"
                    style={{ width: '100%', boxSizing: 'border-box', backgroundColor: '#FAF7F9', border: '1px solid #F0E4EC', borderRadius: '10px', padding: '9px 12px', fontSize: '12.5px', fontWeight: 700, outline: 'none' }}
                  />
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '12px' }}>
                <div>
                  <label style={{ display: 'flex', alignItems: 'center', gap: '5px', fontSize: '11.5px', fontWeight: 800, color: '#334155', marginBottom: '5px' }}>
                    <Briefcase size={13} color="#2563EB" />
                    <span>Related Project / Deliverable</span>
                  </label>
                  <select
                    value={ticketProjectId}
                    onChange={(e) => setTicketProjectId(e.target.value)}
                    style={{ width: '100%', boxSizing: 'border-box', backgroundColor: '#FAF7F9', border: '1px solid #F0E4EC', borderRadius: '10px', padding: '9px 10px', fontSize: '12.5px', fontWeight: 700, color: '#0F172A', outline: 'none' }}
                  >
                    <option value="">General / All Projects</option>
                    {projects.map((p) => (
                      <option key={p._id || p.projectId} value={p._id || p.projectId}>
                        {p.projectId} — {p.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label style={{ display: 'flex', alignItems: 'center', gap: '5px', fontSize: '11.5px', fontWeight: 800, color: '#334155', marginBottom: '5px' }}>
                    <Link2 size={13} color="#B58A45" />
                    <span>Related Project Enquiry (Optional)</span>
                  </label>
                  <select
                    value={ticketEnquiryRef}
                    onChange={(e) => setTicketEnquiryRef(e.target.value)}
                    style={{ width: '100%', boxSizing: 'border-box', backgroundColor: '#FAF7F9', border: '1px solid #F0E4EC', borderRadius: '10px', padding: '9px 10px', fontSize: '12.5px', fontWeight: 700, color: '#0F172A', outline: 'none' }}
                  >
                    <option value="">None / Direct Support Ticket</option>
                    {enquiryList.map((eq) => {
                      const ref = eq.ticketId || eq.ticketNumber || eq._id;
                      return (
                        <option key={eq._id || ref} value={ref}>
                          {ref} — {(eq.title || eq.subject || '').slice(0, 42)}
                        </option>
                      );
                    })}
                  </select>
                </div>
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '11.5px', fontWeight: 800, color: '#334155', marginBottom: '5px' }}>
                  Ticket Subject / Issue Summary *
                </label>
                <input
                  type="text"
                  required
                  value={ticketSubject}
                  onChange={(e) => setTicketSubject(e.target.value)}
                  placeholder="e.g. Login token timeout or Invoice GST PDF issue"
                  className="input-focus-glow"
                  style={{ width: '100%', boxSizing: 'border-box', backgroundColor: '#FAF7F9', border: '1px solid #F0E4EC', borderRadius: '10px', padding: '10px 12px', fontSize: '13px', fontWeight: 700, outline: 'none' }}
                />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '11.5px', fontWeight: 800, color: '#334155', marginBottom: '5px' }}>
                    Support Category
                  </label>
                  <select
                    value={ticketCategory}
                    onChange={(e) => setTicketCategory(e.target.value)}
                    style={{ width: '100%', boxSizing: 'border-box', backgroundColor: '#FAF7F9', border: '1px solid #F0E4EC', borderRadius: '10px', padding: '9px 10px', fontSize: '12.5px', fontWeight: 700, outline: 'none' }}
                  >
                    <option value="Technical">Technical Support</option>
                    <option value="Bug">Bug / Defect Report</option>
                    <option value="Billing">Billing &amp; Invoices</option>
                    <option value="Account">Account &amp; Access</option>
                    <option value="Feature Request">Feature Request</option>
                  </select>
                </div>

                <div>
                  <label style={{ display: 'block', fontSize: '11.5px', fontWeight: 800, color: '#334155', marginBottom: '5px' }}>
                    Urgency Priority
                  </label>
                  <select
                    value={ticketPriority}
                    onChange={(e) => setTicketPriority(e.target.value)}
                    style={{ width: '100%', boxSizing: 'border-box', backgroundColor: '#FAF7F9', border: '1px solid #F0E4EC', borderRadius: '10px', padding: '9px 10px', fontSize: '12.5px', fontWeight: 700, outline: 'none' }}
                  >
                    <option value="Critical">Critical (15-Min SLA)</option>
                    <option value="High">High</option>
                    <option value="Medium">Medium</option>
                    <option value="Low">Low</option>
                  </select>
                </div>
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '11.5px', fontWeight: 800, color: '#334155', marginBottom: '5px' }}>
                  Describe Your Issue (Starts Ticket Chat) *
                </label>
                <textarea
                  rows={4}
                  required
                  value={ticketMessage}
                  onChange={(e) => setTicketMessage(e.target.value)}
                  placeholder="Write your query so our support engineer can reply directly in this ticket thread..."
                  className="input-focus-glow"
                  style={{ width: '100%', boxSizing: 'border-box', backgroundColor: '#FAF7F9', border: '1px solid #F0E4EC', borderRadius: '10px', padding: '10px 12px', fontSize: '12.5px', outline: 'none', resize: 'vertical' }}
                />
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', borderTop: '1px solid #F0E4EC', paddingTop: '14px' }}>
                <button
                  type="button"
                  onClick={() => setCreateModalOpen(false)}
                  style={{ backgroundColor: '#FAF7F9', border: '1px solid #E2E8F0', color: '#64748B', padding: '9px 18px', borderRadius: '10px', fontSize: '12.5px', fontWeight: 700, cursor: 'pointer' }}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submittingTicket}
                  className="btn-hover-lift"
                  style={{
                    background: 'linear-gradient(135deg, #9C3E77 0%, #803160 100%)',
                    border: 'none',
                    color: '#FFFFFF',
                    padding: '9px 22px',
                    borderRadius: '10px',
                    fontSize: '12.5px',
                    fontWeight: 800,
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '6px',
                  }}
                >
                  <Check size={15} />
                  <span>{submittingTicket ? 'Creating...' : 'Create Ticket & Open Chat'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
