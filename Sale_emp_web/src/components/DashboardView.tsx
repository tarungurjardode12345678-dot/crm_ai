import React, { useMemo, useState } from 'react';
import {
  Activity,
  AlertCircle,
  ArrowRight,
  Award,
  BarChart3,
  Briefcase,
  Calendar,
  CheckCircle2,
  CheckSquare,
  Clock,
  FileText,
  Flame,
  Inbox,
  IndianRupee,
  Layers,
  PhoneCall,
  PieChart,
  PlusCircle,
  Sparkles,
  Target,
  TrendingUp,
  Users,
  Zap,
} from 'lucide-react';
import type { SalesDashboardData, SalesNavSection } from '../types/sales';

interface DashboardViewProps {
  data: SalesDashboardData;
  onNavigate: (section: SalesNavSection, filterPreset?: string) => void;
  onQuickAction: (action: 'lead' | 'followup' | 'task' | 'call' | 'meeting' | 'quote') => void;
  onSeedDemo: () => Promise<void> | void;
}

const formatINR = (n: number) => `₹${Math.round(Number(n) || 0).toLocaleString('en-IN')}`;
const compactINR = (n: number) => {
  const val = Number(n) || 0;
  if (val >= 10000000) return `₹${(val / 10000000).toFixed(2)}Cr`;
  if (val >= 100000) return `₹${(val / 100000).toFixed(1)}L`;
  if (val >= 1000) return `₹${(val / 1000).toFixed(0)}K`;
  return `₹${Math.round(val)}`;
};

const SOURCE_COLORS: Record<string, string> = {
  WhatsApp: '#10B981',
  Instagram: '#E11D48',
  LinkedIn: '#2563EB',
  Facebook: '#4F46E5',
  Website: '#803160',
  'Phone Call': '#D97706',
  Referral: '#059669',
  Campaign: '#7C3AED',
  'Manual Entry': '#475569',
};

const buildSmoothSvgPath = (points: Array<{ x: number; y: number }>) => {
  if (points.length === 0) return '';
  if (points.length === 1) return `M ${points[0].x} ${points[0].y}`;
  let d = `M ${points[0].x} ${points[0].y}`;
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[i];
    const p1 = points[i + 1];
    const cx = (p0.x + p1.x) / 2;
    d += ` C ${cx} ${p0.y}, ${cx} ${p1.y}, ${p1.x} ${p1.y}`;
  }
  return d;
};

export const DashboardView: React.FC<DashboardViewProps> = ({
  data,
  onNavigate,
  onQuickAction,
  onSeedDemo,
}) => {
  const {
    employee,
    kpis,
    targetProgress,
    sourceBreakdown,
    leads,
    deals,
    followUps,
    tasks,
    meetings,
    calls,
    conversations,
    quotations,
  } = data;

  const [chartTab, setChartTab] = useState<'trend' | 'weekly' | 'funnel' | 'calls'>('trend');
  const [rightTab, setRightTab] = useState<'quota' | 'sources'>('quota');
  const [kpiCategory, setKpiCategory] = useState<'all' | 'pipeline' | 'activity' | 'revenue'>('all');
  const [hoveredBarIdx, setHoveredBarIdx] = useState<number | null>(null);

  const todayLabel = new Date().toLocaleDateString('en-IN', {
    weekday: 'short',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });

  const unreadInboxCount = conversations.filter((c) => !c.isRead || c.unreadCount > 0).length;
  const highPriorityLeads = leads.filter((l) => l.priority === 'High' || l.priority === 'Urgent');
  const pendingQuotesCount = quotations.filter((q) => q.status === 'Pending Approval' || q.status === 'Draft').length;
  const completedFollowUps = followUps.filter((f) => f.status === 'Completed').length;
  const followUpRate = followUps.length > 0 ? Math.round((completedFollowUps / followUps.length) * 100) : 0;

  const kpiCards: Array<{
    label: string;
    value: string | number;
    color: string;
    bg: string;
    border: string;
    icon: any;
    cat: 'pipeline' | 'activity' | 'revenue';
    targetSection: SalesNavSection;
    preset: string;
  }> = [
    { label: 'Total Assigned Leads', value: kpis.totalAssignedLeads, color: '#803160', bg: '#FDF4F9', border: '#EBD3E2', icon: Layers, cat: 'pipeline', targetSection: 'leads', preset: 'All' },
    { label: 'New Leads', value: kpis.newLeads, color: '#2563EB', bg: '#EFF6FF', border: '#BFDBFE', icon: Sparkles, cat: 'pipeline', targetSection: 'leads', preset: 'New' },
    { label: 'Uncontacted Leads', value: kpis.uncontactedLeads, color: '#E11D48', bg: '#FFF1F2', border: '#FECDD3', icon: AlertCircle, cat: 'pipeline', targetSection: 'leads', preset: 'Uncontacted' },
    { label: 'Contacted Leads', value: kpis.contactedLeads, color: '#0284C7', bg: '#F0F9FF', border: '#BAE6FD', icon: PhoneCall, cat: 'pipeline', targetSection: 'leads', preset: 'Contacted' },
    { label: 'Interested Leads', value: kpis.interestedLeads, color: '#059669', bg: '#ECFDF5', border: '#A7F3D0', icon: Flame, cat: 'pipeline', targetSection: 'leads', preset: 'Interested' },
    { label: 'Qualified Leads', value: kpis.qualifiedLeads, color: '#7C3AED', bg: '#F5F3FF', border: '#DDD6FE', icon: CheckCircle2, cat: 'pipeline', targetSection: 'leads', preset: 'Qualified' },
    { label: 'Proposal Sent', value: kpis.proposalSentLeads, color: '#D97706', bg: '#FFFBEB', border: '#FDE68A', icon: FileText, cat: 'pipeline', targetSection: 'leads', preset: 'Proposal Sent' },
    { label: 'Negotiation Leads', value: kpis.negotiationLeads, color: '#EA580C', bg: '#FFF7ED', border: '#FED7AA', icon: TrendingUp, cat: 'pipeline', targetSection: 'leads', preset: 'Negotiation' },
    { label: 'Won Leads', value: kpis.wonLeads, color: '#16A36A', bg: '#ECFDF5', border: '#86EFAC', icon: Award, cat: 'revenue', targetSection: 'leads', preset: 'Won' },
    { label: 'Lost Leads', value: kpis.lostLeads, color: '#BE123C', bg: '#FFF1F2', border: '#FDA4AF', icon: AlertCircle, cat: 'pipeline', targetSection: 'leads', preset: 'Lost' },
    { label: 'Follow-up Pending', value: kpis.followUpPending, color: '#D97706', bg: '#FFFBEB', border: '#FDE68A', icon: Clock, cat: 'activity', targetSection: 'followups', preset: 'Pending' },
    { label: 'Overdue Follow-ups', value: kpis.overdueFollowUps, color: '#E11D48', bg: '#FFF1F2', border: '#FECDD3', icon: Flame, cat: 'activity', targetSection: 'followups', preset: 'Overdue' },
    { label: "Today's Tasks", value: kpis.todaysTasks, color: '#2563EB', bg: '#EFF6FF', border: '#BFDBFE', icon: CheckSquare, cat: 'activity', targetSection: 'tasks', preset: 'Today' },
    { label: 'Pending Tasks', value: kpis.pendingTasks, color: '#B45309', bg: '#FEF3C7', border: '#FDE68A', icon: Clock, cat: 'activity', targetSection: 'tasks', preset: 'Pending' },
    { label: 'Completed Tasks', value: kpis.completedTasks, color: '#059669', bg: '#ECFDF5', border: '#A7F3D0', icon: CheckCircle2, cat: 'activity', targetSection: 'tasks', preset: 'Completed' },
    { label: 'Upcoming Meetings', value: kpis.upcomingMeetings, color: '#7C3AED', bg: '#F5F3FF', border: '#DDD6FE', icon: Calendar, cat: 'activity', targetSection: 'meetings', preset: 'Upcoming' },
    { label: 'Total Customers', value: kpis.totalCustomers, color: '#0F172A', bg: '#F8FAFC', border: '#CBD5E1', icon: Users, cat: 'revenue', targetSection: 'customers', preset: 'All' },
    { label: 'Total Deals', value: kpis.totalDeals, color: '#803160', bg: '#FDF4F9', border: '#EBD3E2', icon: Briefcase, cat: 'revenue', targetSection: 'deals', preset: 'All' },
    { label: 'Total Quotation Value', value: compactINR(kpis.totalQuotationValue), color: '#B58A45', bg: '#FEF9EC', border: '#F5DF9D', icon: FileText, cat: 'revenue', targetSection: 'quotations', preset: 'All' },
    { label: 'Converted Revenue', value: compactINR(kpis.convertedRevenue), color: '#16A36A', bg: '#ECFDF5', border: '#86EFAC', icon: IndianRupee, cat: 'revenue', targetSection: 'deals', preset: 'Won' },
  ];

  const visibleKpis = kpiCategory === 'all' ? kpiCards : kpiCards.filter((c) => c.cat === kpiCategory);

  const chartData = useMemo(() => {
    const pipelineVal =
      deals.reduce((s, d) => s + Number(d.dealValue || 0), 0) ||
      leads.reduce((s, l) => s + Number(l.estimatedValue || 0), 0);
    const wonRev = Number(kpis.convertedRevenue || 0);
    const estForecast = Number(targetProgress.expectedRevenue || Math.round(pipelineVal * 0.45));

    if (chartTab === 'trend') {
      const baseTarget = Math.max(100000, Math.round(targetProgress.monthlyTarget || 500000));
      return {
        title: 'Revenue Trajectory & Pipeline Value',
        subtitle: 'Animated monthly revenue spline against pipeline target capacity',
        legendA: 'Pipeline / Target',
        legendB: 'Won / Forecast Curve',
        colorA: 'linear-gradient(180deg, #803160 0%, #3E103E 100%)',
        colorB: 'linear-gradient(180deg, #FBBF24 0%, #B58A45 100%)',
        strokeColor: '#10B981',
        isCurrency: true,
        items: [
          { label: 'Target', valA: baseTarget, valB: wonRev },
          { label: 'Pipeline', valA: pipelineVal, valB: estForecast },
          { label: 'Forecast', valA: estForecast, valB: wonRev },
          { label: 'Won Rev', valA: wonRev, valB: wonRev },
          { label: 'Quota Gap', valA: Math.max(0, baseTarget - wonRev), valB: estForecast },
        ],
      };
    }

    if (chartTab === 'weekly') {
      const days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
      const baseLeads = Math.max(1, leads.length);
      const baseCalls = Math.max(1, calls.length + followUps.length);
      return {
        title: 'Weekly Activity Velocity',
        subtitle: 'Daily outreach volume across leads, follow-ups & calls',
        legendA: 'Leads Touched',
        legendB: 'Calls & Follow-ups',
        colorA: 'linear-gradient(180deg, #3B82F6 0%, #1D4ED8 100%)',
        colorB: 'linear-gradient(180deg, #10B981 0%, #047857 100%)',
        strokeColor: '#F59E0B',
        isCurrency: false,
        items: days.map((d, i) => ({
          label: d,
          valA: i === 5 ? baseLeads : Math.max(1, Math.round((baseLeads + i) * 0.8)),
          valB: i === 5 ? baseCalls : Math.max(1, Math.round((baseCalls + (5 - i)) * 0.68)),
        })),
      };
    }

    if (chartTab === 'funnel') {
      return {
        title: 'Leads Assigned vs Progressed',
        subtitle: 'Stage-by-stage sales qualification conversion curve',
        legendA: 'Stage Volume',
        legendB: 'Progressed / Won',
        colorA: 'linear-gradient(180deg, #7C3AED 0%, #4C1D95 100%)',
        colorB: 'linear-gradient(180deg, #10B981 0%, #047857 100%)',
        strokeColor: '#B58A45',
        isCurrency: false,
        items: [
          { label: 'Assigned', valA: kpis.totalAssignedLeads, valB: kpis.contactedLeads },
          { label: 'Qualified', valA: kpis.interestedLeads + kpis.qualifiedLeads, valB: kpis.proposalSentLeads },
          { label: 'Negotiate', valA: kpis.negotiationLeads, valB: kpis.wonLeads },
          { label: 'Deals', valA: kpis.totalDeals, valB: targetProgress.dealsWonCount },
        ],
      };
    }

    return {
      title: 'Won vs Lost Deals & Execution',
      subtitle: 'Closed outcomes paired with call & meeting completion cadence',
      legendA: 'Won / Completed',
      legendB: 'Lost / Pending',
      colorA: 'linear-gradient(180deg, #16A36A 0%, #15803D 100%)',
      colorB: 'linear-gradient(180deg, #F43F5E 0%, #BE123C 100%)',
      strokeColor: '#2563EB',
      isCurrency: false,
      items: [
        { label: 'Deals', valA: targetProgress.dealsWonCount, valB: kpis.lostLeads },
        { label: 'Tasks', valA: kpis.completedTasks, valB: kpis.pendingTasks },
        { label: 'Follow-ups', valA: completedFollowUps, valB: kpis.followUpPending },
        { label: 'Calls/Mtg', valA: calls.length, valB: meetings.length },
      ],
    };
  }, [chartTab, deals, leads, kpis, targetProgress, calls.length, followUps.length, meetings.length, completedFollowUps]);

  const maxChartValue = Math.max(1, ...chartData.items.flatMap((it) => [it.valA, it.valB]));

  // SVG overlay spline coordinates mapped to chart viewBox (600 x 150)
  const splineMeta = useMemo(() => {
    const n = chartData.items.length;
    const pts = chartData.items.map((item, idx) => {
      const x = ((idx + 0.5) / n) * 600;
      const ratio = item.valB / maxChartValue;
      const y = 136 - ratio * 112;
      return { x, y };
    });
    const linePath = buildSmoothSvgPath(pts);
    const areaPath = pts.length > 0 ? `${linePath} L ${pts[pts.length - 1].x} 148 L ${pts[0].x} 148 Z` : '';
    return { pts, linePath, areaPath };
  }, [chartData.items, maxChartValue]);

  const quotaPct = Math.min(100, Math.max(0, Number(targetProgress.achievementPct || 0)));
  const ringRadius = 46;
  const ringCirc = 2 * Math.PI * ringRadius;
  const ringOffset = ringCirc - (quotaPct / 100) * ringCirc;

  const quickActions = [
    { label: '+ Add Lead', action: 'lead' as const, icon: PlusCircle, bg: 'linear-gradient(135deg, #FAF2F7, #F3E3EE)', color: '#803160', border: '#E4C5D7' },
    { label: '+ Follow-up', action: 'followup' as const, icon: Clock, bg: 'linear-gradient(135deg, #FFFBEB, #FEF3C7)', color: '#B45309', border: '#FCD34D' },
    { label: '+ Add Task', action: 'task' as const, icon: CheckSquare, bg: 'linear-gradient(135deg, #EFF6FF, #DBEAFE)', color: '#1D4ED8', border: '#93C5FD' },
    { label: '+ Log Call', action: 'call' as const, icon: PhoneCall, bg: 'linear-gradient(135deg, #ECFDF5, #D1FAE5)', color: '#047857', border: '#6EE7B7' },
    { label: '+ Meeting', action: 'meeting' as const, icon: Calendar, bg: 'linear-gradient(135deg, #F5F3FF, #EDE9FE)', color: '#6D28D9', border: '#C4B5FD' },
    { label: '+ Quotation', action: 'quote' as const, icon: FileText, bg: 'linear-gradient(135deg, #FEF9EC, #FDE68A)', color: '#92400E', border: '#F59E0B' },
  ];

  const heroCards = [
    {
      title: 'ASSIGNED PIPELINE',
      big: kpis.totalAssignedLeads,
      sub: `${kpis.newLeads} New • ${kpis.interestedLeads + kpis.qualifiedLeads} Qualified`,
      pill: 'Live Leads',
      accent: '#2563EB',
      bg: 'linear-gradient(145deg, #FFFFFF 0%, #EFF6FF 100%)',
      border: '#BFDBFE',
      spark: 'M 0 28 C 20 26, 30 14, 50 18 C 70 22, 85 6, 110 8',
      icon: Target,
      sec: 'leads' as SalesNavSection,
      preset: 'All',
    },
    {
      title: 'CONVERTED REVENUE',
      big: formatINR(kpis.convertedRevenue),
      sub: `${targetProgress.dealsWonCount} Won • ${targetProgress.conversionRate}% Win`,
      pill: `${quotaPct}% Target`,
      accent: '#059669',
      bg: 'linear-gradient(145deg, #FFFFFF 0%, #ECFDF5 100%)',
      border: '#A7F3D0',
      spark: 'M 0 30 C 25 28, 40 20, 60 15 C 80 10, 95 4, 110 3',
      icon: IndianRupee,
      sec: 'deals' as SalesNavSection,
      preset: 'Won',
    },
    {
      title: 'QUOTATION PORTFOLIO',
      big: formatINR(kpis.totalQuotationValue),
      sub: `Expected Forecast: ${compactINR(targetProgress.expectedRevenue)}`,
      pill: `${quotations.length} Quotes`,
      accent: '#B58A45',
      bg: 'linear-gradient(145deg, #FFFFFF 0%, #FEF9EC 100%)',
      border: '#FDE68A',
      spark: 'M 0 24 C 22 18, 44 26, 66 13 C 88 4, 98 11, 110 6',
      icon: FileText,
      sec: 'quotations' as SalesNavSection,
      preset: 'All',
    },
    {
      title: 'SLA & URGENT QUEUE',
      big: kpis.followUpPending + kpis.overdueFollowUps,
      sub: `${kpis.overdueFollowUps} Overdue • ${highPriorityLeads.length} Urgent`,
      pill: kpis.overdueFollowUps > 0 ? 'Action Due' : 'On SLA',
      accent: '#E11D48',
      bg: 'linear-gradient(145deg, #FFFFFF 0%, #FFF1F2 100%)',
      border: '#FECDD3',
      spark: 'M 0 12 C 25 22, 45 8, 70 18 C 88 26, 98 12, 110 9',
      icon: Flame,
      sec: 'followups' as SalesNavSection,
      preset: 'Overdue',
    },
  ];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
      {/* A. Royal Wine Luxury Hero Banner with Floating Gold Orbs & Animated Quota Ring */}
      <div
        className="sales-card-anim sales-sheen-card"
        style={{
          background: 'linear-gradient(125deg, #270627 0%, #4C1446 48%, #803160 100%)',
          borderRadius: '22px',
          padding: '22px 24px',
          color: '#FFFFFF',
          border: '1px solid rgba(226, 190, 118, 0.45)',
          boxShadow: '0 18px 42px rgba(45, 9, 45, 0.28)',
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: '18px',
          position: 'relative',
          overflow: 'hidden',
        }}
      >
        <div
          className="sales-orb-float"
          style={{
            position: 'absolute',
            right: '-30px',
            top: '-45px',
            width: '240px',
            height: '240px',
            borderRadius: '50%',
            background: 'radial-gradient(circle, rgba(253,230,138,0.22) 0%, transparent 70%)',
            pointerEvents: 'none',
          }}
        />
        <div
          className="sales-orb-float"
          style={{
            position: 'absolute',
            left: '28%',
            bottom: '-70px',
            width: '200px',
            height: '200px',
            borderRadius: '50%',
            background: 'radial-gradient(circle, rgba(244,63,94,0.18) 0%, transparent 72%)',
            pointerEvents: 'none',
            animationDelay: '1.8s',
          }}
        />

        <div style={{ zIndex: 1, flex: '1 1 300px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
            <h2 style={{ margin: 0, fontSize: 'clamp(18px, 2.5vw, 23px)', fontWeight: 900, letterSpacing: '-0.3px' }}>
              Welcome back, {employee.name}
            </h2>
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '9px', marginTop: '14px' }}>
            {leads.length === 0 && (
              <button
                type="button"
                onClick={onSeedDemo}
                style={{
                  background: 'linear-gradient(135deg, #FDE68A 0%, #C5953F 100%)',
                  color: '#2B092B',
                  border: 'none',
                  padding: '9px 15px',
                  borderRadius: '11px',
                  fontSize: '12px',
                  fontWeight: 900,
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                }}
              >
                <Sparkles size={14} /> Populate Sample Data
              </button>
            )}
            <button
              type="button"
              onClick={() => onNavigate('leads', 'All')}
              style={{
                background: 'linear-gradient(135deg, #FDE68A 0%, #D4AF37 100%)',
                color: '#2B092B',
                border: 'none',
                padding: '9px 16px',
                borderRadius: '11px',
                fontSize: '12px',
                fontWeight: 900,
                cursor: 'pointer',
                boxShadow: '0 4px 14px rgba(212, 175, 55, 0.4)',
              }}
            >
              Open My Leads ({kpis.totalAssignedLeads}) →
            </button>
            <button
              type="button"
              onClick={() => onNavigate('inbox', 'Unread')}
              style={{
                backgroundColor: 'rgba(255,255,255,0.14)',
                color: '#FFFFFF',
                border: '1px solid rgba(255,255,255,0.28)',
                padding: '9px 14px',
                borderRadius: '11px',
                fontSize: '12px',
                fontWeight: 800,
                cursor: 'pointer',
              }}
            >
              Inbox Unread ({unreadInboxCount})
            </button>
          </div>
        </div>

        {/* Frosted Glass Monthly Target Gauge */}
        <div
          style={{
            zIndex: 1,
            display: 'flex',
            alignItems: 'center',
            gap: '14px',
            backgroundColor: 'rgba(255, 255, 255, 0.11)',
            backdropFilter: 'blur(10px)',
            border: '1px solid rgba(253, 230, 138, 0.35)',
            borderRadius: '18px',
            padding: '13px 18px',
          }}
        >
          <div style={{ position: 'relative', width: '68px', height: '68px' }}>
            <svg width="68" height="68" viewBox="0 0 110 110" style={{ transform: 'rotate(-90deg)' }}>
              <defs>
                <linearGradient id="heroRingGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#FDE68A" />
                  <stop offset="100%" stopColor="#34D399" />
                </linearGradient>
              </defs>
              <circle cx="55" cy="55" r={ringRadius} fill="none" stroke="rgba(255,255,255,0.18)" strokeWidth="11" />
              <circle
                cx="55"
                cy="55"
                r={ringRadius}
                fill="none"
                stroke="url(#heroRingGrad)"
                strokeWidth="11"
                strokeDasharray={ringCirc}
                strokeDashoffset={ringOffset}
                strokeLinecap="round"
                className="sales-ring-draw"
              />
            </svg>
            <div
              style={{
                position: 'absolute',
                inset: 0,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: '14px',
                fontWeight: 900,
                color: '#FDE68A',
              }}
            >
              {quotaPct}%
            </div>
          </div>
          <div>
            <div style={{ fontSize: '10px', fontWeight: 800, color: 'rgba(255,255,255,0.75)', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
              Monthly Target
            </div>
            <div style={{ fontSize: '18px', fontWeight: 900, color: '#FFFFFF' }}>
              {compactINR(targetProgress.achievedAmount)}{' '}
              <span style={{ fontSize: '12px', color: '#FDE68A' }}>/ {compactINR(targetProgress.monthlyTarget)}</span>
            </div>
            <div style={{ fontSize: '11px', color: '#6EE7B7', fontWeight: 800 }}>
              Forecast: {compactINR(targetProgress.expectedRevenue)}
            </div>
          </div>
        </div>
      </div>

      {/* B. 4 Executive Sparkline Hero Cards */}
      <div className="sales-hero-4">
        {heroCards.map((card, idx) => {
          const Icon = card.icon;
          return (
            <button
              key={card.title}
              type="button"
              onClick={() => onNavigate(card.sec, card.preset)}
              className="sales-card-anim sales-sheen-card"
              style={{
                textAlign: 'left',
                background: card.bg,
                border: `1px solid ${card.border}`,
                borderTop: `4px solid ${card.accent}`,
                borderRadius: '18px',
                padding: '15px 17px',
                cursor: 'pointer',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                gap: '8px',
                animationDelay: `${idx * 65}ms`,
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: '10.5px', fontWeight: 900, color: '#475569', letterSpacing: '0.4px' }}>
                  {card.title}
                </span>
                <div style={{ width: '32px', height: '32px', borderRadius: '10px', backgroundColor: `${card.accent}18`, color: card.accent, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <Icon size={16} />
                </div>
              </div>

              <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', gap: '8px' }}>
                <div style={{ fontSize: '23px', fontWeight: 900, color: card.accent, letterSpacing: '-0.5px' }}>
                  {card.big}
                </div>
                <svg width="88" height="30" viewBox="0 0 112 34" style={{ flexShrink: 0 }}>
                  <path
                    d={card.spark}
                    fill="none"
                    stroke={card.accent}
                    strokeWidth="2.8"
                    strokeLinecap="round"
                    className="sales-path-draw"
                  />
                </svg>
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '6px' }}>
                <span style={{ fontSize: '11px', fontWeight: 700, color: '#475569' }}>{card.sub}</span>
                <span style={{ fontSize: '10px', fontWeight: 800, padding: '2px 8px', borderRadius: '999px', backgroundColor: '#FFFFFF', color: card.accent, border: `1px solid ${card.border}`, whiteSpace: 'nowrap' }}>
                  {card.pill}
                </span>
              </div>
            </button>
          );
        })}
      </div>

      {/* C. Quick Actions Dock */}
      <div
        className="sales-card-anim"
        style={{
          backgroundColor: '#FFFFFF',
          borderRadius: '16px',
          padding: '11px 15px',
          border: '1px solid #EFE4EA',
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          gap: '8px',
        }}
      >
        <span style={{ fontSize: '11px', fontWeight: 900, color: '#3E103E', marginRight: '2px' }}>
          QUICK ACTIONS:
        </span>
        {quickActions.map((qa) => {
          const Icon = qa.icon;
          return (
            <button
              key={qa.action}
              type="button"
              onClick={() => onQuickAction(qa.action)}
              style={{
                background: qa.bg,
                color: qa.color,
                border: `1px solid ${qa.border}`,
                padding: '7px 12px',
                borderRadius: '10px',
                fontSize: '12px',
                fontWeight: 800,
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '5px',
              }}
            >
              <Icon size={14} /> {qa.label}
            </button>
          );
        })}
      </div>

      {/* D. Interactive Combo Chart (Bars + Glowing Animated Spline Curve) & Donut Insights */}
      <div className="sales-charts-grid">
        {/* Left: Combo Analytics Chart */}
        <div
          className="sales-card-anim"
          style={{
            backgroundColor: '#FFFFFF',
            borderRadius: '20px',
            padding: '18px 20px',
            border: '1px solid #EFE4EA',
            display: 'flex',
            flexDirection: 'column',
            gap: '14px',
          }}
        >
          <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'flex-start', gap: '10px' }}>
            <div>
              <h3 style={{ margin: 0, fontSize: '16px', fontWeight: 900, color: '#0E1828', display: 'flex', alignItems: 'center', gap: '8px' }}>
                <BarChart3 size={18} color="#803160" /> {chartData.title}
              </h3>
              <p style={{ margin: '3px 0 0', fontSize: '11.5px', color: '#64748B' }}>{chartData.subtitle}</p>
            </div>
            <span style={{ fontSize: '11px', fontWeight: 800, color: '#059669', backgroundColor: '#ECFDF5', border: '1px solid #A7F3D0', padding: '4px 10px', borderRadius: '999px' }}>
              {targetProgress.conversionRate}% Win Rate
            </span>
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: '10px' }}>
            <div className="sales-pill-tabs">
              {[
                { k: 'trend' as const, l: 'Revenue Trend' },
                { k: 'weekly' as const, l: 'Weekly Activity' },
                { k: 'funnel' as const, l: 'Lead Funnel' },
                { k: 'calls' as const, l: 'Won vs Lost' },
              ].map((t) => (
                <button
                  key={t.k}
                  type="button"
                  onClick={() => setChartTab(t.k)}
                  className={`sales-pill-tab ${chartTab === t.k ? 'active' : ''}`}
                >
                  {t.l}
                </button>
              ))}
            </div>

            <div style={{ display: 'flex', gap: '12px', fontSize: '11px', fontWeight: 800 }}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', color: '#334155' }}>
                <span style={{ width: '10px', height: '10px', borderRadius: '3px', background: chartData.colorA }} />
                {chartData.legendA}
              </span>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', color: '#334155' }}>
                <span style={{ width: '10px', height: '10px', borderRadius: '3px', background: chartData.colorB }} />
                {chartData.legendB}
              </span>
            </div>
          </div>

          {/* Combo Chart Canvas: Gridlines + Bars + Glowing SVG Bezier Curve */}
          <div
            style={{
              height: '226px',
              background: 'linear-gradient(180deg, #FDFBFC 0%, #F9F2F6 100%)',
              borderRadius: '16px',
              border: '1px solid #EFE2EA',
              padding: '24px 14px 12px',
              display: 'flex',
              alignItems: 'flex-end',
              justifyContent: 'space-around',
              gap: '8px',
              position: 'relative',
              overflow: 'hidden',
            }}
          >
            {/* Dashed Gridlines */}
            {[25, 50, 75].map((pct) => (
              <div
                key={pct}
                style={{
                  position: 'absolute',
                  left: '12px',
                  right: '12px',
                  bottom: `${pct + 10}%`,
                  borderBottom: '1px dashed #E5D4DF',
                  pointerEvents: 'none',
                }}
              />
            ))}

            {/* Animated SVG Area + Spline Overlay */}
            <svg
              key={chartTab}
              viewBox="0 0 600 150"
              preserveAspectRatio="none"
              style={{
                position: 'absolute',
                left: '14px',
                right: '14px',
                bottom: '34px',
                width: 'calc(100% - 28px)',
                height: '150px',
                pointerEvents: 'none',
                zIndex: 1,
              }}
            >
              <defs>
                <linearGradient id="comboAreaGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={chartData.strokeColor} stopOpacity="0.24" />
                  <stop offset="100%" stopColor={chartData.strokeColor} stopOpacity="0.01" />
                </linearGradient>
              </defs>
              {splineMeta.areaPath && <path d={splineMeta.areaPath} fill="url(#comboAreaGrad)" />}
              {splineMeta.linePath && (
                <path
                  d={splineMeta.linePath}
                  fill="none"
                  stroke={chartData.strokeColor}
                  strokeWidth="3"
                  strokeLinecap="round"
                  className="sales-path-draw"
                />
              )}
              {splineMeta.pts.map((pt, i) => (
                <circle
                  key={i}
                  cx={pt.x}
                  cy={pt.y}
                  r={hoveredBarIdx === i ? 6 : 4}
                  fill="#FFFFFF"
                  stroke={chartData.strokeColor}
                  strokeWidth="2.5"
                />
              ))}
            </svg>

            {/* Dual Elastic Bars */}
            {chartData.items.map((bar, idx) => {
              const hA = Math.max(14, Math.round((bar.valA / maxChartValue) * 140));
              const hB = Math.max(10, Math.round((bar.valB / maxChartValue) * 140));
              const isHov = hoveredBarIdx === idx;
              return (
                <div
                  key={`${chartTab}-${bar.label}`}
                  onMouseEnter={() => setHoveredBarIdx(idx)}
                  onMouseLeave={() => setHoveredBarIdx(null)}
                  style={{
                    flex: 1,
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    gap: '7px',
                    position: 'relative',
                    zIndex: 2,
                    cursor: 'pointer',
                  }}
                >
                  {isHov && (
                    <div
                      style={{
                        position: 'absolute',
                        top: '-22px',
                        backgroundColor: '#270627',
                        color: '#FDE68A',
                        padding: '4px 9px',
                        borderRadius: '8px',
                        fontSize: '10px',
                        fontWeight: 900,
                        whiteSpace: 'nowrap',
                        boxShadow: '0 6px 14px rgba(0,0,0,0.22)',
                      }}
                    >
                      {chartData.isCurrency ? `${compactINR(bar.valA)} | ${compactINR(bar.valB)}` : `${bar.valA} | ${bar.valB}`}
                    </div>
                  )}

                  <div style={{ display: 'flex', alignItems: 'flex-end', gap: '5px', height: '148px' }}>
                    <div
                      className="sales-bar-grow"
                      style={{
                        width: '18px',
                        height: `${hA}px`,
                        borderRadius: '6px 6px 2px 2px',
                        background: chartData.colorA,
                        opacity: 0.9,
                        animationDelay: `${idx * 70}ms`,
                      }}
                    />
                    <div
                      className="sales-bar-grow"
                      style={{
                        width: '18px',
                        height: `${hB}px`,
                        borderRadius: '6px 6px 2px 2px',
                        background: chartData.colorB,
                        opacity: 0.95,
                        animationDelay: `${idx * 70 + 80}ms`,
                      }}
                    />
                  </div>
                  <span style={{ fontSize: '11px', fontWeight: 800, color: isHov ? '#803160' : '#475569' }}>
                    {bar.label}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Right: Target Donut & Channel Breakdown */}
        <div
          className="sales-card-anim"
          style={{
            backgroundColor: '#FFFFFF',
            borderRadius: '20px',
            padding: '18px 20px',
            border: '1px solid #EFE4EA',
            display: 'flex',
            flexDirection: 'column',
            gap: '14px',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
            <h3 style={{ margin: 0, fontSize: '16px', fontWeight: 900, color: '#0E1828', display: 'flex', alignItems: 'center', gap: '8px' }}>
              <PieChart size={18} color="#B58A45" /> Quota & Channel Insights
            </h3>
            <div className="sales-pill-tabs">
              <button type="button" onClick={() => setRightTab('quota')} className={`sales-pill-tab ${rightTab === 'quota' ? 'active' : ''}`}>
                Quota & Funnel
              </button>
              <button type="button" onClick={() => setRightTab('sources')} className={`sales-pill-tab ${rightTab === 'sources' ? 'active' : ''}`}>
                Lead Sources
              </button>
            </div>
          </div>

          {rightTab === 'quota' ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '14px', background: 'linear-gradient(135deg, #FAF5F8 0%, #F4EBF1 100%)', padding: '14px', borderRadius: '14px', border: '1px solid #EADCE5' }}>
                <div style={{ position: 'relative', width: '76px', height: '76px', flexShrink: 0 }}>
                  <svg width="76" height="76" viewBox="0 0 110 110" style={{ transform: 'rotate(-90deg)' }}>
                    <circle cx="55" cy="55" r={ringRadius} fill="none" stroke="#E5D5DF" strokeWidth="12" />
                    <circle
                      cx="55"
                      cy="55"
                      r={ringRadius}
                      fill="none"
                      stroke="#16A36A"
                      strokeWidth="12"
                      strokeDasharray={ringCirc}
                      strokeDashoffset={ringOffset}
                      strokeLinecap="round"
                      className="sales-ring-draw"
                    />
                  </svg>
                  <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '15px', fontWeight: 900, color: '#3E103E' }}>
                    {quotaPct}%
                  </div>
                </div>
                <div style={{ flex: 1, display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px', fontSize: '11.5px' }}>
                  <div>
                    <div style={{ color: '#64748B', fontWeight: 700 }}>Achieved</div>
                    <div style={{ fontWeight: 900, color: '#059669', fontSize: '13.5px' }}>{compactINR(targetProgress.achievedAmount)}</div>
                  </div>
                  <div>
                    <div style={{ color: '#64748B', fontWeight: 700 }}>Remaining</div>
                    <div style={{ fontWeight: 900, color: '#B45309', fontSize: '13.5px' }}>{compactINR(targetProgress.remainingTarget)}</div>
                  </div>
                  <div>
                    <div style={{ color: '#64748B', fontWeight: 700 }}>Follow-up Rate</div>
                    <div style={{ fontWeight: 900, color: '#803160', fontSize: '13.5px' }}>{followUpRate}%</div>
                  </div>
                  <div>
                    <div style={{ color: '#64748B', fontWeight: 700 }}>Calls + Mtgs</div>
                    <div style={{ fontWeight: 900, color: '#2563EB', fontSize: '13.5px' }}>{calls.length + meetings.length}</div>
                  </div>
                </div>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '9px' }}>
                {[
                  { label: 'Total Assigned Leads', count: kpis.totalAssignedLeads, color: '#3E103E' },
                  { label: 'Qualified & Interested', count: kpis.interestedLeads + kpis.qualifiedLeads, color: '#2563EB' },
                  { label: 'Proposal & Negotiation', count: kpis.proposalSentLeads + kpis.negotiationLeads, color: '#D97706' },
                  { label: 'Won / Converted', count: kpis.wonLeads, color: '#16A36A' },
                ].map((f) => {
                  const maxF = Math.max(1, kpis.totalAssignedLeads);
                  const w = Math.max(8, Math.round((f.count / maxF) * 100));
                  return (
                    <div key={f.label}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '11.5px', fontWeight: 700, marginBottom: '3px' }}>
                        <span style={{ color: '#334155' }}>{f.label}</span>
                        <span style={{ color: f.color, fontWeight: 900 }}>{f.count}</span>
                      </div>
                      <div style={{ height: '8px', borderRadius: '999px', backgroundColor: '#F1E8EE', overflow: 'hidden' }}>
                        <div style={{ width: `${w}%`, height: '100%', backgroundColor: f.color, borderRadius: '999px', transition: 'width 0.7s ease' }} />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              {sourceBreakdown.length === 0 ? (
                <div style={{ fontSize: '12.5px', color: '#64748B', padding: '24px 0', textAlign: 'center' }}>
                  No lead sources recorded yet.
                </div>
              ) : (
                sourceBreakdown.map((src) => {
                  const pct = kpis.totalAssignedLeads > 0 ? Math.round((src.count / kpis.totalAssignedLeads) * 100) : 0;
                  const barColor = SOURCE_COLORS[src.source] || '#803160';
                  return (
                    <div key={src.source}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px', fontWeight: 800, marginBottom: '4px' }}>
                        <span style={{ color: '#1E293B', display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                          <span style={{ width: '9px', height: '9px', borderRadius: '50%', backgroundColor: barColor }} />
                          {src.source}
                        </span>
                        <span style={{ color: barColor }}>{src.count} leads ({pct}%)</span>
                      </div>
                      <div style={{ height: '9px', backgroundColor: '#F3EAF0', borderRadius: '999px', overflow: 'hidden' }}>
                        <div style={{ width: `${Math.max(8, pct)}%`, height: '100%', backgroundColor: barColor, borderRadius: '999px', transition: 'width 0.6s ease' }} />
                      </div>
                    </div>
                  );
                })
              )}
              <button
                type="button"
                onClick={() => onNavigate('performance')}
                style={{
                  marginTop: '6px',
                  alignSelf: 'flex-end',
                  border: 'none',
                  background: 'none',
                  color: '#803160',
                  fontWeight: 800,
                  fontSize: '12px',
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '5px',
                }}
              >
                Open Full Analytics Report <ArrowRight size={13} />
              </button>
            </div>
          )}
        </div>
      </div>

      {/* E. Live 20-Metric Sales Scorecard */}
      <div
        className="sales-card-anim"
        style={{
          backgroundColor: '#FFFFFF',
          borderRadius: '20px',
          padding: '18px 20px',
          border: '1px solid #EFE4EA',
        }}
      >
        <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: '10px', marginBottom: '14px' }}>
          <div>
            <h3 style={{ margin: 0, fontSize: '16px', fontWeight: 900, color: '#3E103E', display: 'flex', alignItems: 'center', gap: '8px' }}>
              <Activity size={17} color="#803160" /> Live 20-Metric Sales Scorecard
            </h3>
            <p style={{ margin: '2px 0 0', fontSize: '11.5px', color: '#64748B' }}>
              Tap any metric card to filter your live sales queue
            </p>
          </div>

          <div className="sales-pill-tabs">
            {[
              { k: 'all' as const, l: 'All 20 KPIs' },
              { k: 'pipeline' as const, l: 'Lead Stages' },
              { k: 'activity' as const, l: 'Follow-ups & Tasks' },
              { k: 'revenue' as const, l: 'Revenue & Deals' },
            ].map((tab) => (
              <button
                key={tab.k}
                type="button"
                onClick={() => setKpiCategory(tab.k)}
                className={`sales-pill-tab ${kpiCategory === tab.k ? 'active' : ''}`}
              >
                {tab.l}
              </button>
            ))}
          </div>
        </div>

        <div className="sales-kpi-grid-5">
          {visibleKpis.map((card, i) => {
            const Icon = card.icon;
            return (
              <button
                key={card.label}
                type="button"
                onClick={() => onNavigate(card.targetSection, card.preset)}
                className="sales-card-anim sales-sheen-card"
                style={{
                  textAlign: 'left',
                  background: `linear-gradient(145deg, #FFFFFF 0%, ${card.bg} 100%)`,
                  borderRadius: '14px',
                  padding: '12px',
                  border: `1px solid ${card.border}`,
                  borderLeft: `4px solid ${card.color}`,
                  cursor: 'pointer',
                  animationDelay: `${Math.min(i * 22, 240)}ms`,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '6px',
                }}
              >
                <div style={{ minWidth: 0 }}>
                  <div
                    style={{
                      fontSize: '10px',
                      fontWeight: 800,
                      color: '#475569',
                      textTransform: 'uppercase',
                      whiteSpace: 'nowrap',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                    }}
                  >
                    {card.label}
                  </div>
                  <div style={{ fontSize: '18.5px', fontWeight: 900, color: card.color, marginTop: '3px' }}>
                    {card.value}
                  </div>
                </div>
                <div
                  style={{
                    width: '28px',
                    height: '28px',
                    borderRadius: '9px',
                    backgroundColor: '#FFFFFF',
                    border: `1px solid ${card.border}`,
                    color: card.color,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    flexShrink: 0,
                  }}
                >
                  <Icon size={13.5} />
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* F. Today's Action Summary & Recent Activity */}
      <div className="sales-grid-2">
        <div
          className="sales-card-anim"
          style={{
            backgroundColor: '#FFFFFF',
            borderRadius: '20px',
            padding: '18px 20px',
            border: '1px solid #EFE4EA',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px' }}>
            <h3 style={{ margin: 0, fontSize: '16px', fontWeight: 900, color: '#0E1828', display: 'flex', alignItems: 'center', gap: '8px' }}>
              <Clock size={17} color="#803160" /> Today's Action Summary
            </h3>
            <span style={{ fontSize: '11px', fontWeight: 800, color: '#803160', backgroundColor: '#FAF2F7', padding: '3px 10px', borderRadius: '999px' }}>
              Priority Desk
            </span>
          </div>

          <div className="sales-today-grid">
            {[
              { label: 'High Priority Leads', val: highPriorityLeads.length, sec: 'leads' as SalesNavSection, preset: 'High Priority', color: '#E11D48', bg: '#FFF1F2' },
              { label: 'Overdue Follow-ups', val: kpis.overdueFollowUps, sec: 'followups' as SalesNavSection, preset: 'Overdue', color: '#EA580C', bg: '#FFF7ED' },
              { label: "Today's Tasks", val: kpis.todaysTasks, sec: 'tasks' as SalesNavSection, preset: 'Today', color: '#2563EB', bg: '#EFF6FF' },
              { label: 'Upcoming Meetings', val: kpis.upcomingMeetings, sec: 'meetings' as SalesNavSection, preset: 'Upcoming', color: '#7C3AED', bg: '#F5F3FF' },
              { label: 'Unread Inbox Msgs', val: unreadInboxCount, sec: 'inbox' as SalesNavSection, preset: 'Unread', color: '#059669', bg: '#ECFDF5' },
              { label: 'Pending Quotations', val: pendingQuotesCount, sec: 'quotations' as SalesNavSection, preset: 'All', color: '#B58A45', bg: '#FEF9EC' },
              { label: 'Calls Logged', val: calls.length, sec: 'calls' as SalesNavSection, preset: 'All', color: '#0284C7', bg: '#F0F9FF' },
              { label: 'Active Deals', val: kpis.totalDeals, sec: 'deals' as SalesNavSection, preset: 'All', color: '#803160', bg: '#FAF2F7' },
            ].map((row) => (
              <button
                key={row.label}
                type="button"
                onClick={() => onNavigate(row.sec, row.preset)}
                style={{
                  backgroundColor: row.bg,
                  border: `1px solid ${row.color}25`,
                  borderRadius: '12px',
                  padding: '10px 13px',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  cursor: 'pointer',
                }}
              >
                <span style={{ fontWeight: 700, color: '#1E293B', fontSize: '12px' }}>{row.label}</span>
                <strong style={{ fontSize: '16px', fontWeight: 900, color: row.color }}>{row.val}</strong>
              </button>
            ))}
          </div>
        </div>

        <div
          className="sales-card-anim"
          style={{
            backgroundColor: '#FFFFFF',
            borderRadius: '20px',
            padding: '18px 20px',
            border: '1px solid #EFE4EA',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px' }}>
            <h3 style={{ margin: 0, fontSize: '16px', fontWeight: 900, color: '#0E1828', display: 'flex', alignItems: 'center', gap: '8px' }}>
              <Inbox size={17} color="#803160" /> Recent CRM Activity
            </h3>
            <span style={{ fontSize: '11px', fontWeight: 800, color: '#059669', backgroundColor: '#ECFDF5', padding: '3px 9px', borderRadius: '999px' }}>
              Real-Time Sync
            </span>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '9px', fontSize: '12.5px' }}>
            {leads.slice(0, 2).map((l) => (
              <div key={l._id} style={{ padding: '10px 12px', backgroundColor: '#FDF8FB', borderRadius: '11px', borderLeft: '4px solid #803160' }}>
                <strong style={{ color: '#0E1828' }}>{l.leadId} • {l.customerName}</strong> ({l.leadSource || 'CRM'}) — Stage:{' '}
                <strong style={{ color: '#803160' }}>{l.lifecycleStage}</strong>
              </div>
            ))}
            {followUps.slice(0, 2).map((f) => (
              <div key={f._id} style={{ padding: '10px 12px', backgroundColor: '#FFFBEB', borderRadius: '11px', borderLeft: '4px solid #D97706' }}>
                <strong>Follow-up ({f.followUpType})</strong> with {f.customerName} — <strong>{f.status}</strong>
              </div>
            ))}
            {tasks.slice(0, 1).map((t) => (
              <div key={t._id} style={{ padding: '10px 12px', backgroundColor: '#EFF6FF', borderRadius: '11px', borderLeft: '4px solid #2563EB' }}>
                <strong>Task:</strong> {t.title} — <strong>{t.status}</strong>
              </div>
            ))}
            {meetings.slice(0, 1).map((m) => (
              <div key={m._id} style={{ padding: '10px 12px', backgroundColor: '#ECFDF5', borderRadius: '11px', borderLeft: '4px solid #16A36A' }}>
                <strong>Meeting:</strong> {m.title} ({m.startTime})
              </div>
            ))}
            {leads.length === 0 && followUps.length === 0 && (
              <div style={{ color: '#64748B', padding: '12px 0' }}>No recent activity yet.</div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
