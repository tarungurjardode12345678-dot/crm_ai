import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BusinessAdminPortal } from './components/BusinessAdminPortal';
import {
  BellRing,
  Building2,
  Calendar,
  CheckSquare,
  Clock,
  FileText,
  Inbox,
  LayoutDashboard,
  Mic,
  Phone,
  PhoneCall,
  Send,
  Sparkles,
  Square,
  Target,
  Trash2,
  User,
  X,
} from 'lucide-react';
import { API_BASE_URL } from './config/api';
import { BusinessOwnerPortal } from './components/BusinessOwnerPortal';
import { AcceptAdminInvitation } from './components/AcceptAdminInvitation';
import type { AvailabilityStatus, SalesDashboardData, SalesNavSection } from './types/sales';
import { AuthScreen } from './components/AuthScreen';
import { Sidebar } from './components/Sidebar';
import { Topbar } from './components/Topbar';
import { PageSectionSkeleton, WorkspaceFullSkeleton } from './components/ShimmerLoader';
import { DashboardView } from './components/DashboardView';
import { LeadsView } from './components/LeadsView';
import { CustomersView } from './components/CustomersView';
import { InboxView } from './components/InboxView';
import { DealsView } from './components/DealsView';
import { QuotationsView } from './components/QuotationsView';
import { ActivitiesView } from './components/ActivitiesView';
import { PerformanceView } from './components/PerformanceView';
import { RemindersView } from './components/RemindersView';
import { NotificationsView, ProfileView } from './components/AccountViews';
import { SalesManagerPortal } from './components/SalesManagerPortal';

const addDaysToIso = (days: number) => {
  const safe = Math.max(0, Math.min(365, Math.floor(Number(days) || 0)));
  const d = new Date();
  d.setHours(12, 0, 0, 0);
  d.setDate(d.getDate() + safe);
  return d.toISOString().split('T')[0];
};

const formatTargetDay = (iso: string) => {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return 'Select valid date';
  return d.toLocaleDateString('en-IN', {
    weekday: 'long',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
};

const calcDayOffsetFromIso = (iso: string) => {
  const t = new Date(iso);
  const now = new Date();
  t.setHours(0, 0, 0, 0);
  now.setHours(0, 0, 0, 0);
  return Math.max(0, Math.round((t.getTime() - now.getTime()) / 86400000));
};

const SECTION_TITLES: Record<SalesNavSection, string> = {
  dashboard: 'Executive Sales Overview',
  leads: 'My Assigned Leads',
  customers: 'My Customers (CRM)',
  inbox: 'Omnichannel Inbox',
  deals: 'Sales Pipeline & Deals',
  quotations: 'Quotations & Proposals',
  tasks: 'My Tasks',
  followups: 'Scheduled Follow-ups',
  reminders: 'Client Reminders Queue',
  meetings: 'Meetings & Demos',
  calls: 'Call History & Logs',
  performance: 'My Performance Analytics',
  notifications: 'Alerts & Notifications',
  profile: 'My Profile & Availability',
};

export function App() {
  const [token, setToken] = useState<string | null>(() => sessionStorage.getItem('sales_emp_token'));
  const [userRole, setUserRole] = useState<string | null>(() => sessionStorage.getItem('sales_emp_role'));
  const [dashboard, setDashboard] = useState<SalesDashboardData | null>(null);
  const [activeAlarms, setActiveAlarms] = useState<any[]>([]);
  const dismissedAlarmIdsRef = useRef<Set<string>>(
    new Set(JSON.parse(localStorage.getItem('crm_dismissed_alarms') || '[]'))
  );
  const markAlarmDismissed = (key: string) => {
    dismissedAlarmIdsRef.current.add(key);
    try {
      localStorage.setItem('crm_dismissed_alarms', JSON.stringify(Array.from(dismissedAlarmIdsRef.current).slice(-200)));
    } catch {}
  };

  useEffect(() => {
    const list = dashboard?.followUps || [];
    const parseExactDueMs = (f: any): number | null => {
      const rawDate = f.followUpDate || f.nextFollowUpDate || f.reminderAt;
      if (!rawDate) return null;
      const d = new Date(rawDate);
      if (Number.isNaN(d.getTime())) return null;
      const timeStr = String(f.followUpTime || f.reminderTime || f.time || '').trim();
      if (timeStr) {
        const m = timeStr.match(/^(\d{1,2}):(\d{1,2})(?:\s*(AM|PM))?$/i);
        if (m) {
          let hh = parseInt(m[1], 10);
          const mm = parseInt(m[2], 10);
          const ampm = m[3]?.toUpperCase();
          if (ampm === 'PM' && hh < 12) hh += 12;
          if (ampm === 'AM' && hh === 12) hh = 0;
          const local = new Date(d.getFullYear(), d.getMonth(), d.getDate(), hh, mm, 0, 0);
          return local.getTime();
        }
      }
      return d.getTime();
    };
    const checkAlarms = () => {
      const now = Date.now();
      const dueList = list
        .map((f: any) => ({ f, ts: parseExactDueMs(f) }))
        .filter(({ f, ts }) => {
          const id = String(f._id || '');
          if (!id || !ts) return false;
          const st = String(f.status || '').toLowerCase();
          if (['completed', 'cancelled', 'missed'].includes(st)) return false;
          const alarmKey = `${id}_${ts}`;
          if (dismissedAlarmIdsRef.current.has(alarmKey)) return false;
          return now >= ts && now - ts <= 2 * 60 * 1000;
        })
        .sort((a, b) => (a.ts || 0) - (b.ts || 0))
        .map(({ f, ts }) => ({ ...f, _alarmKey: `${String(f._id)}_${ts}` }));
      setActiveAlarms((prev) => {
        if (prev.length === dueList.length && prev.every((p, i) => p._alarmKey === dueList[i]._alarmKey)) return prev;
        return dueList;
      });
    };
    checkAlarms();
    const timer = window.setInterval(checkAlarms, 1000);
    return () => window.clearInterval(timer);
  }, [dashboard?.followUps]);

  useEffect(() => {
    if (activeAlarms.length === 0) return;
    let ctx: AudioContext | null = null;
    let stopped = false;
    const playBeep = () => {
      if (stopped) return;
      try {
        const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
        if (!AudioCtx) return;
        if (!ctx) ctx = new AudioCtx();
        if (ctx.state === 'suspended') void ctx.resume();
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(880, ctx.currentTime);
        gain.gain.setValueAtTime(0.25, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.45);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start();
        osc.stop(ctx.currentTime + 0.45);
      } catch {
        // Ignore audio autoplay restrictions if any
      }
    };
    playBeep();
    const interval = window.setInterval(playBeep, 1200);
    return () => {
      stopped = true;
      window.clearInterval(interval);
      if (ctx) void ctx.close().catch(() => {});
    };
  }, [activeAlarms.length]);
  const [loading, setLoading] = useState<boolean>(() => Boolean(sessionStorage.getItem('sales_emp_token')));
  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const [activeSection, setActiveSection] = useState<SalesNavSection>('dashboard');
  const [leadFilterPreset, setLeadFilterPreset] = useState<string>('All');
  const [globalSearch, setGlobalSearch] = useState('');
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isDesktopSidebarOpen, setIsDesktopSidebarOpen] = useState(true);
  const [isPageShimmering, setIsPageShimmering] = useState(false);
  const shimmerTimerRef = useRef<number | null>(null);
  const [quotePrefill, setQuotePrefill] = useState<{ lead?: any; deal?: any } | null>(null);

  const navigateWithShimmer = useCallback((sec: SalesNavSection, preset?: string) => {
    setLeadFilterPreset(preset || 'All');
    setActiveSection(sec);
    setIsPageShimmering(true);
    if (shimmerTimerRef.current) window.clearTimeout(shimmerTimerRef.current);
    shimmerTimerRef.current = window.setTimeout(() => {
      setIsPageShimmering(false);
    }, 240);
  }, []);

  // Quick Action Modal state triggered from Dashboard/Leads/Customers
  const [quickModal, setQuickModal] = useState<{
    type: 'lead' | 'followup' | 'task' | 'call' | 'meeting';
    lead?: any;
    customer?: any;
  } | null>(null);
  const [qmForm, setQmForm] = useState({
    title: '',
    customerName: '',
    phone: '',
    companyName: '',
    leadSource: 'Website',
    productInterested: 'Enterprise CRM Suite',
    estimatedValue: '120000',
    date: new Date().toISOString().split('T')[0],
    time: '11:30 AM',
    outcome: 'Connected',
    notes: '',
    remindDays: '3',
  });

  // Live Call Recording State
  const [isRecordingCall, setIsRecordingCall] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const [recordedAudioUrl, setRecordedAudioUrl] = useState<string | null>(null);
  const [recordedDataUrl, setRecordedDataUrl] = useState<string | null>(null);
  const [recordedMimeType, setRecordedMimeType] = useState<string>('audio/webm');
  const [recordError, setRecordError] = useState<string | null>(null);
  const [sendToSenior, setSendToSenior] = useState(false);
  const [seniorReviewNote, setSeniorReviewNote] = useState('');
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const recordTimerRef = useRef<number | null>(null);
  const recordChunksRef = useRef<Blob[]>([]);

  const stopRecorderCleanup = useCallback(() => {
    if (recordTimerRef.current) {
      window.clearInterval(recordTimerRef.current);
      recordTimerRef.current = null;
    }
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    }
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((tr) => tr.stop());
      mediaStreamRef.current = null;
    }
    setIsRecordingCall(false);
  }, []);

  const resetCallRecording = useCallback(() => {
    stopRecorderCleanup();
    setRecordSeconds(0);
    setRecordedAudioUrl(null);
    setRecordedDataUrl(null);
    setRecordError(null);
    setSendToSenior(false);
    setSeniorReviewNote('');
  }, [stopRecorderCleanup]);

  const startCallRecording = async () => {
    setRecordError(null);
    try {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        setRecordError('Browser audio recording is not supported in this browser.');
        return;
      }
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaStreamRef.current = stream;
      const mimeType = MediaRecorder.isTypeSupported('audio/webm') ? 'audio/webm' : '';
      const recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
      recordChunksRef.current = [];

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) {
          recordChunksRef.current.push(ev.data);
        }
      };

      recorder.onstop = () => {
        const blob = new Blob(recordChunksRef.current, { type: recorder.mimeType || 'audio/webm' });
        const previewUrl = URL.createObjectURL(blob);
        setRecordedAudioUrl(previewUrl);
        setRecordedMimeType(recorder.mimeType || 'audio/webm');
        const reader = new FileReader();
        reader.onloadend = () => {
          if (typeof reader.result === 'string') {
            setRecordedDataUrl(reader.result);
          }
        };
        reader.readAsDataURL(blob);
        if (mediaStreamRef.current) {
          mediaStreamRef.current.getTracks().forEach((tr) => tr.stop());
          mediaStreamRef.current = null;
        }
      };

      mediaRecorderRef.current = recorder;
      recorder.start(250);
      setIsRecordingCall(true);
      setRecordSeconds(0);
      if (recordTimerRef.current) window.clearInterval(recordTimerRef.current);
      recordTimerRef.current = window.setInterval(() => {
        setRecordSeconds((s) => s + 1);
      }, 1000);
    } catch {
      setRecordError('Microphone permission denied or unavailable. Connect mic & allow permission to record.');
    }
  };

  const stopCallRecording = () => {
    stopRecorderCleanup();
  };

  const dialAndRecordNow = async (phone: string) => {
    window.location.href = `tel:${phone}`;
    if (!isRecordingCall && !recordedAudioUrl) {
      await startCallRecording();
    }
  };

  const apiRequest = useCallback(
    async (path: string, method: 'GET' | 'POST' | 'PUT' = 'GET', body?: any, overrideToken?: string) => {
      const activeToken = overrideToken || token;
      const res = await fetch(`${API_BASE_URL}${path}`, {
        method,
        headers: {
          'Content-Type': 'application/json',
          ...(activeToken ? { Authorization: `Bearer ${activeToken}` } : {}),
        },
        ...(body ? { body: JSON.stringify(body) } : {}),
      });
      const json = await res.json().catch(() => ({}));
      if (res.status === 401) {
        sessionStorage.removeItem('sales_emp_token');
        setToken(null);
        setDashboard(null);
        throw new Error('Session expired. Please sign in again.');
      }
      if (!res.ok || !json.success) {
        throw new Error(json.message || 'CRM request failed');
      }
      return json;
    },
    [token]
  );

  const loadDashboard = useCallback(
    async (overrideToken?: string) => {
      try {
        const res = await apiRequest('/sales/dashboard', 'GET', undefined, overrideToken);
        setDashboard(res.data);
        setErrorBanner(null);
      } catch (err: any) {
        setErrorBanner(err.message || 'Unable to sync sales workspace.');
      } finally {
        setLoading(false);
      }
    },
    [apiRequest]
  );

  useEffect(() => {
    if (!token || userRole === 'Sales Manager') {
      setLoading(false);
      return;
    }
    void loadDashboard(token);
    const intervalId = window.setInterval(() => {
      void loadDashboard(token);
    }, 15000);
    const onFocus = () => {
      void loadDashboard(token);
    };
    window.addEventListener('focus', onFocus);
    return () => {
      window.clearInterval(intervalId);
      window.removeEventListener('focus', onFocus);
    };
  }, [token, userRole, loadDashboard]);

  const handleLoginSuccess = async (user: any, newToken: string, _seedDemo?: boolean) => {
    sessionStorage.setItem('sales_emp_token', newToken);
    if (user?.role) {
      sessionStorage.setItem('sales_emp_role', user.role);
      setUserRole(user.role);
    }
    if (user?.role === 'Admin' || user?.role === 'Business Admin') {
      window.history.replaceState(null, '', '/businessadmin');
      setToken(newToken);
      setLoading(false);
      return;
    }
    if (user?.role === 'Sales Manager') {
      window.history.replaceState(null, '', '/manager');
      setToken(newToken);
      setLoading(false);
      return;
    }
    window.history.replaceState(null, '', '/employee');
    setLoading(true);
    setToken(newToken);
    await loadDashboard(newToken);
  };

  const handleLogout = () => {
    sessionStorage.removeItem('sales_emp_token');
    sessionStorage.removeItem('sales_emp_role');
    window.history.replaceState(null, '', '/');
    setToken(null);
    setUserRole(null);
    setDashboard(null);
    setActiveSection('dashboard');
  };

  const withRefresh = async (fn: () => Promise<any>) => {
    try {
      const out = await fn();
      await loadDashboard();
      return out;
    } catch (err: any) {
      setErrorBanner(err.message || 'Action failed');
      return null;
    }
  };

  const counts = useMemo(() => {
    const k = dashboard?.kpis;
    const convs = dashboard?.conversations || [];
    const notifs = dashboard?.notifications || [];
    return {
      leads: k?.totalAssignedLeads || 0,
      unreadInbox: convs.filter((c) => !c.isRead).length,
      overdueFollowUps: k?.overdueFollowUps || 0,
      reminders: (dashboard?.followUps || []).filter((f) => f.status !== 'Completed').length,
      pendingTasks: k?.pendingTasks || 0,
      deals: k?.totalDeals || 0,
      quotations: (dashboard?.quotations || []).length,
      meetings: k?.upcomingMeetings || 0,
      unreadNotifs: notifs.filter((n) => !n.isRead).length,
    };
  }, [dashboard]);

  // Global search filter matches
  const globalSearchMatches = useMemo(() => {
    const q = globalSearch.trim().toLowerCase();
    if (!q || !dashboard) return [];
    const items: Array<{ type: string; title: string; subtitle: string; section: SalesNavSection }> = [];
    dashboard.leads.forEach((l) => {
      if (`${l.leadId} ${l.customerName} ${l.companyName} ${l.phone}`.toLowerCase().includes(q)) {
        items.push({ type: 'Lead', title: `${l.leadId} • ${l.customerName}`, subtitle: l.companyName || l.phone, section: 'leads' });
      }
    });
    dashboard.customers.forEach((c) => {
      if (`${c.customerId} ${c.name} ${c.companyName} ${c.mobile}`.toLowerCase().includes(q)) {
        items.push({ type: 'Customer', title: c.name, subtitle: c.companyName || c.mobile, section: 'customers' });
      }
    });
    dashboard.deals.forEach((d) => {
      if (`${d.dealId} ${d.dealName} ${d.customerName}`.toLowerCase().includes(q)) {
        items.push({ type: 'Deal', title: d.dealName, subtitle: `${d.stage} • ${d.customerName}`, section: 'deals' });
      }
    });
    return items.slice(0, 8);
  }, [globalSearch, dashboard]);

  const openQuickAction = (type: 'lead' | 'followup' | 'task' | 'call' | 'meeting' | 'quote', lead?: any, customer?: any) => {
    if (type === 'quote') {
      setQuotePrefill({ lead });
      navigateWithShimmer('quotations', 'All');
      return;
    }
    setQmForm({
      title: type === 'meeting' ? `Demo - ${lead?.customerName || 'Prospect'}` : type === 'task' ? `Follow up - ${lead?.customerName || 'Client'}` : '',
      customerName: lead?.customerName || customer?.name || '',
      phone: lead?.phone || customer?.mobile || '',
      companyName: lead?.companyName || customer?.companyName || '',
      leadSource: 'Website',
      productInterested: 'Enterprise CRM Suite',
      estimatedValue: '120000',
      date: type === 'followup' ? addDaysToIso(3) : new Date().toISOString().split('T')[0],
      time: '11:30 AM',
      outcome: 'Connected',
      notes: '',
      remindDays: '3',
    });
    setQuickModal({ type, lead, customer });
    resetCallRecording();
  };

  const closeQuickModal = () => {
    resetCallRecording();
    setQuickModal(null);
  };

  const submitQuickModal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickModal) return;
    await withRefresh(async () => {
      const leadId = quickModal.lead?._id;
      const customerId = quickModal.customer?._id;
      if (quickModal.type === 'lead') {
        await apiRequest('/sales/leads', 'POST', {
          customerName: qmForm.customerName,
          companyName: qmForm.companyName,
          phone: qmForm.phone,
          source: qmForm.leadSource,
          productInterestedIn: qmForm.productInterested,
          estimatedBudget: Number(qmForm.estimatedValue) || 0,
          originalInquiryMessage: qmForm.notes,
        });
      } else if (quickModal.type === 'followup') {
        await apiRequest('/sales/followups', 'POST', {
          leadId,
          customerId,
          customerName: qmForm.customerName,
          phone: qmForm.phone,
          followUpDate: qmForm.date,
          followUpTime: qmForm.time,
          followUpType: 'Phone Call',
          isReminder: true,
          reminderDays: Number(qmForm.remindDays) || 0,
          note: qmForm.notes,
        });
      } else if (quickModal.type === 'task') {
        await apiRequest('/sales/tasks', 'POST', {
          title: qmForm.title,
          leadId,
          customerId,
          customerName: qmForm.customerName || 'Workspace Client',
          dueDate: qmForm.date,
          dueTime: qmForm.time,
          priority: 'High',
        });
      } else if (quickModal.type === 'call') {
        await apiRequest('/sales/calls', 'POST', {
          leadId,
          customerId,
          customerName: qmForm.customerName,
          phone: qmForm.phone || '9876543210',
          direction: 'Outgoing',
          durationSeconds: recordSeconds > 0 ? recordSeconds : 180,
          outcome: qmForm.outcome,
          notes: qmForm.notes,
          recordingDataUrl: recordedDataUrl || undefined,
          recordingMimeType: recordedDataUrl ? recordedMimeType : undefined,
          recordingDurationSeconds: recordSeconds,
          sendToSenior,
          seniorReviewNote: seniorReviewNote.trim() || undefined,
        });
      } else if (quickModal.type === 'meeting') {
        await apiRequest('/sales/meetings', 'POST', {
          title: qmForm.title,
          leadId,
          customerId,
          customerName: qmForm.customerName,
          date: qmForm.date,
          startTime: qmForm.time,
          agenda: qmForm.notes,
        });
      }
    });
    closeQuickModal();
  };

  if (window.location.pathname === '/accept-admin-invitation') return <AcceptAdminInvitation />;

  if (!token) {
    return <AuthScreen apiBaseUrl={API_BASE_URL} onLoginSuccess={handleLoginSuccess} />;
  }

  if (userRole === 'Owner' || userRole === 'Business Owner') {
    if (window.location.pathname !== '/businessowner' && !window.location.pathname.startsWith('/businessowner/')) {
      window.history.replaceState(null, '', '/businessowner');
    }
    return <BusinessOwnerPortal apiBaseUrl={API_BASE_URL} token={token} onLogout={handleLogout} />;
  }

  if (userRole === 'Admin' || userRole === 'Business Admin') {
    return <BusinessAdminPortal apiBaseUrl={API_BASE_URL} token={token} onLogout={handleLogout} />;
  }

  if (userRole === 'Sales Manager' || dashboard?.employee?.role === 'Sales Manager') {
    return <SalesManagerPortal apiBaseUrl={API_BASE_URL} token={token} onLogout={handleLogout} />;
  }

  if (loading && !dashboard) {
    return <WorkspaceFullSkeleton />;
  }

  if (!dashboard) {
    return (
      <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '24px', gap: '14px' }}>
        <div style={{ fontSize: '14px', color: '#BE123C', fontWeight: 800 }}>{errorBanner || 'Unable to connect workspace.'}</div>
        <div style={{ display: 'flex', gap: '10px' }}>
          <button type="button" onClick={() => loadDashboard()} className="sales-btn-primary">Retry Sync</button>
          <button type="button" onClick={handleLogout} className="sales-btn-secondary">Sign Out</button>
        </div>
      </div>
    );
  }

  if (dashboard.employee.role === 'Sales Manager') {
    return <SalesManagerPortal apiBaseUrl={API_BASE_URL} token={token} onLogout={handleLogout} />;
  }

  return (
    <div className="sales-shell">
      {/* Desktop Sidebar */}
      <div className={isDesktopSidebarOpen ? 'sales-desktop-sidebar' : 'sales-desktop-sidebar collapsed'}>
        <Sidebar
          activeSection={activeSection}
          onSelectSection={(sec) => navigateWithShimmer(sec, 'All')}
          counts={counts}
          onQuickAddLead={() => openQuickAction('lead')}
          onLogout={handleLogout}
          companyLogo={dashboard.employee.organizationLogo}
        />
      </div>

      {/* Mobile Drawer */}
      <div className={`sales-mobile-drawer ${isMobileMenuOpen ? 'open' : ''}`}>
        <Sidebar
          activeSection={activeSection}
          onSelectSection={(sec) => {
            navigateWithShimmer(sec, 'All');
            setIsMobileMenuOpen(false);
          }}
          counts={counts}
          onQuickAddLead={() => {
            setIsMobileMenuOpen(false);
            openQuickAction('lead');
          }}
          onLogout={handleLogout}
          companyLogo={dashboard.employee.organizationLogo}
          isMobileOpen={isMobileMenuOpen}
          onCloseMobile={() => setIsMobileMenuOpen(false)}
        />
      </div>

      {/* Main Content Workspace */}
      <div className="sales-main-area">
        <Topbar
          employee={dashboard.employee}
          activeTitle={SECTION_TITLES[activeSection]}
          unreadNotifsCount={counts.unreadNotifs}
          globalSearch={globalSearch}
          onChangeGlobalSearch={setGlobalSearch}
          onChangeAvailability={(status: AvailabilityStatus) =>
            withRefresh(() => apiRequest('/sales/profile', 'PUT', { availabilityStatus: status }))
          }
          onSelectSection={(sec) => navigateWithShimmer(sec, 'All')}
          onOpenMobileMenu={() => {
            if (window.innerWidth <= 992) {
              setIsMobileMenuOpen((prev) => !prev);
            } else {
              setIsDesktopSidebarOpen((prev) => !prev);
            }
          }}
          onLogout={handleLogout}
        />

        <main className="sales-scroll-body">
          {errorBanner && (
            <div style={{ marginBottom: '14px', padding: '10px 14px', borderRadius: '12px', background: '#FFF1F2', border: '1px solid #FECDD3', color: '#BE123C', fontSize: '12px', fontWeight: 700, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span>{errorBanner}</span>
              <button type="button" onClick={() => setErrorBanner(null)} style={{ border: 'none', background: 'none', cursor: 'pointer', color: '#BE123C' }}>
                <X size={14} />
              </button>
            </div>
          )}

          {/* Global Search Quick Results Bar */}
          {globalSearch.trim() && (
            <div className="sales-card" style={{ padding: '14px 18px', marginBottom: '16px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                <span style={{ fontSize: '12px', fontWeight: 900, color: '#3E103E' }}>
                  Quick Search Results for "{globalSearch}" ({globalSearchMatches.length})
                </span>
                <button type="button" onClick={() => setGlobalSearch('')} className="sales-btn-secondary" style={{ padding: '4px 9px' }}>Clear</button>
              </div>
              {globalSearchMatches.length === 0 ? (
                <div style={{ fontSize: '12px', color: '#94A3B8' }}>No matching assigned leads, customers, or deals found.</div>
              ) : (
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '8px' }}>
                  {globalSearchMatches.map((m, i) => (
                    <button
                      key={i}
                      type="button"
                      onClick={() => {
                        setActiveSection(m.section);
                        setGlobalSearch('');
                      }}
                      className="sales-btn-secondary"
                      style={{ justifyContent: 'flex-start', textAlign: 'left', flexDirection: 'column', alignItems: 'flex-start', gap: '2px' }}
                    >
                      <span style={{ fontSize: '10px', fontWeight: 800, color: '#803160' }}>{m.type}</span>
                      <span style={{ fontWeight: 800 }}>{m.title}</span>
                      <span style={{ fontSize: '11px', color: '#64748B' }}>{m.subtitle}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {isPageShimmering ? (
            <PageSectionSkeleton section={activeSection} />
          ) : (
            <>
              {activeSection === 'dashboard' && (
                <DashboardView
                  data={dashboard}
                  onNavigate={(sec, preset) => navigateWithShimmer(sec, preset)}
                  onQuickAction={(act) => openQuickAction(act)}
                  onSeedDemo={() => withRefresh(() => apiRequest('/sales/seed-demo', 'POST', {}))}
                />
              )}

              {activeSection === 'leads' && (
                <LeadsView
                  leads={dashboard.leads}
                  initialFilter={leadFilterPreset}
                  onCreateLead={(p) => withRefresh(() => apiRequest('/sales/leads', 'POST', p))}
                  onUpdateLead={(id, p) => withRefresh(() => apiRequest(`/sales/leads/${id}`, 'PUT', p))}
                  onManageNote={(id, p) => withRefresh(() => apiRequest(`/sales/leads/${id}/notes`, 'POST', p))}
                  onConvertDeal={async (id, p) => {
                    const result = await apiRequest(`/sales/leads/${id}/convert-deal`, 'POST', p);
                    await loadDashboard();
                    return result;
                  }}
                  onRecordQuotationDelivery={async (id, channel) => {
                    const result = await apiRequest(`/sales/quotations/${id}/action`, 'POST', { action: 'record_delivery', deliveryChannel: channel });
                    await loadDashboard();
                    return result;
                  }}
                  onFlagLead={(id, p) => withRefresh(() => apiRequest(`/sales/leads/${id}/flag`, 'POST', p))}
                  onBulkUpdate={(p) => withRefresh(() => apiRequest('/sales/leads/bulk-action', 'POST', p))}
                  onQuickLogCall={(l) => openQuickAction('call', l)}
                  onQuickFollowUp={(l) => openQuickAction('followup', l)}
                  onQuickQuote={(l) => openQuickAction('quote', l)}
                  onCreateMeeting={(p) => withRefresh(() => apiRequest('/sales/meetings', 'POST', p))}
                  onSendDirectMessage={async (lead, platform, text) => {
                    await withRefresh(() =>
                      apiRequest('/sales/conversations', 'POST', {
                        customerName: lead.customerName,
                        companyName: lead.companyName,
                        phone: lead.phone,
                        email: lead.email,
                        platform,
                        leadId: lead._id,
                        initialMessage: text,
                      })
                    );
                  }}
                  onAiAssist={async (leadId) => {
                    const res = await apiRequest('/sales/ai-assist', 'POST', { leadId });
                    return res.data;
                  }}
                />
              )}

              {activeSection === 'customers' && (
                <CustomersView
                  customers={dashboard.customers}
                  deals={dashboard.deals}
                  quotations={dashboard.quotations}
                  leads={dashboard.leads}
                  calls={dashboard.calls}
                  followUps={dashboard.followUps}
                  meetings={dashboard.meetings}
                  tasks={dashboard.tasks}
                  conversations={dashboard.conversations}
                  customerActivities={dashboard.customerActivities}
                  onUpdateCustomer={(id, p) => withRefresh(() => apiRequest(`/sales/customers/${id}/interaction`, 'POST', p))}
                  onLogCustomerAction={(id, p) => withRefresh(() => apiRequest(`/sales/customers/${id}/interaction`, 'POST', p))}
                  onQuickCall={(c) => openQuickAction('call', undefined, c)}
                  onQuickFollowUp={(c) => openQuickAction('followup', undefined, c)}
                />
              )}


              {activeSection === 'inbox' && (
                <InboxView
                  conversations={dashboard.conversations}
                  leads={dashboard.leads}
                  onCreateConversation={(p) => withRefresh(() => apiRequest('/sales/conversations', 'POST', p))}
                  onSendMessage={(id, p) => withRefresh(() => p.sourceType === 'SupportTicket'
                    ? apiRequest(`/crm/tickets/${p.ticketId}/reply`, 'POST', { message: p.text, isInternalNote: p.isInternalNote })
                    : apiRequest(`/sales/conversations/${id}/messages`, 'POST', p))}
                  onAiAssist={async (payload: { conversationId: string; ticketId?: string }) => {
                    const res = await apiRequest('/sales/ai-assist', 'POST', payload);
                    return res.data;
                  }}
                />
              )}

              {activeSection === 'deals' && (
                <DealsView
                  deals={dashboard.deals}
                  leads={dashboard.leads}
                  onCreateDeal={(p) => withRefresh(() => apiRequest('/sales/deals', 'POST', p))}
                  onUpdateDealStage={(id, p) => withRefresh(() => apiRequest(`/sales/deals/${id}/stage`, 'PUT', p))}
                  onRecordDealPayment={(id, p) => withRefresh(() => apiRequest(`/sales/deals/${id}/payments`, 'POST', p))}
                  onQuickCreateQuote={(deal) => {
                    setQuotePrefill({ deal });
                    setActiveSection('quotations');
                  }}
                />
              )}

              {activeSection === 'quotations' && (
                <QuotationsView
                  quotations={dashboard.quotations}
                  products={dashboard.products}
                  customers={dashboard.customers}
                  leads={dashboard.leads}
                  deals={dashboard.deals}
                  onCreateQuotation={(p) => withRefresh(() => apiRequest('/sales/quotations', 'POST', p))}
                  onQuotationAction={(id, action, payloadOrNotes) =>
                    withRefresh(() =>
                      apiRequest(`/sales/quotations/${id}/action`, 'POST', {
                        action,
                        ...(typeof payloadOrNotes === 'object' && payloadOrNotes !== null
                          ? payloadOrNotes
                          : { notes: payloadOrNotes }),
                      })
                    )
                  }
                  prefillContext={quotePrefill}
                  onClearPrefill={() => setQuotePrefill(null)}
                />
              )}

              {(activeSection === 'tasks' || activeSection === 'followups' || activeSection === 'meetings' || activeSection === 'calls') && (
                <ActivitiesView
                  mode={activeSection}
                  tasks={dashboard.tasks}
                  followUps={dashboard.followUps}
                  meetings={dashboard.meetings}
                  calls={dashboard.calls}
                  leads={dashboard.leads}
                  onCreateTask={(p) => withRefresh(() => apiRequest('/sales/tasks', 'POST', p))}
                  onUpdateTask={(id, p) => withRefresh(() => apiRequest(`/sales/tasks/${id}`, 'PUT', p))}
                  onCreateFollowUp={(p) => withRefresh(() => apiRequest('/sales/followups', 'POST', p))}
                  onFollowUpAction={(id, p) => withRefresh(() => apiRequest(`/sales/followups/${id}/action`, 'POST', p))}
                  onCreateMeeting={(p) => withRefresh(() => apiRequest('/sales/meetings', 'POST', p))}
                  onMeetingAction={(id, p) => withRefresh(() => apiRequest(`/sales/meetings/${id}/action`, 'POST', p))}
                  onLogCall={(p) => withRefresh(() => apiRequest('/sales/calls', 'POST', p))}
                  reportingManagerName={dashboard.employee.reportingManagerName}
                  companyName={dashboard.employee.organizationName}
                  onSendCallToSenior={(callId, note) =>
                    withRefresh(() => apiRequest(`/sales/calls/${callId}/send-senior`, 'POST', { note }))
                  }
                />
              )}

              {activeSection === 'reminders' && (
                <RemindersView
                  followUps={dashboard.followUps}
                  leads={dashboard.leads}
                  onCreateReminder={(p) => withRefresh(() => apiRequest('/sales/followups', 'POST', p))}
                  onReminderAction={(id, p) => withRefresh(() => apiRequest(`/sales/followups/${id}/action`, 'POST', p))}
                  onQuickCall={(item) => openQuickAction('call', item)}
                />
              )}

              {activeSection === 'performance' && <PerformanceView data={dashboard} />}

              {activeSection === 'notifications' && (
                <NotificationsView
                  notifications={dashboard.notifications}
                  onNotificationAction={(action, id) =>
                    withRefresh(() => apiRequest('/sales/notifications/action', 'POST', { action, id }))
                  }
                />
              )}

              {activeSection === 'profile' && (
                <ProfileView
                  employee={dashboard.employee}
                  onUpdateProfile={(p) => withRefresh(() => apiRequest('/sales/profile', 'PUT', p))}
                  onChangePassword={(p) => apiRequest('/sales/change-password', 'POST', p)}
                />
              )}

            </>
          )}
        </main>
      </div>

      {/* Mobile Bottom 5-Tab Navigation */}
      <nav className="sales-mobile-bottom-nav">
        {(
          [
            { id: 'dashboard', label: 'Home', icon: LayoutDashboard },
            { id: 'leads', label: 'Leads', icon: Target },
            { id: 'inbox', label: 'Inbox', icon: Inbox },
            { id: 'tasks', label: 'Tasks', icon: CheckSquare },
            { id: 'profile', label: 'Profile', icon: User },
          ] as Array<{ id: SalesNavSection; label: string; icon: any }>
        ).map((tab) => {
          const Icon = tab.icon;
          const active = activeSection === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => navigateWithShimmer(tab.id, 'All')}
              style={{
                border: 'none',
                background: 'none',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: '3px',
                color: active ? '#803160' : '#64748B',
                fontWeight: active ? 800 : 600,
                fontSize: '10px',
                cursor: 'pointer',
              }}
            >
              <Icon size={18} />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Colorful Animated Quick Action Modal */}
      {quickModal && (() => {
        const themeMap = {
          call: {
            grad: 'linear-gradient(135deg, #064E3B 0%, #059669 100%)',
            accent: '#059669',
            soft: '#ECFDF5',
            border: '#A7F3D0',
            title: 'Direct Call & Activity Logger',
            sub: 'Dial prospect directly & record call outcome in CRM',
            icon: PhoneCall,
          },
          followup: {
            grad: 'linear-gradient(135deg, #92400E 0%, #D97706 100%)',
            accent: '#D97706',
            soft: '#FFFBEB',
            border: '#FDE68A',
            title: 'Schedule Follow-up Reminder',
            sub: 'Set SLA alert & next milestone for this prospect',
            icon: BellRing,
          },
          lead: {
            grad: 'linear-gradient(135deg, #3E103E 0%, #803160 100%)',
            accent: '#803160',
            soft: '#FAF2F7',
            border: '#E4C5D7',
            title: 'Log New Assigned Sales Lead',
            sub: 'Capture inquiry with automatic duplicate verification',
            icon: Sparkles,
          },
          task: {
            grad: 'linear-gradient(135deg, #1E3A8A 0%, #2563EB 100%)',
            accent: '#2563EB',
            soft: '#EFF6FF',
            border: '#BFDBFE',
            title: 'Create Sales Action Task',
            sub: 'Track deadline & client deliverable cleanly',
            icon: CheckSquare,
          },
          meeting: {
            grad: 'linear-gradient(135deg, #4C1D95 0%, #7C3AED 100%)',
            accent: '#7C3AED',
            soft: '#F5F3FF',
            border: '#DDD6FE',
            title: 'Schedule Product Demo / Meeting',
            sub: 'Auto-generate Google Meet link & client invite',
            icon: Calendar,
          },
        }[quickModal.type];

        const HeaderIcon = themeMap.icon;
        const callOutcomes = [
          { label: 'Connected', grad: 'linear-gradient(135deg, #10B981, #059669)' },
          { label: 'Interested', grad: 'linear-gradient(135deg, #2563EB, #1D4ED8)' },
          { label: 'Call Back Requested', grad: 'linear-gradient(135deg, #F59E0B, #D97706)' },
          { label: 'Not Answered', grad: 'linear-gradient(135deg, #F43F5E, #BE123C)' },
          { label: 'Busy', grad: 'linear-gradient(135deg, #8B5CF6, #6D28D9)' },
          { label: 'Not Reachable', grad: 'linear-gradient(135deg, #64748B, #475569)' },
        ];
        const quickNoteTags =
          quickModal.type === 'call'
            ? ['Interested in Demo', 'Send Commercial Quote', 'Call Back Tomorrow 11 AM', 'Decision Maker Busy']
            : ['Confirm Budget & Timeline', 'Share Product Brochure', 'Pricing Follow-up'];

        return (
          <div className="sales-modal-backdrop">
            <form onSubmit={submitQuickModal} className="sales-modal-card" style={{ maxWidth: '500px', padding: 0, overflow: 'hidden' }}>
              {/* Vibrant Gradient Header */}
              <div style={{ background: themeMap.grad, color: '#FFFFFF', padding: '16px 20px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '11px' }}>
                  <div style={{ width: '38px', height: '38px', borderRadius: '11px', backgroundColor: 'rgba(255,255,255,0.2)', border: '1px solid rgba(255,255,255,0.35)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                    <HeaderIcon size={18} color="#FDE68A" />
                  </div>
                  <div>
                    <h3 style={{ margin: 0, fontSize: '16px', fontWeight: 900 }}>{themeMap.title}</h3>
                    <div style={{ fontSize: '11px', color: 'rgba(255,255,255,0.85)', fontWeight: 600 }}>{themeMap.sub}</div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={closeQuickModal}
                  style={{ background: 'rgba(255,255,255,0.18)', border: 'none', color: '#FFFFFF', width: '32px', height: '32px', borderRadius: '9px', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}
                >
                  <X size={16} />
                </button>
              </div>

              {/* Modal Body */}
              <div style={{ padding: '18px 20px', display: 'flex', flexDirection: 'column', gap: '13px', maxHeight: '72vh', overflowY: 'auto' }}>
                {/* Direct Client Dialer + Live Call Recording Box */}
                {quickModal.type === 'call' && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                    {qmForm.phone && (
                      <div style={{ background: 'linear-gradient(135deg, #ECFDF5 0%, #D1FAE5 100%)', border: '1px solid #A7F3D0', borderRadius: '14px', padding: '12px 14px', display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '10px' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                          <div style={{ width: '36px', height: '36px', borderRadius: '10px', background: '#059669', color: '#FFFFFF', fontWeight: 900, fontSize: '13px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                            {(qmForm.customerName || 'CL').slice(0, 2).toUpperCase()}
                          </div>
                          <div>
                            <div style={{ fontSize: '13px', fontWeight: 900, color: '#064E3B' }}>{qmForm.customerName}</div>
                            <div style={{ fontSize: '11.5px', fontWeight: 700, color: '#047857' }}>{qmForm.phone}</div>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => dialAndRecordNow(qmForm.phone)}
                          className="sales-action-pill"
                          style={{
                            background: 'linear-gradient(135deg, #10B981 0%, #047857 100%)',
                            boxShadow: '0 4px 12px rgba(4, 120, 87, 0.35)',
                            padding: '8px 13px',
                          }}
                        >
                          <span className="sales-pulse-dot" style={{ backgroundColor: '#FDE68A', width: '6px', height: '6px' }} />
                          <PhoneCall size={13} /> Dial & Record Now
                        </button>
                      </div>
                    )}

                    {/* Call Audio Recorder Strip */}
                    <div style={{ background: isRecordingCall ? 'linear-gradient(135deg, #FFF1F2 0%, #FFE4E6 100%)' : '#FAF5F8', border: `1px solid ${isRecordingCall ? '#FDA4AF' : '#E6D2DF'}`, borderRadius: '14px', padding: '12px 14px', display: 'flex', flexDirection: 'column', gap: '9px' }}>
                      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '7px', fontSize: '12px', fontWeight: 900, color: isRecordingCall ? '#BE123C' : '#3E103E' }}>
                          {isRecordingCall && <span className="sales-pulse-dot" style={{ backgroundColor: '#E11D48', width: '8px', height: '8px' }} />}
                          <Mic size={14} />
                          <span>
                            {isRecordingCall
                              ? `REC LIVE • ${Math.floor(recordSeconds / 60).toString().padStart(2, '0')}:${(recordSeconds % 60).toString().padStart(2, '0')}`
                              : recordedAudioUrl
                                ? `Call Recording Ready (${recordSeconds}s)`
                                : 'Call Voice Recorder'}
                          </span>
                        </div>

                        <div style={{ display: 'flex', gap: '6px' }}>
                          {!isRecordingCall ? (
                            <>
                            <label
                              className="sales-action-pill"
                              style={{ background: '#EEF2FF', border: '1px solid #C7D2FE', color: '#3730A3', padding: '6px 11px', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: 12, fontWeight: 700 }}
                            >
                              Upload Audio
                              <input
                                type="file"
                                accept="audio/*,.mp3,.wav,.m4a,.aac,.ogg,.opus,.amr,.3gp,.webm,.flac"
                                style={{ display: 'none' }}
                                onChange={(e) => {
                                  const file = e.target.files?.[0];
                                  if (!file) return;
                                  if (!file.type.startsWith('audio/') && !/\.(mp3|wav|m4a|ogg|webm|aac|flac|opus|amr|3gp)$/i.test(file.name)) {
                                    setRecordError('Please select a valid audio file only.');
                                    e.target.value = '';
                                    return;
                                  }
                                  const reader = new FileReader();
                                  reader.onload = () => {
                                    if (typeof reader.result === 'string') {
                                      setRecordedAudioUrl(reader.result);
                                      setRecordedMimeType(file.type || 'audio/mpeg');
                                      setRecordError('');
                                    }
                                  };
                                  reader.readAsDataURL(file);
                                  e.target.value = '';
                                }}
                              />
                            </label>
                            </>
                          ) : (
                            <button
                              type="button"
                              onClick={stopCallRecording}
                              className="sales-action-pill"
                              style={{ background: 'linear-gradient(135deg, #0F172A, #334155)', padding: '6px 11px' }}
                            >
                              <Square size={11.5} /> Stop Recording
                            </button>
                          )}
                          {recordedAudioUrl && !isRecordingCall && (
                            <button
                              type="button"
                              onClick={resetCallRecording}
                              className="sales-btn-danger"
                              style={{ padding: '5px 8px' }}
                              title="Discard recording"
                            >
                              <Trash2 size={12.5} />
                            </button>
                          )}
                        </div>
                      </div>

                      {recordError && (
                        <div style={{ fontSize: '11px', fontWeight: 700, color: '#BE123C' }}>{recordError}</div>
                      )}

                      {recordedAudioUrl && (
                        <audio controls src={recordedAudioUrl} style={{ width: '100%', height: '36px' }} />
                      )}

                      {/* Forward Recording to Senior Sir Toggle */}
                      <div style={{ borderTop: '1px dashed #DFC9D6', paddingTop: '8px', display: 'flex', flexDirection: 'column', gap: '7px' }}>
                        <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '12px', fontWeight: 800, color: '#3E103E', cursor: 'pointer' }}>
                          <input
                            type="checkbox"
                            checked={sendToSenior}
                            onChange={(e) => setSendToSenior(e.target.checked)}
                          />
                          <Send size={13} color="#803160" />
                          <span>Send Call Recording directly to Senior Sir ({dashboard?.employee?.reportingManagerName || 'Sales Manager'})</span>
                        </label>
                        {sendToSenior && (
                          <input
                            value={seniorReviewNote}
                            onChange={(e) => setSeniorReviewNote(e.target.value)}
                            placeholder="Note for Senior Sir (e.g., Price approval / hot deal feedback)..."
                            className="sales-input"
                            style={{ padding: '7px 10px', fontSize: '11.5px' }}
                          />
                        )}
                      </div>
                    </div>
                  </div>
                )}

                {(quickModal.type === 'task' || quickModal.type === 'meeting') && (
                  <div>
                    <label className="sales-field-label" style={{ color: themeMap.accent }}>
                      <FileText size={12} /> {quickModal.type === 'meeting' ? 'Meeting / Demo Title *' : 'Task Title *'}
                    </label>
                    <input
                      required
                      placeholder="Enter clear action title..."
                      value={qmForm.title}
                      onChange={(e) => setQmForm((p) => ({ ...p, title: e.target.value }))}
                      className="sales-input"
                    />
                  </div>
                )}

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: '11px' }}>
                  <div>
                    <label className="sales-field-label" style={{ color: themeMap.accent }}>
                      <User size={12} /> Customer Name *
                    </label>
                    <input
                      required
                      placeholder="Customer Name"
                      value={qmForm.customerName}
                      onChange={(e) => setQmForm((p) => ({ ...p, customerName: e.target.value }))}
                      className="sales-input"
                    />
                  </div>

                  {(quickModal.type === 'lead' || quickModal.type === 'call' || quickModal.type === 'followup') && (
                    <div>
                      <label className="sales-field-label" style={{ color: themeMap.accent }}>
                        <Phone size={12} /> Mobile / Phone *
                      </label>
                      <input
                        required
                        placeholder="+91 98XXXXXXXX"
                        value={qmForm.phone}
                        onChange={(e) => setQmForm((p) => ({ ...p, phone: e.target.value }))}
                        className="sales-input"
                      />
                    </div>
                  )}
                </div>

                {quickModal.type === 'lead' && (
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: '11px' }}>
                    <div>
                      <label className="sales-field-label"><Building2 size={12} /> Company Name</label>
                      <input placeholder="Organization" value={qmForm.companyName} onChange={(e) => setQmForm((p) => ({ ...p, companyName: e.target.value }))} className="sales-input" />
                    </div>
                    <div>
                      <label className="sales-field-label">Lead Source</label>
                      <select value={qmForm.leadSource} onChange={(e) => setQmForm((p) => ({ ...p, leadSource: e.target.value }))} className="sales-input">
                        {['WhatsApp', 'Instagram', 'Facebook', 'LinkedIn', 'Website', 'Phone Call', 'Referral', 'Manual Entry', 'Campaign'].map((s) => (
                          <option key={s} value={s}>{s}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="sales-field-label">Product / Service</label>
                      <input placeholder="Product / Service" value={qmForm.productInterested} onChange={(e) => setQmForm((p) => ({ ...p, productInterested: e.target.value }))} className="sales-input" />
                    </div>
                    <div>
                      <label className="sales-field-label">Est. Deal Value (₹)</label>
                      <input type="number" placeholder="120000" value={qmForm.estimatedValue} onChange={(e) => setQmForm((p) => ({ ...p, estimatedValue: e.target.value }))} className="sales-input" />
                    </div>
                  </div>
                )}

                {quickModal.type === 'followup' && (
                  <div style={{ backgroundColor: '#FFFBEB', border: '1px solid #FDE68A', borderRadius: '14px', padding: '12px 13px', display: 'flex', flexDirection: 'column', gap: '9px' }}>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '5px' }}>
                      {[0, 1, 3, 7, 15, 30].map((d) => {
                        const isActiveDay = Number(qmForm.remindDays) === d;
                        return (
                          <button
                            key={d}
                            type="button"
                            onClick={() =>
                              setQmForm((p) => ({
                                ...p,
                                remindDays: String(d),
                                date: addDaysToIso(d),
                              }))
                            }
                            className={`sales-outcome-chip ${isActiveDay ? 'active' : ''}`}
                            style={isActiveDay ? { background: 'linear-gradient(135deg, #F59E0B, #D97706)' } : {}}
                          >
                            {d === 0 ? 'Today (0d)' : d === 1 ? 'Tomorrow (1d)' : `+${d} Days`}
                          </button>
                        );
                      })}
                    </div>

                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(145px, 1fr))', gap: '10px' }}>
                      <div>
                        <label className="sales-field-label" style={{ color: '#B45309' }}>
                          <BellRing size={12} /> Remind After (Days)
                        </label>
                        <input
                          type="number"
                          min={0}
                          max={365}
                          placeholder="e.g. 5"
                          value={qmForm.remindDays}
                          onChange={(e) => {
                            const raw = e.target.value;
                            setQmForm((p) => ({
                              ...p,
                              remindDays: raw,
                              date: raw !== '' && !Number.isNaN(Number(raw)) ? addDaysToIso(Number(raw)) : p.date,
                            }));
                          }}
                          className="sales-input"
                        />
                      </div>
                      <div>
                        <label className="sales-field-label" style={{ color: '#B45309' }}>
                          <Calendar size={12} /> Auto Date
                        </label>
                        <input
                          type="date"
                          value={qmForm.date}
                          onChange={(e) => {
                            const iso = e.target.value;
                            setQmForm((p) => ({
                              ...p,
                              date: iso,
                              remindDays: String(calcDayOffsetFromIso(iso)),
                            }));
                          }}
                          className="sales-input"
                        />
                      </div>
                      <div>
                        <label className="sales-field-label" style={{ color: '#B45309' }}>
                          <Clock size={12} /> Time
                        </label>
                        <input value={qmForm.time} onChange={(e) => setQmForm((p) => ({ ...p, time: e.target.value }))} className="sales-input" />
                      </div>
                    </div>

                    <div style={{ fontSize: '12px', fontWeight: 900, color: '#92400E', backgroundColor: '#FFFFFF', borderRadius: '9px', padding: '7px 11px', border: '1px dashed #F59E0B' }}>
                      Reminder Day: {formatTargetDay(qmForm.date)}
                    </div>
                  </div>
                )}

                {(quickModal.type === 'task' || quickModal.type === 'meeting') && (
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(175px, 1fr))', gap: '11px' }}>
                    <div>
                      <label className="sales-field-label" style={{ color: themeMap.accent }}><Calendar size={12} /> Scheduled Date</label>
                      <input type="date" value={qmForm.date} onChange={(e) => setQmForm((p) => ({ ...p, date: e.target.value }))} className="sales-input" />
                    </div>
                    <div>
                      <label className="sales-field-label" style={{ color: themeMap.accent }}><Clock size={12} /> Scheduled Time</label>
                      <input value={qmForm.time} onChange={(e) => setQmForm((p) => ({ ...p, time: e.target.value }))} className="sales-input" />
                    </div>
                  </div>
                )}

                {quickModal.type === 'call' && (
                  <div>
                    <label className="sales-field-label" style={{ color: themeMap.accent }}>
                      <PhoneCall size={12} /> Select Call Outcome
                    </label>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                      {callOutcomes.map((oc) => {
                        const isSel = qmForm.outcome === oc.label;
                        return (
                          <button
                            key={oc.label}
                            type="button"
                            onClick={() => setQmForm((p) => ({ ...p, outcome: oc.label }))}
                            className={`sales-outcome-chip ${isSel ? 'active' : ''}`}
                            style={isSel ? { background: oc.grad, boxShadow: '0 4px 10px rgba(0,0,0,0.16)' } : {}}
                          >
                            {oc.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '5px', flexWrap: 'wrap', gap: '4px' }}>
                    <label className="sales-field-label" style={{ color: themeMap.accent, marginBottom: 0 }}>
                      <FileText size={12} /> Notes & Next Action
                    </label>
                  </div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '5px', marginBottom: '7px' }}>
                    {quickNoteTags.map((tag) => (
                      <button
                        key={tag}
                        type="button"
                        onClick={() => setQmForm((p) => ({ ...p, notes: tag }))}
                        style={{
                          fontSize: '10.5px',
                          fontWeight: 700,
                          padding: '3px 9px',
                          borderRadius: '999px',
                          border: `1px solid ${themeMap.border}`,
                          background: themeMap.soft,
                          color: themeMap.accent,
                          cursor: 'pointer',
                        }}
                      >
                        + {tag}
                      </button>
                    ))}
                  </div>
                  <textarea
                    rows={3}
                    placeholder="Record discussion summary, client interest, or next reminder note..."
                    value={qmForm.notes}
                    onChange={(e) => setQmForm((p) => ({ ...p, notes: e.target.value }))}
                    className="sales-input"
                  />
                </div>

                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', paddingTop: '8px', borderTop: '1px solid #F1E8EE' }}>
                  <button type="button" onClick={closeQuickModal} className="sales-btn-secondary">Cancel</button>
                  <button
                    type="submit"
                    className="sales-action-pill"
                    style={{ background: themeMap.grad, padding: '9px 18px', fontSize: '12px', borderRadius: '11px', boxShadow: '0 5px 14px rgba(0,0,0,0.18)' }}
                  >
                    {quickModal.type === 'call' ? (recordedAudioUrl ? 'Save Call & Recording' : 'Save Call Activity') : 'Save to CRM'}
                  </button>
                </div>
              </div>
            </form>
          </div>
        );
      })()}

      {activeAlarms.length > 0 && (
        <div style={{ position: 'fixed', inset: 0, zIndex: 9999, background: 'rgba(15, 23, 42, 0.55)', backdropFilter: 'blur(4px)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}>
          <div style={{ width: '100%', maxWidth: 460, maxHeight: '85vh', background: '#FFFFFF', borderRadius: 18, border: '2px solid #F59E0B', boxShadow: '0 24px 60px rgba(15, 23, 42, 0.35)', overflow: 'hidden', display: 'flex', flexDirection: 'column' }}>
            <div style={{ padding: '16px 20px', background: 'linear-gradient(135deg, #B45309 0%, #D97706 100%)', color: '#FFFFFF', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <BellRing size={22} />
                <div>
                  <div style={{ fontSize: 15, fontWeight: 900 }}>Follow-up Reminder Alarm ({activeAlarms.length})</div>
                  <div style={{ fontSize: 11.5, opacity: 0.9 }}>Scheduled reminder time reached</div>
                </div>
              </div>
              {activeAlarms.length > 1 && (
                <button
                  type="button"
                  onClick={() => {
                    activeAlarms.forEach((a) => markAlarmDismissed(a._alarmKey || String(a._id)));
                    setActiveAlarms([]);
                  }}
                  style={{ padding: '6px 12px', borderRadius: 8, border: '1px solid rgba(255,255,255,0.4)', background: 'rgba(255,255,255,0.18)', color: '#FFFFFF', fontWeight: 800, fontSize: 11.5, cursor: 'pointer' }}
                >
                  Stop All
                </button>
              )}
            </div>
            <div style={{ padding: '16px 20px', display: 'grid', gap: 14, overflowY: 'auto' }}>
              {activeAlarms.map((alarm) => {
                const phone = alarm.customerPhone || alarm.phone || alarm.mobile || alarm.lead?.phone || alarm.lead?.mobile;
                const dismissOne = () => {
                  markAlarmDismissed(alarm._alarmKey || String(alarm._id));
                  setActiveAlarms((prev) => prev.filter((item) => item._alarmKey !== alarm._alarmKey));
                };
                return (
                  <div key={alarm._alarmKey} style={{ padding: '12px 14px', borderRadius: 12, border: '1px solid #E2E8F0', background: '#F8FAFC', display: 'grid', gap: 8, fontSize: 13, color: '#1E293B' }}>
                    <div><strong>Customer:</strong> {alarm.customerName || alarm.lead?.customerName || 'Prospect'}</div>
                    {phone && <div><strong>Phone:</strong> {phone}</div>}
                    {(alarm.leadId || alarm.lead?.leadId) && <div><strong>Lead ID:</strong> {alarm.leadId || alarm.lead?.leadId}</div>}
                    <div><strong>Type:</strong> {alarm.followUpType || 'Phone Call'}</div>
                    <div><strong>Scheduled Time:</strong> {new Date(alarm.followUpDate || alarm.nextFollowUpDate || alarm.reminderAt).toLocaleDateString('en-IN')}{alarm.followUpTime ? ` • ${alarm.followUpTime}` : ''}</div>
                    {(alarm.notes || alarm.description || alarm.summary) && (
                      <div style={{ padding: '8px 10px', borderRadius: 8, background: '#FFFBEB', border: '1px solid #FDE68A', fontSize: 12 }}><strong>Note:</strong> {alarm.notes || alarm.description || alarm.summary}</div>
                    )}
                    <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 4, flexWrap: 'wrap' }}>
                      {phone && (
                        <a href={`tel:${phone}`} onClick={dismissOne} style={{ padding: '8px 14px', borderRadius: 9, border: '1px solid #86EFAC', background: '#DCFCE7', color: '#15803D', fontWeight: 800, fontSize: 12.5, textDecoration: 'none' }}>
                          Call Client
                        </a>
                      )}
                      <button type="button" onClick={() => { dismissOne(); setActiveSection('followups'); }} style={{ padding: '8px 14px', borderRadius: 9, border: '1px solid #FDE68A', background: '#FFFBEB', color: '#B45309', fontWeight: 800, fontSize: 12.5, cursor: 'pointer' }}>
                        Reschedule
                      </button>
                      <button type="button" onClick={dismissOne} style={{ padding: '8px 16px', borderRadius: 9, border: 'none', background: '#DC2626', color: '#FFFFFF', fontWeight: 800, fontSize: 12.5, cursor: 'pointer' }}>
                        Stop Alarm
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default App;
