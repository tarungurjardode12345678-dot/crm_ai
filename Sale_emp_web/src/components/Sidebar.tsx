import React, { useState } from 'react';
import {
  BarChart3,
  Bell,
  BellRing,
  Briefcase,
  Calendar,
  CheckSquare,
  ChevronDown,
  Clock,
  HelpCircle,
  FileText,
  Inbox,
  LayoutDashboard,
  LogOut,
  PhoneCall,
  PlusCircle,
  Receipt,
  Sparkles,
  Target,
  User,
  Users,
  X,
} from 'lucide-react';
import type { SalesNavSection } from '../types/sales';

interface SidebarProps {
  activeSection: SalesNavSection;
  onSelectSection: (sec: SalesNavSection) => void;
  counts: {
    leads: number;
    unreadInbox: number;
    overdueFollowUps: number;
    reminders?: number;
    pendingTasks: number;
    deals: number;
    quotations: number;
    meetings: number;
    unreadNotifs: number;
  };
  onQuickAddLead: () => void;
  onLogout: () => void;
  companyLogo?: string;
  isMobileOpen?: boolean;
  onCloseMobile?: () => void;
}

interface SidebarItem {
  id: SalesNavSection;
  label: string;
  hint: string;
  icon: any;
  color: string;
  bg: string;
  badge?: string | null;
  alert?: boolean;
  pulse?: boolean;
}

interface SidebarGroup {
  key: string;
  title: string;
  summaryBadge?: string | null;
  summaryAlert?: boolean;
  items: SidebarItem[];
}

export const Sidebar: React.FC<SidebarProps> = ({
  activeSection,
  onSelectSection,
  counts,
  onQuickAddLead,
  onLogout,
  companyLogo,
  isMobileOpen = false,
  onCloseMobile,
}) => {
  const [search, _setSearch] = useState('');
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({
    workspace: true,
    engagement: true,
    revenue: false,
    account: false,
  });

  const groups: SidebarGroup[] = [
    {
      key: 'workspace',
      title: 'Sales Workspace',
      summaryBadge: counts.leads > 0 ? `${counts.leads} Leads` : null,
      items: [
        {
          id: 'dashboard',
          label: 'My Dashboard',
          hint: 'KPIs & quota overview',
          icon: LayoutDashboard,
          color: '#803160',
          bg: '#FAF2F7',
          badge: 'Live',
          pulse: true,
        },
        {
          id: 'leads',
          label: 'My Leads',
          hint: 'Assigned queue & SLA',
          icon: Target,
          color: '#E11D48',
          bg: '#FFE4E6',
          badge: counts.leads > 0 ? `${counts.leads}` : null,
        },
        {
          id: 'customers',
          label: 'My Customers',
          hint: 'CRM 360° accounts',
          icon: Users,
          color: '#2563EB',
          bg: '#EFF6FF',
        },
        {
          id: 'documents',
          label: 'Customer Documents',
          hint: 'Assigned account files',
          icon: FileText,
          color: '#0F766E',
          bg: '#CCFBF1',
        },
        {
          id: 'deals',
          label: 'My Pipeline / Deals',
          hint: 'Stage Kanban & forecast',
          icon: Briefcase,
          color: '#7C3AED',
          bg: '#EDE9FE',
          badge: counts.deals > 0 ? `${counts.deals}` : null,
        },
      ],
    },
    {
      key: 'engagement',
      title: 'Comms & Schedule',
      summaryBadge:
        counts.unreadInbox + counts.overdueFollowUps > 0
          ? `${counts.unreadInbox + counts.overdueFollowUps} Action`
          : counts.pendingTasks > 0
            ? `${counts.pendingTasks} Tasks`
            : null,
      summaryAlert: counts.unreadInbox > 0 || counts.overdueFollowUps > 0,
      items: [
        {
          id: 'inbox',
          label: 'AI Support',
          hint: 'WhatsApp, IG & Email',
          icon: Inbox,
          color: '#059669',
          bg: '#D1FAE5',
          badge: counts.unreadInbox > 0 ? `${counts.unreadInbox} Unread` : null,
          alert: counts.unreadInbox > 0,
        },
        {
          id: 'calls',
          label: 'Call History',
          hint: 'Dial logs & outcomes',
          icon: PhoneCall,
          color: '#0284C7',
          bg: '#E0F2FE',
        },
        {
          id: 'followups',
          label: 'Follow-ups',
          hint: 'Due, overdue & notes',
          icon: Clock,
          color: '#E11D48',
          bg: '#FFE4E6',
          badge: counts.overdueFollowUps > 0 ? `${counts.overdueFollowUps} Due` : null,
          alert: counts.overdueFollowUps > 0,
        },
        {
          id: 'reminders',
          label: 'Client Reminders',
          hint: 'Reminded leads & dates',
          icon: BellRing,
          color: '#D97706',
          bg: '#FEF3C7',
          badge: counts.reminders && counts.reminders > 0 ? `${counts.reminders}` : null,
        },
        {
          id: 'tasks',
          label: 'My Tasks',
          hint: 'Daily tasks & deadlines',
          icon: CheckSquare,
          color: '#D97706',
          bg: '#FEF3C7',
          badge: counts.pendingTasks > 0 ? `${counts.pendingTasks}` : null,
        },
        {
          id: 'meetings',
          label: 'My Meetings',
          hint: 'Demos & MoM notes',
          icon: Calendar,
          color: '#2563EB',
          bg: '#EFF6FF',
          badge: counts.meetings > 0 ? `${counts.meetings}` : null,
        },
      ],
    },
    {
      key: 'revenue',
      title: 'Quotes & Analytics',
      summaryBadge: counts.quotations > 0 ? `${counts.quotations}` : null,
      items: [
        {
          id: 'quotations',
          label: 'My Quotations',
          hint: 'GST quotes & approval',
          icon: Receipt,
          color: '#B58A45',
          bg: '#FEF3C7',
          badge: counts.quotations > 0 ? `${counts.quotations}` : null,
        },
        {
          id: 'performance',
          label: 'My Performance',
          hint: 'Funnel & CSV export',
          icon: BarChart3,
          color: '#059669',
          bg: '#ECFDF5',
        },
      ],
    },
    {
      key: 'account',
      title: 'Alerts & Account',
      summaryBadge: counts.unreadNotifs > 0 ? `${counts.unreadNotifs}` : null,
      summaryAlert: counts.unreadNotifs > 0,
      items: [
        {
          id: 'notifications',
          label: 'Notifications',
          hint: 'Lead & SLA alerts',
          icon: Bell,
          color: '#803160',
          bg: '#FAF2F7',
          badge: counts.unreadNotifs > 0 ? `${counts.unreadNotifs}` : null,
          alert: counts.unreadNotifs > 0,
        },
        {
          id: 'profile',
          label: 'My Profile',
          hint: 'Availability & security',
          icon: User,
          color: '#803160',
          bg: '#FAF2F7',
        },
        {
          id: 'help',
          label: 'Help & Support',
          hint: 'Catalogue & escalation',
          icon: HelpCircle,
          color: '#475569',
          bg: '#F1F5F9',
        },
      ],
    },
  ];

  const q = search.trim().toLowerCase();

  const handleToggleGroup = (key: string) => {
    setOpenGroups((prev) => ({
      ...prev,
      [key]: !prev[key],
    }));
  };

  return (
    <>
      {isMobileOpen && (
        <div
          onClick={onCloseMobile}
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(30, 10, 30, 0.5)',
            backdropFilter: 'blur(4px)',
            zIndex: 120,
          }}
        />
      )}

      <aside
        style={{
          width: '280px',
          minWidth: '280px',
          backgroundColor: '#FFFFFF',
          borderRight: '1px solid #EFE4EA',
          display: 'flex',
          flexDirection: 'column',
          height: '100vh',
          boxShadow: '4px 0 22px rgba(62, 16, 62, 0.05)',
        }}
      >
        {/* Top Brand, Search & Primary CTA */}
        <div
          style={{
            padding: '13px 14px 12px',
            borderBottom: '1px solid #F3EEF2',
            display: 'flex',
            flexDirection: 'column',
            gap: '9px',
            flexShrink: 0,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '9px' }}>
              <div
                style={{
                  width: '32px',
                  height: '32px',
                  borderRadius: '10px',
                  background: 'linear-gradient(135deg, #3E103E 0%, #803160 100%)',
                  border: '1px solid rgba(226, 190, 118, 0.7)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  boxShadow: '0 4px 10px rgba(62, 16, 62, 0.18)',
                }}
              >
                {companyLogo ? <img src={companyLogo} alt="Company Logo" style={{ width: '100%', height: '100%', objectFit: 'cover', borderRadius: '9px' }} /> : <Sparkles size={15} color="#FDE68A" />}
              </div>
              <div style={{ fontSize: '14px', fontWeight: 900, color: '#3E103E', letterSpacing: '-0.2px' }}>
                Sales Desk Pro
              </div>
            </div>
            {onCloseMobile && (
              <button
                type="button"
                onClick={onCloseMobile}
                style={{
                  display: isMobileOpen ? 'flex' : 'none',
                  border: 'none',
                  background: '#F1F5F9',
                  borderRadius: '8px',
                  padding: '5px',
                  cursor: 'pointer',
                }}
              >
                <X size={16} />
              </button>
            )}
          </div>

                    <button
            type="button"
            onClick={() => {
              onQuickAddLead();
              if (onCloseMobile) onCloseMobile();
            }}
            style={{
              width: '100%',
              background: 'linear-gradient(135deg, #3E103E 0%, #803160 100%)',
              color: '#FFFFFF',
              border: '1px solid rgba(226, 190, 118, 0.5)',
              borderRadius: '10px',
              padding: '8.5px 12px',
              fontSize: '12px',
              fontWeight: 800,
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '7px',
              boxShadow: '0 4px 12px rgba(62, 16, 62, 0.2)',
            }}
          >
            <PlusCircle size={14} color="#FDE68A" />
            <span>Quick Log New Lead</span>
          </button>
        </div>

        {/* Clean 4-Category Collapsible Navigation */}
        <nav
          style={{
            flex: 1,
            overflowY: 'auto',
            padding: '10px 11px',
            display: 'flex',
            flexDirection: 'column',
            gap: '8px',
          }}
        >
          {groups.map((grp) => {
            const visibleItems = grp.items.filter(
              (it) => !q || it.label.toLowerCase().includes(q) || it.hint.toLowerCase().includes(q)
            );
            if (visibleItems.length === 0) return null;

            const isOpen = Boolean(q) || Boolean(openGroups[grp.key]);

            return (
              <div key={grp.key} style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                <button
                  type="button"
                  onClick={() => handleToggleGroup(grp.key)}
                  className={`sales-group-header ${isOpen ? 'open' : ''}`}
                  style={{ background: 'transparent', border: 'none', boxShadow: 'none' }}
                >
                  <span
                    style={{
                      fontSize: '10.5px',
                      fontWeight: 900,
                      color: isOpen ? '#3E103E' : '#64748B',
                      textTransform: 'uppercase',
                      letterSpacing: '0.6px',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '7px',
                    }}
                  >
                    <span
                      style={{
                        width: '6px',
                        height: '6px',
                        borderRadius: '50%',
                        backgroundColor: isOpen ? '#B58A45' : '#CBD5E1',
                        transition: 'background-color 0.2s ease',
                      }}
                    />
                    {grp.title}
                  </span>

                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                    {!isOpen && grp.summaryBadge && (
                      <span
                        style={{
                          fontSize: '9.5px',
                          fontWeight: 800,
                          padding: '1.5px 7px',
                          borderRadius: '999px',
                          backgroundColor: grp.summaryAlert ? '#FFF1F2' : '#FAF5EA',
                          color: grp.summaryAlert ? '#E11D48' : '#803160',
                          border: grp.summaryAlert ? '1px solid #FECDD3' : '1px solid #E8D5B0',
                        }}
                      >
                        {grp.summaryBadge}
                      </span>
                    )}
                    <ChevronDown
                      size={13}
                      color={isOpen ? '#803160' : '#94A3B8'}
                      style={{
                        transform: isOpen ? 'rotate(0deg)' : 'rotate(-90deg)',
                        transition: 'transform 0.22s ease',
                      }}
                    />
                  </div>
                </button>

                <div className={`sales-accordion-wrap ${isOpen ? 'open' : ''}`}>
                  <div className="sales-accordion-inner">
                    <div
                      style={{
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '2.5px',
                        paddingTop: '2px',
                        paddingLeft: '2px',
                      }}
                    >
                      {visibleItems.map((item) => {
                        const active = activeSection === item.id;
                        const Icon = item.icon;
                        return (
                          <button
                            key={item.id}
                            type="button"
                            title={item.hint}
                            onClick={() => {
                              onSelectSection(item.id);
                              if (onCloseMobile) onCloseMobile();
                            }}
                            className={`sales-nav-item ${active ? 'active' : ''}`}
                          >
                            <div style={{ display: 'flex', alignItems: 'center', gap: '9px', minWidth: 0 }}>
                              <div
                                style={{
                                  width: '27px',
                                  height: '27px',
                                  borderRadius: '8px',
                                  backgroundColor: active ? '#803160' : item.bg,
                                  color: active ? '#FFFFFF' : item.color,
                                  display: 'flex',
                                  alignItems: 'center',
                                  justifyContent: 'center',
                                  flexShrink: 0,
                                  transition: 'transform 0.18s ease, background-color 0.18s ease',
                                }}
                              >
                                <Icon size={14} />
                              </div>
                              <div
                                style={{
                                  fontSize: '12.5px',
                                  fontWeight: active ? 800 : 700,
                                  color: active ? '#3E103E' : '#1E293B',
                                  whiteSpace: 'nowrap',
                                  overflow: 'hidden',
                                  textOverflow: 'ellipsis',
                                  minWidth: 0,
                                }}
                              >
                                {item.label}
                              </div>
                            </div>

                            {item.badge && (
                              <span
                                style={{
                                  fontSize: '10px',
                                  fontWeight: 800,
                                  padding: '2px 7px',
                                  borderRadius: '999px',
                                  backgroundColor: item.alert
                                    ? '#FFF1F2'
                                    : item.pulse
                                      ? '#ECFDF5'
                                      : '#FAF5EA',
                                  color: item.alert
                                    ? '#E11D48'
                                    : item.pulse
                                      ? '#059669'
                                      : '#803160',
                                  border: item.alert
                                    ? '1px solid #FECDD3'
                                    : item.pulse
                                      ? '1px solid #A7F3D0'
                                      : '1px solid #E8D5B0',
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: '4px',
                                  flexShrink: 0,
                                }}
                              >
                                {item.pulse && (
                                  <span
                                    className="sales-pulse-dot"
                                    style={{ backgroundColor: '#10B981', width: '6px', height: '6px' }}
                                  />
                                )}
                                {item.badge}
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </nav>

        {/* Footer */}
        <div
          style={{
            padding: '10px 14px',
            borderTop: '1px solid #F0E4EC',
            backgroundColor: '#FCF9FB',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'flex-start',
            flexShrink: 0,
          }}
        >
          <button
            type="button"
            onClick={onLogout}
            style={{
              width: '100%',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '6px',
              background: '#FFF1F2',
              border: '1px solid #FECDD3',
              color: '#E11D48',
              padding: '7px 12px',
              borderRadius: '9px',
              fontSize: '12px',
              fontWeight: 800,
              cursor: 'pointer',
            }}
          >
            <LogOut size={13} /> Sign Out
          </button>
        </div>
      </aside>
    </>
  );
};
