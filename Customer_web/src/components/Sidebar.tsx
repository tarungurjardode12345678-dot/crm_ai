import React, { useState } from 'react';
import {
  Briefcase,
  Calendar,
  ChevronDown,
  ChevronRight,
  CreditCard,
  FileText,
  Headphones,
  LayoutDashboard,
  LogOut,
  MessageSquarePlus,
  Receipt,
  Settings,
  ShieldCheck,
  Sparkles,
  Star,
  User,
  X,
} from 'lucide-react';

interface SidebarProps {
  activeTab: string;
  subScreen: string;
  onNavigateTab: (tab: any) => void;
  onNavigateSubScreen: (sub: any) => void;
  quotationsCount: number;
  openTicketsCount: number;
  upcomingMeetingsCount: number;
  documentsCount: number;
  activeProjectsCount: number;
  paymentsCount?: number;
  invoicesCount?: number;
  onLogout: () => void;
  onOpenTicketModal: () => void;
  isMobileOpen?: boolean;
  onCloseMobile?: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  activeTab,
  subScreen,
  onNavigateTab,
  onNavigateSubScreen,
  quotationsCount,
  openTicketsCount,
  upcomingMeetingsCount,
  documentsCount,
  activeProjectsCount,
  invoicesCount = 0,
  onLogout,
  onOpenTicketModal: _onOpenTicketModal,
  isMobileOpen = false,
  onCloseMobile,
}) => {
  const [navSearch, setNavSearch] = useState('');
  const [openGroups, setOpenGroups] = useState<{ core: boolean; desk: boolean; account: boolean }>({
    core: true,
    desk: true,
    account: true,
  });

  const toggleGroup = (key: 'core' | 'desk' | 'account') => {
    setOpenGroups((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const handleNavTab = (tab: any) => {
    onNavigateTab(tab);
    if (onCloseMobile) onCloseMobile();
  };

  const handleNavSub = (sub: any) => {
    onNavigateSubScreen(sub);
    if (onCloseMobile) onCloseMobile();
  };

  // 1. CORE WORKSPACE (Main Dashboards & Billing)
  const primaryModules = [
    {
      id: 'home',
      label: 'Overview',
      hint: 'KPIs & financial health',
      icon: LayoutDashboard,
      color: '#803160',
      bgColor: '#FAF2F7',
      badge: 'Live',
      badgeColor: '#059669',
      badgeBg: '#ECFDF5',
      pulse: true,
    },
    {
      id: 'projects',
      label: 'Projects & Sprints',
      hint: 'Milestones & UAT sign-off',
      icon: Briefcase,
      color: '#2563EB',
      bgColor: '#EFF6FF',
      badge: activeProjectsCount > 0 ? `${activeProjectsCount}` : null,
      badgeColor: '#1D4ED8',
      badgeBg: '#DBEAFE',
      pulse: false,
    },
    {
      id: 'billing',
      label: 'Invoices & Payments',
      hint: 'GST bills & receipts',
      icon: CreditCard,
      color: '#16A36A',
      bgColor: '#ECFDF5',
      badge: invoicesCount > 0 ? `${invoicesCount}` : null,
      badgeColor: '#059669',
      badgeBg: '#D1FAE5',
      pulse: false,
    },
  ];

  // 2. CLIENT DESK & TOOLS
  const enquiryAndServiceModules = [
    {
      id: 'tickets',
      label: 'Enquiries & RFPs',
      hint: 'Project scope requests',
      icon: MessageSquarePlus,
      color: '#E11D48',
      bgColor: '#FFE4E6',
      alert: openTicketsCount > 0,
      badgeText: openTicketsCount > 0 ? `${openTicketsCount} Open` : '24/7',
      isLive: false,
    },
    {
      id: 'helpdesk',
      label: 'Support & Helpdesk',
      hint: 'Live engineer chat',
      icon: Headphones,
      color: '#803160',
      bgColor: '#FAF2F7',
      alert: false,
      badgeText: 'Live',
      isLive: true,
    },
    {
      id: 'quotes',
      label: 'Quotations & Proposals',
      hint: 'GST estimates & e-sign',
      icon: Receipt,
      color: '#D97706',
      bgColor: '#FEF3C7',
      alert: false,
      badgeText: quotationsCount > 0 ? `${quotationsCount}` : null,
      isLive: false,
    },
    {
      id: 'meetings',
      label: 'Meetings & Sync Calls',
      hint: 'Book slots & MoM',
      icon: Calendar,
      color: '#2563EB',
      bgColor: '#EFF6FF',
      alert: false,
      badgeText: upcomingMeetingsCount > 0 ? `${upcomingMeetingsCount}` : null,
      isLive: false,
    },
    {
      id: 'documents',
      label: 'Document Vault',
      hint: 'Specs, KYC & uploads',
      icon: FileText,
      color: '#059669',
      bgColor: '#D1FAE5',
      alert: false,
      badgeText: `${documentsCount} Files`,
      isLive: false,
    },
    {
      id: 'contracts',
      label: 'Agreements & NDAs',
      hint: 'MSAs, SOWs & SLAs',
      icon: ShieldCheck,
      color: '#7C3AED',
      bgColor: '#EDE9FE',
      alert: false,
      badgeText: 'CLM',
      isLive: false,
    },
    {
      id: 'feedback',
      label: 'CSAT & Reviews',
      hint: 'Rate delivery quality',
      icon: Star,
      color: '#D97706',
      bgColor: '#FEF3C7',
      alert: false,
      badgeText: '★ 5.0',
      isLive: false,
    },
  ];

  // 3. ACCOUNT & SETTINGS
  const accountLinks = [
    {
      id: 'profile',
      label: 'Company Profile',
      hint: 'Organization & tax KYC',
      icon: User,
      color: '#803160',
      bgColor: '#FAF2F7',
    },
    {
      id: 'settings',
      label: 'Settings & Alerts',
      hint: 'Alerts, 2FA & password',
      icon: Settings,
      color: '#475569',
      bgColor: '#F1F5F9',
    },
  ];

  const q = navSearch.trim().toLowerCase();
  const matchesQuery = (label: string, hint: string) =>
    !q || label.toLowerCase().includes(q) || hint.toLowerCase().includes(q);

  const filteredPrimary = primaryModules.filter((m) => matchesQuery(m.label, m.hint));
  const filteredServices = enquiryAndServiceModules.filter((m) => matchesQuery(m.label, m.hint));
  const filteredAccount = accountLinks.filter((m) => matchesQuery(m.label, m.hint));
  const totalMatches = filteredPrimary.length + filteredServices.length + filteredAccount.length;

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
            zIndex: 90,
          }}
        />
      )}

      <aside
        className="sidebar-shell-anim"
        style={{
          width: '285px',
          minWidth: '285px',
          backgroundColor: '#FFFFFF',
          borderRight: '1px solid #EFE4EA',
          display: 'flex',
          flexDirection: 'column',
          height: '100vh',
          boxSizing: 'border-box',
          boxShadow: '4px 0 20px rgba(62, 16, 62, 0.05)',
        }}
      >
        {/* 1. CLEAN BRAND HEADER + QUICK SEARCH */}
        <div
          style={{
            padding: '14px 14px 12px',
            borderBottom: '1px solid #F3EEF2',
            display: 'flex',
            flexDirection: 'column',
            gap: '10px',
            backgroundColor: '#FFFFFF',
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
                  border: '1px solid rgba(226, 190, 118, 0.65)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  boxShadow: '0 4px 10px rgba(62, 16, 62, 0.22)',
                }}
              >
                <Sparkles size={16} color="#FDE68A" />
              </div>
              <div>
                <div style={{ fontSize: '13.5px', fontWeight: 900, color: '#3E103E', letterSpacing: '-0.2px' }}>
                  Client Self-Service
                </div>
                <div style={{ fontSize: '10.5px', color: '#64748B', fontWeight: 600 }}>
                  Simple • Fast • Live CRM
                </div>
              </div>
            </div>

            {onCloseMobile && (
              <button
                type="button"
                onClick={onCloseMobile}
                style={{
                  display: isMobileOpen ? 'flex' : 'none',
                  background: '#F1F5F9',
                  border: 'none',
                  color: '#64748B',
                  borderRadius: '8px',
                  padding: '6px',
                  cursor: 'pointer',
                }}
                aria-label="Close Sidebar"
              >
                <X size={17} />
              </button>
            )}
          </div>

        </div>

        {/* 3. SCROLLABLE SIMPLE MENU */}
        <div
          style={{
            flex: 1,
            overflowY: 'auto',
            padding: '12px 12px 16px',
            display: 'flex',
            flexDirection: 'column',
            gap: '16px',
          }}
        >
          {totalMatches === 0 && (
            <div
              style={{
                textAlign: 'center',
                padding: '26px 14px',
                backgroundColor: '#FAF7F9',
                borderRadius: '12px',
                border: '1px dashed #DFC9D6',
              }}
            >
              <div style={{ fontSize: '12.5px', fontWeight: 800, color: '#3E103E' }}>
                No tool matches "{navSearch}"
              </div>
              <button
                type="button"
                onClick={() => setNavSearch('')}
                style={{
                  marginTop: '8px',
                  backgroundColor: '#803160',
                  color: '#FFFFFF',
                  border: 'none',
                  padding: '5px 12px',
                  borderRadius: '8px',
                  fontSize: '11.5px',
                  fontWeight: 800,
                  cursor: 'pointer',
                }}
              >
                Clear Search
              </button>
            </div>
          )}

          {/* Group 1: Core Workspace */}
          {filteredPrimary.length > 0 && (
            <div>
              <button
                type="button"
                onClick={() => toggleGroup('core')}
                className="sidebar-subheading-btn"
                aria-expanded={Boolean(q) || openGroups.core}
              >
                <span
                  style={{
                    fontSize: '10px',
                    fontWeight: 900,
                    color: '#803160',
                    textTransform: 'uppercase',
                    letterSpacing: '0.9px',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '6px',
                  }}
                >
                  <span style={{ width: '6px', height: '6px', borderRadius: '50%', backgroundColor: '#B58A45' }} />
                  <span>Core Workspace</span>
                </span>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', color: '#803160' }}>
                  <span style={{ fontSize: '9.5px', fontWeight: 800, backgroundColor: '#FAF2F7', padding: '1px 6px', borderRadius: '999px' }}>
                    {filteredPrimary.length}
                  </span>
                  <ChevronDown
                    size={13}
                    style={{
                      transform: Boolean(q) || openGroups.core ? 'rotate(0deg)' : 'rotate(-90deg)',
                      transition: 'transform 0.2s ease',
                    }}
                  />
                </span>
              </button>
              {(Boolean(q) || openGroups.core) && (
                <div className="sidebar-group-list">
                  {filteredPrimary.map((item) => {
                    const isActive = activeTab === item.id && subScreen === 'none';
                    const IconComponent = item.icon;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => handleNavTab(item.id)}
                        className={`nav-link-item ${isActive ? 'nav-link-active' : ''}`}
                        style={{
                          color: isActive ? '#803160' : '#1E293B',
                          fontWeight: isActive ? 800 : 600,
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0 }}>
                          <div
                            className="nav-icon-box"
                            style={{
                              backgroundColor: isActive ? '#803160' : item.bgColor,
                              color: isActive ? '#FFFFFF' : item.color,
                            }}
                          >
                            <IconComponent size={16} />
                          </div>
                          <div style={{ textAlign: 'left', minWidth: 0 }}>
                            <div style={{ fontSize: '13px', fontWeight: isActive ? 800 : 700, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                              {item.label}
                            </div>
                            <div style={{ fontSize: '10.5px', color: '#64748B', fontWeight: 500, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                              {/* hint hidden */}
                            </div>
                          </div>
                        </div>

                        {item.badge ? (
                          <span
                            style={{
                              backgroundColor: item.badgeBg,
                              color: item.badgeColor,
                              fontSize: '10px',
                              fontWeight: 800,
                              padding: '2px 8px',
                              borderRadius: '999px',
                              display: 'inline-flex',
                              alignItems: 'center',
                              flexShrink: 0,
                            }}
                          >
                            {item.pulse && (
                              <span className="pulse-status-dot" style={{ backgroundColor: '#10B981' }} />
                            )}
                            {item.badge}
                          </span>
                        ) : (
                          isActive && <ChevronRight size={14} color="#803160" />
                        )}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* Group 2: Customer Enquiries, Proposals & Deliverable Tools */}
          {filteredServices.length > 0 && (
            <div>
              <button
                type="button"
                onClick={() => toggleGroup('desk')}
                className="sidebar-subheading-btn"
                aria-expanded={Boolean(q) || openGroups.desk}
              >
                <span
                  style={{
                    fontSize: '10px',
                    fontWeight: 900,
                    color: '#803160',
                    textTransform: 'uppercase',
                    letterSpacing: '0.9px',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '6px',
                  }}
                >
                  <span style={{ width: '6px', height: '6px', borderRadius: '50%', backgroundColor: '#B58A45' }} />
                  <span>Client Desk & Tools</span>
                </span>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', color: '#803160' }}>
                  <span style={{ fontSize: '9.5px', fontWeight: 800, backgroundColor: '#FAF2F7', padding: '1px 6px', borderRadius: '999px' }}>
                    {filteredServices.length}
                  </span>
                  <ChevronDown
                    size={13}
                    style={{
                      transform: Boolean(q) || openGroups.desk ? 'rotate(0deg)' : 'rotate(-90deg)',
                      transition: 'transform 0.2s ease',
                    }}
                  />
                </span>
              </button>
              {(Boolean(q) || openGroups.desk) && (
                <div className="sidebar-group-list">
                  {filteredServices.map((srv) => {
                    const isActive = subScreen === srv.id;
                    const IconComponent = srv.icon;
                    return (
                      <button
                        key={srv.id}
                        type="button"
                        onClick={() => handleNavSub(srv.id)}
                        className={`nav-link-item ${isActive ? 'nav-link-active' : ''}`}
                        style={{
                          color: isActive ? '#803160' : '#1E293B',
                          fontWeight: isActive ? 800 : 600,
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0 }}>
                          <div
                            className="nav-icon-box"
                            style={{
                              backgroundColor: isActive ? '#803160' : srv.bgColor,
                              color: isActive ? '#FFFFFF' : srv.color,
                            }}
                          >
                            <IconComponent size={15} />
                          </div>
                          <div style={{ textAlign: 'left', minWidth: 0 }}>
                            <div style={{ fontSize: '12.5px', fontWeight: isActive ? 800 : 700, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                              {srv.label}
                            </div>
                            <div style={{ fontSize: '10.5px', color: '#64748B', fontWeight: 500, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                              {/* hint hidden */}
                            </div>
                          </div>
                        </div>

                        {srv.badgeText && (
                          <span
                            style={{
                              backgroundColor: srv.alert ? '#FFF1F2' : srv.isLive ? '#ECFDF5' : '#F1F5F9',
                              color: srv.alert ? '#E11D48' : srv.isLive ? '#059669' : '#475569',
                              border: srv.alert
                                ? '1px solid #FECDD3'
                                : srv.isLive
                                ? '1px solid #A7F3D0'
                                : '1px solid #E2E8F0',
                              fontSize: '10px',
                              fontWeight: 800,
                              padding: '2px 7px',
                              borderRadius: '999px',
                              display: 'inline-flex',
                              alignItems: 'center',
                              flexShrink: 0,
                            }}
                          >
                            {srv.isLive && (
                              <span className="pulse-status-dot" style={{ backgroundColor: '#10B981' }} />
                            )}
                            {srv.badgeText}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* Group 3: Account & Preferences */}
          {filteredAccount.length > 0 && (
            <div>
              <button
                type="button"
                onClick={() => toggleGroup('account')}
                className="sidebar-subheading-btn"
                aria-expanded={Boolean(q) || openGroups.account}
              >
                <span
                  style={{
                    fontSize: '10px',
                    fontWeight: 900,
                    color: '#803160',
                    textTransform: 'uppercase',
                    letterSpacing: '0.9px',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '6px',
                  }}
                >
                  <span style={{ width: '6px', height: '6px', borderRadius: '50%', backgroundColor: '#B58A45' }} />
                  <span>Account & Security</span>
                </span>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', color: '#803160' }}>
                  <span style={{ fontSize: '9.5px', fontWeight: 800, backgroundColor: '#FAF2F7', padding: '1px 6px', borderRadius: '999px' }}>
                    {filteredAccount.length}
                  </span>
                  <ChevronDown
                    size={13}
                    style={{
                      transform: Boolean(q) || openGroups.account ? 'rotate(0deg)' : 'rotate(-90deg)',
                      transition: 'transform 0.2s ease',
                    }}
                  />
                </span>
              </button>
              {(Boolean(q) || openGroups.account) && (
                <div className="sidebar-group-list">
                  {filteredAccount.map((acc) => {
                    const isActive =
                      acc.id === 'settings'
                        ? subScreen === 'settings'
                        : activeTab === acc.id && subScreen === 'none';
                    const IconComponent = acc.icon;
                    return (
                      <button
                        key={acc.id}
                        type="button"
                        onClick={() =>
                          acc.id === 'settings' ? handleNavSub('settings') : handleNavTab(acc.id)
                        }
                        className={`nav-link-item ${isActive ? 'nav-link-active' : ''}`}
                        style={{
                          color: isActive ? '#803160' : '#1E293B',
                          fontWeight: isActive ? 800 : 600,
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0 }}>
                          <div
                            className="nav-icon-box"
                            style={{
                              backgroundColor: isActive ? '#803160' : acc.bgColor,
                              color: isActive ? '#FFFFFF' : acc.color,
                            }}
                          >
                            <IconComponent size={15} />
                          </div>
                          <div style={{ textAlign: 'left', minWidth: 0 }}>
                            <div style={{ fontSize: '12.5px', fontWeight: isActive ? 800 : 700, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                              {acc.label}
                            </div>
                            <div style={{ fontSize: '10.5px', color: '#64748B', fontWeight: 500, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                              {/* hint hidden */}
                            </div>
                          </div>
                        </div>
                        {isActive && <ChevronRight size={14} color="#803160" />}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>

        {/* 4. PINNED FOOTER */}
        <div
          style={{
            padding: '12px 16px',
            borderTop: '1px solid #F0E4EC',
            backgroundColor: '#FCF9FB',
            flexShrink: 0,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <button
            type="button"
            onClick={onLogout}
            className="btn-hover-lift"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '7px',
              backgroundColor: '#FFF1F2',
              border: '1px solid #FECDD3',
              color: '#E11D48',
              fontWeight: 800,
              fontSize: '12px',
              cursor: 'pointer',
              padding: '6px 12px',
              borderRadius: '9px',
            }}
          >
            <LogOut size={14} />
            <span>Sign Out</span>
          </button>
          <span style={{ fontSize: '10.5px', color: '#64748B', fontWeight: 700 }}>
            v2.4 Enterprise
          </span>
        </div>
      </aside>
    </>
  );
};
