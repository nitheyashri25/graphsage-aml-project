import React from 'react';
import type { NavSectionId } from '../types/aml';

interface SidebarProps {
  activeSection: NavSectionId;
  onNavigate: (section: NavSectionId) => void;
  openAlertCount: number;
  activeThreshold: number;
}

interface NavItem {
  id: NavSectionId;
  label: string;
  icon: string;
}

const NAV_ITEMS: NavItem[] = [
  { id: 'home', label: 'Home Dashboard', icon: 'dashboard' },
  { id: 'csv-upload', label: 'CSV Upload', icon: 'upload_file' },
  { id: 'real-time', label: 'Real-Time Transaction', icon: 'bolt' },
  { id: 'graph', label: 'Graph Visualization', icon: 'account_tree' },
  { id: 'performance', label: 'Model Performance', icon: 'monitoring' },
  { id: 'alerts', label: 'Suspicious Alerts', icon: 'notifications_active' },
];

export const Sidebar: React.FC<SidebarProps> = ({
  activeSection,
  onNavigate,
  openAlertCount,
  activeThreshold,
}) => {
  return (
    <aside className="w-full lg:w-64 shrink-0 min-h-0 lg:min-h-screen bg-light-surface-container-lowest border-b lg:border-b-0 lg:border-r border-light-outline-variant flex flex-col justify-between p-gutter-md gap-gutter-lg">
      <div className="flex flex-col gap-gutter-lg">
        {/* Brand Mark */}
        <button
          type="button"
          onClick={() => onNavigate('home')}
          className="flex items-center gap-gutter-sm px-gutter-sm py-gutter-xs text-left rounded hover:bg-light-surface-container-low transition-colors duration-state-change ease-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary"
        >
          <div className="w-9 h-9 rounded bg-light-primary text-light-on-primary flex items-center justify-center shrink-0">
            <span className="material-symbols-outlined" aria-hidden="true">
              hub
            </span>
          </div>
          <div className="flex flex-col min-w-0">
            <span className="font-headline text-title-md text-light-on-surface leading-tight whitespace-nowrap">
              AML Sentinel
            </span>
            <span className="font-label text-label-sm text-light-on-surface-variant whitespace-nowrap">
              GraphSAGE Monitor
            </span>
          </div>
        </button>

        {/* Primary Navigation */}
        <nav aria-label="Dashboard sections" className="grid grid-cols-2 sm:grid-cols-3 lg:flex lg:flex-col gap-gutter-xs">
          {NAV_ITEMS.map((item) => {
            const isActive = activeSection === item.id;
            const isAlerts = item.id === 'alerts';
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate(item.id)}
                aria-current={isActive ? 'page' : undefined}
                className={`flex items-center justify-between gap-gutter-sm px-gutter-sm py-gutter-sm rounded text-left transition-colors duration-state-change ease-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary ${
                  isActive
                    ? 'bg-light-secondary-container text-light-primary'
                    : 'text-light-on-surface-variant hover:bg-light-surface-container-low hover:text-light-on-surface'
                }`}
              >
                <span className="flex items-center gap-gutter-sm min-w-0">
                  <span className="material-symbols-outlined shrink-0" aria-hidden="true">
                    {item.icon}
                  </span>
                  <span className="font-label text-label-lg whitespace-nowrap truncate">
                    {item.label}
                  </span>
                </span>
                {isAlerts && (
                  <span
                    role="status"
                    className="inline-flex items-center justify-center min-w-5 h-5 px-1.5 rounded-full bg-light-error text-light-on-error shrink-0"
                  >
                    <span className="font-mono text-label-sm tabular-nums">{openAlertCount}</span>
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </div>

      {/* Model Status Footer */}
      <div className="bg-light-surface-container-low border border-light-outline-variant rounded-md p-gutter-sm flex flex-col gap-gutter-xs">
        <div className="flex items-center gap-gutter-sm">
          <span
            role="status"
            aria-label="Live monitoring active"
            className="inline-block w-2.5 h-2.5 rounded-full bg-success shrink-0"
          />
          <span className="font-label text-label-md text-light-on-surface whitespace-nowrap">
            GraphSAGE Active
          </span>
        </div>
        <span className="font-mono text-mono-sm text-light-on-surface-variant">
          IBM AML HI-Small · Threshold {activeThreshold.toFixed(2)}
        </span>
      </div>
    </aside>
  );
};
