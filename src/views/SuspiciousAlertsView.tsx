import React, { useMemo, useState } from 'react';
import { StatusBadge, getBadgeVariantForLabel } from '../components/StatusBadge';
import type { AlertStatus, SuspiciousAlertItem } from '../types/aml';
import { formatMoney } from '../utils/amlEngine';

interface SuspiciousAlertsViewProps {
  alerts: SuspiciousAlertItem[];
  openAlertsCount: number;
  underReviewCount: number;
  clearedTodayCount: number;
  onUpdateAlertStatus: (ids: string[], nextStatus: AlertStatus) => void;
  onInspectAccount: (accountId: string) => void;
}

type SortKey = 'accountId' | 'volume' | 'riskScore' | 'status';

export const SuspiciousAlertsView: React.FC<SuspiciousAlertsViewProps> = ({
  alerts,
  openAlertsCount,
  underReviewCount,
  clearedTodayCount,
  onUpdateAlertStatus,
  onInspectAccount,
}) => {
  const [selectedIds, setSelectedIds] = useState<string[]>(() =>
    alerts.length > 0 ? [alerts[0].id] : []
  );
  const [statusFilter, setStatusFilter] = useState<'ALL' | AlertStatus>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortKey, setSortKey] = useState<SortKey>('riskScore');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');

  const filteredAlerts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = alerts.filter((a) => {
      const matchesStatus = statusFilter === 'ALL' || a.status === statusFilter;
      const matchesQuery =
        !q ||
        a.accountId.toLowerCase().includes(q) ||
        a.gnnExplainerSummary.toLowerCase().includes(q);
      return matchesStatus && matchesQuery;
    });

    list.sort((a, b) => {
      let cmp = 0;
      if (sortKey === 'accountId') cmp = a.accountId.localeCompare(b.accountId);
      else if (sortKey === 'volume') cmp = a.volume - b.volume;
      else if (sortKey === 'riskScore') cmp = a.riskScore - b.riskScore;
      else if (sortKey === 'status') cmp = a.status.localeCompare(b.status);
      return sortDir === 'asc' ? cmp : -cmp;
    });

    return list;
  }, [alerts, statusFilter, searchQuery, sortKey, sortDir]);

  const allVisibleSelected =
    filteredAlerts.length > 0 && filteredAlerts.every((a) => selectedIds.includes(a.id));

  const toggleSelectAll = () => {
    if (allVisibleSelected) {
      const visibleSet = new Set(filteredAlerts.map((a) => a.id));
      setSelectedIds((prev) => prev.filter((id) => !visibleSet.has(id)));
    } else {
      const next = new Set(selectedIds);
      for (const a of filteredAlerts) next.add(a.id);
      setSelectedIds(Array.from(next));
    }
  };

  const toggleRow = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortDir((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortKey(key);
      setSortDir(key === 'riskScore' || key === 'volume' ? 'desc' : 'asc');
    }
  };

  const applyBulkStatus = (nextStatus: AlertStatus) => {
    if (selectedIds.length === 0) return;
    onUpdateAlertStatus(selectedIds, nextStatus);
  };

  return (
    <div className="flex flex-col gap-gutter-lg">
      {/* Row 1: Alert Queue Summary Strip */}
      <section aria-label="Alert queue summary" className="grid grid-cols-1 sm:grid-cols-3 gap-gutter-md items-stretch">
        <article className="h-full bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-md flex flex-col justify-between gap-gutter-xs">
          <h2 className="font-label text-label-md text-light-on-surface-variant uppercase tracking-wide whitespace-nowrap">
            Open Alerts
          </h2>
          <p className="font-mono text-headline-lg text-light-error tabular-nums">
            {openAlertsCount}
          </p>
          <p className="font-body text-body-sm text-light-on-surface-variant">
            Requires analyst triage
          </p>
        </article>

        <article className="h-full bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-md flex flex-col justify-between gap-gutter-xs">
          <h2 className="font-label text-label-md text-light-on-surface-variant uppercase tracking-wide whitespace-nowrap">
            Under Review
          </h2>
          <p className="font-mono text-headline-lg text-warning tabular-nums">
            {underReviewCount}
          </p>
          <p className="font-body text-body-sm text-light-on-surface-variant">
            Assigned to compliance team
          </p>
        </article>

        <article className="h-full bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-md flex flex-col justify-between gap-gutter-xs">
          <h2 className="font-label text-label-md text-light-on-surface-variant uppercase tracking-wide whitespace-nowrap">
            Cleared Today
          </h2>
          <p className="font-mono text-headline-lg text-success tabular-nums">
            {clearedTodayCount}
          </p>
          <p className="font-body text-body-sm text-success">Verified legitimate activity</p>
        </article>
      </section>

      {/* Row 2: Selectable Suspicious Accounts & Investigation Queue */}
      <section aria-label="Suspicious accounts alert queue" className="flex flex-col gap-gutter-sm">
        <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
          <h2 className="font-headline text-headline-sm text-light-on-surface">
            Alert Investigation Queue
          </h2>

          <div className="flex flex-wrap items-center gap-gutter-sm">
            <button
              type="button"
              disabled={selectedIds.length === 0}
              onClick={() => applyBulkStatus('Cleared')}
              className="inline-flex items-center justify-center px-gutter-md py-gutter-xs rounded bg-light-surface-container-lowest text-success border border-light-outline-variant hover:bg-light-surface-container-low disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary transition-colors duration-state-change ease-state-change whitespace-nowrap"
            >
              <span className="font-label text-label-md">Clear Selected</span>
            </button>
            <button
              type="button"
              disabled={selectedIds.length === 0}
              onClick={() => applyBulkStatus('Under Review')}
              className="inline-flex items-center justify-center px-gutter-md py-gutter-xs rounded bg-light-surface-container-lowest text-light-primary border border-light-outline-variant hover:bg-light-surface-container-low disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary transition-colors duration-state-change ease-state-change whitespace-nowrap"
            >
              <span className="font-label text-label-md">Mark Under Review</span>
            </button>
            <button
              type="button"
              disabled={selectedIds.length === 0}
              onClick={() => applyBulkStatus('Escalated')}
              className="inline-flex items-center justify-center px-gutter-md py-gutter-xs rounded bg-light-error text-light-on-error hover:opacity-90 disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-error transition-opacity duration-state-change ease-state-change whitespace-nowrap"
            >
              <span className="font-label text-label-md">Escalate Selected</span>
            </button>
          </div>
        </div>

        {/* Filter & Search Bar */}
        <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
          <div className="flex flex-wrap items-center gap-1 p-1 bg-light-surface-container-low border border-light-outline-variant rounded">
            {(
              [
                { value: 'ALL', label: 'All' },
                { value: 'Pending Review', label: 'Pending Review' },
                { value: 'Under Review', label: 'Under Review' },
                { value: 'Requires Investigation', label: 'Requires Investigation' },
                { value: 'Escalated', label: 'Escalated' },
                { value: 'Cleared', label: 'Cleared' },
              ] as { value: 'ALL' | AlertStatus; label: string }[]
            ).map((tab) => {
              const active = statusFilter === tab.value;
              return (
                <button
                  key={tab.value}
                  type="button"
                  onClick={() => setStatusFilter(tab.value)}
                  className={`px-3 py-1.5 font-label text-label-sm rounded-sm transition-colors duration-state-change whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary ${
                    active
                      ? 'bg-light-surface-container-lowest text-light-primary shadow-sm'
                      : 'text-light-on-surface-variant hover:text-light-on-surface'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          <div className="relative">
            <span
              className="material-symbols-outlined text-[18px] text-light-on-surface-variant absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            >
              search
            </span>
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Filter account or reason..."
              aria-label="Filter suspicious alerts"
              className="pl-8 pr-3 py-1.5 rounded border border-light-outline-variant bg-light-surface-container-lowest font-body text-body-sm text-light-on-surface focus:border-light-primary focus:ring-light-primary"
            />
          </div>
        </div>

        {/* Selectable Queue Table */}
        <div className="w-full overflow-x-auto bg-light-surface-container-lowest border border-light-outline-variant rounded-md">
          <table className="w-full text-left border-collapse">
            <thead className="bg-light-surface-container-low border-b border-light-outline-variant">
              <tr>
                <th scope="col" className="w-10 px-gutter-md py-gutter-sm">
                  <input
                    type="checkbox"
                    checked={allVisibleSelected}
                    onChange={toggleSelectAll}
                    aria-label="Select all suspicious alerts"
                    className="rounded-sm border-light-outline text-light-primary focus:ring-light-primary"
                  />
                </th>
                <th
                  scope="col"
                  aria-sort={sortKey === 'accountId' ? (sortDir === 'asc' ? 'ascending' : 'descending') : 'none'}
                  className="px-gutter-md py-gutter-sm text-light-on-surface-variant"
                >
                  <button
                    type="button"
                    onClick={() => handleSort('accountId')}
                    className="font-label text-label-md inline-flex items-center gap-gutter-xs whitespace-nowrap hover:text-light-primary"
                  >
                    Account ID
                  </button>
                </th>
                <th
                  scope="col"
                  aria-sort={sortKey === 'volume' ? (sortDir === 'asc' ? 'ascending' : 'descending') : 'none'}
                  className="px-gutter-md py-gutter-sm text-light-on-surface-variant"
                >
                  <button
                    type="button"
                    onClick={() => handleSort('volume')}
                    className="font-label text-label-md inline-flex items-center gap-gutter-xs whitespace-nowrap hover:text-light-primary"
                  >
                    Transaction Volume
                  </button>
                </th>
                <th
                  scope="col"
                  aria-sort={sortKey === 'riskScore' ? (sortDir === 'asc' ? 'ascending' : 'descending') : 'none'}
                  className="px-gutter-md py-gutter-sm text-light-primary"
                >
                  <button
                    type="button"
                    onClick={() => handleSort('riskScore')}
                    className="font-label text-label-md inline-flex items-center gap-gutter-xs whitespace-nowrap"
                  >
                    Risk Score
                    <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                      {sortDir === 'desc' ? 'arrow_downward' : 'arrow_upward'}
                    </span>
                  </button>
                </th>
                <th scope="col" className="px-gutter-md py-gutter-sm text-light-on-surface-variant">
                  <span className="font-label text-label-md whitespace-nowrap">GNNExplainer Summary</span>
                </th>
                <th
                  scope="col"
                  aria-sort={sortKey === 'status' ? (sortDir === 'asc' ? 'ascending' : 'descending') : 'none'}
                  className="px-gutter-md py-gutter-sm text-light-on-surface-variant"
                >
                  <button
                    type="button"
                    onClick={() => handleSort('status')}
                    className="font-label text-label-md inline-flex items-center gap-gutter-xs whitespace-nowrap hover:text-light-primary"
                  >
                    Investigation Status
                  </button>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-light-outline-variant">
              {filteredAlerts.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-gutter-md py-gutter-lg text-center">
                    <p className="font-body text-body-md text-light-on-surface-variant">
                      No alerts match the current filter criteria.
                    </p>
                  </td>
                </tr>
              ) : (
                filteredAlerts.map((alert) => {
                  const isChecked = selectedIds.includes(alert.id);
                  return (
                    <tr
                      key={alert.id}
                      aria-selected={isChecked}
                      className={`transition-colors duration-state-change ${
                        isChecked
                          ? 'bg-light-secondary-container/30 hover:bg-light-secondary-container/50'
                          : 'hover:bg-light-surface-container-low'
                      }`}
                    >
                      <td className="px-gutter-md py-gutter-sm">
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={() => toggleRow(alert.id)}
                          aria-label={`Select ${alert.accountId}`}
                          className="rounded-sm border-light-outline text-light-primary focus:ring-light-primary"
                        />
                      </td>
                      <td className="px-gutter-md py-gutter-sm">
                        <button
                          type="button"
                          onClick={() => onInspectAccount(alert.accountId)}
                          className="font-mono text-mono-md text-light-primary hover:underline tabular-nums focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary rounded"
                        >
                          {alert.accountId}
                        </button>
                      </td>
                      <td className="px-gutter-md py-gutter-sm">
                        <span className="font-mono text-mono-md text-light-on-surface tabular-nums whitespace-nowrap">
                          {formatMoney(alert.volume, alert.currency)}
                        </span>
                      </td>
                      <td className="px-gutter-md py-gutter-sm">
                        <span
                          className={`font-mono text-mono-md tabular-nums ${
                            alert.riskScore >= 0.75
                              ? 'text-light-error'
                              : alert.riskScore >= 0.45
                              ? 'text-warning'
                              : 'text-success'
                          }`}
                        >
                          {alert.riskScore.toFixed(2)}
                        </span>
                      </td>
                      <td className="px-gutter-md py-gutter-sm max-w-md">
                        <span className="font-body text-body-sm text-light-on-surface-variant">
                          {alert.gnnExplainerSummary}
                        </span>
                      </td>
                      <td className="px-gutter-md py-gutter-sm">
                        <StatusBadge
                          label={alert.status}
                          variant={getBadgeVariantForLabel(alert.status)}
                        />
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
