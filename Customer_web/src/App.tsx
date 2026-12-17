import { useState, useEffect, useRef } from 'react';
import type { CustomerDashboardData } from './types/crm';
import { createEmptyDashboard } from './types/crm';
import { API_BASE_URL } from './config/api';

// Highly modular Component Imports
import { AuthScreen } from './components/AuthScreen';
import { Sidebar } from './components/Sidebar';
import { Topbar } from './components/Topbar';
import { MetricCardsGrid } from './components/MetricCardsGrid';
import { FinancialTrendGraph } from './components/FinancialTrendGraph';
import { QuickAccessRow } from './components/QuickAccessRow';
import { ProjectsSection } from './components/ProjectsSection';
import type { ProjectFormPayload } from './components/ProjectsSection';
import { ServicesHubGrid } from './components/ServicesHubGrid';
import { BillingView } from './components/BillingView';
import { ProfileView } from './components/ProfileView';
import type { ProfileUpdatePayload } from './components/ProfileView';
import { SubScreenRouter } from './components/SubScreenRouter';
import type { SupportTicketPayload } from './components/SupportHelpDeskView';
import type { CreateQuotationPayload, RespondQuotationPayload } from './components/QuotationsView';
import type { CreateMeetingPayload, RespondMeetingPayload } from './components/MeetingsView';
import type { CreateDocumentPayload, RespondDocumentPayload } from './components/DocumentsView';
import type { CreateContractPayload, RespondContractPayload } from './components/ContractsView';
import type { PortalSettingsPayload, ChangePasswordPayload } from './components/SettingsView';
import { Modals } from './components/Modals';
import type { EnquiryPayload } from './components/Modals';

type MainTab = 'home' | 'projects' | 'services' | 'billing' | 'profile';
type ServiceSubScreen = 'none' | 'quotes' | 'meetings' | 'documents' | 'contracts' | 'feedback' | 'tickets' | 'helpdesk' | 'settings';

export default function App() {
  const [currentUser, setCurrentUser] = useState<any>(null);
  const [authToken, setAuthToken] = useState<string | null>(null);
  const [, setLoading] = useState(false);

  const [activeTab, setActiveTab] = useState<MainTab>('home');
  const [subScreen, setSubScreen] = useState<ServiceSubScreen>('none');
  const [data, setData] = useState<CustomerDashboardData>(createEmptyDashboard());

  // Mobile drawer state
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);

  // Modals state
  const [ticketModalOpen, setTicketModalOpen] = useState(false);
  const [feedbackModalOpen, setFeedbackModalOpen] = useState(false);

  // Settings state
  const [whatsappNotifications, setWhatsappNotifications] = useState(true);
  const [emailAlerts, setEmailAlerts] = useState(true);
  const mainScrollRef = useRef<HTMLElement | null>(null);

  // Reset scroll to top cleanly when switching tabs or sub-screens
  useEffect(() => {
    if (mainScrollRef.current) {
      mainScrollRef.current.scrollTop = 0;
    }
  }, [activeTab, subScreen]);

  // Responsive listener for window resize
  useEffect(() => {
    const handleResize = () => {
      if (window.innerWidth > 992) {
        setMobileSidebarOpen(false);
      }
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  // Fetch Dashboard from Backend
  const fetchDashboard = async (token = authToken, user = currentUser) => {
    try {
      setLoading(true);
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (token) headers['Authorization'] = `Bearer ${token}`;

      const custId = user?.customerId?._id || user?.customerId?.customerId || user?.customerId;
      const queryParam = custId ? `?customerId=${custId}` : '';

      // Load local customer saved enquiries, projects, quotations, invoices & meetings (fallback cache)
      const userKey = user?.email || user?._id || 'guest_user';
      let cachedEnquiries: any[] = [];
      let cachedProjects: any[] = [];
      let cachedQuotations: any[] = [];
      let cachedInvoices: any[] = [];
      let cachedMeetings: any[] = [];
      let cachedDocuments: any[] = [];
      let cachedContracts: any[] = [];
      let cachedProfile: any = null;
      try {
        const stored = localStorage.getItem(`crm_enquiries_${userKey}`);
        if (stored) cachedEnquiries = JSON.parse(stored);
        const storedPrj = localStorage.getItem(`crm_projects_${userKey}`);
        if (storedPrj) cachedProjects = JSON.parse(storedPrj);
        const storedQtn = localStorage.getItem(`crm_quotations_${userKey}`);
        if (storedQtn) cachedQuotations = JSON.parse(storedQtn);
        const storedInv = localStorage.getItem(`crm_invoices_${userKey}`);
        if (storedInv) cachedInvoices = JSON.parse(storedInv);
        const storedMtg = localStorage.getItem(`crm_meetings_${userKey}`);
        if (storedMtg) cachedMeetings = JSON.parse(storedMtg);
        const storedDoc = localStorage.getItem(`crm_documents_${userKey}`);
        if (storedDoc) cachedDocuments = JSON.parse(storedDoc);
        const storedCon = localStorage.getItem(`crm_contracts_${userKey}`);
        if (storedCon) cachedContracts = JSON.parse(storedCon);
        const storedProf = localStorage.getItem(`crm_profile_${userKey}`);
        if (storedProf) cachedProfile = JSON.parse(storedProf);
      } catch {
        // ignore storage error
      }

      const res = await fetch(`${API_BASE_URL}/crm/portal/dashboard${queryParam}`, { headers });
      if (res.ok) {
        const json = await res.json();
        if (json.success && json.data) {
          // Merge backend tickets with local cache if backend is empty or newly logged in
          const backendTickets = json.data.tickets || [];
          const existingIds = new Set(backendTickets.map((t: any) => t._id || t.ticketId));
          const mergedTickets = [
            ...backendTickets,
            ...cachedEnquiries.filter(c => !existingIds.has(c._id) && !existingIds.has(c.ticketId))
          ];

          const backendProjects = json.data.activeProjects || [];
          const backendCompleted = json.data.completedProjects || [];
          const existingPrjIds = new Set([
            ...backendProjects.map((p: any) => p._id || p.projectId),
            ...backendCompleted.map((p: any) => p._id || p.projectId),
          ]);
          const mergedActiveProjects = [
            ...backendProjects,
            ...cachedProjects.filter(
              (p: any) => p.status !== 'Completed' && !existingPrjIds.has(p._id) && !existingPrjIds.has(p.projectId)
            ),
          ];

          const backendQuotations = json.data.quotations || [];
          const existingQtnIds = new Set(backendQuotations.map((q: any) => q._id || q.quotationNumber));
          const mergedQuotations = [
            ...backendQuotations,
            ...cachedQuotations.filter(
              (q: any) => !existingQtnIds.has(q._id) && !existingQtnIds.has(q.quotationNumber)
            ),
          ];

          const backendInvoices = json.data.invoices || [];
          const existingInvIds = new Set(backendInvoices.map((i: any) => i._id || i.invoiceNumber));
          const mergedInvoices = [
            ...backendInvoices,
            ...cachedInvoices.filter(
              (i: any) => !existingInvIds.has(i._id) && !existingInvIds.has(i.invoiceNumber)
            ),
          ];

          const backendMeetings = json.data.upcomingMeetings || [];
          const existingMtgIds = new Set(backendMeetings.map((m: any) => m._id || m.meetingId));
          const mergedMeetings = [
            ...backendMeetings,
            ...cachedMeetings.filter(
              (m: any) => !existingMtgIds.has(m._id) && !existingMtgIds.has(m.meetingId)
            ),
          ];

          const backendDocuments = json.data.documents || [];
          const existingDocIds = new Set(backendDocuments.map((d: any) => d._id || d.documentId));
          const mergedDocuments = [
            ...backendDocuments,
            ...cachedDocuments.filter(
              (d: any) => !existingDocIds.has(d._id) && !existingDocIds.has(d.documentId)
            ),
          ];

          const backendContracts = json.data.contracts || [];
          const existingConIds = new Set(backendContracts.map((c: any) => c._id || c.contractNumber));
          const mergedContracts = [
            ...backendContracts,
            ...cachedContracts.filter(
              (c: any) => !existingConIds.has(c._id) && !existingConIds.has(c.contractNumber)
            ),
          ];

          if (json.data.customer?.communicationPreferences) {
            if (typeof json.data.customer.communicationPreferences.whatsappConsent === 'boolean') {
              setWhatsappNotifications(json.data.customer.communicationPreferences.whatsappConsent);
            }
            if (typeof json.data.customer.communicationPreferences.emailConsent === 'boolean') {
              setEmailAlerts(json.data.customer.communicationPreferences.emailConsent);
            }
          }

          setData({
            ...json.data,
            customer: {
              ...(cachedProfile || {}),
              ...json.data.customer,
              communicationPreferences: {
                ...(cachedProfile?.communicationPreferences || {}),
                ...(json.data.customer?.communicationPreferences || {}),
              },
              portalSecuritySettings: {
                ...(cachedProfile?.portalSecuritySettings || {}),
                ...(json.data.customer?.portalSecuritySettings || {}),
              },
              companyName:
                json.data.customer?.companyName && json.data.customer.companyName !== 'Na'
                  ? json.data.customer.companyName
                  : cachedProfile?.companyName || json.data.customer?.companyName,
            },
            activeProjects: mergedActiveProjects,
            tickets: mergedTickets,
            quotations: mergedQuotations,
            invoices: mergedInvoices,
            upcomingMeetings: mergedMeetings,
            documents: mergedDocuments,
            contracts: mergedContracts,
            kpis: {
              ...json.data.kpis,
              activeProjectsCount: mergedActiveProjects.length,
              openTicketsCount: mergedTickets.filter((t: any) => t.status !== 'Resolved' && t.status !== 'Closed').length,
              upcomingMeetingsCount: mergedMeetings.filter((m: any) => !['Completed', 'Cancelled'].includes(m.status)).length,
              documentsCount: mergedDocuments.length,
              contractsCount: mergedContracts.length
            }
          });
          return;
        }
      }

      // If backend offline or empty, use cached data
      if (
        cachedEnquiries.length > 0 ||
        cachedProjects.length > 0 ||
        cachedQuotations.length > 0 ||
        cachedInvoices.length > 0 ||
        cachedMeetings.length > 0 ||
        cachedDocuments.length > 0 ||
        cachedContracts.length > 0 ||
        Boolean(cachedProfile)
      ) {
        setData(prev => ({
          ...prev,
          customer: cachedProfile ? { ...prev.customer, ...cachedProfile } : prev.customer,
          tickets: cachedEnquiries.length > 0 ? cachedEnquiries : prev.tickets,
          activeProjects: cachedProjects.length > 0 ? cachedProjects.filter((p: any) => p.status !== 'Completed') : prev.activeProjects,
          completedProjects: cachedProjects.length > 0 ? cachedProjects.filter((p: any) => p.status === 'Completed') : prev.completedProjects,
          quotations: cachedQuotations.length > 0 ? cachedQuotations : prev.quotations,
          invoices: cachedInvoices.length > 0 ? cachedInvoices : prev.invoices,
          upcomingMeetings: cachedMeetings.length > 0 ? cachedMeetings : prev.upcomingMeetings,
          documents: cachedDocuments.length > 0 ? cachedDocuments : prev.documents,
          contracts: cachedContracts.length > 0 ? cachedContracts : prev.contracts,
          kpis: {
            ...prev.kpis,
            openTicketsCount: cachedEnquiries.length || prev.kpis.openTicketsCount,
            activeProjectsCount: cachedProjects.filter((p: any) => p.status !== 'Completed').length || prev.kpis.activeProjectsCount,
            upcomingMeetingsCount: cachedMeetings.filter((m: any) => !['Completed', 'Cancelled'].includes(m.status)).length || prev.kpis.upcomingMeetingsCount,
            documentsCount: cachedDocuments.length || prev.kpis.documentsCount,
            contractsCount: cachedContracts.length || prev.kpis.contractsCount
          }
        }));
      }
} catch (err) {
  console.log('[Web Fetch Error]', err);
} finally {
  setLoading(false);
}
  };

useEffect(() => {
  if (!authToken || !currentUser) return;
  const refreshPortal = () => {
    if (document.visibilityState === 'visible') void fetchDashboard(authToken, currentUser);
  };
  const timer = window.setInterval(refreshPortal, 30_000);
  window.addEventListener('focus', refreshPortal);
  return () => {
    window.clearInterval(timer);
    window.removeEventListener('focus', refreshPortal);
  };
}, [authToken, currentUser]);

const handleLoginSuccess = (user: any, token: string) => {
  setCurrentUser(user);
  setAuthToken(token);
  try {
    localStorage.setItem('crm_auth_token', token);
    localStorage.setItem('crm_auth_user', JSON.stringify(user));
  } catch {
    // ignore
  }
  setData(createEmptyDashboard(user));
  fetchDashboard(token, user);
};

const handleLogout = () => {
  if (window.confirm('Are you sure you want to log out from Customer Portal?')) {
    setCurrentUser(null);
    setAuthToken(null);
    try {
      localStorage.removeItem('crm_auth_token');
      localStorage.removeItem('crm_auth_user');
    } catch {
      // ignore
    }
    setActiveTab('home');
    setSubScreen('none');
  }
};

const handleCreateQuotation = async (payload: CreateQuotationPayload) => {
  const custId = currentUser?.customerId?._id || currentUser?.customerId?.customerId || currentUser?.customerId;
  const userKey = currentUser?.email || currentUser?._id || 'guest_user';

  let subtotal = 0;
  let discountTotal = 0;
  let taxTotal = 0;
  const computedLines = payload.lineItems.map((it) => {
    const qty = Math.max(1, Number(it.quantity) || 1);
    const rate = Math.max(0, Number(it.unitPrice) || 0);
    const discPct = Math.min(100, Math.max(0, Number(it.discount) || 0));
    const gstPct = Math.max(0, Number(it.taxPercent) || 0);
    const base = qty * rate;
    const discAmt = (base * discPct) / 100;
    const taxable = base - discAmt;
    const taxAmt = (taxable * gstPct) / 100;
    const lineTotal = Math.round(taxable + taxAmt);
    subtotal += base;
    discountTotal += discAmt;
    taxTotal += taxAmt;
    return { ...it, total: lineTotal };
  });
  const totalAmount = Math.round(subtotal - discountTotal + taxTotal);
  const validUntil = new Date(Date.now() + (payload.validDays || 30) * 86400000).toISOString();

  let savedQuote: any = {
    _id: `qtn_${Date.now()}`,
    quotationNumber: `QTN-${Math.floor(2000 + Math.random() * 7999)}`,
    title: payload.title,
    product: payload.product,
    preparedByName: 'Vikram Mehta (Account Director)',
    quotationDate: new Date().toISOString(),
    validUntil,
    subtotal: Math.round(subtotal),
    discountTotal: Math.round(discountTotal),
    taxTotal: Math.round(taxTotal),
    totalAmount,
    lineItems: computedLines,
    paymentMilestones: [
      { title: '40% Project Kickoff & Architecture Advance', percentage: 40, amount: Math.round(totalAmount * 0.4), dueUpon: 'On Quote E-Sign Acceptance' },
      { title: '40% Core Delivery & UAT Milestone', percentage: 40, amount: Math.round(totalAmount * 0.4), dueUpon: 'Upon Staging UAT Sign-off' },
      { title: '20% Final Production Go-Live & Handover', percentage: 20, amount: totalAmount - Math.round(totalAmount * 0.4) * 2, dueUpon: 'Upon Production Launch' },
    ],
    termsAndConditions: payload.termsAndConditions,
    status: 'Sent',
    negotiationHistory: [],
  };

  try {
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (authToken) headers['Authorization'] = `Bearer ${authToken}`;
    const res = await fetch(`${API_BASE_URL}/crm/quotations`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        customerId: custId,
        customerEmail: currentUser?.email,
        title: payload.title,
        product: payload.product,
        preparedByName: 'Vikram Mehta (Account Director)',
        validDays: payload.validDays,
        lineItems: payload.lineItems,
        termsAndConditions: payload.termsAndConditions,
        status: 'Sent',
      }),
    });
    if (res.ok) {
      const json = await res.json();
      if (json.success && json.data) {
        savedQuote = json.data;
      }
    }
  } catch {
    // fallback cached locally
  }

  setData((prev) => {
    const nextQuotes = [savedQuote, ...prev.quotations];
    try {
      localStorage.setItem(`crm_quotations_${userKey}`, JSON.stringify(nextQuotes));
    } catch {
      // ignore storage error
    }
    return { ...prev, quotations: nextQuotes };
  });
};

const handleRespondQuotation = async (id: string, payload: RespondQuotationPayload) => {
  const userKey = currentUser?.email || currentUser?._id || 'guest_user';
  const nextStatus =
    payload.action === 'accept'
      ? 'Accepted'
      : payload.action === 'revise'
        ? 'Revised'
        : 'Rejected';

  let backendQuote: any = null;
  let convertedProject: any = null;
  let convertedInvoice: any = null;

  try {
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (authToken) headers['Authorization'] = `Bearer ${authToken}`;
    const res = await fetch(`${API_BASE_URL}/crm/portal/quotations/${id}/respond`, {
      method: 'POST',
      headers,
      body: JSON.stringify(payload),
    });
    if (res.ok) {
      const json = await res.json();
      if (json.success) {
        backendQuote = json.data;
        convertedProject = json.convertedProject || null;
        convertedInvoice = json.convertedInvoice || null;
      }
    }
  } catch {
    // offline safe
  }

  setData((prev) => {
    const targetQuote = prev.quotations.find((q) => q._id === id);
    const nextQuotations = prev.quotations.map((q) => {
      if (q._id !== id) return q;
      if (backendQuote) return { ...q, ...backendQuote };
      const history = Array.isArray(q.negotiationHistory) ? [...q.negotiationHistory] : [];
      if (payload.action === 'revise' && payload.reason) {
        history.push({
          actor: payload.signedByName || prev.customer?.name || 'Client',
          action: 'Revision Requested',
          note: payload.reason,
          targetBudget: payload.targetBudget,
          timestamp: new Date().toISOString(),
        });
      }
      return {
        ...q,
        status: nextStatus,
        rejectionReason: payload.action === 'reject' ? payload.reason : q.rejectionReason,
        revisionNotes: payload.action === 'revise' ? payload.reason : q.revisionNotes,
        negotiationHistory: history,
        clientSignature:
          payload.action === 'accept'
            ? {
              signedByName: payload.signedByName || prev.customer?.name || 'Authorized Signatory',
              signedByMobile: payload.signedByMobile || prev.customer?.mobile || '',
              signedAt: new Date().toISOString(),
              remarks: payload.reason || 'Approved via Customer Portal',
            }
            : q.clientSignature,
      };
    });

    let nextActiveProjects = prev.activeProjects;
    let nextInvoices = prev.invoices;

    if (payload.action === 'accept' && targetQuote) {
      const prjToAdd = convertedProject || (
        !targetQuote.convertedProject
          ? {
            _id: `prj_qtn_${Date.now()}`,
            projectId: `PRJ-${Math.floor(3000 + Math.random() * 6999)}`,
            title: targetQuote.title || targetQuote.product || `Delivery — ${targetQuote.quotationNumber}`,
            status: 'In Progress',
            priority: 'High',
            progressPercentage: 10,
            budget: Number(targetQuote.totalAmount) || 0,
            deadline: new Date(Date.now() + 45 * 86400000).toISOString(),
            milestones: [
              { title: 'Architecture & Sprint Kickoff', isCompleted: false },
              { title: 'Core Module Build & Testing', isCompleted: false },
              { title: 'Client UAT & Final Handover', isCompleted: false },
            ],
          }
          : null
      );

      if (prjToAdd && !prev.activeProjects.some((p) => p._id === prjToAdd._id || p.projectId === prjToAdd.projectId)) {
        nextActiveProjects = [prjToAdd, ...prev.activeProjects];
      }

      const totalAmt = Number(targetQuote.totalAmount) || 0;
      const kickoffAmt = Math.round(totalAmt * 0.4) || totalAmt;
      const invToAdd = convertedInvoice || (
        !targetQuote.convertedInvoice
          ? {
            _id: `inv_qtn_${Date.now()}`,
            invoiceNumber: `INV-${Math.floor(5000 + Math.random() * 4999)}`,
            totalAmount: kickoffAmt,
            balanceDue: kickoffAmt,
            dueDate: new Date(Date.now() + 7 * 86400000).toISOString(),
            status: 'Issued',
          }
          : null
      );

      if (invToAdd && !prev.invoices.some((i) => i._id === invToAdd._id || i.invoiceNumber === invToAdd.invoiceNumber)) {
        nextInvoices = [invToAdd, ...prev.invoices];
      }
    }

    try {
      localStorage.setItem(`crm_quotations_${userKey}`, JSON.stringify(nextQuotations));
      localStorage.setItem(`crm_projects_${userKey}`, JSON.stringify(nextActiveProjects));
      localStorage.setItem(`crm_invoices_${userKey}`, JSON.stringify(nextInvoices));
    } catch {
      // ignore storage error
    }

    return {
      ...prev,
      quotations: nextQuotations,
      activeProjects: nextActiveProjects,
      invoices: nextInvoices,
      kpis: {
        ...prev.kpis,
        activeProjectsCount: nextActiveProjects.length,
      },
    };
  });

  if (payload.action === 'accept') {
    alert('Proposal E-Signed & Accepted! A Delivery Project and Kickoff Invoice have been generated automatically.');
  } else if (payload.action === 'revise') {
    alert('Revision request sent to your Account Director.');
  } else {
    alert('Commercial Proposal declined.');
  }
};

const handleCreateMeeting = async (payload: CreateMeetingPayload) => {
  const custId = currentUser?.customerId?._id || currentUser?.customerId?.customerId || currentUser?.customerId;
  const userKey = currentUser?.email || currentUser?._id || 'guest_user';
  const mtgNum = `MTG-${Math.floor(500 + Math.random() * 499)}`;
  const slug = `${mtgNum.toLowerCase()}-${Date.now().toString(36).slice(-3)}`;
  const defaultLink =
    payload.onlineMeetingLink ||
    (payload.platform === 'Google Meet'
      ? `https://meet.google.com/crm-${slug.slice(0, 4)}-xyz`
      : payload.platform === 'Zoom'
        ? `https://zoom.us/j/${Math.floor(1000000000 + Math.random() * 8999999999)}`
        : payload.platform === 'Microsoft Teams'
          ? `https://teams.microsoft.com/l/meetup-join/${slug}`
          : '');

  let savedMeeting: any = {
    _id: `mtg_${Date.now()}`,
    meetingId: mtgNum,
    title: payload.title,
    description: payload.description,
    meetingType: payload.meetingType,
    project: payload.projectId,
    projectCode: payload.projectCode,
    projectName: payload.projectName,
    hostName: payload.hostName,
    requestedByName: payload.requestedByName,
    requestedByMobile: payload.requestedByMobile,
    date: payload.date,
    startTime: payload.startTime,
    endTime: payload.endTime,
    timezone: 'IST (Asia/Kolkata)',
    platform: payload.platform,
    location: payload.platform,
    onlineMeetingLink: defaultLink,
    agendaItems: payload.agendaItems,
    actionItems: [],
    status: 'Scheduled',
  };

  try {
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (authToken) headers['Authorization'] = `Bearer ${authToken}`;
    const res = await fetch(`${API_BASE_URL}/crm/meetings`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        ...payload,
        customerId: custId,
        customerEmail: currentUser?.email,
        status: 'Scheduled',
      }),
    });
    if (res.ok) {
      const json = await res.json();
      if (json.success && json.data) {
        savedMeeting = json.data;
      }
    }
  } catch {
    // local fallback
  }

  setData((prev) => {
    const nextMeetings = [savedMeeting, ...prev.upcomingMeetings];
    try {
      localStorage.setItem(`crm_meetings_${userKey}`, JSON.stringify(nextMeetings));
    } catch {
      // ignore storage error
    }
    return {
      ...prev,
      upcomingMeetings: nextMeetings,
      kpis: {
        ...prev.kpis,
        upcomingMeetingsCount: nextMeetings.filter((m) => !['Completed', 'Cancelled'].includes(m.status)).length,
      },
    };
  });
};

const handleRespondMeeting = async (id: string, payload: RespondMeetingPayload) => {
  const userKey = currentUser?.email || currentUser?._id || 'guest_user';
  let backendMeeting: any = null;

  try {
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (authToken) headers['Authorization'] = `Bearer ${authToken}`;
    const res = await fetch(`${API_BASE_URL}/crm/meetings/${id}/respond`, {
      method: 'POST',
      headers,
      body: JSON.stringify(payload),
    });
    if (res.ok) {
      const json = await res.json();
      if (json.success && json.data) {
        backendMeeting = json.data;
      }
    }
  } catch {
    // offline safe
  }

  setData((prev) => {
    const nextMeetings = prev.upcomingMeetings.map((m: any) => {
      if (m._id !== id) return m;
      if (backendMeeting) return { ...m, ...backendMeeting };
      if (payload.action === 'confirm') return { ...m, status: 'Confirmed' };
      if (payload.action === 'reschedule') {
        const hist = Array.isArray(m.rescheduleHistory) ? [...m.rescheduleHistory] : [];
        hist.push({
          actor: payload.actorName || prev.customer?.name || 'Client',
          previousDate: m.date,
          previousTime: `${m.startTime}${m.endTime ? ` - ${m.endTime}` : ''}`,
          newDate: payload.date,
          newTime: `${payload.startTime} - ${payload.endTime}`,
          reason: payload.reason || 'Schedule updated',
          timestamp: new Date().toISOString(),
        });
        return {
          ...m,
          date: payload.date || m.date,
          startTime: payload.startTime || m.startTime,
          endTime: payload.endTime || m.endTime,
          rescheduleHistory: hist,
          status: 'Rescheduled',
        };
      }
      if (payload.action === 'complete') {
        return {
          ...m,
          status: 'Completed',
          momSummary: payload.momSummary,
          outcome: payload.outcome,
          actionItems: payload.actionItems || m.actionItems,
        };
      }
      if (payload.action === 'cancel') {
        return { ...m, status: 'Cancelled', cancellationReason: payload.reason };
      }
      if (payload.action === 'toggle_action_item' && typeof payload.actionItemIndex === 'number') {
        const acts = Array.isArray(m.actionItems) ? [...m.actionItems] : [];
        if (acts[payload.actionItemIndex]) {
          acts[payload.actionItemIndex] = {
            ...acts[payload.actionItemIndex],
            completed: !acts[payload.actionItemIndex].completed,
          };
        }
        return { ...m, actionItems: acts };
      }
      return m;
    });

    try {
      localStorage.setItem(`crm_meetings_${userKey}`, JSON.stringify(nextMeetings));
    } catch {
      // ignore storage error
    }

    return {
      ...prev,
      upcomingMeetings: nextMeetings,
      kpis: {
        ...prev.kpis,
        upcomingMeetingsCount: nextMeetings.filter((m) => !['Completed', 'Cancelled'].includes(m.status)).length,
      },
    };
  });
};

const handleCreateDocument = async (payload: CreateDocumentPayload) => {
  const custId = currentUser?.customerId?._id || currentUser?.customerId?.customerId || currentUser?.customerId;
  const userKey = currentUser?.email || currentUser?._id || 'guest_user';
  const docNum = `DOC-${Math.floor(100 + Math.random() * 899)}`;

  let savedDoc: any = {
    _id: `doc_${Date.now()}`,
    documentId: docNum,
    title: payload.title,
    description: payload.description,
    category: payload.category,
    project: payload.projectId,
    projectCode: payload.projectCode,
    projectName: payload.projectName,
    fileName: payload.fileName,
    fileUrl: payload.fileUrl,
    fileSize: payload.fileSize,
    fileType: payload.fileType,
    version: payload.version || 'v1.0',
    isConfidential: payload.isConfidential,
    uploadedByName: payload.uploadedByName,
    uploadedByMobile: payload.uploadedByMobile,
    expiryDate: payload.expiryDate,
    createdAt: new Date().toISOString(),
    status: 'Pending Verification',
    versionHistory: [],
  };

  try {
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (authToken) headers['Authorization'] = `Bearer ${authToken}`;
    const res = await fetch(`${API_BASE_URL}/crm/documents`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        ...payload,
        customerId: custId,
        customerEmail: currentUser?.email,
        status: 'Pending Verification',
      }),
    });
    if (res.ok) {
      const json = await res.json();
      if (json.success && json.data) {
        savedDoc = json.data;
      }
    }
  } catch {
    // local fallback
  }

  setData((prev) => {
    const currentDocs = Array.isArray(prev.documents) ? prev.documents : [];
    const nextDocs = [savedDoc, ...currentDocs];
    try {
      localStorage.setItem(`crm_documents_${userKey}`, JSON.stringify(nextDocs));
    } catch {
      // ignore storage quota error
    }
    return {
      ...prev,
      documents: nextDocs,
      kpis: {
        ...prev.kpis,
        documentsCount: nextDocs.length,
      },
    };
  });
};

const handleRespondDocument = async (id: string, payload: RespondDocumentPayload) => {
  const userKey = currentUser?.email || currentUser?._id || 'guest_user';
  let backendDoc: any = null;

  try {
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (authToken) headers['Authorization'] = `Bearer ${authToken}`;
    const res = await fetch(`${API_BASE_URL}/crm/documents/${id}/action`, {
      method: 'POST',
      headers,
      body: JSON.stringify(payload),
    });
    if (res.ok) {
      const json = await res.json();
      if (json.success && json.data) {
        backendDoc = json.data;
      }
    }
  } catch {
    // offline safe
  }

  setData((prev) => {
    const currentDocs = Array.isArray(prev.documents) ? prev.documents : [];
    const nextDocs = currentDocs.map((d: any) => {
      if (d._id !== id) return d;
      if (backendDoc) return { ...d, ...backendDoc };
      if (payload.action === 'verify') {
        return {
          ...d,
          status: 'Verified',
          reviewedByName: payload.actorName || prev.customer?.name || 'Reviewer',
          reviewRemarks: payload.reason || 'Verified in Document Vault',
          reviewedAt: new Date().toISOString(),
        };
      }
      if (payload.action === 'reject') {
        return {
          ...d,
          status: 'Rejected',
          rejectionReason: payload.reason || 'Flagged for revision',
        };
      }
      if (payload.action === 'new_version') {
        const hist = Array.isArray(d.versionHistory) ? [...d.versionHistory] : [];
        hist.push({
          version: d.version || 'v1.0',
          fileUrl: d.fileUrl,
          fileSize: d.fileSize,
          updatedByName: payload.actorName || prev.customer?.name || 'Portal User',
          notes: payload.reason || 'Superseded by newer version',
          uploadedAt: new Date().toISOString(),
        });
        return {
          ...d,
          version: payload.version || `v${hist.length + 1}.0`,
          fileUrl: payload.fileUrl || d.fileUrl,
          fileSize: payload.fileSize || d.fileSize,
          versionHistory: hist,
          status: 'Pending Verification',
        };
      }
      if (payload.action === 'archive') {
        return { ...d, status: 'Archived' };
      }
      return d;
    });

    try {
      localStorage.setItem(`crm_documents_${userKey}`, JSON.stringify(nextDocs));
    } catch {
      // ignore storage error
    }

    return { ...prev, documents: nextDocs };
  });
};

const handleDeleteDocument = async (id: string) => {
  const userKey = currentUser?.email || currentUser?._id || 'guest_user';
  try {
    const headers: Record<string, string> = {};
    if (authToken) headers['Authorization'] = `Bearer ${authToken}`;
    await fetch(`${API_BASE_URL}/crm/documents/${id}`, {
      method: 'DELETE',
      headers,
    });
  } catch {
    // ignore error
  }

  setData((prev) => {
    const currentDocs = Array.isArray(prev.documents) ? prev.documents : [];
    const nextDocs = currentDocs.filter((d: any) => d._id !== id);
    try {
      localStorage.setItem(`crm_documents_${userKey}`, JSON.stringify(nextDocs));
    } catch {
      // ignore error
    }
    return {
      ...prev,
      documents: nextDocs,
      kpis: {
        ...prev.kpis,
        documentsCount: nextDocs.length,
      },
    };
  });
};

  const handleCreateContract = async (payload: CreateContractPayload) => {
    const custId = currentUser?.customerId?._id || currentUser?.customerId?.customerId || currentUser?.customerId;
    const userKey = currentUser?.email || currentUser?._id || 'guest_user';
    const year = new Date().getFullYear();
    const conNum = `CON-${year}-${Math.floor(100 + Math.random() * 899)}`;

    let savedContract: any = {
      _id: `con_${Date.now()}`,
      contractNumber: conNum,
      contractType: payload.contractType,
      title: payload.title,
      description: payload.description,
      project: payload.projectId,
      projectCode: payload.projectCode,
      projectName: payload.projectName,
      startDate: payload.startDate,
      endDate: payload.endDate,
      contractValue: payload.contractValue,
      autoRenew: payload.autoRenew,
      slaTerms: payload.slaTerms,
      clauses: payload.clauses,
      vendorSignatory: {
        name: 'Vikram Mehta',
        designation: 'Account Director',
        signedAt: new Date().toISOString(),
      },
      amendmentHistory: [],
      renewalHistory: [],
      status: 'Sent for Signature',
    };

    try {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (authToken) headers['Authorization'] = `Bearer ${authToken}`;
      const res = await fetch(`${API_BASE_URL}/crm/contracts`, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          ...payload,
          customerId: custId,
          customerEmail: currentUser?.email,
          status: 'Sent for Signature',
        }),
      });
      if (res.ok) {
        const json = await res.json();
        if (json.success && json.data) {
          savedContract = json.data;
        }
      }
    } catch {
      // local fallback
    }

    setData((prev) => {
      const currentContracts = Array.isArray(prev.contracts) ? prev.contracts : [];
      const nextContracts = [savedContract, ...currentContracts];
      try {
        localStorage.setItem(`crm_contracts_${userKey}`, JSON.stringify(nextContracts));
      } catch {
        // ignore storage error
      }
      return {
        ...prev,
        contracts: nextContracts,
        kpis: {
          ...prev.kpis,
          contractsCount: nextContracts.length,
        },
      };
    });
  };

  const handleRespondContract = async (id: string, payload: RespondContractPayload) => {
    const userKey = currentUser?.email || currentUser?._id || 'guest_user';
    let backendContract: any = null;

    try {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (authToken) headers['Authorization'] = `Bearer ${authToken}`;
      const res = await fetch(`${API_BASE_URL}/crm/contracts/${id}/action`, {
        method: 'POST',
        headers,
        body: JSON.stringify(payload),
      });
      if (res.ok) {
        const json = await res.json();
        if (json.success && json.data) {
          backendContract = json.data;
        }
      }
    } catch {
      // offline safe
    }

    setData((prev) => {
      const currentContracts = Array.isArray(prev.contracts) ? prev.contracts : [];
      const nextContracts = currentContracts.map((c: any) => {
        if (c._id !== id) return c;
        if (backendContract) return { ...c, ...backendContract };
        const actor = payload.actorName || payload.signedByName || prev.customer?.name || 'Authorized Signatory';
        const hist = Array.isArray(c.amendmentHistory) ? [...c.amendmentHistory] : [];

        if (payload.action === 'sign') {
          hist.push({
            actor,
            action: 'Digitally Executed',
            note: `E-signed by ${actor} (${payload.signedByDesignation || 'Signatory'})`,
            timestamp: new Date().toISOString(),
          });
          return {
            ...c,
            status: 'Active',
            clientSignature: {
              signedByName: actor,
              signedByDesignation: payload.signedByDesignation || 'Authorized Signatory',
              signedByMobile: payload.signedByMobile || prev.customer?.mobile || '',
              signedAt: new Date().toISOString(),
              remarks: payload.remarks || 'Executed via Customer Portal',
            },
            amendmentHistory: hist,
          };
        }
        if (payload.action === 'request_amendment') {
          hist.push({
            actor,
            action: 'Redline / Amendment Requested',
            note: payload.reason || 'Clause adjustment requested',
            timestamp: new Date().toISOString(),
          });
          return { ...c, status: 'Amendment Requested', amendmentHistory: hist };
        }
        if (payload.action === 'renew') {
          return {
            ...c,
            endDate: payload.newEndDate || c.endDate,
            contractValue: payload.renewedValue !== undefined ? payload.renewedValue : c.contractValue,
            status: 'Renewed',
          };
        }
        if (payload.action === 'terminate') {
          return { ...c, status: 'Cancelled' };
        }
        return c;
      });

      try {
        localStorage.setItem(`crm_contracts_${userKey}`, JSON.stringify(nextContracts));
      } catch {
        // ignore error
      }

      return { ...prev, contracts: nextContracts };
    });
  };

  const handleDeleteContract = async (id: string) => {
    const userKey = currentUser?.email || currentUser?._id || 'guest_user';
    try {
      const headers: Record<string, string> = {};
      if (authToken) headers['Authorization'] = `Bearer ${authToken}`;
      await fetch(`${API_BASE_URL}/crm/contracts/${id}`, {
        method: 'DELETE',
        headers,
      });
    } catch {
      // ignore error
    }

    setData((prev) => {
      const currentContracts = Array.isArray(prev.contracts) ? prev.contracts : [];
      const nextContracts = currentContracts.filter((c: any) => c._id !== id);
      try {
        localStorage.setItem(`crm_contracts_${userKey}`, JSON.stringify(nextContracts));
      } catch {
        // ignore error
      }
      return {
        ...prev,
        contracts: nextContracts,
        kpis: {
          ...prev.kpis,
          contractsCount: nextContracts.length,
        },
      };
    });
  };

  const handleUpdateProfile = async (payload: ProfileUpdatePayload) => {
    const userKey = currentUser?.email || currentUser?._id || 'guest_user';
    let backendCustomer: any = null;

    try {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (authToken) headers['Authorization'] = `Bearer ${authToken}`;
      const res = await fetch(`${API_BASE_URL}/crm/portal/profile`, {
        method: 'PUT',
        headers,
        body: JSON.stringify(payload),
      });
      if (res.ok) {
        const json = await res.json();
        if (json.success && json.data) {
          backendCustomer = json.data;
        }
      }
    } catch {
      // fallback cached locally
    }

    const nextMergedCustomer = backendCustomer
      ? { ...data.customer, ...backendCustomer }
      : {
          ...data.customer,
          ...payload,
          kycStatus:
            (payload.gstNumber || data.customer.gstNumber) && (payload.panNumber || data.customer.panNumber)
              ? 'Verified'
              : data.customer.kycStatus || 'Pending Review',
        };

    try {
      localStorage.setItem(`crm_profile_${userKey}`, JSON.stringify(nextMergedCustomer));
      if (currentUser) {
        const updatedUser = {
          ...currentUser,
          name: nextMergedCustomer.name || currentUser.name,
          companyName: nextMergedCustomer.companyName || currentUser.companyName,
          mobile: nextMergedCustomer.mobile || currentUser.mobile,
          email: nextMergedCustomer.email || currentUser.email,
        };
        setCurrentUser(updatedUser);
        localStorage.setItem('crm_auth_user', JSON.stringify(updatedUser));
      }
    } catch {
      // ignore storage error
    }

    setData((prev) => ({
      ...prev,
      customer: backendCustomer ? { ...prev.customer, ...backendCustomer } : { ...prev.customer, ...nextMergedCustomer },
    }));

    return true;
  };

  const handleSaveSettings = async (payload: PortalSettingsPayload) => {
    const userKey = currentUser?.email || currentUser?._id || 'guest_user';
    let backendData: any = null;
    let syncedToDb = false;
    let errorMessage = '';

    try {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (authToken) headers['Authorization'] = `Bearer ${authToken}`;
      const res = await fetch(`${API_BASE_URL}/crm/portal/settings`, {
        method: 'PUT',
        headers,
        body: JSON.stringify(payload),
      });
      const json = await res.json().catch(() => ({}));
      if (res.ok && json.success && json.data) {
        backendData = json.data;
        syncedToDb = true;
      } else if (!res.ok) {
        errorMessage = json.message || `Server returned ${res.status}`;
      }
    } catch {
      errorMessage = 'Network unreachable; saved locally.';
    }

    const mergedComm = backendData?.communicationPreferences || payload.communicationPreferences;
    const mergedSec = backendData?.portalSecuritySettings || {
      ...(data.customer?.portalSecuritySettings || {}),
      ...payload.portalSecuritySettings,
    };

    setWhatsappNotifications(mergedComm.whatsappConsent);
    setEmailAlerts(mergedComm.emailConsent);

    const updatedCustomer = {
      ...data.customer,
      communicationPreferences: mergedComm,
      portalSecuritySettings: mergedSec,
    };

    try {
      localStorage.setItem(`crm_profile_${userKey}`, JSON.stringify(updatedCustomer));
    } catch {
      // ignore storage error
    }

    setData((prev) => ({
      ...prev,
      customer: updatedCustomer,
    }));

    return syncedToDb
      ? { ok: true, message: 'All Notification Rules, Quiet Hours & Security Settings saved live to Database!' }
      : { ok: false, message: errorMessage ? `Saved locally (${errorMessage})` : 'Saved locally.' };
  };

  const handleQuickChannelToggle = (channel: 'whatsapp' | 'email') => {
    const nextWa = channel === 'whatsapp' ? !whatsappNotifications : whatsappNotifications;
    const nextEmail = channel === 'email' ? !emailAlerts : emailAlerts;
    if (channel === 'whatsapp') setWhatsappNotifications(nextWa);
    else setEmailAlerts(nextEmail);

    const currComm = data.customer?.communicationPreferences || {
      preferredChannel: 'WhatsApp',
      preferredContactTime: '10:00 AM - 06:00 PM',
      preferredLanguage: 'English / Hindi',
      whatsappConsent: nextWa,
      emailConsent: nextEmail,
      smsConsent: true,
      doNotContact: false,
      digestFrequency: 'Instant',
      quietHoursEnabled: false,
      quietHoursStart: '21:00',
      quietHoursEnd: '08:00',
      alertTriggers: {
        quotationAlerts: true,
        invoicePaymentAlerts: true,
        milestoneUatAlerts: true,
        meetingReminders: true,
        ticketSlaAlerts: true,
      },
    };

    const userKey = currentUser?.email || currentUser?._id || 'guest_user';
    const nextComm = {
      ...currComm,
      whatsappConsent: nextWa,
      emailConsent: nextEmail,
    };
    const nextCustomer = {
      ...data.customer,
      communicationPreferences: nextComm,
    };

    try {
      localStorage.setItem(`crm_profile_${userKey}`, JSON.stringify(nextCustomer));
    } catch {
      // ignore storage error
    }
    setData((prev) => ({ ...prev, customer: nextCustomer }));

    if (authToken) {
      fetch(`${API_BASE_URL}/crm/portal/settings`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({ communicationPreferences: nextComm }),
      }).catch(() => {});
    }
  };

  const handleChangePassword = async (payload: ChangePasswordPayload) => {
    try {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (authToken) headers['Authorization'] = `Bearer ${authToken}`;
      const res = await fetch(`${API_BASE_URL}/crm/portal/change-password`, {
        method: 'POST',
        headers,
        body: JSON.stringify(payload),
      });
      const json = await res.json().catch(() => ({}));
      if (res.ok && json.success) {
        setData((prev) => ({
          ...prev,
          customer: {
            ...prev.customer,
            portalSecuritySettings: {
              ...(prev.customer?.portalSecuritySettings || {}),
              lastPasswordChangedAt: new Date().toISOString(),
            },
          },
        }));
        return { ok: true, message: json.message || 'Password updated securely!' };
      }
      return { ok: false, message: json.message || 'Current password verification failed.' };
    } catch {
      return { ok: false, message: 'Network error while updating password.' };
    }
  };

const handleCreateEnquiry = async (payload: EnquiryPayload) => {
  if (!authToken) {
    alert('Please sign in again before submitting an enquiry.');
    return;
  }
  if (!payload.targetTenantId) {
    alert('Please select the company you want to send this enquiry to.');
    return;
  }

  const custId = currentUser?.customerId?._id || currentUser?.customerId?.customerId || currentUser?.customerId;
  const newTck = {
    _id: `tck_${Date.now()}`,
    ticketId: `ENQ-${Math.floor(1000 + Math.random() * 9000)}`,
    title: `${payload.projectTitle} [${payload.industrySector}]`,
    category: 'General Enquiry',
    priority: payload.priorityLevel || 'High',
    status: 'Open',
    createdAt: 'Just now',
    description: `Target Industry: ${payload.industrySector}\nScope: ${payload.serviceCategory}\nContact Person: ${payload.contactPerson}\nCompany: ${payload.companyName}\nEmail: ${payload.email} | Mobile: ${payload.mobile}\nBudget: ₹${payload.estimatedBudget.toLocaleString('en-IN')}\nTimeline: ${payload.expectedTimeline}\n\nRequirements:\n${payload.requirementDescription}`
  };

  const userKey = currentUser?.email || currentUser?._id || 'guest_user';

  let supportTicketSaved = false;
  try {
    // Persist the lead first. The backend verifies the selected active company
    // and stores the lead in that company's tenant scope.
    const opportunityRes = await fetch(`${API_BASE_URL}/crm/opportunities`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${authToken}`,
      },
      body: JSON.stringify({
        customerId: custId,
        targetTenantId: payload.targetTenantId,
        contactPerson: payload.contactPerson,
        companyName: payload.companyName,
        email: payload.email,
        mobile: payload.mobile,
        title: payload.projectTitle,
        productInterestedIn: `${payload.serviceCategory} (${payload.industrySector})`,
        budget: payload.estimatedBudget,
        priority: payload.priorityLevel,
        stage: 'New Lead',
        expectedTimeline: payload.expectedTimeline,
        requirementDescription: newTck.description
      }),
    });
    const opportunityJson = await opportunityRes.json().catch(() => ({}));
    if (!opportunityRes.ok || !opportunityJson.success) {
      throw new Error(opportunityJson.message || 'Could not route this enquiry to the selected company.');
    }
  } catch (err) {
    console.error('[Enquiry Dispatch Error]', err);
    alert(err instanceof Error ? err.message : 'Enquiry could not be submitted. Please try again.');
    return;
  }

  // Keep the customer's portal support record in their own account, separate
  // from the lead routed into the selected company's Admin/Owner dashboards.
  try {
    const ticketRes = await fetch(`${API_BASE_URL}/crm/tickets`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${authToken}`,
      },
      body: JSON.stringify({
        customerId: custId,
        title: `[${payload.industrySector}] ${payload.projectTitle}`,
        subject: `[${payload.industrySector}] ${payload.projectTitle}`,
        description: newTck.description,
        category: 'General Enquiry',
        priority: payload.priorityLevel,
      }),
    });
    const ticketJson = await ticketRes.json().catch(() => ({}));
    if (ticketRes.ok && ticketJson.success && ticketJson.data) {
      supportTicketSaved = true;
      setData((prev) => ({
        ...prev,
        tickets: [{ ...ticketJson.data, ...newTck, _id: ticketJson.data._id }, ...(prev.tickets || [])],
        kpis: { ...prev.kpis, openTicketsCount: (prev.kpis.openTicketsCount || 0) + 1 },
      }));
    }
  } catch (err) {
    console.warn('[Enquiry Support Ticket Sync]', err);
  }

  if (!supportTicketSaved) {
    setData((prev) => ({
      ...prev,
      tickets: [newTck, ...(prev.tickets || [])],
      kpis: { ...prev.kpis, openTicketsCount: (prev.kpis.openTicketsCount || 0) + 1 },
    }));
  }
  const updatedTickets = [newTck, ...(data.tickets || [])];
  try {
    localStorage.setItem(`crm_enquiries_${userKey}`, JSON.stringify(updatedTickets));
  } catch {
    // ignore cache quota or privacy errors
  }

  setTicketModalOpen(false);
  alert(`Enquiry submitted successfully!\nYour enquiry for "${payload.projectTitle}" has been routed to the selected company's Admin and Owner.${supportTicketSaved ? '' : '\nThe company has received the lead; your portal ticket could not be synchronized.'}`);
};

const handleUpdateEnquiry = async (
  id: string,
  updatedTitle: string,
  updatedDesc: string,
  updatedPriority: string,
  updatedStatus: string
) => {
  // Optimistic UI update
  const userKey = currentUser?.email || currentUser?._id || 'guest_user';
  setData((prev) => {
    const nextTickets = prev.tickets.map((t) =>
      t._id === id || t.ticketId === id
        ? {
          ...t,
          title: updatedTitle,
          subject: updatedTitle,
          description: updatedDesc,
          priority: updatedPriority,
          status: updatedStatus,
        }
        : t
    );
    try {
      localStorage.setItem(`crm_enquiries_${userKey}`, JSON.stringify(nextTickets));
    } catch {
      // ignore
    }
    return { ...prev, tickets: nextTickets };
  });

  try {
    if (authToken) {
      await fetch(`${API_BASE_URL}/crm/tickets/${id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          title: updatedTitle,
          description: updatedDesc,
          priority: updatedPriority,
          status: updatedStatus,
        }),
      });
    }
  } catch (err) {
    console.log('[Enquiry Update Note]', err);
  }
};

const handleDeleteEnquiry = async (id: string) => {
  // Optimistic UI removal
  const userKey = currentUser?.email || currentUser?._id || 'guest_user';
  setData((prev) => {
    const nextTickets = prev.tickets.filter((t) => t._id !== id && t.ticketId !== id);
    try {
      localStorage.setItem(`crm_enquiries_${userKey}`, JSON.stringify(nextTickets));
    } catch {
      // ignore
    }
    return {
      ...prev,
      tickets: nextTickets,
      kpis: {
        ...prev.kpis,
        openTicketsCount: Math.max(0, (prev.kpis.openTicketsCount || 1) - 1),
      },
    };
  });

  try {
    if (authToken) {
      await fetch(`${API_BASE_URL}/crm/tickets/${id}`, {
        method: 'DELETE',
        headers: {
          Authorization: `Bearer ${authToken}`,
        },
      });
    }
  } catch (err) {
    console.log('[Enquiry Delete Note]', err);
  }
};

// ========================================================
// SUPPORT HELPDESK TICKETS & LIVE SAAS CHAT (Name + Mobile Tracked)
// ========================================================
const handleCreateSupportTicket = async (payload: SupportTicketPayload) => {
  const custId = currentUser?.customerId?._id || currentUser?.customerId?.customerId || currentUser?.customerId;
  const nowIso = new Date().toISOString();
  const tempTicket = {
    _id: `tck_${Date.now()}`,
    ticketId: `TCK-${Math.floor(9000 + Math.random() * 999)}`,
    title: payload.subject,
    subject: payload.subject,
    description: payload.description,
    category: payload.category || 'Technical',
    priority: payload.priority || 'High',
    status: 'Open',
    raisedByName: payload.contactName,
    raisedByMobile: payload.contactMobile,
    project: payload.projectId,
    projectCode: payload.projectCode,
    projectName: payload.projectName,
    relatedEnquiryRef: payload.relatedEnquiryRef,
    relatedEnquiryTitle: payload.relatedEnquiryTitle,
    createdAt: nowIso,
    replies: [
      {
        _id: `rep_${Date.now()}`,
        senderRole: 'Customer',
        senderName: payload.contactName,
        senderMobile: payload.contactMobile,
        message: payload.description,
        createdAt: nowIso,
      },
    ],
  };

  const userKey = currentUser?.email || currentUser?._id || 'guest_user';
  setData((prev) => {
    const nextTickets = [tempTicket, ...(prev.tickets || [])];
    try {
      localStorage.setItem(`crm_enquiries_${userKey}`, JSON.stringify(nextTickets));
    } catch {
      // ignore
    }
    return {
      ...prev,
      tickets: nextTickets,
      kpis: {
        ...prev.kpis,
        openTicketsCount: nextTickets.filter((t) => t.status !== 'Resolved' && t.status !== 'Closed').length,
      },
    };
  });

  try {
    if (authToken) {
      const res = await fetch(`${API_BASE_URL}/crm/tickets`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${authToken}` },
        body: JSON.stringify({
          customerId: custId,
          title: payload.subject,
          subject: payload.subject,
          description: payload.description,
          category: payload.category,
          priority: payload.priority,
          contactName: payload.contactName,
          contactMobile: payload.contactMobile,
          projectId: payload.projectId,
          projectCode: payload.projectCode,
          projectName: payload.projectName,
          relatedEnquiryRef: payload.relatedEnquiryRef,
          relatedEnquiryTitle: payload.relatedEnquiryTitle,
        }),
      });
      if (res.ok) {
        const json = await res.json();
        if (json.success && json.data) {
          setData((prev) => {
            const nextTickets = prev.tickets.map((t) => (t._id === tempTicket._id ? json.data : t));
            try {
              localStorage.setItem(`crm_enquiries_${userKey}`, JSON.stringify(nextTickets));
            } catch {
              // ignore
            }
            return { ...prev, tickets: nextTickets };
          });
          return json.data;
        }
      }
    }
  } catch (err) {
    console.log('[Support Ticket Create Note]', err);
  }

  return tempTicket;
};

const handleReplySupportTicket = async (
  ticketId: string,
  message: string,
  senderName: string,
  senderMobile: string
) => {
  const newReply = {
    _id: `rep_${Date.now()}`,
    senderRole: 'Customer',
    senderName,
    senderMobile,
    message,
    createdAt: new Date().toISOString(),
  };

  const userKey = currentUser?.email || currentUser?._id || 'guest_user';
  setData((prev) => {
    const nextTickets = (prev.tickets || []).map((t) => {
      if (t._id !== ticketId && t.ticketId !== ticketId) return t;
      const prevReplies = Array.isArray(t.replies) ? t.replies : [];
      return {
        ...t,
        replies: [...prevReplies, newReply],
      };
    });
    try {
      localStorage.setItem(`crm_enquiries_${userKey}`, JSON.stringify(nextTickets));
    } catch {
      // ignore
    }
    return { ...prev, tickets: nextTickets };
  });

  try {
    if (authToken) {
      const res = await fetch(`${API_BASE_URL}/crm/tickets/${ticketId}/reply`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${authToken}` },
        body: JSON.stringify({ message, senderName, senderMobile }),
      });
      if (res.ok) {
        const json = await res.json();
        if (json.success && json.data) {
          setData((prev) => {
            const nextTickets = prev.tickets.map((t) =>
              t._id === ticketId || t.ticketId === ticketId ? json.data : t
            );
            try {
              localStorage.setItem(`crm_enquiries_${userKey}`, JSON.stringify(nextTickets));
            } catch {
              // ignore
            }
            return { ...prev, tickets: nextTickets };
          });
        }
      }
    }
  } catch (err) {
    console.log('[Support Ticket Reply Note]', err);
  }
};

const handleLinkTicketContext = async (
  ticketId: string,
  context: {
    projectId?: string;
    projectCode?: string;
    projectName?: string;
    relatedEnquiryRef?: string;
    relatedEnquiryTitle?: string;
  }
) => {
  const userKey = currentUser?.email || currentUser?._id || 'guest_user';
  setData((prev) => {
    const nextTickets = (prev.tickets || []).map((t) =>
      t._id === ticketId || t.ticketId === ticketId
        ? {
          ...t,
          project: context.projectId,
          projectCode: context.projectCode,
          projectName: context.projectName,
          ...(context.relatedEnquiryRef !== undefined && { relatedEnquiryRef: context.relatedEnquiryRef }),
          ...(context.relatedEnquiryTitle !== undefined && { relatedEnquiryTitle: context.relatedEnquiryTitle }),
        }
        : t
    );
    try {
      localStorage.setItem(`crm_enquiries_${userKey}`, JSON.stringify(nextTickets));
    } catch {
      // ignore
    }
    return { ...prev, tickets: nextTickets };
  });

  try {
    if (authToken) {
      await fetch(`${API_BASE_URL}/crm/tickets/${ticketId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${authToken}` },
        body: JSON.stringify(context),
      });
    }
  } catch (err) {
    console.log('[Ticket Context Link Note]', err);
  }
};

// ========================================================
// DELIVERABLES & SPRINTS LIVE CRUD HANDLERS (MongoDB API)
// ========================================================
const syncProjectsCache = (activeList: any[], completedList: any[]) => {
  const userKey = currentUser?.email || currentUser?._id || 'guest_user';
  try {
    localStorage.setItem(`crm_projects_${userKey}`, JSON.stringify([...activeList, ...completedList]));
  } catch {
    // ignore
  }
};

const handleCreateProject = async (payload: ProjectFormPayload) => {
  const custId = currentUser?.customerId?._id || currentUser?.customerId?.customerId || currentUser?.customerId;
  const doneMs = (payload.milestones || []).filter(m => m.status === 'Completed').length;
  const calcProgress = payload.milestones?.length
    ? Math.round((doneMs / payload.milestones.length) * 100)
    : payload.status === 'Completed' ? 100 : 15;

  const tempPrj = {
    _id: `prj_${Date.now()}`,
    projectId: `PRJ-${Math.floor(3000 + Math.random() * 6000)}`,
    name: payload.name,
    description: payload.description,
    budget: payload.budget,
    expectedCompletionDate: payload.expectedCompletionDate,
    priority: payload.priority,
    status: payload.status,
    progress: calcProgress,
    milestones: payload.milestones,
  };

  setData((prev) => {
    const nextActive = payload.status === 'Completed' ? prev.activeProjects : [tempPrj, ...(prev.activeProjects || [])];
    const nextComp = payload.status === 'Completed' ? [tempPrj, ...(prev.completedProjects || [])] : (prev.completedProjects || []);
    syncProjectsCache(nextActive, nextComp);
    return {
      ...prev,
      activeProjects: nextActive,
      completedProjects: nextComp,
      kpis: { ...prev.kpis, activeProjectsCount: nextActive.length },
    };
  });

  try {
    if (authToken) {
      const res = await fetch(`${API_BASE_URL}/crm/projects`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${authToken}` },
        body: JSON.stringify({ customerId: custId, ...payload }),
      });
      if (res.ok) {
        const json = await res.json();
        if (json.success && json.data) {
          setData((prev) => {
            const replaceFn = (list: any[]) => list.map((p) => (p._id === tempPrj._id ? json.data : p));
            const nextActive = replaceFn(prev.activeProjects || []);
            const nextComp = replaceFn(prev.completedProjects || []);
            syncProjectsCache(nextActive, nextComp);
            return { ...prev, activeProjects: nextActive, completedProjects: nextComp };
          });
        }
      }
    }
  } catch (err) {
    console.log('[Project Create Note]', err);
  }
};

const handleUpdateProject = async (
  id: string,
  payload: Partial<ProjectFormPayload> & { progress?: number }
) => {
  setData((prev) => {
    const combined = [...(prev.activeProjects || []), ...(prev.completedProjects || [])];
    const updated = combined.map((p) => {
      if (p._id !== id && p.projectId !== id) return p;
      const nextMs = payload.milestones ?? p.milestones;
      const doneMs = Array.isArray(nextMs) ? nextMs.filter((m: any) => m.status === 'Completed').length : 0;
      const nextProg =
        payload.progress !== undefined
          ? payload.progress
          : Array.isArray(nextMs) && nextMs.length > 0
            ? Math.round((doneMs / nextMs.length) * 100)
            : p.progress;
      return { ...p, ...payload, progress: nextProg };
    });
    const nextActive = updated.filter((p) => p.status !== 'Completed');
    const nextComp = updated.filter((p) => p.status === 'Completed');
    syncProjectsCache(nextActive, nextComp);
    return {
      ...prev,
      activeProjects: nextActive,
      completedProjects: nextComp,
      kpis: { ...prev.kpis, activeProjectsCount: nextActive.length },
    };
  });

  try {
    if (authToken) {
      await fetch(`${API_BASE_URL}/crm/projects/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${authToken}` },
        body: JSON.stringify(payload),
      });
    }
  } catch (err) {
    console.log('[Project Update Note]', err);
  }
};

const handleApproveProject = async (id: string, isApproved: boolean, feedback: string) => {
  setData((prev) => {
    const combined = [...(prev.activeProjects || []), ...(prev.completedProjects || [])];
    const updated = combined.map((p) =>
      p._id === id || p.projectId === id
        ? {
          ...p,
          status: isApproved ? 'Completed' : 'Under Review',
          progress: isApproved ? 100 : p.progress,
          customerApproval: { isApproved, approvedAt: new Date().toISOString(), feedback },
        }
        : p
    );
    const nextActive = updated.filter((p) => p.status !== 'Completed');
    const nextComp = updated.filter((p) => p.status === 'Completed');
    syncProjectsCache(nextActive, nextComp);
    return { ...prev, activeProjects: nextActive, completedProjects: nextComp };
  });

  try {
    if (authToken) {
      await fetch(`${API_BASE_URL}/crm/projects/${id}/approve`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${authToken}` },
        body: JSON.stringify({ isApproved, feedback }),
      });
    }
  } catch (err) {
    console.log('[Project Approve Note]', err);
  }
};

const handleReviewMilestone = async (
  projectId: string,
  milestoneId: string,
  decision: 'Approved' | 'Changes Requested',
  comment: string
) => {
  const reviewerName = data.customer?.name || currentUser?.name || 'Customer';
  const reviewerMobile = data.customer?.mobile || currentUser?.mobile || '';
  const isApproved = decision === 'Approved';

  setData((prev) => {
    const combined = [...(prev.activeProjects || []), ...(prev.completedProjects || [])];
    const updated = combined.map((p) => {
      if (p._id !== projectId && p.projectId !== projectId) return p;
      const nextMs = (p.milestones || []).map((m: any, idx: number) => {
        if (m._id !== milestoneId && String(idx) !== milestoneId) return m;
        return {
          ...m,
          status: isApproved ? 'Completed' : 'Changes Requested',
          clientReview: {
            decision,
            reviewedByName: reviewerName,
            reviewedByMobile: reviewerMobile,
            reviewedAt: new Date().toISOString(),
            comment,
          },
        };
      });
      const doneCount = nextMs.filter((m: any) => m.status === 'Completed').length;
      const nextProgress = nextMs.length > 0 ? Math.round((doneCount / nextMs.length) * 100) : p.progress;
      const nextStatus = !isApproved ? 'In Progress' : nextProgress === 100 ? 'Under Review' : p.status;
      return { ...p, milestones: nextMs, progress: nextProgress, status: nextStatus };
    });
    const nextActive = updated.filter((p) => p.status !== 'Completed');
    const nextComp = updated.filter((p) => p.status === 'Completed');
    syncProjectsCache(nextActive, nextComp);
    return {
      ...prev,
      activeProjects: nextActive,
      completedProjects: nextComp,
      kpis: { ...prev.kpis, activeProjectsCount: nextActive.length },
    };
  });

  try {
    if (authToken) {
      const res = await fetch(`${API_BASE_URL}/crm/projects/${projectId}/milestones/${milestoneId}/review`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${authToken}` },
        body: JSON.stringify({
          decision,
          comment,
          reviewedByName: reviewerName,
          reviewedByMobile: reviewerMobile,
        }),
      });
      if (res.ok) {
        const json = await res.json();
        if (json.success && json.data) {
          setData((prev) => {
            const combined = [...(prev.activeProjects || []), ...(prev.completedProjects || [])].map((p) =>
              p._id === projectId || p.projectId === projectId ? json.data : p
            );
            const nextActive = combined.filter((p) => p.status !== 'Completed');
            const nextComp = combined.filter((p) => p.status === 'Completed');
            syncProjectsCache(nextActive, nextComp);
            return { ...prev, activeProjects: nextActive, completedProjects: nextComp };
          });
        }
      }
    }
  } catch (err) {
    console.log('[Milestone Review Note]', err);
  }
};

const handleRequestProjectChange = async (
  projectId: string,
  payload: { title: string; description: string; priority: string }
) => {
  const requesterName = data.customer?.name || currentUser?.name || 'Customer';
  const requesterMobile = data.customer?.mobile || currentUser?.mobile || '';

  setData((prev) => {
    const combined = [...(prev.activeProjects || []), ...(prev.completedProjects || [])];
    const updated = combined.map((p) => {
      if (p._id !== projectId && p.projectId !== projectId) return p;
      const existing = Array.isArray(p.changeRequests) ? p.changeRequests : [];
      const newCr = {
        _id: `cr_${Date.now()}`,
        requestId: `CR-${existing.length + 101}`,
        title: payload.title,
        description: payload.description,
        priority: payload.priority,
        requestedByName: requesterName,
        requestedByMobile: requesterMobile,
        status: 'Submitted',
        createdAt: new Date().toISOString(),
      };
      return { ...p, changeRequests: [...existing, newCr] };
    });
    const nextActive = updated.filter((p) => p.status !== 'Completed');
    const nextComp = updated.filter((p) => p.status === 'Completed');
    syncProjectsCache(nextActive, nextComp);
    return { ...prev, activeProjects: nextActive, completedProjects: nextComp };
  });

  try {
    if (authToken) {
      const res = await fetch(`${API_BASE_URL}/crm/projects/${projectId}/change-request`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${authToken}` },
        body: JSON.stringify({
          ...payload,
          requestedByName: requesterName,
          requestedByMobile: requesterMobile,
        }),
      });
      if (res.ok) {
        const json = await res.json();
        if (json.success && json.data) {
          setData((prev) => {
            const combined = [...(prev.activeProjects || []), ...(prev.completedProjects || [])].map((p) =>
              p._id === projectId || p.projectId === projectId ? json.data : p
            );
            const nextActive = combined.filter((p) => p.status !== 'Completed');
            const nextComp = combined.filter((p) => p.status === 'Completed');
            syncProjectsCache(nextActive, nextComp);
            return { ...prev, activeProjects: nextActive, completedProjects: nextComp };
          });
        }
      }
    }
  } catch (err) {
    console.log('[Change Request Note]', err);
  }
};

const handleSubmitFeedback = async (rating: number, text: string) => {
  const newFb = {
    _id: `fb_${Date.now()}`,
    overallRating: rating,
    writtenFeedback: text,
    createdAt: 'Just now',
  };

  setData(prev => ({
    ...prev,
    feedbacks: [newFb, ...(prev.feedbacks || [])],
  }));

  try {
    if (authToken) {
      const custId = currentUser?.customerId?._id || currentUser?.customerId?.customerId || currentUser?.customerId;
      await fetch(`${API_BASE_URL}/crm/portal/feedback`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          customerId: custId,
          overallRating: rating,
          writtenFeedback: text,
        }),
      });
    }
  } catch {
    // fallback
  }

  setFeedbackModalOpen(false);
  alert('Thank you for rating our services!');
};

if (!currentUser) {
  return <AuthScreen onLoginSuccess={handleLoginSuccess} apiBaseUrl={API_BASE_URL} />;
}

// Derive title for topbar
const getActiveTitle = () => {
  if (subScreen !== 'none') {
    const titles: Record<string, string> = {
      quotes: 'Quotations & Estimates',
      meetings: 'Meetings & Syncs',
      documents: 'Document Repository',
      contracts: 'Master Contracts & NDAs',
      feedback: 'Client Feedback & Reviews',
      tickets: 'Project Enquiries & RFPs',
      helpdesk: 'Enterprise Support & Live Helpdesk',
      settings: 'Notification & Security Settings',
    };
    return titles[subScreen] || subScreen.toUpperCase();
  }
  const tabTitles: Record<MainTab, string> = {
    home: 'Executive Overview',
    projects: 'Active Projects & Sprints',
    services: 'All Customer Services Hub',
    billing: 'Financial Ledgers & Invoices',
    profile: 'Company Account Profile',
  };
  return tabTitles[activeTab] || 'Customer Portal';
};

return (
  <div style={{
    height: '100vh',
    maxHeight: '100vh',
    backgroundColor: '#FAF7F9',
    fontFamily: 'Inter, system-ui, -apple-system, sans-serif',
    color: '#0E1828',
    display: 'flex',
    flexDirection: 'row',
    overflow: 'hidden'
  }}>
    {/* 1A. FIXED DESKTOP SIDEBAR (WILL NEVER SCROLL AWAY) */}
    <div className="desktop-sidebar-wrapper">
      <Sidebar
        activeTab={activeTab}
        subScreen={subScreen}
        onNavigateTab={(tab) => {
          setActiveTab(tab);
          setSubScreen('none');
        }}
        onNavigateSubScreen={(sub) => {
          setSubScreen(sub);
        }}
        quotationsCount={data.quotations.length}
        openTicketsCount={data.kpis.openTicketsCount}
        upcomingMeetingsCount={data.upcomingMeetings.length}
        documentsCount={data.kpis.documentsCount || 2}
        activeProjectsCount={data.activeProjects.length}
        paymentsCount={data.payments.length}
        invoicesCount={data.invoices.length}
        onLogout={handleLogout}
        onOpenTicketModal={() => setTicketModalOpen(true)}
      />
    </div>

    {/* 1B. MOBILE SLIDE-IN DRAWER */}
    <div className={`mobile-sidebar-drawer ${mobileSidebarOpen ? 'open' : ''}`}>
      <Sidebar
        activeTab={activeTab}
        subScreen={subScreen}
        onNavigateTab={(tab) => {
          setActiveTab(tab);
          setSubScreen('none');
          setMobileSidebarOpen(false);
        }}
        onNavigateSubScreen={(sub) => {
          setSubScreen(sub);
          setMobileSidebarOpen(false);
        }}
        quotationsCount={data.quotations.length}
        openTicketsCount={data.kpis.openTicketsCount}
        upcomingMeetingsCount={data.upcomingMeetings.length}
        documentsCount={data.kpis.documentsCount || 2}
        activeProjectsCount={data.activeProjects.length}
        paymentsCount={data.payments.length}
        invoicesCount={data.invoices.length}
        onLogout={handleLogout}
        onOpenTicketModal={() => {
          setTicketModalOpen(true);
          setMobileSidebarOpen(false);
        }}
        isMobileOpen={mobileSidebarOpen}
        onCloseMobile={() => setMobileSidebarOpen(false)}
      />
    </div>

    {/* 2. MAIN SCROLLABLE VIEW CONTAINER */}
    <div className="main-view-container">
      {/* FIXED EXECUTIVE TOPBAR (NEVER SCROLLS AWAY) */}
      <div className="sticky-topbar-wrapper">
        <Topbar
          customerName={data.customer.name}
          companyName={data.customer.companyName}
          status={data.customer.status}
          activeTitle={getActiveTitle()}
          subTitle={
            subScreen !== 'none'
              ? 'Multi-tenant self-service tools & deliverables'
              : 'Real-time multi-tenant project and financial health'
          }
          openTicketsCount={data.kpis.openTicketsCount}
          quotationsCount={data.quotations.length}
          onLogout={handleLogout}
          onOpenSupport={() => setSubScreen('helpdesk')}
          onOpenMobileMenu={() => setMobileSidebarOpen(true)}
          onOpenProfile={() => {
            setSubScreen('none');
            setActiveTab('profile');
          }}
          onOpenQuotes={() => setSubScreen('quotes')}
        />

        {/* Breadcrumb banner if inside a subscreen */}
        {subScreen !== 'none' && (
          <div style={{
            backgroundColor: '#FFFFFF',
            borderBottom: '1px solid #F0E4EC',
            padding: '10px 24px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between'
          }}>
            <button
              type="button"
              onClick={() => setSubScreen('none')}
              style={{
                background: 'none',
                border: 'none',
                color: '#803160',
                fontWeight: 800,
                fontSize: '13px',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: '6px'
              }}
            >
              ← Back to Main Workspaces
            </button>
            <span style={{ fontSize: '12px', fontWeight: 700, color: '#64748B' }}>
              Service Module Active
            </span>
          </div>
        )}
      </div>

      {/* 3. Main Dashboard Body Container with Smooth Scroll */}
      <main
        ref={mainScrollRef}
        className="main-content-responsive"
        style={{
          flex: 1,
          boxSizing: 'border-box'
        }}
      >
        {/* Sub-Screen Rendering */}
        {subScreen !== 'none' ? (
          <SubScreenRouter
            subScreen={subScreen}
            data={data}
            onCreateQuotation={handleCreateQuotation}
            onRespondQuotation={handleRespondQuotation}
            onCreateMeeting={handleCreateMeeting}
            onRespondMeeting={handleRespondMeeting}
            onCreateDocument={handleCreateDocument}
            onRespondDocument={handleRespondDocument}
            onDeleteDocument={handleDeleteDocument}
            onCreateContract={handleCreateContract}
            onRespondContract={handleRespondContract}
            onDeleteContract={handleDeleteContract}
            onNavigateToWorkspace={(target) => {
              setSubScreen('none');
              setActiveTab(target);
            }}
            onOpenTicketModal={() => setTicketModalOpen(true)}
            onOpenFeedbackModal={() => setFeedbackModalOpen(true)}
            onUpdateEnquiry={handleUpdateEnquiry}
            onDeleteEnquiry={handleDeleteEnquiry}
            onCreateSupportTicket={handleCreateSupportTicket}
            onReplySupportTicket={handleReplySupportTicket}
            onLinkTicketContext={handleLinkTicketContext}
            whatsappNotifications={whatsappNotifications}
            emailAlerts={emailAlerts}
            onToggleWhatsApp={() => handleQuickChannelToggle('whatsapp')}
            onToggleEmail={() => handleQuickChannelToggle('email')}
            onSaveSettings={handleSaveSettings}
            onChangePassword={handleChangePassword}
          />
        ) : (
          <>
            {/* Tab 1: Home Dashboard */}
            {activeTab === 'home' && (
              <div className="overview-page-shell">
                <div className="overview-header-row">
                  <div>
                    <h2 style={{ fontSize: 'clamp(18px, 2.2vw, 22px)', fontWeight: 900, color: '#0E1828', margin: 0 }}>
                      Account Overview
                    </h2>
                    <p style={{ margin: '3px 0 0', fontSize: '13px', color: '#64748B' }}>
                      Your active contracts, payments, and project status at a glance.
                    </p>
                  </div>
                  <span
                    style={{
                      backgroundColor: '#ECFDF5',
                      border: '1px solid #A7F3D0',
                      color: '#059669',
                      fontSize: '11.5px',
                      fontWeight: 800,
                      padding: '5px 12px',
                      borderRadius: '999px',
                      display: 'inline-flex',
                      alignItems: 'center',
                    }}
                  >
                    <span className="pulse-status-dot" style={{ backgroundColor: '#10B981' }} />
                    Live Sync
                  </span>
                </div>

                <MetricCardsGrid
                  totalDealValue={data.kpis.totalDealValue}
                  totalPaidAmount={data.kpis.totalPaidAmount}
                  pendingAmount={data.kpis.pendingAmount}
                  healthStatus={data.customer.healthStatus}
                  engagementScore={data.customer.engagementScore}
                  activeProjectsCount={data.activeProjects.length}
                />

                <FinancialTrendGraph
                  totalDealValue={data.kpis.totalDealValue}
                  totalPaidAmount={data.kpis.totalPaidAmount}
                  pendingAmount={data.kpis.pendingAmount}
                  payments={data.payments}
                  quotations={data.quotations}
                />

                <QuickAccessRow
                  upcomingMeeting={data.upcomingMeetings[0]}
                  documentsCount={data.kpis.documentsCount || 2}
                  openTicketsCount={data.kpis.openTicketsCount}
                  onOpenMeetings={() => setSubScreen('meetings')}
                  onOpenDocuments={() => setSubScreen('documents')}
                  onOpenEnquiry={() => setTicketModalOpen(true)}
                />

                <ProjectsSection
                  projects={data.activeProjects}
                  onViewAll={() => setActiveTab('projects')}
                />
              </div>
            )}

            {/* Tab 2: Projects Full View */}
            {activeTab === 'projects' && (
              <ProjectsSection
                projects={data.activeProjects}
                completedProjects={data.completedProjects || []}
                title="Deliverables & Sprints Workspace"
                customerName={data.customer?.name || 'Client'}
                customerMobile={data.customer?.mobile || ''}
                showViewAll={false}
                enableFullManagement={true}
                onCreateProject={handleCreateProject}
                onUpdateProject={handleUpdateProject}
                onReviewMilestone={handleReviewMilestone}
                onRequestChange={handleRequestProjectChange}
                onApproveProject={handleApproveProject}
              />
            )}

            {/* Tab 3: All Services Hub */}
            {activeTab === 'services' && (
              <ServicesHubGrid
                quotationsCount={data.quotations.length}
                meetingsCount={data.upcomingMeetings.length}
                documentsCount={data.kpis.documentsCount || 2}
                contractsCount={data.kpis.contractsCount || 1}
                openTicketsCount={data.kpis.openTicketsCount}
                onSelectService={(srv) => setSubScreen(srv)}
              />
            )}

            {/* Tab 4: Billing & Invoices */}
            {activeTab === 'billing' && (
              <BillingView
                payments={data.payments}
                invoices={data.invoices}
              />
            )}

            {/* Tab 5: Profile & Company Identity */}
            {activeTab === 'profile' && (
              <ProfileView
                customer={data.customer}
                onUpdateProfile={handleUpdateProfile}
              />
            )}
          </>
        )}
      </main>
    </div>

    {/* 4. Global Modals Component */}
    <Modals
      ticketModalOpen={ticketModalOpen}
      feedbackModalOpen={feedbackModalOpen}
      customerContext={{
        name: data.customer.name,
        companyName: data.customer.companyName,
        email: data.customer.email,
        mobile: data.customer.mobile
      }}
      onCloseTicket={() => setTicketModalOpen(false)}
      onCloseFeedback={() => setFeedbackModalOpen(false)}
      onSubmitEnquiry={handleCreateEnquiry}
      onSubmitFeedback={handleSubmitFeedback}
    />
  </div>
);
}
