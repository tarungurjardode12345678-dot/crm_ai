import React from 'react';
import { Building2, Menu, Sparkles } from 'lucide-react';
import type { AvailabilityStatus, SalesEmployeeProfile, SalesNavSection } from '../types/sales';

interface TopbarProps {
  employee: SalesEmployeeProfile;
  activeTitle: string;
  unreadNotifsCount: number;
  globalSearch: string;
  onChangeGlobalSearch: (q: string) => void;
  onChangeAvailability: (status: AvailabilityStatus) => void;
  onSelectSection: (sec: SalesNavSection) => void;
  onOpenMobileMenu: () => void;
  onLogout: () => void;
}

export const Topbar: React.FC<TopbarProps> = ({
  employee,
  activeTitle,
  unreadNotifsCount: _unreadNotifsCount,
  globalSearch: _globalSearch,
  onChangeGlobalSearch: _onChangeGlobalSearch,
  onChangeAvailability: _onChangeAvailability,
  onSelectSection,
  onOpenMobileMenu,
  onLogout: _onLogout,
}) => {
  const initials = (employee.name || 'SE').slice(0, 2).toUpperCase();

  return (
    <header className="sales-topbar">
      <div style={{ display: 'flex', alignItems: 'center', gap: '12px', minWidth: 0, flex: 1 }}>
        <button
          type="button"
          className="sales-mobile-menu-btn"
          title="Toggle Sidebar"
          aria-label="Toggle Sidebar"
          onClick={onOpenMobileMenu}
          style={{ background: 'rgba(255,255,255,0.14)', border: '1px solid rgba(226,190,118,0.4)', borderRadius: '9px', padding: '7px', color: '#FFFFFF', cursor: 'pointer' }}
        >
          <Menu size={19} />
        </button>

        <div style={{ minWidth: 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <span style={{ fontSize: '17px', fontWeight: 900, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
              {activeTitle}
            </span>
          </div>
          <div className="sales-hide-xs" style={{ fontSize: '11px', color: 'rgba(245, 224, 238, 0.85)' }}>
            {employee.designation} • {employee.department}
          </div>
          <div
            title={`${employee.organizationName} | Company ID: ${employee.organizationId} | ${employee.role}`}
            style={{ display: 'flex', alignItems: 'center', gap: '5px', minWidth: 0, fontSize: '10px', fontWeight: 700, color: '#C4F1E8', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}
          >
            <Building2 size={11} style={{ flexShrink: 0 }} />
            <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>{employee.organizationName}</span>
            <span style={{ flexShrink: 0 }}>| ID {employee.organizationId}</span>
            <span style={{ flexShrink: 0 }}>| {employee.role}</span>
          </div>
        </div>
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexShrink: 0 }}>

        {/* Profile Pill */}
        <button
          type="button"
          onClick={() => onSelectSection('profile')}
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            backgroundColor: 'rgba(255,255,255,0.09)',
            border: '1px solid rgba(226,190,118,0.35)',
            borderRadius: '999px',
            padding: '3px 10px 3px 4px',
            color: '#FFFFFF',
            cursor: 'pointer',
          }}
        >
          <div
            style={{
              width: '30px',
              height: '30px',
              borderRadius: '50%',
              background: 'linear-gradient(135deg, #803160 0%, #B58A45 100%)',
              border: '1.5px solid #FDE68A',
              fontSize: '11.5px',
              fontWeight: 900,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            {initials}
          </div>
          <span className="sales-hide-xs" style={{ fontSize: '12px', fontWeight: 800 }}>
            {employee.name}
          </span>
        </button>
      </div>

      <div className="sales-gold-trim" />
    </header>
  );
};
