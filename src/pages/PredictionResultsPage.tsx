import { AlertTriangle, ArrowRight, CheckCircle2, Info } from 'lucide-react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { CircularGauge } from '../components/CircularGauge.tsx';
import { PageId, StoredAssessmentRecord } from '../types/sleep.ts';

interface PredictionResultsPageProps {
  record: StoredAssessmentRecord | null;
  onNavigate: (page: PageId) => void;
}

function getCategoryStyle(cat: string): { text: string; bg: string; border: string } {
  switch (cat) {
    case 'Excellent':
    case 'Good':
      return { text: 'text-emerald-800', bg: 'bg-emerald-50', border: 'border-emerald-200' };
    case 'Average':
      return { text: 'text-amber-800', bg: 'bg-amber-50', border: 'border-amber-200' };
    default:
      return { text: 'text-red-800', bg: 'bg-red-50', border: 'border-red-200' };
  }
}

export function PredictionResultsPage({ record, onNavigate }: PredictionResultsPageProps) {
  if (!record) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-4">
        <h1 className="font-display text-2xl font-bold text-[#0f2744]">No Prediction Results Yet</h1>
        <p className="text-sm text-slate-600 max-w-lg mx-auto">
          Complete the Sleep Assessment form to run our trained Machine Learning classifier, compute your transparent 0–100 Sleep Health Score, and retrieve evidence-grounded recommendations.
        </p>
        <button
          type="button"
          onClick={() => onNavigate('assessment')}
          className="px-5 py-2.5 rounded-lg bg-[#0f2744] text-white text-sm font-medium hover:bg-[#173861]"
        >
          Start Sleep Assessment
        </button>
      </div>
    );
  }

  const { prediction, sleepScore, input } = record;
  const catStyle = getCategoryStyle(prediction.predictedCategory);

  const probData = prediction.classProbabilities.map((p) => ({
    category: p.category,
    percent: Number((p.probability * 100).toFixed(1)),
  }));

  return (
    <div className="space-y-8">
      {/* Header Summary */}
      <div className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="space-y-2">
          <p className="text-xs text-slate-500 font-mono tabular-nums">
            Assessment {record.id} · {new Date(record.createdAt).toLocaleString()} · Model:{' '}
            {prediction.algorithmUsed.replace('_', ' ')}
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#0f2744]">
            Sleep Quality Prediction &amp; Health Summary
          </h1>
          <p className="text-sm text-slate-600 max-w-2xl">
            Below are two distinct metrics: your Machine Learning predicted sleep category and your transparent 0–100 educational Sleep Health Score.
          </p>
        </div>

        <div className="flex flex-wrap gap-3 shrink-0">
          <button
            type="button"
            onClick={() => onNavigate('causes')}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-slate-300 text-sm font-medium text-slate-800 hover:bg-slate-50 whitespace-nowrap"
          >
            <span>Possible Causes ({record.factors.length})</span>
            <ArrowRight className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => onNavigate('recommendations')}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#0f2744] text-white text-sm font-medium hover:bg-[#173861] whitespace-nowrap"
          >
            <span>Improvement Plan</span>
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Uncertainty / Calibration Notice */}
      {prediction.isUncertain && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-5 flex items-start gap-3">
          <AlertTriangle className="h-5 w-5 text-amber-700 shrink-0 mt-0.5" />
          <div className="space-y-1 text-sm text-amber-900">
            <p className="font-semibold">Model Uncertainty Notice</p>
            <p>{prediction.uncertaintyReason}</p>
            {prediction.outOfDistributionWarnings.length > 0 && (
              <ul className="list-disc pl-5 text-xs space-y-0.5 pt-1">
                {prediction.outOfDistributionWarnings.map((w, i) => (
                  <li key={i}>{w}</li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}

      {/* Main Dual Gauges + Category Card */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className={`border rounded-xl p-6 flex flex-col justify-between ${catStyle.bg} ${catStyle.border}`}>
          <div>
            <p className="text-xs font-medium text-slate-600">ML Predicted Sleep Category</p>
            <p className={`mt-2 font-display text-3xl font-bold ${catStyle.text}`}>
              {prediction.predictedCategory}
            </p>
            <p className="mt-3 text-sm text-slate-700 leading-relaxed">
              Duration recorded: <span className="font-mono font-semibold tabular-nums">{input.sleepDuration} h</span>{' '}
              ({input.sleepDuration < 7 ? 'below 7h adult guideline' : 'within recommended 7–9h range'}).
            </p>
          </div>
          <div className="mt-6 pt-4 border-t border-slate-200/70 text-xs text-slate-600 space-y-1">
            <p>
              Imputed missing fields:{' '}
              <span className="font-mono">
                {prediction.imputedFields.length > 0 ? prediction.imputedFields.join(', ') : 'None'}
              </span>
            </p>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col items-center justify-between text-center">
          <CircularGauge
            value={prediction.confidence * 100}
            label="Model Confidence"
            sublabel="%"
            accentColor={prediction.isUncertain ? '#d97706' : '#0f2744'}
          />
          <p className="mt-4 text-xs text-slate-500 leading-relaxed">
            Confidence reflects predicted class probability margin (Δ{' '}
            <span className="font-mono tabular-nums">{(prediction.probabilityMargin * 100).toFixed(1)}%</span>), NOT overall model accuracy or clinical health certainty.
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col items-center justify-between text-center">
          <CircularGauge
            value={sleepScore.overallScore}
            label={`Sleep Health Score (${sleepScore.band})`}
            sublabel="/ 100"
            accentColor="#0d9488"
          />
          <p className="mt-4 text-xs text-slate-500 leading-relaxed">
            {sleepScore.disclaimer}
          </p>
        </div>
      </div>

      {/* Component Score Breakdown + Class Probability Distribution */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
          <div>
            <h2 className="font-display text-lg font-semibold text-[#0f2744]">
              Sleep Health Score Breakdown
            </h2>
            <p className="text-xs text-slate-500 mt-1">{sleepScore.scoringFormulaExplanation}</p>
          </div>
          <div className="space-y-4">
            {sleepScore.components.map((comp) => {
              const pct = (comp.score / comp.maxScore) * 100;
              return (
                <div key={comp.id} className="space-y-1.5">
                  <div className="flex items-center justify-between text-sm">
                    <span className="font-medium text-slate-800">{comp.label}</span>
                    <span className="font-mono font-semibold text-slate-900 tabular-nums">
                      {comp.score} / {comp.maxScore}
                    </span>
                  </div>
                  <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-teal-600 transition-all duration-500"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  <p className="text-xs text-slate-500">{comp.summary}</p>
                </div>
              );
            })}
          </div>
        </section>

        <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <div>
            <h2 className="font-display text-lg font-semibold text-[#0f2744]">
              ML Class Probability Distribution
            </h2>
            <p className="text-xs text-slate-500 mt-1">
              Probability estimates across all 6 trained categories from the selected classifier.
            </p>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={probData} layout="vertical" margin={{ top: 5, right: 24, left: 20, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" horizontal={false} />
                <XAxis type="number" domain={[0, 100]} unit="%" tick={{ fontSize: 12 }} />
                <YAxis type="category" dataKey="category" width={128} tick={{ fontSize: 12 }} />
                <Tooltip formatter={(val) => [`${val ?? 0}%`, 'Probability']} />
                <Bar dataKey="percent" fill="#0f2744" radius={[0, 6, 6, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>
      </div>

      {/* Positive Indicators & Areas for Improvement */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-3">
          <h2 className="font-display text-base font-semibold text-emerald-900 flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 text-emerald-600" />
            <span>Positive Indicators</span>
          </h2>
          {sleepScore.positiveIndicators.length > 0 ? (
            <ul className="space-y-2 text-sm text-slate-700">
              {sleepScore.positiveIndicators.map((item, i) => (
                <li key={i} className="leading-relaxed">
                  {item}
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-slate-500">
              Several key sleep indicators currently show room for improvement.
            </p>
          )}
        </section>

        <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-3">
          <h2 className="font-display text-base font-semibold text-[#0f2744] flex items-center gap-2">
            <Info className="h-4 w-4 text-teal-700" />
            <span>Areas for Improvement</span>
          </h2>
          {sleepScore.areasForImprovement.length > 0 ? (
            <ul className="space-y-2 text-sm text-slate-700">
              {sleepScore.areasForImprovement.map((item, i) => (
                <li key={i} className="leading-relaxed">
                  {item}
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-slate-500">
              No major lifestyle or environmental sleep barriers flagged in this assessment.
            </p>
          )}
        </section>
      </div>
    </div>
  );
}
