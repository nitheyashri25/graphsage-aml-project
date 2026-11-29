import { useEffect, useMemo, useState } from 'react';
import { Sidebar } from './components/Sidebar';
import {
  INITIAL_CSV_SUMMARY,
  INITIAL_FLAGGED_ACCOUNTS,
  INITIAL_SIMULATED_TRANSACTIONS,
  INITIAL_SUBGRAPHS,
  INITIAL_SUSPICIOUS_ALERTS,
  MODEL_BENCHMARKS,
} from './data/mockAmlData';
import type {
  AccountSubgraph,
  AlertStatus,
  CsvBatchSummary,
  FlaggedAccount,
  NavSectionId,
  SimulatedTransaction,
  SuspiciousAlertItem,
} from './types/aml';
import { formatShortAmount, scoreTransaction, triggerFileDownload } from './utils/amlEngine';
import { CsvUploadView } from './views/CsvUploadView';
import { GraphVisualizationView } from './views/GraphVisualizationView';
import { HomeDashboardView } from './views/HomeDashboardView';
import { ModelPerformanceView } from './views/ModelPerformanceView';
import { RealTimeTransactionView } from './views/RealTimeTransactionView';
import { SuspiciousAlertsView } from './views/SuspiciousAlertsView';

const STORAGE_KEY = 'aml_sentinel_state_v1';

const PAGE_HEADERS: Record<NavSectionId, { title: string; subtitle: string }> = {
  home: {
    title: 'Home Dashboard',
    subtitle: 'Directed transaction graph overview across 515,080 monitored bank accounts',
  },
  'csv-upload': {
    title: 'CSV Upload',
    subtitle: 'Upload transaction CSV logs, validate schema, and run GraphSAGE batch detection',
  },
  'real-time': {
    title: 'Real-Time Transaction',
    subtitle: 'Simulate live transfers, update account graph context, and score risk without retraining',
  },
  graph: {
    title: 'Graph Visualization',
    subtitle: 'Directed account relationship network, transaction flows, and GNNExplainer neighborhood attribution',
  },
  performance: {
    title: 'Model Performance',
    subtitle: 'Evaluation comparison across XGBoost baseline, GCN, GAT, and GraphSAGE on chronological HI-Small test split',
  },
  alerts: {
    title: 'Suspicious Alerts',
    subtitle: 'Triage flagged accounts, inspect GNNExplainer reasons, and update compliance investigation status',
  },
};

interface PersistedState {
  flaggedAccounts: FlaggedAccount[];
  simulatedTransactions: SimulatedTransaction[];
  csvBatch: CsvBatchSummary;
  subgraphs: Record<string, AccountSubgraph>;
  alerts: SuspiciousAlertItem[];
  addedLegitTxns: number;
  addedSuspiciousTxns: number;
  addedSuspiciousAccounts: number;
  openAlertOffset: number;
  underReviewOffset: number;
  clearedTodayBase: number;
}

function loadInitialState(): PersistedState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<PersistedState>;
      if (parsed.alerts && parsed.subgraphs && parsed.csvBatch) {
        return {
          flaggedAccounts: parsed.flaggedAccounts || INITIAL_FLAGGED_ACCOUNTS,
          simulatedTransactions: parsed.simulatedTransactions || INITIAL_SIMULATED_TRANSACTIONS,
          csvBatch: parsed.csvBatch,
          subgraphs: parsed.subgraphs,
          alerts: parsed.alerts,
          addedLegitTxns: parsed.addedLegitTxns ?? 0,
          addedSuspiciousTxns: parsed.addedSuspiciousTxns ?? 0,
          addedSuspiciousAccounts: parsed.addedSuspiciousAccounts ?? 0,
          openAlertOffset: parsed.openAlertOffset ?? 7,
          underReviewOffset: parsed.underReviewOffset ?? 3,
          clearedTodayBase: parsed.clearedTodayBase ?? 19,
        };
      }
    }
  } catch {
    // Fallback cleanly to initial seed data
  }

  return {
    flaggedAccounts: INITIAL_FLAGGED_ACCOUNTS,
    simulatedTransactions: INITIAL_SIMULATED_TRANSACTIONS,
    csvBatch: INITIAL_CSV_SUMMARY,
    subgraphs: INITIAL_SUBGRAPHS,
    alerts: INITIAL_SUSPICIOUS_ALERTS,
    addedLegitTxns: 0,
    addedSuspiciousTxns: 0,
    addedSuspiciousAccounts: 0,
    openAlertOffset: 7, // 5 initial open in seed + 7 baseline open = 12
    underReviewOffset: 3, // 2 initial under review in seed + 3 baseline = 5
    clearedTodayBase: 19,
  };
}

export default function App() {
  const [activeSection, setActiveSection] = useState<NavSectionId>('home');
  const [focalAccountId, setFocalAccountId] = useState<string>('8001A4B2C');
  const [state, setState] = useState<PersistedState>(() => loadInitialState());
  const [latestInference, setLatestInference] = useState<{
    score: number;
    statusText: 'Suspicious' | 'Requires Investigation' | 'Legitimate';
    alertMsg: string;
    prevDegree: number;
    newDegree: number;
    prevCounterparties: number;
    newCounterparties: number;
  }>({
    score: 0.91,
    statusText: 'Suspicious',
    alertMsg: 'Alert triggered: Score exceeds 0.75 threshold. Account requires investigation.',
    prevDegree: 18,
    newDegree: 19,
    prevCounterparties: 14,
    newCounterparties: 15,
  });

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota errors
    }
  }, [state]);

  const openAlertsCount = useMemo(() => {
    const activePending = state.alerts.filter(
      (a) => a.status === 'Pending Review' || a.status === 'Requires Investigation'
    ).length;
    return activePending + state.openAlertOffset;
  }, [state.alerts, state.openAlertOffset]);

  const underReviewCount = useMemo(() => {
    const activeUnderReview = state.alerts.filter((a) => a.status === 'Under Review').length;
    return activeUnderReview + state.underReviewOffset;
  }, [state.alerts, state.underReviewOffset]);

  const clearedTodayCount = useMemo(() => {
    const clearedInQueue = state.alerts.filter((a) => a.status === 'Cleared').length;
    return state.clearedTodayBase + clearedInQueue;
  }, [state.alerts, state.clearedTodayBase]);

  const ensureSubgraphExists = (
    accountId: string,
    currentSubgraphs: Record<string, AccountSubgraph>
  ): Record<string, AccountSubgraph> => {
    if (currentSubgraphs[accountId]) return currentSubgraphs;

    const matchingAlert = state.alerts.find((a) => a.accountId === accountId);
    const matchingCsv = state.csvBatch.rows.find(
      (r) => r.sender === accountId || r.receiver === accountId
    );
    const score = matchingAlert?.riskScore ?? matchingCsv?.riskScore ?? 0.78;
    const status =
      score >= 0.75
        ? 'Suspicious'
        : score >= 0.45
        ? 'Requires Investigation'
        : 'Legitimate';
    const tier: 'Suspicious' | 'Elevated' | 'Legitimate' =
      score >= 0.75 ? 'Suspicious' : score >= 0.45 ? 'Elevated' : 'Legitimate';

    const counterparty =
      matchingCsv && matchingCsv.sender === accountId
        ? matchingCsv.receiver
        : matchingCsv?.sender || '8001A4B2C';
    const amountVal = matchingCsv?.amountPaid ?? matchingAlert?.volume ?? 24500;

    const synthetic: AccountSubgraph = {
      focalAccountId: accountId,
      riskScore: score,
      status,
      summary:
        matchingAlert?.gnnExplainerSummary ||
        `Automated GNNExplainer neighborhood extraction for ${accountId} showing direct transfer activity with ${counterparty}.`,
      inDegree: 2,
      outDegree: 5,
      totalSentFormatted: `$${Math.round(amountVal).toLocaleString('en-US')}`,
      features: [
        { label: 'Transfer Velocity', importance: 0.36 },
        { label: 'Total Amount Sent', importance: 0.27 },
        { label: 'Neighbor Risk Propagation', importance: 0.22 },
      ],
      nodes: [
        {
          id: '8031E09C7',
          shortLabel: '8031E',
          riskScore: 0.12,
          tier: 'Legitimate',
          bank: 'Bank 008',
          x: 95,
          y: 160,
        },
        {
          id: accountId,
          shortLabel: accountId,
          riskScore: score,
          tier,
          bank: matchingCsv?.fromBank || 'Bank 014',
          x: 335,
          y: 160,
          isFocal: true,
        },
        {
          id: counterparty,
          shortLabel: counterparty.slice(0, 5),
          riskScore: 0.86,
          tier: 'Suspicious',
          bank: matchingCsv?.toBank || 'Bank 012',
          x: 560,
          y: 160,
        },
      ],
      edges: [
        {
          id: `e-dyn-in-${accountId}`,
          source: '8031E09C7',
          target: accountId,
          amountLabel: '$6.5k',
          amountValue: 6500,
          weight: 0.19,
          directionForFocal: 'Incoming',
          tier: 'Legitimate',
        },
        {
          id: `e-dyn-out-${accountId}`,
          source: accountId,
          target: counterparty,
          amountLabel: formatShortAmount(amountVal, matchingCsv?.currency || 'USD'),
          amountValue: amountVal,
          weight: Number(Math.max(0.45, score - 0.06).toFixed(2)),
          directionForFocal: 'Outgoing',
          tier,
        },
      ],
    };

    return {
      ...currentSubgraphs,
      [accountId]: synthetic,
    };
  };

  const handleInspectAccount = (accountId: string) => {
    const nextGraphs = ensureSubgraphExists(accountId, state.subgraphs);
    if (nextGraphs !== state.subgraphs) {
      setState((prev) => ({ ...prev, subgraphs: nextGraphs }));
    }
    setFocalAccountId(accountId);
    setActiveSection('graph');
  };

  const handleUpdateCsvBatch = (batch: CsvBatchSummary) => {
    setState((prev) => {
      const nextAlerts = [...prev.alerts];
      let addedSuspicious = 0;

      for (const row of batch.rows) {
        if (row.riskScore >= batch.threshold) {
          const exists = nextAlerts.some((a) => a.accountId === row.sender);
          if (!exists) {
            addedSuspicious += 1;
            nextAlerts.unshift({
              id: `alt-csv-${row.id}`,
              accountId: row.sender,
              volume: row.amountPaid,
              currency: row.currency,
              riskScore: row.riskScore,
              gnnExplainerSummary: `Flagged in CSV batch (${batch.fileName}) via ${row.format} transfer to ${row.receiver}`,
              status: 'Pending Review',
            });
          }
        }
      }

      return {
        ...prev,
        csvBatch: batch,
        alerts: nextAlerts,
        addedSuspiciousAccounts: prev.addedSuspiciousAccounts + addedSuspicious,
      };
    });
  };

  const handleSubmitTransaction = (payload: {
    sender: string;
    receiver: string;
    amount: number;
    currency: string;
    format: string;
  }): { error?: string } => {
    const { sender, receiver, amount, currency, format } = payload;
    if (!sender || !receiver || Number.isNaN(amount) || amount <= 0 || sender === receiver) {
      return {
        error: 'Validation error: Enter distinct sender/receiver accounts and a positive amount.',
      };
    }

    const existingGraph = state.subgraphs[sender];
    const prevDegree = existingGraph ? existingGraph.outDegree : 2;
    const prevCounterparties = existingGraph ? Math.max(1, existingGraph.nodes.length - 1) : 1;
    const newDegree = prevDegree + 1;
    const knownReceiver = existingGraph?.edges.some(
      (e) => e.source === sender && e.target === receiver
    );
    const newCounterparties = knownReceiver ? prevCounterparties : prevCounterparties + 1;

    const knownSuspiciousReceiver = state.alerts.some(
      (a) => a.accountId === receiver && a.riskScore >= 0.75
    );
    const score = scoreTransaction({
      amount,
      format,
      outDegree: newDegree,
      knownSuspiciousReceiver,
    });

    const threshold = state.csvBatch.threshold;
    let statusText: 'Suspicious' | 'Requires Investigation' | 'Legitimate' = 'Legitimate';
    let alertStatus: SimulatedTransaction['alertStatus'] = 'Cleared';
    let alertMsg = `Transaction cleared below ${threshold.toFixed(2)} threshold. Logged to ledger.`;

    if (score >= threshold) {
      statusText = 'Suspicious';
      alertStatus = 'Alert Generated';
      alertMsg = `Alert triggered: Score exceeds ${threshold.toFixed(2)} threshold. Account requires investigation.`;
    } else if (score >= 0.45) {
      statusText = 'Requires Investigation';
      alertStatus = 'Flagged';
      alertMsg = 'Elevated risk detected (0.45–0.74). Queued for analyst review.';
    }

    const now = new Date();
    const ts = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(
      now.getDate()
    ).padStart(2, '0')} ${String(now.getHours()).padStart(2, '0')}:${String(
      now.getMinutes()
    ).padStart(2, '0')}`;

    const newTx: SimulatedTransaction = {
      id: `sim-${Date.now()}`,
      timestamp: ts,
      sender,
      receiver,
      amount,
      currency,
      format,
      riskScore: score,
      alertStatus,
    };

    setLatestInference({
      score,
      statusText,
      alertMsg,
      prevDegree,
      newDegree,
      prevCounterparties,
      newCounterparties,
    });

    setState((prev) => {
      const nextGraphs = ensureSubgraphExists(sender, prev.subgraphs);
      const targetGraph = nextGraphs[sender];
      const hasReceiverNode = targetGraph.nodes.some((n) => n.id === receiver);
      const updatedNodes = hasReceiverNode
        ? targetGraph.nodes
        : [
            ...targetGraph.nodes,
            {
              id: receiver,
              shortLabel: receiver.slice(0, 5),
              riskScore: score >= 0.75 ? 0.85 : 0.35,
              tier: (score >= 0.75 ? 'Suspicious' : 'Legitimate') as 'Suspicious' | 'Legitimate',
              bank: 'Bank 019',
              x: 545,
              y: 48 + ((targetGraph.nodes.length * 52) % 220),
            },
          ];

      const updatedGraph: AccountSubgraph = {
        ...targetGraph,
        outDegree: newDegree,
        riskScore: Math.max(targetGraph.riskScore, score),
        nodes: updatedNodes,
        edges: [
          ...targetGraph.edges,
          {
            id: `e-sim-${Date.now()}`,
            source: sender,
            target: receiver,
            amountLabel: formatShortAmount(amount, currency),
            amountValue: amount,
            weight: score,
            directionForFocal: 'Outgoing',
            tier: score >= 0.75 ? 'Suspicious' : score >= 0.45 ? 'Elevated' : 'Legitimate',
          },
        ],
      };

      const nextAlerts = [...prev.alerts];
      let addedAccountDelta = 0;

      if (score >= 0.45) {
        const existingIdx = nextAlerts.findIndex((a) => a.accountId === sender);
        if (existingIdx !== -1) {
          nextAlerts[existingIdx] = {
            ...nextAlerts[existingIdx],
            volume: nextAlerts[existingIdx].volume + amount,
            riskScore: Math.max(nextAlerts[existingIdx].riskScore, score),
            gnnExplainerSummary: `Simulated ${format} transfer of ${formatShortAmount(
              amount,
              currency
            )} to ${receiver} elevated out-degree to ${newDegree}`,
          };
        } else {
          addedAccountDelta = 1;
          nextAlerts.unshift({
            id: `alt-sim-${Date.now()}`,
            accountId: sender,
            volume: amount,
            currency,
            riskScore: score,
            gnnExplainerSummary: `Real-time ${format} transfer to ${receiver} flagged by GraphSAGE (${score.toFixed(
              2
            )})`,
            status: score >= threshold ? 'Pending Review' : 'Requires Investigation',
          });
        }
      }

      const nextFlagged = [...prev.flaggedAccounts];
      if (score >= 0.45) {
        const idx = nextFlagged.findIndex((f) => f.accountId === sender);
        if (idx !== -1) {
          nextFlagged[idx] = {
            ...nextFlagged[idx],
            counterparties: newCounterparties,
            totalSent: nextFlagged[idx].totalSent + amount,
            riskScore: Math.max(nextFlagged[idx].riskScore, score),
            status: score >= threshold ? 'Suspicious' : 'Requires Investigation',
          };
        } else {
          nextFlagged.push({
            accountId: sender,
            bank: 'Bank 012',
            counterparties: newCounterparties,
            totalSent: amount,
            currency,
            riskScore: score,
            status: score >= threshold ? 'Suspicious' : 'Requires Investigation',
          });
        }
      }

      return {
        ...prev,
        simulatedTransactions: [newTx, ...prev.simulatedTransactions],
        subgraphs: { ...nextGraphs, [sender]: updatedGraph },
        alerts: nextAlerts,
        flaggedAccounts: nextFlagged,
        addedLegitTxns: prev.addedLegitTxns + (score < threshold ? 1 : 0),
        addedSuspiciousTxns: prev.addedSuspiciousTxns + (score >= threshold ? 1 : 0),
        addedSuspiciousAccounts: prev.addedSuspiciousAccounts + addedAccountDelta,
      };
    });

    return {};
  };

  const handleUpdateAlertStatus = (ids: string[], nextStatus: AlertStatus) => {
    const idSet = new Set(ids);
    setState((prev) => ({
      ...prev,
      alerts: prev.alerts.map((a) => (idSet.has(a.id) ? { ...a, status: nextStatus } : a)),
    }));
  };

  const handleDownloadReport = () => {
    if (activeSection === 'home') {
      const csv = [
        'Account ID,Bank,Counterparties,Total Sent,Currency,Risk Score,Status',
        ...state.flaggedAccounts.map(
          (a) =>
            `${a.accountId},${a.bank},${a.counterparties},${a.totalSent.toFixed(2)},${a.currency},${a.riskScore.toFixed(
              2
            )},${a.status}`
        ),
      ].join('\n');
      triggerFileDownload('aml_sentinel_dashboard_report.csv', csv);
    } else if (activeSection === 'csv-upload') {
      const csv = [
        'Timestamp,From Bank,Sender,To Bank,Receiver,Amount Paid,Currency,Format,Risk Score,Status',
        ...state.csvBatch.rows.map(
          (r) =>
            `${r.timestamp},${r.fromBank},${r.sender},${r.toBank},${r.receiver},${r.amountPaid.toFixed(
              2
            )},${r.currency},${r.format},${r.riskScore.toFixed(2)},${r.status}`
        ),
      ].join('\n');
      triggerFileDownload(`scored_${state.csvBatch.fileName}`, csv);
    } else if (activeSection === 'real-time') {
      const csv = [
        'Timestamp,Sender,Receiver,Amount,Currency,Format,Risk Score,Alert Status',
        ...state.simulatedTransactions.map(
          (t) =>
            `${t.timestamp},${t.sender},${t.receiver},${t.amount.toFixed(2)},${t.currency},${t.format},${t.riskScore.toFixed(
              2
            )},${t.alertStatus}`
        ),
      ].join('\n');
      triggerFileDownload('aml_sentinel_realtime_ledger.csv', csv);
    } else if (activeSection === 'graph') {
      const graph = state.subgraphs[focalAccountId] || Object.values(state.subgraphs)[0];
      const csv = [
        'Focal Account,Direction,Source,Target,Amount,Edge Weight,Tier',
        ...graph.edges.map(
          (e) =>
            `${graph.focalAccountId},${e.directionForFocal},${e.source},${e.target},${e.amountValue.toFixed(
              2
            )},${e.weight.toFixed(2)},${e.tier}`
        ),
      ].join('\n');
      triggerFileDownload(`aml_sentinel_subgraph_${graph.focalAccountId}.csv`, csv);
    } else if (activeSection === 'performance') {
      const csv = [
        'Model,Accuracy,Precision,Recall,F1-Score,ROC-AUC,False Positive Rate',
        ...MODEL_BENCHMARKS.map(
          (m) =>
            `${m.name},${m.accuracy.toFixed(4)},${m.precision.toFixed(4)},${m.recall.toFixed(
              4
            )},${m.f1Score.toFixed(4)},${m.rocAuc.toFixed(4)},${m.falsePositiveRate.toFixed(4)}`
        ),
      ].join('\n');
      triggerFileDownload('aml_sentinel_model_benchmarks.csv', csv);
    } else {
      const csv = [
        'Account ID,Volume,Currency,Risk Score,GNNExplainer Summary,Investigation Status',
        ...state.alerts.map(
          (a) =>
            `${a.accountId},${a.volume.toFixed(2)},${a.currency},${a.riskScore.toFixed(2)},"${
              a.gnnExplainerSummary
            }",${a.status}`
        ),
      ].join('\n');
      triggerFileDownload('aml_sentinel_suspicious_alerts.csv', csv);
    }
  };

  const currentHeader = PAGE_HEADERS[activeSection];

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-light-surface text-light-on-surface font-body">
      <Sidebar
        activeSection={activeSection}
        onNavigate={setActiveSection}
        openAlertCount={openAlertsCount}
        activeThreshold={state.csvBatch.threshold}
      />

      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Bar */}
        <header className="bg-light-surface-container-lowest border-b border-light-outline-variant px-gutter-lg py-gutter-md flex flex-wrap items-center justify-between gap-gutter-md">
          <div className="flex flex-col gap-gutter-xs">
            <h1 className="font-headline text-headline-lg text-light-on-surface">
              {currentHeader.title}
            </h1>
            <p className="font-body text-body-sm text-light-on-surface-variant">
              {currentHeader.subtitle}
            </p>
          </div>

          <div className="flex items-center gap-gutter-sm">
            <button
              type="button"
              onClick={handleDownloadReport}
              className="inline-flex items-center gap-gutter-sm px-gutter-md py-gutter-sm rounded bg-light-primary text-light-on-primary hover:bg-light-primary-container focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary focus-visible:ring-offset-2 transition-colors duration-state-change ease-state-change"
            >
              <span className="material-symbols-outlined" aria-hidden="true">
                download
              </span>
              <span className="font-label text-label-lg whitespace-nowrap">Download Report</span>
            </button>
          </div>
        </header>

        {/* Main Content Viewport */}
        <main className="p-gutter-lg max-w-7xl w-full">
          {activeSection === 'home' && (
            <HomeDashboardView
              flaggedAccounts={state.flaggedAccounts}
              addedLegitTxns={state.addedLegitTxns}
              addedSuspiciousTxns={state.addedSuspiciousTxns}
              addedSuspiciousAccounts={state.addedSuspiciousAccounts}
              onInspectAccount={handleInspectAccount}
            />
          )}

          {activeSection === 'csv-upload' && (
            <CsvUploadView
              csvBatch={state.csvBatch}
              onUpdateBatch={handleUpdateCsvBatch}
              onInspectAccount={handleInspectAccount}
            />
          )}

          {activeSection === 'real-time' && (
            <RealTimeTransactionView
              transactions={state.simulatedTransactions}
              latestInference={latestInference}
              onSubmitTransaction={handleSubmitTransaction}
            />
          )}

          {activeSection === 'graph' && (
            <GraphVisualizationView
              subgraphs={state.subgraphs}
              focalAccountId={focalAccountId}
              onSelectFocalAccount={setFocalAccountId}
            />
          )}

          {activeSection === 'performance' && <ModelPerformanceView />}

          {activeSection === 'alerts' && (
            <SuspiciousAlertsView
              alerts={state.alerts}
              openAlertsCount={openAlertsCount}
              underReviewCount={underReviewCount}
              clearedTodayCount={clearedTodayCount}
              onUpdateAlertStatus={handleUpdateAlertStatus}
              onInspectAccount={handleInspectAccount}
            />
          )}
        </main>
      </div>
    </div>
  );
}
