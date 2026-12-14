import { useState } from 'react';
import { ModelInfoResponse } from '../types/sleep.ts';

interface AboutProjectPageProps {
  modelInfo: ModelInfoResponse | null;
}

const CATEGORIES = [
  'Insufficient Sleep',
  'Very Poor',
  'Poor',
  'Average',
  'Good',
  'Excellent',
];

export function AboutProjectPage({ modelInfo }: AboutProjectPageProps) {
  const [selectedAlgoIdx, setSelectedAlgoIdx] = useState(0);

  if (!modelInfo) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-8 text-sm text-slate-600">
        Loading ML &amp; RAG architecture documentation...
      </div>
    );
  }

  const activeEval = modelInfo.evaluations[selectedAlgoIdx] ?? modelInfo.evaluations[0];

  return (
    <div className="space-y-8">
      <div className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 space-y-3">
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#0f2744]">
          SleepWell AI — Architecture, ML Evaluation &amp; Safety
        </h1>
        <p className="text-sm text-slate-600 max-w-3xl leading-relaxed">
          Transparent engineering documentation for our Sleep Quality Prediction ML pipeline, held-out test evaluations, RAG healthcare architecture, and clinical safety boundaries.
        </p>
      </div>

      {/* Dataset & Transparent Label Mapping */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 space-y-5">
        <div>
          <h2 className="font-display text-lg font-semibold text-[#0f2744]">
            Dataset &amp; Transparent Target Mapping
          </h2>
          <p className="text-xs text-slate-500 mt-1 tabular-nums">
            Total rows: {modelInfo.datasetSummary.totalRows} · Train: {modelInfo.datasetSummary.trainRows} · Held-out Test:{' '}
            {modelInfo.datasetSummary.testRows} · {modelInfo.datasetSummary.cvFolds}-Fold Stratified CV · Missing values imputed (Train{' '}
            {modelInfo.preprocessing.missingValuesImputedTrain} / Test {modelInfo.preprocessing.missingValuesImputedTest})
          </p>
        </div>

        <div className="text-xs text-slate-600 space-y-1">
          <p>
            <span className="font-semibold text-slate-800">Features Passed to ML Pipeline:</span>{' '}
            <span className="font-mono">{modelInfo.datasetSummary.featuresUsed.join(', ')}</span>
          </p>
          <p>
            <span className="font-semibold text-slate-800">Excluded to Prevent Target Leakage:</span>{' '}
            <span className="font-mono">
              {modelInfo.datasetSummary.excludedTargetLeakageFeatures.join(', ')}
            </span>
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
                <th className="py-2.5 px-3">Category</th>
                <th className="py-2.5 px-3 text-right">Rows</th>
                <th className="py-2.5 px-3">Deterministic Mapping Rule</th>
                <th className="py-2.5 px-3">Educational Rationale</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {modelInfo.datasetSummary.labelMappingDocumentation.map((row) => (
                <tr key={row.category}>
                  <td className="py-2.5 px-3 font-semibold text-[#0f2744] whitespace-nowrap">
                    {row.category}
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-700">
                    {modelInfo.datasetSummary.categoryDistribution[row.category] ?? 0}
                  </td>
                  <td className="py-2.5 px-3 font-mono text-slate-700">{row.rule}</td>
                  <td className="py-2.5 px-3 text-slate-600">{row.rationale}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Model Comparison Table */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 space-y-5">
        <div>
          <h2 className="font-display text-lg font-semibold text-[#0f2744]">
            Held-Out Test Set &amp; Cross-Validation Model Comparison
          </h2>
          <p className="text-xs text-slate-500 mt-1">
            All metrics are measured on the strict 20% held-out test set (scaler &amp; imputer fit solely on training folds). Selected production model:{' '}
            <span className="font-semibold text-teal-700">{modelInfo.selectedAlgorithm}</span>.
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                <th className="py-3 px-4">Algorithm</th>
                <th className="py-3 px-4 text-right">Test Accuracy</th>
                <th className="py-3 px-4 text-right">Macro Precision</th>
                <th className="py-3 px-4 text-right">Macro Recall</th>
                <th className="py-3 px-4 text-right">Macro F1</th>
                <th className="py-3 px-4 text-right">5-Fold CV Acc</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {modelInfo.evaluations.map((ev, idx) => (
                <tr
                  key={ev.algorithmName}
                  onClick={() => setSelectedAlgoIdx(idx)}
                  className={`cursor-pointer transition-colors ${
                    idx === selectedAlgoIdx ? 'bg-teal-50/70' : 'hover:bg-slate-50'
                  }`}
                >
                  <td className="py-3 px-4 font-medium text-[#0f2744]">
                    {ev.displayName}
                    {ev.algorithmName === modelInfo.selectedAlgorithm && (
                      <span className="ml-2 text-xs font-normal text-teal-700">· Selected</span>
                    )}
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums">
                    {(ev.accuracy * 100).toFixed(2)}%
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums">
                    {(ev.macroPrecision * 100).toFixed(2)}%
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums">
                    {(ev.macroRecall * 100).toFixed(2)}%
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold">
                    {(ev.macroF1 * 100).toFixed(2)}%
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-600">
                    {(ev.cvMeanAccuracy * 100).toFixed(1)}% ± {(ev.cvStdAccuracy * 100).toFixed(1)}%
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Confusion Matrix + Class-wise Metrics for Selected Algorithm */}
        {activeEval && (
          <div className="grid grid-cols-1 xl:grid-cols-2 gap-6 pt-4 border-t border-slate-100">
            <div className="space-y-3">
              <h3 className="font-display text-sm font-semibold text-[#0f2744]">
                Held-Out Confusion Matrix — {activeEval.displayName}
              </h3>
              <div className="overflow-x-auto">
                <table className="w-full text-center border-collapse text-xs font-mono tabular-nums">
                  <thead>
                    <tr className="bg-slate-50 text-slate-600">
                      <th className="p-2 text-left border border-slate-200">Actual \ Pred</th>
                      {CATEGORIES.map((c) => (
                        <th key={c} className="p-2 border border-slate-200 whitespace-nowrap">
                          {c.split(' ')[0]}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {activeEval.confusionMatrix.map((row, rIdx) => (
                      <tr key={rIdx}>
                        <td className="p-2 text-left font-sans font-medium text-slate-700 border border-slate-200 whitespace-nowrap">
                          {CATEGORIES[rIdx]}
                        </td>
                        {row.map((val, cIdx) => (
                          <td
                            key={cIdx}
                            className={`p-2 border border-slate-200 ${
                              rIdx === cIdx && val > 0
                                ? 'bg-teal-50 font-semibold text-teal-900'
                                : val > 0
                                ? 'bg-amber-50/50 text-slate-800'
                                : 'text-slate-400'
                            }`}
                          >
                            {val}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="space-y-3">
              <h3 className="font-display text-sm font-semibold text-[#0f2744]">
                Class-Wise Performance — {activeEval.displayName}
              </h3>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-slate-50 text-slate-600 border-b border-slate-200">
                      <th className="p-2">Category</th>
                      <th className="p-2 text-right">Precision</th>
                      <th className="p-2 text-right">Recall</th>
                      <th className="p-2 text-right">F1-Score</th>
                      <th className="p-2 text-right">Support</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 font-mono tabular-nums">
                    {activeEval.classMetrics.map((cm) => (
                      <tr key={cm.category}>
                        <td className="p-2 font-sans font-medium text-slate-800">{cm.category}</td>
                        <td className="p-2 text-right">{(cm.precision * 100).toFixed(1)}%</td>
                        <td className="p-2 text-right">{(cm.recall * 100).toFixed(1)}%</td>
                        <td className="p-2 text-right font-semibold">{(cm.f1Score * 100).toFixed(1)}%</td>
                        <td className="p-2 text-right text-slate-500">{cm.support}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}
      </section>

      {/* RAG Architecture & Safety Disclaimer */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 space-y-4">
        <h2 className="font-display text-lg font-semibold text-[#0f2744]">
          RAG Pipeline &amp; Healthcare Safety Guardrails
        </h2>
        <p className="text-sm text-slate-600 leading-relaxed">
          Documents (PDF, TXT, DOCX, HTML, Markdown) are cleaned, split with context-aware sentence/paragraph chunking, embedded via Gemini Embeddings, and stored persistently in SQLite alongside SHA-256 hashes to prevent duplicates. At query time, semantic cosine similarity retrieves top passages wrapped inside untrusted-document XML boundaries so prompt instructions embedded inside uploaded files are ignored. Responses require strict evidence grounding and declare insufficient evidence whenever the knowledge base lacks support.
        </p>
        <p className="text-xs text-slate-500 border-t border-slate-100 pt-4">
          Disclaimer: SleepWell AI provides educational sleep-health information and ML-based predictions. It is not clinically validated, does not diagnose medical disorders, and cannot replace professional healthcare advice.
        </p>
      </section>
    </div>
  );
}
