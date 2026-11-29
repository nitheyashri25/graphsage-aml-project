import React, { useMemo, useState } from 'react';
import { StatusBadge, getBadgeVariantForLabel } from '../components/StatusBadge';
import type { SimulatedTransaction } from '../types/aml';
import { formatMoney } from '../utils/amlEngine';

interface RealTimeTransactionViewProps {
  transactions: SimulatedTransaction[];
  latestInference: {
    score: number;
    statusText: 'Suspicious' | 'Requires Investigation' | 'Legitimate';
    alertMsg: string;
    prevDegree: number;
    newDegree: number;
    prevCounterparties: number;
    newCounterparties: number;
  };
  onSubmitTransaction: (payload: {
    sender: string;
    receiver: string;
    amount: number;
    currency: string;
    format: string;
  }) => { error?: string };
}

type SortKey = 'timestamp' | 'sender' | 'receiver' | 'amount' | 'format' | 'riskScore' | 'alertStatus';

export const RealTimeTransactionView: React.FC<RealTimeTransactionViewProps> = ({
  transactions,
  latestInference,
  onSubmitTransaction,
}) => {
  const [sender, setSender] = useState('8001A4B2C');
  const [receiver, setReceiver] = useState('8093E71D2');
  const [amountStr, setAmountStr] = useState('42500.00');
  const [currency, setCurrency] = useState('USD');
  const [format, setFormat] = useState('Wire');
  const [validationError, setValidationError] = useState<string | null>(null);
  const [sortKey, setSortKey] = useState<SortKey>('timestamp');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setValidationError(null);
    const amount = parseFloat(amountStr);
    const result = onSubmitTransaction({
      sender: sender.trim().toUpperCase(),
      receiver: receiver.trim().toUpperCase(),
      amount,
      currency,
      format,
    });
    if (result.error) {
      setValidationError(result.error);
    }
  };

  const handleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortDir((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortKey(key);
      setSortDir(key === 'timestamp' || key === 'amount' || key === 'riskScore' ? 'desc' : 'asc');
    }
  };

  const sortedTransactions = useMemo(() => {
    const copy = [...transactions];
    copy.sort((a, b) => {
      let cmp = 0;
      if (sortKey === 'timestamp') cmp = a.timestamp.localeCompare(b.timestamp);
      else if (sortKey === 'sender') cmp = a.sender.localeCompare(b.sender);
      else if (sortKey === 'receiver') cmp = a.receiver.localeCompare(b.receiver);
      else if (sortKey === 'amount') cmp = a.amount - b.amount;
      else if (sortKey === 'format') cmp = a.format.localeCompare(b.format);
      else if (sortKey === 'riskScore') cmp = a.riskScore - b.riskScore;
      else if (sortKey === 'alertStatus') cmp = a.alertStatus.localeCompare(b.alertStatus);
      return sortDir === 'asc' ? cmp : -cmp;
    });
    return copy;
  }, [transactions, sortKey, sortDir]);

  const pct = Math.round(latestInference.score * 100);
  const scoreColor =
    latestInference.score >= 0.75
      ? 'text-light-error'
      : latestInference.score >= 0.45
      ? 'text-warning'
      : 'text-success';
  const barColor =
    latestInference.score >= 0.75
      ? 'bg-light-error'
      : latestInference.score >= 0.45
      ? 'bg-warning'
      : 'bg-success';
  const alertTextColor =
    latestInference.score >= 0.75
      ? 'text-light-on-error-container'
      : latestInference.score >= 0.45
      ? 'text-on-warning-container'
      : 'text-on-success-container';

  return (
    <div className="flex flex-col gap-gutter-lg">
      {/* Row 1: Transaction Simulator Form (7 cols) + Live Prediction Result (5 cols) */}
      <section aria-label="Live transaction simulator and inference result" className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-md items-stretch">
        <article className="lg:col-span-7 bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-lg flex flex-col justify-between gap-gutter-md">
          <header className="flex flex-col gap-gutter-xs">
            <h2 className="font-headline text-headline-sm text-light-on-surface">
              Transaction Simulator
            </h2>
            <p className="font-body text-body-sm text-light-on-surface-variant">
              Enter transfer details to update the directed graph and run GraphSAGE inference
            </p>
          </header>

          <form onSubmit={handleSubmit} className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
            <div className="flex flex-col gap-gutter-xs">
              <label htmlFor="sender-account" className="font-label text-label-md text-light-on-surface">
                Sender Account
              </label>
              <input
                id="sender-account"
                type="text"
                value={sender}
                onChange={(e) => setSender(e.target.value)}
                className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest font-mono text-mono-md text-light-on-surface px-gutter-sm py-gutter-sm focus:border-light-primary focus:ring-light-primary"
              />
            </div>

            <div className="flex flex-col gap-gutter-xs">
              <label htmlFor="receiver-account" className="font-label text-label-md text-light-on-surface">
                Receiver Account
              </label>
              <input
                id="receiver-account"
                type="text"
                value={receiver}
                onChange={(e) => setReceiver(e.target.value)}
                className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest font-mono text-mono-md text-light-on-surface px-gutter-sm py-gutter-sm focus:border-light-primary focus:ring-light-primary"
              />
            </div>

            <div className="flex flex-col gap-gutter-xs">
              <label htmlFor="tx-amount" className="font-label text-label-md text-light-on-surface">
                Transaction Amount
              </label>
              <input
                id="tx-amount"
                type="number"
                step="0.01"
                value={amountStr}
                onChange={(e) => setAmountStr(e.target.value)}
                className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest font-mono text-mono-md text-light-on-surface tabular-nums px-gutter-sm py-gutter-sm focus:border-light-primary focus:ring-light-primary"
              />
            </div>

            <div className="flex flex-col gap-gutter-xs">
              <label htmlFor="tx-currency" className="font-label text-label-md text-light-on-surface">
                Currency
              </label>
              <select
                id="tx-currency"
                value={currency}
                onChange={(e) => setCurrency(e.target.value)}
                className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest font-body text-body-md text-light-on-surface px-gutter-sm py-gutter-sm focus:border-light-primary focus:ring-light-primary"
              >
                <option value="USD">USD — US Dollar</option>
                <option value="EUR">EUR — Euro</option>
                <option value="GBP">GBP — British Pound</option>
                <option value="INR">INR — Indian Rupee</option>
              </select>
            </div>

            <div className="flex flex-col gap-gutter-xs sm:col-span-2">
              <label htmlFor="tx-format" className="font-label text-label-md text-light-on-surface">
                Payment Format
              </label>
              <select
                id="tx-format"
                value={format}
                onChange={(e) => setFormat(e.target.value)}
                className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest font-body text-body-md text-light-on-surface px-gutter-sm py-gutter-sm focus:border-light-primary focus:ring-light-primary"
              >
                <option value="Wire">Wire Transfer</option>
                <option value="ACH">ACH</option>
                <option value="Cheque">Cheque</option>
                <option value="Credit Card">Credit Card</option>
                <option value="Cash">Cash</option>
              </select>
            </div>

            <div className="sm:col-span-2 pt-gutter-xs flex flex-wrap items-center justify-between gap-gutter-sm">
              <span className="font-body text-body-sm text-light-on-surface-variant">
                Updates live account graph context &amp; alert queue
              </span>
              <button
                type="submit"
                className="inline-flex items-center justify-center gap-gutter-sm px-gutter-md py-gutter-sm rounded bg-light-primary text-light-on-primary hover:bg-light-primary-container focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary focus-visible:ring-offset-2 transition-colors duration-state-change ease-state-change"
              >
                <span className="material-symbols-outlined" aria-hidden="true">
                  send
                </span>
                <span className="font-label text-label-lg whitespace-nowrap">Submit Transaction</span>
              </button>
            </div>
          </form>
        </article>

        {/* Live Prediction & Alert Result Card */}
        <article className="lg:col-span-5 bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-lg flex flex-col justify-between gap-gutter-md">
          <header className="flex items-start justify-between gap-gutter-sm">
            <div className="flex flex-col gap-gutter-xs">
              <h2 className="font-headline text-headline-sm text-light-on-surface">
                Inference Result
              </h2>
              <p className="font-body text-body-sm text-light-on-surface-variant">
                Saved GraphSAGE model output
              </p>
            </div>
            <StatusBadge
              label={latestInference.statusText}
              variant={getBadgeVariantForLabel(latestInference.statusText)}
            />
          </header>

          {/* Risk Score Display */}
          <div className="bg-light-surface-container-low border border-light-outline-variant rounded-md p-gutter-md flex flex-col gap-gutter-sm">
            <div className="flex items-center justify-between gap-gutter-sm">
              <span className="font-label text-label-md text-light-on-surface-variant">
                Suspiciousness Score
              </span>
              <span className={`font-mono text-display-lg tabular-nums ${scoreColor}`}>
                {latestInference.score.toFixed(2)}
              </span>
            </div>
            <div className="w-full h-2.5 rounded-full bg-light-surface-container-high overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-surface-enter ${barColor}`}
                style={{ width: `${pct}%` }}
              />
            </div>
            <p className={`font-body text-body-sm ${validationError ? 'text-light-error' : alertTextColor}`}>
              {validationError || latestInference.alertMsg}
            </p>
          </div>

          {/* Graph Context Update */}
          <div className="grid grid-cols-2 gap-gutter-sm pt-gutter-xs border-t border-light-outline-variant">
            <div className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-sm text-light-on-surface-variant">
                Sender Out-Degree
              </span>
              <span className="font-mono text-mono-md text-light-on-surface tabular-nums">
                {latestInference.prevDegree} → {latestInference.newDegree}
              </span>
            </div>
            <div className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-sm text-light-on-surface-variant">
                Counterparties
              </span>
              <span className="font-mono text-mono-md text-light-on-surface tabular-nums">
                {latestInference.prevCounterparties} → {latestInference.newCounterparties}
              </span>
            </div>
          </div>
        </article>
      </section>

      {/* Row 2: Recent Simulated Transactions Table */}
      <section aria-label="Recent simulated transactions" className="flex flex-col gap-gutter-sm">
        <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
          <h2 className="font-headline text-headline-sm text-light-on-surface">
            Recent Simulated Transactions
          </h2>
          <span className="font-body text-body-sm text-light-on-surface-variant">
            Persisted to live transaction &amp; alert ledger ({transactions.length} entries)
          </span>
        </div>

        <div className="w-full overflow-x-auto bg-light-surface-container-lowest border border-light-outline-variant rounded-md">
          <table className="w-full text-left border-collapse">
            <thead className="bg-light-surface-container-low border-b border-light-outline-variant">
              <tr>
                {(
                  [
                    { key: 'timestamp', label: 'Timestamp' },
                    { key: 'sender', label: 'Sender' },
                    { key: 'receiver', label: 'Receiver' },
                    { key: 'amount', label: 'Amount' },
                    { key: 'format', label: 'Format' },
                    { key: 'riskScore', label: 'Risk Score' },
                    { key: 'alertStatus', label: 'Alert Status' },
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
              {sortedTransactions.map((tx) => (
                <tr
                  key={tx.id}
                  className="hover:bg-light-surface-container-low transition-colors duration-state-change"
                >
                  <td className="px-gutter-md py-gutter-sm">
                    <span className="font-mono text-mono-md text-light-on-surface-variant tabular-nums whitespace-nowrap">
                      {tx.timestamp}
                    </span>
                  </td>
                  <td className="px-gutter-md py-gutter-sm">
                    <span className="font-mono text-mono-md text-light-on-surface tabular-nums">
                      {tx.sender}
                    </span>
                  </td>
                  <td className="px-gutter-md py-gutter-sm">
                    <span className="font-mono text-mono-md text-light-on-surface tabular-nums">
                      {tx.receiver}
                    </span>
                  </td>
                  <td className="px-gutter-md py-gutter-sm">
                    <span className="font-mono text-mono-md text-light-on-surface tabular-nums whitespace-nowrap">
                      {formatMoney(tx.amount, tx.currency)}
                    </span>
                  </td>
                  <td className="px-gutter-md py-gutter-sm">
                    <span className="font-body text-body-md text-light-on-surface-variant whitespace-nowrap">
                      {tx.format}
                    </span>
                  </td>
                  <td className="px-gutter-md py-gutter-sm">
                    <span
                      className={`font-mono text-mono-md tabular-nums ${
                        tx.riskScore >= 0.75
                          ? 'text-light-error'
                          : tx.riskScore >= 0.45
                          ? 'text-warning'
                          : 'text-success'
                      }`}
                    >
                      {tx.riskScore.toFixed(2)}
                    </span>
                  </td>
                  <td className="px-gutter-md py-gutter-sm">
                    <StatusBadge
                      label={tx.alertStatus}
                      variant={getBadgeVariantForLabel(tx.alertStatus)}
                    />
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
