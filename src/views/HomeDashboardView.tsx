import React, { useMemo, useState } from 'react';
import { StatusBadge, getBadgeVariantForLabel } from '../components/StatusBadge';
import { BASE_METRICS, DAILY_RISK_TREND } from '../data/mockAmlData';
import type { FlaggedAccount } from '../types/aml';
import { formatMoney } from '../utils/amlEngine';

interface HomeDashboardViewProps {
  flaggedAccounts: FlaggedAccount[];
  addedLegitTxns: number;
  addedSuspiciousTxns: number;
  addedSuspiciousAccounts: number;
  onInspectAccount: (accountId: string) => void;
}

type SortKey = 'accountId' | 'bank' | 'counterparties' | 'totalSent' | 'riskScore' | 'status';

export const HomeDashboardView: React.FC<HomeDashboardViewProps> = ({
  flaggedAccounts,
  addedLegitTxns,
  addedSuspiciousTxns,
  addedSuspiciousAccounts,
  onInspectAccount,
}) => {
  const [sortKey, setSortKey] = useState<SortKey>('riskScore');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');
  const [hoveredDayIndex, setHoveredDayIndex] = useState<number | null>(null);

  const totalTxns = BASE_METRICS.totalTxns + addedLegitTxns + addedSuspiciousTxns;
  const legitTxns = BASE_METRICS.legitimateTxns + addedLegitTxns;
  const suspTxns = BASE_METRICS.suspiciousTxns + addedSuspiciousTxns;
  const suspAccounts = BASE_METRICS.suspiciousAccounts + addedSuspiciousAccounts;

  const legitPct = ((legitTxns / totalTxns) * 100).toFixed(3);
  const suspPct = ((suspTxns / totalTxns) * 100).toFixed(3);

  const handleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortDir((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortKey(key);
      setSortDir(key === 'accountId' || key === 'bank' ? 'asc' : 'desc');
    }
  };

  const sortedAccounts = useMemo(() => {
    const copy = [...flaggedAccounts];
    copy.sort((a, b) => {
      let cmp = 0;
      if (sortKey === 'accountId') cmp = a.accountId.localeCompare(b.accountId);
      else if (sortKey === 'bank') cmp = a.bank.localeCompare(b.bank);
      else if (sortKey === 'counterparties') cmp = a.counterparties - b.counterparties;
      else if (sortKey === 'totalSent') cmp = a.totalSent - b.totalSent;
      else if (sortKey === 'riskScore') cmp = a.riskScore - b.riskScore;
      else if (sortKey === 'status') cmp = a.status.localeCompare(b.status);
      return sortDir === 'asc' ? cmp : -cmp;
    });
    return copy;
  }, [flaggedAccounts, sortKey, sortDir]);

  const legitPolyline = DAILY_RISK_TREND.map((pt, i) => `${60 + i * 69.4},${pt.legitimateY}`).join(' ');
  const suspPolyline = DAILY_RISK_TREND.map((pt, i) => `${60 + i * 69.4},${pt.suspiciousY}`).join(' ');

  const hoveredPoint = hoveredDayIndex !== null ? DAILY_RISK_TREND[hoveredDayIndex] : null;

  return (
    <div className="flex flex-col gap-gutter-lg">
      {/* Row 1: 4-Column KPI Summary Cards */}
      <section aria-label="Key monitoring metrics" className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-gutter-md items-stretch">
        <article className="h-full bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-md flex flex-col justify-between gap-gutter-sm">
          <header className="flex items-center justify-between gap-gutter-sm">
            <h2 className="font-label text-label-md text-light-on-surface-variant uppercase tracking-wide whitespace-nowrap">
              Total Txns
            </h2>
            <span className="material-symbols-outlined text-light-primary shrink-0" aria-hidden="true">
              swap_horiz
            </span>
          </header>
          <div className="flex flex-col gap-gutter-xs">
            <p className="font-mono text-headline-lg text-light-on-surface tabular-nums">
              {totalTxns.toLocaleString('en-US')}
            </p>
            <p className="font-body text-body-sm text-light-on-surface-variant text-pretty">
              Directed edges in graph
            </p>
          </div>
        </article>

        <article className="h-full bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-md flex flex-col justify-between gap-gutter-sm">
          <header className="flex items-center justify-between gap-gutter-sm">
            <h2 className="font-label text-label-md text-light-on-surface-variant uppercase tracking-wide whitespace-nowrap">
              Legitimate Txns
            </h2>
            <span className="material-symbols-outlined text-success shrink-0" aria-hidden="true">
              check_circle
            </span>
          </header>
          <div className="flex flex-col gap-gutter-xs">
            <p className="font-mono text-headline-lg text-light-on-surface tabular-nums">
              {legitTxns.toLocaleString('en-US')}
            </p>
            <p className="font-body text-body-sm text-success">{legitPct}% cleared</p>
          </div>
        </article>

        <article className="h-full bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-md flex flex-col justify-between gap-gutter-sm">
          <header className="flex items-center justify-between gap-gutter-sm">
            <h2 className="font-label text-label-md text-light-on-surface-variant uppercase tracking-wide whitespace-nowrap">
              Suspicious Txns
            </h2>
            <span className="material-symbols-outlined text-light-error shrink-0" aria-hidden="true">
              warning
            </span>
          </header>
          <div className="flex flex-col gap-gutter-xs">
            <p className="font-mono text-headline-lg text-light-error tabular-nums">
              {suspTxns.toLocaleString('en-US')}
            </p>
            <p className="font-body text-body-sm text-light-on-surface-variant">
              {suspPct}% flagged for review
            </p>
          </div>
        </article>

        <article className="h-full bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-md flex flex-col justify-between gap-gutter-sm">
          <header className="flex items-center justify-between gap-gutter-sm">
            <h2 className="font-label text-label-md text-light-on-surface-variant uppercase tracking-wide whitespace-nowrap">
              Suspicious Accounts
            </h2>
            <span className="material-symbols-outlined text-warning shrink-0" aria-hidden="true">
              manage_search
            </span>
          </header>
          <div className="flex flex-col gap-gutter-xs">
            <p className="font-mono text-headline-lg text-light-on-surface tabular-nums">
              {suspAccounts.toLocaleString('en-US')}{' '}
              <span className="text-body-sm font-body text-light-on-surface-variant">
                / {BASE_METRICS.totalAccounts.toLocaleString('en-US')}
              </span>
            </p>
            <p className="font-body text-body-sm text-light-on-surface-variant">
              Requires investigation
            </p>
          </div>
        </article>
      </section>

      {/* Row 2: Overall Risk Overview Chart + Risk Tier Breakdown */}
      <section aria-label="Risk overview and distribution" className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-md items-stretch">
        <article className="lg:col-span-8 bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-lg flex flex-col justify-between gap-gutter-md">
          <header className="flex flex-wrap items-center justify-between gap-gutter-sm">
            <div className="flex flex-col gap-gutter-xs">
              <h2 className="font-headline text-headline-sm text-light-on-surface">
                Overall Risk Overview
              </h2>
              <p className="font-body text-body-sm text-light-on-surface-variant">
                Chronological suspicious transaction volume vs. legitimate baseline
              </p>
            </div>
            <div className="flex items-center gap-gutter-md">
              <span className="inline-flex items-center gap-gutter-xs">
                <span className="w-2.5 h-2.5 rounded-full bg-light-primary" />
                <span className="font-label text-label-sm text-light-on-surface-variant">Legitimate</span>
              </span>
              <span className="inline-flex items-center gap-gutter-xs">
                <span className="w-2.5 h-2.5 rounded-full bg-light-error" />
                <span className="font-label text-label-sm text-light-on-surface-variant">Suspicious</span>
              </span>
            </div>
          </header>

          <div className="relative w-full overflow-x-auto">
            <svg
              viewBox="0 0 720 220"
              className="w-full h-52"
              role="img"
              aria-label="10-day chronological transaction risk trend"
              onMouseLeave={() => setHoveredDayIndex(null)}
            >
              {/* Gridlines */}
              <line x1="40" y1="30" x2="700" y2="30" stroke="#E0E2EC" strokeWidth="1" />
              <line x1="40" y1="80" x2="700" y2="80" stroke="#E0E2EC" strokeWidth="1" />
              <line x1="40" y1="130" x2="700" y2="130" stroke="#E0E2EC" strokeWidth="1" />
              <line x1="40" y1="180" x2="700" y2="180" stroke="#C4C6CF" strokeWidth="1" />

              {/* Y-axis Labels */}
              <text x="8" y="34" fill="#74777F" fontFamily="Red Hat Mono, monospace" fontSize="11">
                600k
              </text>
              <text x="8" y="84" fill="#74777F" fontFamily="Red Hat Mono, monospace" fontSize="11">
                400k
              </text>
              <text x="8" y="134" fill="#74777F" fontFamily="Red Hat Mono, monospace" fontSize="11">
                200k
              </text>
              <text x="20" y="184" fill="#74777F" fontFamily="Red Hat Mono, monospace" fontSize="11">
                0
              </text>

              {/* Hovered Day Guide Line */}
              {hoveredDayIndex !== null && (
                <line
                  x1={60 + hoveredDayIndex * 69.4}
                  y1="24"
                  x2={60 + hoveredDayIndex * 69.4}
                  y2="180"
                  stroke="#87A0CD"
                  strokeWidth="1"
                  strokeDasharray="3 3"
                />
              )}

              {/* Legitimate Volume Polyline */}
              <polyline
                fill="none"
                stroke="#002046"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
                points={legitPolyline}
              />

              {/* Suspicious Activity Spike Polyline */}
              <polyline
                fill="none"
                stroke="#BA1A1A"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
                points={suspPolyline}
              />

              {/* Interactive Data Nodes */}
              {DAILY_RISK_TREND.map((pt, i) => {
                const cx = 60 + i * 69.4;
                const isHovered = hoveredDayIndex === i;
                return (
                  <g key={pt.day}>
                    {(pt.isAnomaly || isHovered) && (
                      <circle
                        cx={cx}
                        cy={pt.suspiciousY}
                        r={isHovered ? 6 : 4.5}
                        fill="#BA1A1A"
                        stroke="#FFFFFF"
                        strokeWidth="1.5"
                      />
                    )}
                    {isHovered && (
                      <circle
                        cx={cx}
                        cy={pt.legitimateY}
                        r={5}
                        fill="#002046"
                        stroke="#FFFFFF"
                        strokeWidth="1.5"
                      />
                    )}
                    <rect
                      x={cx - 34}
                      y="20"
                      width="68"
                      height="165"
                      fill="transparent"
                      className="cursor-pointer"
                      onMouseEnter={() => setHoveredDayIndex(i)}
                    />
                  </g>
                );
              })}

              {/* X-axis Labels */}
              <text x="48" y="202" fill="#74777F" fontFamily="Red Hat Mono, monospace" fontSize="11">
                Day 1
              </text>
              <text x="188" y="202" fill="#74777F" fontFamily="Red Hat Mono, monospace" fontSize="11">
                Day 3
              </text>
              <text x="328" y="202" fill="#74777F" fontFamily="Red Hat Mono, monospace" fontSize="11">
                Day 5
              </text>
              <text x="468" y="202" fill="#74777F" fontFamily="Red Hat Mono, monospace" fontSize="11">
                Day 7
              </text>
              <text x="608" y="202" fill="#74777F" fontFamily="Red Hat Mono, monospace" fontSize="11">
                Day 9
              </text>
            </svg>

            {hoveredPoint && (
              <div className="mt-gutter-xs flex flex-wrap items-center justify-between gap-gutter-sm px-gutter-sm py-gutter-xs bg-light-surface-container-low border border-light-outline-variant rounded text-body-sm">
                <span className="font-mono text-mono-sm text-light-on-surface">
                  {hoveredPoint.day}
                  {hoveredPoint.isAnomaly ? ' · Anomaly Spike' : ''}
                </span>
                <div className="flex items-center gap-gutter-md font-mono text-mono-sm tabular-nums">
                  <span className="text-light-primary">
                    Legitimate: {hoveredPoint.legitimateCount.toLocaleString('en-US')}
                  </span>
                  <span className="text-light-error">
                    Suspicious: {hoveredPoint.suspiciousCount.toLocaleString('en-US')}
                  </span>
                </div>
              </div>
            )}
          </div>
        </article>

        {/* Risk Tier Distribution (4 cols) */}
        <article className="lg:col-span-4 bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-lg flex flex-col justify-between gap-gutter-md">
          <header className="flex flex-col gap-gutter-xs">
            <h2 className="font-headline text-headline-sm text-light-on-surface">
              Account Risk Tiers
            </h2>
            <p className="font-body text-body-sm text-light-on-surface-variant">
              GraphSAGE node classification distribution
            </p>
          </header>

          <div className="flex flex-col gap-gutter-md">
            <div className="flex flex-col gap-gutter-xs">
              <div className="flex items-center justify-between">
                <span className="font-label text-label-md text-light-on-surface">
                  Suspicious (≥ 0.75)
                </span>
                <span className="font-mono text-mono-md text-light-error tabular-nums">
                  {suspAccounts.toLocaleString('en-US')}
                </span>
              </div>
              <div className="w-full h-2 rounded-full bg-light-surface-container-high overflow-hidden">
                <div className="h-full w-1/12 rounded-full bg-light-error" />
              </div>
            </div>

            <div className="flex flex-col gap-gutter-xs">
              <div className="flex items-center justify-between">
                <span className="font-label text-label-md text-light-on-surface">
                  Elevated (0.45–0.74)
                </span>
                <span className="font-mono text-mono-md text-warning tabular-nums">
                  {BASE_METRICS.elevatedAccounts.toLocaleString('en-US')}
                </span>
              </div>
              <div className="w-full h-2 rounded-full bg-light-surface-container-high overflow-hidden">
                <div className="h-full w-1/4 rounded-full bg-warning" />
              </div>
            </div>

            <div className="flex flex-col gap-gutter-xs">
              <div className="flex items-center justify-between">
                <span className="font-label text-label-md text-light-on-surface">
                  Legitimate (&lt; 0.45)
                </span>
                <span className="font-mono text-mono-md text-success tabular-nums">
                  {BASE_METRICS.legitimateAccounts.toLocaleString('en-US')}
                </span>
              </div>
              <div className="w-full h-2 rounded-full bg-light-surface-container-high overflow-hidden">
                <div className="h-full w-11/12 rounded-full bg-success" />
              </div>
            </div>
          </div>

          <footer className="pt-gutter-sm border-t border-light-outline-variant flex items-center justify-between">
            <span className="font-body text-body-sm text-light-on-surface-variant">
              Primary Model ROC-AUC
            </span>
            <span className="font-mono text-mono-md text-light-primary tabular-nums">
              {BASE_METRICS.primaryRocAuc.toFixed(4)}
            </span>
          </footer>
        </article>
      </section>

      {/* Row 3: Priority Flagged Accounts Table */}
      <section aria-label="Flagged accounts requiring investigation" className="flex flex-col gap-gutter-sm">
        <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
          <h2 className="font-headline text-headline-sm text-light-on-surface">
            Priority Flagged Accounts
          </h2>
          <span className="font-body text-body-sm text-light-on-surface-variant">
            Sorted by GraphSAGE Risk Score ({sortDir === 'desc' ? 'descending' : 'ascending'})
          </span>
        </div>

        <div className="w-full overflow-x-auto bg-light-surface-container-lowest border border-light-outline-variant rounded-md">
          <table className="w-full text-left border-collapse">
            <thead className="bg-light-surface-container-low border-b border-light-outline-variant">
              <tr>
                {(
                  [
                    { key: 'accountId', label: 'Account ID' },
                    { key: 'bank', label: 'Bank' },
                    { key: 'counterparties', label: 'Counterparties' },
                    { key: 'totalSent', label: 'Total Sent' },
                    { key: 'riskScore', label: 'Risk Score' },
                    { key: 'status', label: 'Status' },
                  ] as { key: SortKey; label: string }[]
                ).map((col) => {
                  const active = sortKey === col.key;
                  return (
                    <th
                      key={col.key}
                      scope="col"
                      aria-sort={active ? (sortDir === 'asc' ? 'ascending' : 'descending') : 'none'}
                      className={`px-gutter-md py-gutter-sm ${
                        active ? 'text-light-primary' : 'text-light-on-surface-variant'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => handleSort(col.key)}
                        className="font-label text-label-md inline-flex items-center gap-gutter-xs whitespace-nowrap hover:text-light-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary rounded"
                      >
                        {col.label}
                        {active && (
                          <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                            {sortDir === 'desc' ? 'arrow_downward' : 'arrow_upward'}
                          </span>
                        )}
                      </button>
                    </th>
                  );
                })}
                <th scope="col" className="px-gutter-md py-gutter-sm text-right text-light-on-surface-variant">
                  <span className="font-label text-label-md whitespace-nowrap">Action</span>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-light-outline-variant">
              {sortedAccounts.map((acc) => (
                <tr
                  key={acc.accountId}
                  className="hover:bg-light-surface-container-low transition-colors duration-state-change"
                >
                  <td className="px-gutter-md py-gutter-sm">
                    <span className="font-mono text-mono-md text-light-on-surface tabular-nums">
                      {acc.accountId}
                    </span>
                  </td>
                  <td className="px-gutter-md py-gutter-sm">
                    <span className="font-mono text-mono-md text-light-on-surface-variant tabular-nums">
                      {acc.bank}
                    </span>
                  </td>
                  <td className="px-gutter-md py-gutter-sm">
                    <span className="font-mono text-mono-md text-light-on-surface tabular-nums">
                      {acc.counterparties}
                    </span>
                  </td>
                  <td className="px-gutter-md py-gutter-sm">
                    <span className="font-mono text-mono-md text-light-on-surface tabular-nums whitespace-nowrap">
                      {formatMoney(acc.totalSent, acc.currency)}
                    </span>
                  </td>
                  <td className="px-gutter-md py-gutter-sm">
                    <span
                      className={`font-mono text-mono-md tabular-nums ${
                        acc.riskScore >= 0.75
                          ? 'text-light-error'
                          : acc.riskScore >= 0.45
                          ? 'text-warning'
                          : 'text-success'
                      }`}
                    >
                      {acc.riskScore.toFixed(2)}
                    </span>
                  </td>
                  <td className="px-gutter-md py-gutter-sm">
                    <StatusBadge label={acc.status} variant={getBadgeVariantForLabel(acc.status)} />
                  </td>
                  <td className="px-gutter-md py-gutter-sm text-right">
                    <button
                      type="button"
                      onClick={() => onInspectAccount(acc.accountId)}
                      className="inline-flex items-center justify-center px-gutter-sm py-gutter-xs rounded bg-light-surface-container-lowest text-light-primary border border-light-outline-variant hover:bg-light-surface-container-low focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary transition-colors duration-state-change ease-state-change whitespace-nowrap"
                    >
                      <span className="font-label text-label-md">Inspect Subgraph</span>
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
