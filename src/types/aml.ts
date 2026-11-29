export type NavSectionId =
  | 'home'
  | 'csv-upload'
  | 'real-time'
  | 'graph'
  | 'performance'
  | 'alerts';

export type RiskTier = 'Suspicious' | 'Requires Investigation' | 'Legitimate';

export type AlertStatus =
  | 'Pending Review'
  | 'Under Review'
  | 'Requires Investigation'
  | 'Escalated'
  | 'Cleared';

export interface FlaggedAccount {
  accountId: string;
  bank: string;
  counterparties: number;
  totalSent: number;
  currency: string;
  riskScore: number;
  status: RiskTier;
}

export interface SimulatedTransaction {
  id: string;
  timestamp: string;
  sender: string;
  receiver: string;
  amount: number;
  currency: string;
  format: string;
  riskScore: number;
  alertStatus: 'Alert Generated' | 'Flagged' | 'Cleared';
}

export interface CsvBatchRow {
  id: string;
  timestamp: string;
  fromBank: string;
  sender: string;
  toBank: string;
  receiver: string;
  amountPaid: number;
  currency: string;
  format: string;
  riskScore: number;
  status: RiskTier;
}

export interface CsvBatchSummary {
  fileName: string;
  fileSizeLabel: string;
  totalRows: number;
  uniqueAccounts: number;
  columnsVerified: number;
  totalRequiredColumns: number;
  missingColumns: string[];
  threshold: number;
  flaggedCount: number;
  legitimateCount: number;
  rows: CsvBatchRow[];
}

export interface GraphNodeData {
  id: string;
  shortLabel: string;
  riskScore: number;
  tier: 'Suspicious' | 'Elevated' | 'Legitimate';
  bank: string;
  x: number;
  y: number;
  isFocal?: boolean;
}

export interface GraphEdgeData {
  id: string;
  source: string;
  target: string;
  amountLabel: string;
  amountValue: number;
  weight: number;
  directionForFocal: 'Incoming' | 'Outgoing' | '2-Hop Cycle';
  tier: 'Suspicious' | 'Elevated' | 'Legitimate';
  dashed?: boolean;
}

export interface AccountSubgraph {
  focalAccountId: string;
  riskScore: number;
  status: RiskTier;
  summary: string;
  inDegree: number;
  outDegree: number;
  totalSentFormatted: string;
  features: {
    label: string;
    importance: number;
  }[];
  nodes: GraphNodeData[];
  edges: GraphEdgeData[];
}

export interface SuspiciousAlertItem {
  id: string;
  accountId: string;
  volume: number;
  currency: string;
  riskScore: number;
  gnnExplainerSummary: string;
  status: AlertStatus;
}

export interface ModelBenchmark {
  id: string;
  name: string;
  isPrimary?: boolean;
  accuracy: number;
  precision: number;
  recall: number;
  f1Score: number;
  rocAuc: number;
  falsePositiveRate: number;
  confusionMatrix: {
    tn: number;
    fp: number;
    fn: number;
    tp: number;
  };
  rocCurvePath: string;
  colorHex: string;
}

export interface DailyRiskPoint {
  day: string;
  legitimateCount: number;
  suspiciousCount: number;
  legitimateY: number;
  suspiciousY: number;
  isAnomaly?: boolean;
}
