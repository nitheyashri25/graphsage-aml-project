import type { CsvBatchRow, CsvBatchSummary, RiskTier } from '../types/aml';

export function formatMoney(amount: number, currency = 'USD'): string {
  const symbol = currency === 'EUR' ? '€' : currency === 'GBP' ? '£' : currency === 'INR' ? '₹' : '$';
  return `${symbol}${amount.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })} ${currency}`;
}

export function formatShortAmount(amount: number, currency = 'USD'): string {
  const symbol = currency === 'EUR' ? '€' : currency === 'GBP' ? '£' : currency === 'INR' ? '₹' : '$';
  if (amount >= 1000) {
    return `${symbol}${(amount / 1000).toFixed(1)}k`;
  }
  return `${symbol}${amount.toFixed(0)}`;
}

export function scoreTransaction(params: {
  amount: number;
  format: string;
  outDegree: number;
  knownSuspiciousReceiver?: boolean;
}): number {
  let score = 0.14;
  if (params.amount >= 25000) score += 0.42;
  else if (params.amount >= 10000) score += 0.25;
  else if (params.amount >= 5000) score += 0.12;

  if (params.format === 'Wire' || params.format === 'Cash') score += 0.22;
  else if (params.format === 'ACH') score += 0.12;

  if (params.outDegree >= 10) score += 0.14;
  else if (params.outDegree >= 5) score += 0.06;

  if (params.knownSuspiciousReceiver) score += 0.08;

  return Number(Math.min(0.98, Math.max(0.05, score)).toFixed(2));
}

export function classifyScore(score: number, threshold = 0.75): RiskTier {
  if (score >= threshold) return 'Suspicious';
  if (score >= 0.45) return 'Requires Investigation';
  return 'Legitimate';
}

const REQUIRED_IBM_COLUMNS = [
  'Timestamp',
  'From Bank',
  'Account',
  'To Bank',
  'Account.1',
  'Amount Received',
  'Receiving Currency',
  'Amount Paid',
  'Payment Currency',
  'Payment Format',
];

function splitCsvLine(line: string): string[] {
  const result: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (ch === '"') {
      inQuotes = !inQuotes;
    } else if (ch === ',' && !inQuotes) {
      result.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  result.push(current.trim());
  return result;
}

export function parseAndScoreCsv(
  csvText: string,
  fileName: string,
  fileSizeBytes: number,
  threshold: number
): CsvBatchSummary {
  const lines = csvText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  if (lines.length < 2) {
    throw new Error('CSV file must include a header row and at least one transaction row.');
  }

  const headers = splitCsvLine(lines[0]);
  const normalizedHeaders = headers.map((h) => h.toLowerCase());

  const missingColumns: string[] = [];
  let verifiedCount = 0;

  for (const col of REQUIRED_IBM_COLUMNS) {
    const lower = col.toLowerCase();
    const aliasMatch =
      lower === 'account.1'
        ? normalizedHeaders.includes('account.1') || normalizedHeaders.includes('to account')
        : normalizedHeaders.includes(lower);
    if (aliasMatch) {
      verifiedCount += 1;
    } else {
      missingColumns.push(col);
    }
  }

  const idx = (name: string, fallbackAlias?: string): number => {
    const i = normalizedHeaders.indexOf(name.toLowerCase());
    if (i !== -1) return i;
    if (fallbackAlias) return normalizedHeaders.indexOf(fallbackAlias.toLowerCase());
    return -1;
  };

  const tsIdx = idx('Timestamp');
  const fromBankIdx = idx('From Bank');
  const senderIdx = idx('Account');
  const toBankIdx = idx('To Bank');
  const receiverIdx = idx('Account.1', 'To Account');
  const amountIdx = idx('Amount Paid', 'Amount Received');
  const currencyIdx = idx('Payment Currency', 'Receiving Currency');
  const formatIdx = idx('Payment Format');

  const uniqueAccounts = new Set<string>();
  const senderOutDegrees: Record<string, number> = {};
  const parsedRaw: {
    timestamp: string;
    fromBank: string;
    sender: string;
    toBank: string;
    receiver: string;
    amountPaid: number;
    currency: string;
    format: string;
  }[] = [];

  for (let i = 1; i < lines.length; i += 1) {
    const cols = splitCsvLine(lines[i]);
    if (cols.length < 3) continue;

    const sender = (cols[senderIdx] || `ACC_${1000 + i}`).toUpperCase();
    const receiver = (cols[receiverIdx] || `ACC_${2000 + i}`).toUpperCase();
    const rawAmt = parseFloat((cols[amountIdx] || '0').replace(/[^0-9.-]/g, ''));
    const amountPaid = Number.isFinite(rawAmt) && rawAmt > 0 ? rawAmt : 1000;
    const timestamp = cols[tsIdx] || '2026-11-29 06:00';
    const fromBankRaw = cols[fromBankIdx] || '012';
    const toBankRaw = cols[toBankIdx] || '019';
    const fromBank = fromBankRaw.toLowerCase().startsWith('bank') ? fromBankRaw : `Bank ${fromBankRaw.padStart(3, '0')}`;
    const toBank = toBankRaw.toLowerCase().startsWith('bank') ? toBankRaw : `Bank ${toBankRaw.padStart(3, '0')}`;
    const currency = cols[currencyIdx] || 'USD';
    const format = cols[formatIdx] || 'Wire';

    uniqueAccounts.add(sender);
    uniqueAccounts.add(receiver);
    senderOutDegrees[sender] = (senderOutDegrees[sender] || 0) + 1;

    parsedRaw.push({
      timestamp,
      fromBank,
      sender,
      toBank,
      receiver,
      amountPaid,
      currency,
      format,
    });
  }

  const rows: CsvBatchRow[] = parsedRaw
    .map((item, index) => {
      const score = scoreTransaction({
        amount: item.amountPaid,
        format: item.format,
        outDegree: senderOutDegrees[item.sender] || 1,
      });
      return {
        id: `csv-upload-${index + 1}`,
        ...item,
        riskScore: score,
        status: classifyScore(score, threshold),
      };
    })
    .sort((a, b) => b.riskScore - a.riskScore);

  const flaggedCount = rows.filter((r) => r.riskScore >= threshold).length;
  const legitimateCount = rows.length - flaggedCount;
  const kb = Math.max(1, Math.round(fileSizeBytes / 1024));

  return {
    fileName,
    fileSizeLabel: kb >= 1024 ? `${(kb / 1024).toFixed(1)} MB` : `${kb} KB`,
    totalRows: rows.length,
    uniqueAccounts: uniqueAccounts.size,
    columnsVerified: verifiedCount,
    totalRequiredColumns: REQUIRED_IBM_COLUMNS.length,
    missingColumns,
    threshold,
    flaggedCount,
    legitimateCount,
    rows,
  };
}

export function generateSampleCsvContent(): string {
  return [
    'Timestamp,From Bank,Account,To Bank,Account.1,Amount Received,Receiving Currency,Amount Paid,Payment Currency,Payment Format',
    '2026-11-29 06:02,012,8001A4B2C,019,8093E71D2,48900.00,USD,48900.00,USD,Wire',
    '2026-11-29 06:05,004,8049F12E0,015,8022B55A8,26400.00,USD,26400.00,USD,Wire',
    '2026-11-29 06:11,027,8012C98A1,009,8066D19F3,12300.00,EUR,12300.00,EUR,Cheque',
    '2026-11-29 06:18,019,8093E71D2,004,8049F12E0,29000.00,USD,29000.00,USD,Wire',
    '2026-11-29 06:24,008,8031E09C7,002,8054A82B1,1420.00,USD,1420.00,USD,Credit Card',
    '2026-11-29 06:31,011,8077K31B4,012,8001A4B2C,15800.00,USD,15800.00,USD,ACH',
    '2026-11-29 06:39,003,8054A82B1,007,8031E09C7,640.00,USD,640.00,USD,Credit Card',
    '2026-11-29 06:45,014,8088M44C2,012,8001A4B2C,37250.00,USD,37250.00,USD,Cash',
  ].join('\n');
}

export function triggerFileDownload(filename: string, content: string, mimeType = 'text/csv;charset=utf-8;') {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
