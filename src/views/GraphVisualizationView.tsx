import React, { useMemo, useState } from 'react';
import { StatusBadge, getBadgeVariantForLabel } from '../components/StatusBadge';
import type { AccountSubgraph, GraphNodeData } from '../types/aml';
import { formatMoney } from '../utils/amlEngine';

interface GraphVisualizationViewProps {
  subgraphs: Record<string, AccountSubgraph>;
  focalAccountId: string;
  onSelectFocalAccount: (accountId: string) => void;
}

type SortKey = 'direction' | 'counterparty' | 'bank' | 'amount' | 'weight' | 'status';

export const GraphVisualizationView: React.FC<GraphVisualizationViewProps> = ({
  subgraphs,
  focalAccountId,
  onSelectFocalAccount,
}) => {
  const [selectedEdgeId, setSelectedEdgeId] = useState<string | null>(null);
  const [sortKey, setSortKey] = useState<SortKey>('weight');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');

  const activeGraph = subgraphs[focalAccountId] || Object.values(subgraphs)[0];

  const nodeMap = useMemo(() => {
    const map: Record<string, GraphNodeData> = {};
    for (const node of activeGraph.nodes) {
      map[node.id] = node;
    }
    return map;
  }, [activeGraph]);

  const connections = useMemo(() => {
    return activeGraph.edges
      .map((edge) => {
        const isOutgoing = edge.source === activeGraph.focalAccountId;
        const counterpartyId =
          edge.directionForFocal === '2-Hop Cycle'
            ? `${edge.source} → ${edge.target}`
            : isOutgoing
            ? edge.target
            : edge.source;
        const counterpartyNode = isOutgoing ? nodeMap[edge.target] : nodeMap[edge.source];
        const statusLabel =
          counterpartyNode?.tier === 'Suspicious'
            ? 'Suspicious'
            : counterpartyNode?.tier === 'Elevated'
            ? 'Requires Investigation'
            : 'Legitimate';

        return {
          id: edge.id,
          direction: edge.directionForFocal,
          counterpartyId,
          rawCounterpartyId: isOutgoing ? edge.target : edge.source,
          bank: counterpartyNode?.bank || 'Bank 012',
          amount: edge.amountValue,
          weight: edge.weight,
          statusLabel,
        };
      })
      .sort((a, b) => {
        let cmp = 0;
        if (sortKey === 'direction') cmp = a.direction.localeCompare(b.direction);
        else if (sortKey === 'counterparty') cmp = a.counterpartyId.localeCompare(b.counterpartyId);
        else if (sortKey === 'bank') cmp = a.bank.localeCompare(b.bank);
        else if (sortKey === 'amount') cmp = a.amount - b.amount;
        else if (sortKey === 'weight') cmp = a.weight - b.weight;
        else if (sortKey === 'status') cmp = a.statusLabel.localeCompare(b.statusLabel);
        return sortDir === 'asc' ? cmp : -cmp;
      });
  }, [activeGraph, nodeMap, sortKey, sortDir]);

  const handleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortDir((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortKey(key);
      setSortDir(key === 'weight' || key === 'amount' ? 'desc' : 'asc');
    }
  };

  const getEdgeStroke = (tier: string) => {
    if (tier === 'Suspicious') return '#BA1A1A';
    if (tier === 'Elevated') return '#B45309';
    return '#565F70';
  };

  const getNodeStyle = (node: GraphNodeData) => {
    if (node.tier === 'Suspicious') {
      return { fill: '#FFDAD6', stroke: '#BA1A1A', text: '#93000A', scoreText: '#BA1A1A' };
    }
    if (node.tier === 'Elevated') {
      return { fill: '#FEF3C7', stroke: '#B45309', text: '#78350F', scoreText: '#B45309' };
    }
    return { fill: '#FFFFFF', stroke: '#002046', text: '#1A1B1E', scoreText: '#44474E' };
  };

  return (
    <div className="flex flex-col gap-gutter-lg">
      {/* Row 1: Graph Canvas (8 cols) + GNNExplainer Inspector (4 cols) */}
      <section aria-label="Account relationship graph and explainer" className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-md items-stretch">
        <article className="lg:col-span-8 bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-lg flex flex-col justify-between gap-gutter-md">
          <header className="flex flex-wrap items-center justify-between gap-gutter-sm">
            <div className="flex items-center gap-gutter-sm">
              <label
                htmlFor="focal-account-select"
                className="font-label text-label-md text-light-on-surface-variant whitespace-nowrap"
              >
                Focal Account:
              </label>
              <select
                id="focal-account-select"
                value={activeGraph.focalAccountId}
                onChange={(e) => {
                  setSelectedEdgeId(null);
                  onSelectFocalAccount(e.target.value);
                }}
                className="rounded border border-light-outline-variant bg-light-surface-container-lowest font-mono text-mono-md text-light-on-surface py-1 px-gutter-sm focus:border-light-primary focus:ring-light-primary"
              >
                {Object.values(subgraphs).map((g) => (
                  <option key={g.focalAccountId} value={g.focalAccountId}>
                    {g.focalAccountId} ({g.riskScore.toFixed(2)})
                  </option>
                ))}
              </select>
            </div>

            <div className="flex flex-wrap items-center gap-gutter-md">
              <span className="inline-flex items-center gap-gutter-xs">
                <span className="w-2.5 h-2.5 rounded-full bg-light-error" />
                <span className="font-label text-label-sm text-light-on-surface-variant">Suspicious</span>
              </span>
              <span className="inline-flex items-center gap-gutter-xs">
                <span className="w-2.5 h-2.5 rounded-full bg-warning" />
                <span className="font-label text-label-sm text-light-on-surface-variant">Elevated</span>
              </span>
              <span className="inline-flex items-center gap-gutter-xs">
                <span className="w-2.5 h-2.5 rounded-full bg-light-primary" />
                <span className="font-label text-label-sm text-light-on-surface-variant">Legitimate</span>
              </span>
            </div>
          </header>

          {/* Directed Transaction Subgraph SVG */}
          <div className="w-full bg-light-surface-container-low border border-light-outline-variant rounded-md p-gutter-sm overflow-x-auto">
            <svg
              viewBox="0 0 680 320"
              className="w-full h-72"
              role="img"
              aria-label={`Directed transaction subgraph around account ${activeGraph.focalAccountId}`}
            >
              <defs>
                <marker
                  id="arrow-suspicious"
                  viewBox="0 0 10 10"
                  refX="9"
                  refY="5"
                  markerWidth="6"
                  markerHeight="6"
                  orient="auto-start-reverse"
                >
                  <path d="M 0 1 L 10 5 L 0 9 z" fill="#BA1A1A" />
                </marker>
                <marker
                  id="arrow-elevated"
                  viewBox="0 0 10 10"
                  refX="9"
                  refY="5"
                  markerWidth="6"
                  markerHeight="6"
                  orient="auto-start-reverse"
                >
                  <path d="M 0 1 L 10 5 L 0 9 z" fill="#B45309" />
                </marker>
                <marker
                  id="arrow-normal"
                  viewBox="0 0 10 10"
                  refX="9"
                  refY="5"
                  markerWidth="6"
                  markerHeight="6"
                  orient="auto-start-reverse"
                >
                  <path d="M 0 1 L 10 5 L 0 9 z" fill="#565F70" />
                </marker>
              </defs>

              {/* Directed Edges */}
              {activeGraph.edges.map((edge) => {
                const src = nodeMap[edge.source];
                const dst = nodeMap[edge.target];
                if (!src || !dst) return null;

                const dx = dst.x - src.x;
                const dy = dst.y - src.y;
                const len = Math.hypot(dx, dy) || 1;
                const srcRadius = src.isFocal ? 35 : 27;
                const dstRadius = dst.isFocal ? 36 : 28;
                const x1 = src.x + (dx / len) * srcRadius;
                const y1 = src.y + (dy / len) * srcRadius;
                const x2 = dst.x - (dx / len) * dstRadius;
                const y2 = dst.y - (dy / len) * dstRadius;
                const midX = (x1 + x2) / 2;
                const midY = (y1 + y2) / 2;

                const markerId =
                  edge.tier === 'Suspicious'
                    ? 'url(#arrow-suspicious)'
                    : edge.tier === 'Elevated'
                    ? 'url(#arrow-elevated)'
                    : 'url(#arrow-normal)';

                const isSelected = selectedEdgeId === edge.id;
                const strokeColor = getEdgeStroke(edge.tier);

                return (
                  <g
                    key={edge.id}
                    onClick={() => setSelectedEdgeId((prev) => (prev === edge.id ? null : edge.id))}
                    className="cursor-pointer"
                  >
                    <line
                      x1={x1}
                      y1={y1}
                      x2={x2}
                      y2={y2}
                      stroke={strokeColor}
                      strokeWidth={isSelected ? 4 : edge.tier === 'Suspicious' ? 2.5 : 2}
                      strokeDasharray={edge.dashed ? '4 3' : undefined}
                      markerEnd={markerId}
                    />
                    <text
                      x={dx === 0 ? midX + 12 : midX}
                      y={dx === 0 ? midY + 4 : midY - 10}
                      textAnchor={dx === 0 ? 'start' : 'middle'}
                      fill={edge.tier === 'Suspicious' ? '#BA1A1A' : edge.tier === 'Elevated' ? '#78350F' : '#44474E'}
                      fontFamily="Red Hat Mono, monospace"
                      fontSize="11"
                      fontWeight={edge.tier === 'Suspicious' ? '600' : '500'}
                    >
                      {edge.amountLabel}
                    </text>
                  </g>
                );
              })}

              {/* Account Nodes */}
              {activeGraph.nodes.map((node) => {
                const style = getNodeStyle(node);
                const radius = node.isFocal ? 32 : 24;
                const hasSubgraph = Boolean(subgraphs[node.id]);

                return (
                  <g
                    key={node.id}
                    onClick={() => {
                      if (hasSubgraph && node.id !== activeGraph.focalAccountId) {
                        setSelectedEdgeId(null);
                        onSelectFocalAccount(node.id);
                      }
                    }}
                    className={hasSubgraph && !node.isFocal ? 'cursor-pointer' : undefined}
                  >
                    <circle
                      cx={node.x}
                      cy={node.y}
                      r={radius}
                      fill={style.fill}
                      stroke={style.stroke}
                      strokeWidth={node.isFocal ? 3 : 2.5}
                    />
                    {node.isFocal ? (
                      <>
                        <text
                          x={node.x}
                          y={node.y - 2}
                          textAnchor="middle"
                          fill={style.text}
                          fontFamily="Red Hat Mono, monospace"
                          fontSize="11"
                          fontWeight="700"
                        >
                          {node.shortLabel}
                        </text>
                        <text
                          x={node.x}
                          y={node.y + 13}
                          textAnchor="middle"
                          fill={style.text}
                          fontFamily="Red Hat Mono, monospace"
                          fontSize="10"
                        >
                          Risk {node.riskScore.toFixed(2)}
                        </text>
                      </>
                    ) : (
                      <>
                        <text
                          x={node.x}
                          y={node.y + 4}
                          textAnchor="middle"
                          fill={style.text}
                          fontFamily="Red Hat Mono, monospace"
                          fontSize="10"
                          fontWeight="600"
                        >
                          {node.shortLabel}
                        </text>
                        <text
                          x={node.x > 450 ? node.x + 42 : node.x}
                          y={node.x > 450 ? node.y + 4 : node.y + 38}
                          textAnchor={node.x > 450 ? 'start' : 'middle'}
                          fill={style.scoreText}
                          fontFamily="Red Hat Mono, monospace"
                          fontSize="10"
                        >
                          {node.riskScore.toFixed(2)}
                        </text>
                      </>
                    )}
                  </g>
                );
              })}
            </svg>
          </div>
        </article>

        {/* GNNExplainer Attribution Panel (4 cols) */}
        <article className="lg:col-span-4 bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-lg flex flex-col justify-between gap-gutter-md">
          <header className="flex items-start justify-between gap-gutter-sm">
            <div className="flex flex-col gap-gutter-xs">
              <h2 className="font-headline text-headline-sm text-light-on-surface">GNNExplainer</h2>
              <span className="font-mono text-mono-md text-light-on-surface-variant">
                Account {activeGraph.focalAccountId}
              </span>
            </div>
            <StatusBadge label={activeGraph.status} variant={getBadgeVariantForLabel(activeGraph.status)} />
          </header>

          <div className="bg-light-surface-container-low border border-light-outline-variant rounded-md p-gutter-md">
            <p className="font-body text-body-sm text-light-on-surface text-pretty">
              {activeGraph.summary}
            </p>
          </div>

          {/* Feature Importance Bars */}
          <div className="flex flex-col gap-gutter-sm">
            <h3 className="font-label text-label-md text-light-on-surface-variant uppercase tracking-wide">
              Top Node Features
            </h3>

            {activeGraph.features.map((feat) => (
              <div key={feat.label} className="flex flex-col gap-gutter-xs">
                <div className="flex items-center justify-between">
                  <span className="font-body text-body-sm text-light-on-surface">{feat.label}</span>
                  <span className="font-mono text-mono-sm text-light-primary tabular-nums">
                    {feat.importance.toFixed(2)}
                  </span>
                </div>
                <div className="w-full h-2 rounded-full bg-light-surface-container-high overflow-hidden">
                  <div
                    className="h-full rounded-full bg-light-primary"
                    style={{ width: `${Math.min(100, Math.round(feat.importance * 100))}%` }}
                  />
                </div>
              </div>
            ))}
          </div>

          <footer className="pt-gutter-sm border-t border-light-outline-variant grid grid-cols-2 gap-gutter-sm">
            <div className="flex flex-col">
              <span className="font-label text-label-sm text-light-on-surface-variant">
                In / Out Degree
              </span>
              <span className="font-mono text-mono-md text-light-on-surface tabular-nums">
                {activeGraph.inDegree} / {activeGraph.outDegree}
              </span>
            </div>
            <div className="flex flex-col">
              <span className="font-label text-label-sm text-light-on-surface-variant">Total Sent</span>
              <span className="font-mono text-mono-md text-light-on-surface tabular-nums">
                {activeGraph.totalSentFormatted}
              </span>
            </div>
          </footer>
        </article>
      </section>

      {/* Row 2: Neighboring Account Connections Table */}
      <section aria-label="Neighboring account connections" className="flex flex-col gap-gutter-sm">
        <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
          <h2 className="font-headline text-headline-sm text-light-on-surface">
            Neighboring Counterparty Connections
          </h2>
          <span className="font-body text-body-sm text-light-on-surface-variant">
            Edges ranked by GNNExplainer mask weight
          </span>
        </div>

        <div className="w-full overflow-x-auto bg-light-surface-container-lowest border border-light-outline-variant rounded-md">
          <table className="w-full text-left border-collapse">
            <thead className="bg-light-surface-container-low border-b border-light-outline-variant">
              <tr>
                {(
                  [
                    { key: 'direction', label: 'Direction' },
                    { key: 'counterparty', label: 'Counterparty' },
                    { key: 'bank', label: 'Bank' },
                    { key: 'amount', label: 'Amount' },
                    { key: 'weight', label: 'Edge Weight' },
                    { key: 'status', label: 'Node Status' },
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
              </tr>
            </thead>
            <tbody className="divide-y divide-light-outline-variant">
              {connections.map((conn) => {
                const isSelected = selectedEdgeId === conn.id;
                const canJump = Boolean(subgraphs[conn.rawCounterpartyId]) && conn.rawCounterpartyId !== activeGraph.focalAccountId;
                return (
                  <tr
                    key={conn.id}
                    onClick={() => setSelectedEdgeId((prev) => (prev === conn.id ? null : conn.id))}
                    className={`transition-colors duration-state-change cursor-pointer ${
                      isSelected
                        ? 'bg-light-secondary-container/40'
                        : 'hover:bg-light-surface-container-low'
                    }`}
                  >
                    <td className="px-gutter-md py-gutter-sm">
                      <span className="font-body text-body-md text-light-on-surface-variant whitespace-nowrap">
                        {conn.direction}
                      </span>
                    </td>
                    <td className="px-gutter-md py-gutter-sm">
                      {canJump ? (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onSelectFocalAccount(conn.rawCounterpartyId);
                          }}
                          className="font-mono text-mono-md text-light-primary hover:underline tabular-nums focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary rounded"
                        >
                          {conn.counterpartyId}
                        </button>
                      ) : (
                        <span className="font-mono text-mono-md text-light-on-surface tabular-nums">
                          {conn.counterpartyId}
                        </span>
                      )}
                    </td>
                    <td className="px-gutter-md py-gutter-sm">
                      <span className="font-mono text-mono-md text-light-on-surface-variant tabular-nums">
                        {conn.bank}
                      </span>
                    </td>
                    <td className="px-gutter-md py-gutter-sm">
                      <span className="font-mono text-mono-md text-light-on-surface tabular-nums whitespace-nowrap">
                        {formatMoney(conn.amount)}
                      </span>
                    </td>
                    <td className="px-gutter-md py-gutter-sm">
                      <span
                        className={`font-mono text-mono-md tabular-nums ${
                          conn.weight >= 0.75
                            ? 'text-light-error'
                            : conn.weight >= 0.45
                            ? 'text-warning'
                            : 'text-light-on-surface-variant'
                        }`}
                      >
                        {conn.weight.toFixed(2)}
                      </span>
                    </td>
                    <td className="px-gutter-md py-gutter-sm">
                      <StatusBadge
                        label={conn.statusLabel}
                        variant={getBadgeVariantForLabel(conn.statusLabel)}
                      />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
