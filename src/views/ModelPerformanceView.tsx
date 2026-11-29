import React, { useState } from 'react';
import { MODEL_BENCHMARKS } from '../data/mockAmlData';

export const ModelPerformanceView: React.FC = () => {
  const [selectedModelId, setSelectedModelId] = useState<string>('graphsage');
  const [visibleCurves, setVisibleCurves] = useState<Record<string, boolean>>({
    graphsage: true,
    gat: true,
    gcn: false,
    xgboost: true,
  });

  const selectedModel =
    MODEL_BENCHMARKS.find((m) => m.id === selectedModelId) || MODEL_BENCHMARKS[0];

  const toggleCurve = (id: string) => {
    setVisibleCurves((prev) => ({
      ...prev,
      [id]: !prev[id],
    }));
  };

  return (
    <div className="flex flex-col gap-gutter-lg">
      {/* Row 1: Model Comparison Table */}
      <section aria-label="Model comparison metrics" className="flex flex-col gap-gutter-sm">
        <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
          <h2 className="font-headline text-headline-sm text-light-on-surface">
            Model Benchmark Table
          </h2>
          <span className="font-body text-body-sm text-light-on-surface-variant">
            Chronological 70/15/15 split · Emphasis on Precision, Recall, F1, and FPR
          </span>
        </div>

        <div className="w-full overflow-x-auto bg-light-surface-container-lowest border border-light-outline-variant rounded-md">
          <table className="w-full text-left border-collapse">
            <thead className="bg-light-surface-container-low border-b border-light-outline-variant">
              <tr>
                <th scope="col" className="px-gutter-md py-gutter-sm text-light-on-surface-variant">
                  <span className="font-label text-label-md whitespace-nowrap">Model</span>
                </th>
                <th scope="col" className="px-gutter-md py-gutter-sm text-light-on-surface-variant">
                  <span className="font-label text-label-md whitespace-nowrap">Accuracy</span>
                </th>
                <th scope="col" className="px-gutter-md py-gutter-sm text-light-on-surface-variant">
                  <span className="font-label text-label-md whitespace-nowrap">Precision</span>
                </th>
                <th scope="col" className="px-gutter-md py-gutter-sm text-light-on-surface-variant">
                  <span className="font-label text-label-md whitespace-nowrap">Recall</span>
                </th>
                <th scope="col" className="px-gutter-md py-gutter-sm text-light-on-surface-variant">
                  <span className="font-label text-label-md whitespace-nowrap">F1-Score</span>
                </th>
                <th scope="col" className="px-gutter-md py-gutter-sm text-light-on-surface-variant">
                  <span className="font-label text-label-md whitespace-nowrap">ROC-AUC</span>
                </th>
                <th scope="col" className="px-gutter-md py-gutter-sm text-light-on-surface-variant">
                  <span className="font-label text-label-md whitespace-nowrap">False Positive Rate</span>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-light-outline-variant">
              {MODEL_BENCHMARKS.map((model) => {
                const isSelected = model.id === selectedModelId;
                return (
                  <tr
                    key={model.id}
                    onClick={() => setSelectedModelId(model.id)}
                    aria-selected={isSelected}
                    className={`transition-colors duration-state-change cursor-pointer ${
                      isSelected
                        ? 'bg-light-secondary-container/30 hover:bg-light-secondary-container/50'
                        : 'hover:bg-light-surface-container-low'
                    }`}
                  >
                    <td className="px-gutter-md py-gutter-sm">
                      <span
                        className={`font-body text-body-md whitespace-nowrap ${
                          isSelected ? 'text-light-primary font-semibold' : 'text-light-on-surface'
                        }`}
                      >
                        {model.name}
                      </span>
                    </td>
                    <td className="px-gutter-md py-gutter-sm">
                      <span className="font-mono text-mono-md text-light-on-surface tabular-nums">
                        {model.accuracy.toFixed(4)}
                      </span>
                    </td>
                    <td className="px-gutter-md py-gutter-sm">
                      <span className="font-mono text-mono-md text-light-on-surface tabular-nums">
                        {model.precision.toFixed(4)}
                      </span>
                    </td>
                    <td className="px-gutter-md py-gutter-sm">
                      <span className="font-mono text-mono-md text-light-on-surface tabular-nums">
                        {model.recall.toFixed(4)}
                      </span>
                    </td>
                    <td className="px-gutter-md py-gutter-sm">
                      <span
                        className={`font-mono text-mono-md tabular-nums ${
                          model.isPrimary ? 'text-light-primary' : 'text-light-on-surface'
                        }`}
                      >
                        {model.f1Score.toFixed(4)}
                      </span>
                    </td>
                    <td className="px-gutter-md py-gutter-sm">
                      <span
                        className={`font-mono text-mono-md tabular-nums ${
                          model.isPrimary ? 'text-light-primary' : 'text-light-on-surface'
                        }`}
                      >
                        {model.rocAuc.toFixed(4)}
                      </span>
                    </td>
                    <td className="px-gutter-md py-gutter-sm">
                      <span
                        className={`font-mono text-mono-md tabular-nums ${
                          model.falsePositiveRate <= 0.01
                            ? 'text-success'
                            : model.falsePositiveRate >= 0.02
                            ? 'text-warning'
                            : 'text-light-on-surface-variant'
                        }`}
                      >
                        {model.falsePositiveRate.toFixed(4)}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* Row 2: ROC Curve Comparison (7 cols) + Confusion Matrix (5 cols) */}
      <section aria-label="ROC curve and confusion matrix" className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-md items-stretch">
        <article className="lg:col-span-7 bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-lg flex flex-col justify-between gap-gutter-md">
          <header className="flex flex-wrap items-center justify-between gap-gutter-sm">
            <div className="flex flex-col gap-gutter-xs">
              <h2 className="font-headline text-headline-sm text-light-on-surface">
                ROC Curve Comparison
              </h2>
              <p className="font-body text-body-sm text-light-on-surface-variant">
                True Positive Rate vs. False Positive Rate
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-gutter-sm">
              {[
                { id: 'graphsage', label: 'GraphSAGE', dotClass: 'bg-light-primary' },
                { id: 'gat', label: 'GAT', dotClass: 'bg-info' },
                { id: 'gcn', label: 'GCN', dotClass: 'bg-light-secondary' },
                { id: 'xgboost', label: 'XGBoost', dotClass: 'bg-warning' },
              ].map((item) => {
                const active = visibleCurves[item.id];
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => toggleCurve(item.id)}
                    aria-pressed={active}
                    className={`inline-flex items-center gap-gutter-xs px-2 py-1 rounded border text-label-sm transition-colors duration-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary ${
                      active
                        ? 'border-light-outline-variant bg-light-surface-container-low text-light-on-surface'
                        : 'border-transparent text-light-on-surface-variant opacity-50'
                    }`}
                  >
                    <span className={`w-2.5 h-2.5 rounded-full ${item.dotClass}`} />
                    <span className="font-label text-label-sm">{item.label}</span>
                  </button>
                );
              })}
            </div>
          </header>

          <div className="w-full overflow-x-auto">
            <svg viewBox="0 0 560 250" className="w-full h-60" role="img" aria-label="ROC Curves for GraphSAGE, GAT, GCN, and XGBoost">
              {/* Axes & Grid */}
              <line x1="50" y1="20" x2="50" y2="210" stroke="#C4C6CF" strokeWidth="1.5" />
              <line x1="50" y1="210" x2="530" y2="210" stroke="#C4C6CF" strokeWidth="1.5" />
              <line x1="50" y1="115" x2="530" y2="115" stroke="#E0E2EC" strokeWidth="1" />
              <line x1="50" y1="20" x2="530" y2="20" stroke="#E0E2EC" strokeWidth="1" />

              {/* Random Baseline */}
              <line x1="50" y1="210" x2="530" y2="20" stroke="#C4C6CF" strokeWidth="1.5" strokeDasharray="5 5" />

              {/* Model ROC Paths */}
              {MODEL_BENCHMARKS.slice()
                .reverse()
                .map((m) => {
                  if (!visibleCurves[m.id]) return null;
                  const isFocused = m.id === selectedModelId;
                  return (
                    <path
                      key={m.id}
                      d={m.rocCurvePath}
                      fill="none"
                      stroke={m.colorHex}
                      strokeWidth={isFocused ? 3.5 : 2}
                      opacity={isFocused ? 1 : 0.78}
                    />
                  );
                })}

              {/* Axis Labels */}
              <text x="20" y="25" fill="#74777F" fontFamily="Red Hat Mono, monospace" fontSize="11">
                1.0
              </text>
              <text x="20" y="119" fill="#74777F" fontFamily="Red Hat Mono, monospace" fontSize="11">
                0.5
              </text>
              <text x="20" y="213" fill="#74777F" fontFamily="Red Hat Mono, monospace" fontSize="11">
                0.0
              </text>
              <text x="45" y="232" fill="#74777F" fontFamily="Red Hat Mono, monospace" fontSize="11">
                0.0
              </text>
              <text x="280" y="232" fill="#74777F" fontFamily="Red Hat Mono, monospace" fontSize="11">
                0.5 (FPR)
              </text>
              <text x="512" y="232" fill="#74777F" fontFamily="Red Hat Mono, monospace" fontSize="11">
                1.0
              </text>
            </svg>
          </div>
        </article>

        {/* Confusion Matrix (5 cols) */}
        <article className="lg:col-span-5 bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-lg flex flex-col justify-between gap-gutter-md">
          <header className="flex flex-col gap-gutter-xs">
            <h2 className="font-headline text-headline-sm text-light-on-surface">
              {selectedModel.id === 'graphsage'
                ? 'GraphSAGE Confusion Matrix'
                : `${selectedModel.name.split(' ')[0]} Confusion Matrix`}
            </h2>
            <p className="font-body text-body-sm text-light-on-surface-variant">
              Account-level node classification (Test Split)
            </p>
          </header>

          <div className="grid grid-cols-2 gap-gutter-sm">
            <div className="bg-success-container border border-light-outline-variant rounded-md p-gutter-md flex flex-col gap-gutter-xs">
              <span className="font-label text-label-sm text-on-success-container uppercase">
                True Negative
              </span>
              <span className="font-mono text-headline-lg text-on-success-container tabular-nums">
                {selectedModel.confusionMatrix.tn.toLocaleString('en-US')}
              </span>
              <span className="font-body text-body-sm text-on-success-container">
                Legitimate cleared
              </span>
            </div>

            <div className="bg-warning-container border border-light-outline-variant rounded-md p-gutter-md flex flex-col gap-gutter-xs">
              <span className="font-label text-label-sm text-on-warning-container uppercase">
                False Positive
              </span>
              <span className="font-mono text-headline-lg text-on-warning-container tabular-nums">
                {selectedModel.confusionMatrix.fp.toLocaleString('en-US')}
              </span>
              <span className="font-body text-body-sm text-on-warning-container">
                Flagged for review
              </span>
            </div>

            <div className="bg-light-error-container border border-light-outline-variant rounded-md p-gutter-md flex flex-col gap-gutter-xs">
              <span className="font-label text-label-sm text-light-on-error-container uppercase">
                False Negative
              </span>
              <span className="font-mono text-headline-lg text-light-on-error-container tabular-nums">
                {selectedModel.confusionMatrix.fn.toLocaleString('en-US')}
              </span>
              <span className="font-body text-body-sm text-light-on-error-container">
                Missed suspicious
              </span>
            </div>

            <div className="bg-light-secondary-container border border-light-outline-variant rounded-md p-gutter-md flex flex-col gap-gutter-xs">
              <span className="font-label text-label-sm text-light-primary uppercase">
                True Positive
              </span>
              <span className="font-mono text-headline-lg text-light-primary tabular-nums">
                {selectedModel.confusionMatrix.tp.toLocaleString('en-US')}
              </span>
              <span className="font-body text-body-sm text-light-primary">
                Suspicious detected
              </span>
            </div>
          </div>
        </article>
      </section>
    </div>
  );
};
