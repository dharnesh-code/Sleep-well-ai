import { AlertTriangle, BookOpen, CheckCircle2 } from 'lucide-react';
import { PageId, StoredAssessmentRecord } from '../types/sleep.ts';

interface PossibleCausesPageProps {
  record: StoredAssessmentRecord | null;
  onNavigate: (page: PageId) => void;
}

function impactColors(impact: 'Low' | 'Moderate' | 'High') {
  if (impact === 'High') return 'text-red-800 bg-red-50 border-red-200';
  if (impact === 'Moderate') return 'text-amber-800 bg-amber-50 border-amber-200';
  return 'text-teal-800 bg-teal-50 border-teal-200';
}

export function PossibleCausesPage({ record, onNavigate }: PossibleCausesPageProps) {
  if (!record) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-4">
        <h1 className="font-display text-2xl font-bold text-[#0f2744]">
          Possible Factors Affecting Your Sleep
        </h1>
        <p className="text-sm text-slate-600 max-w-lg mx-auto">
          Run a Sleep Assessment first so SleepWell AI can evaluate your recorded habits and ground potential contributing factors in retrieved healthcare knowledge.
        </p>
        <button
          type="button"
          onClick={() => onNavigate('assessment')}
          className="px-5 py-2.5 rounded-lg bg-[#0f2744] text-white text-sm font-medium hover:bg-[#173861]"
        >
          Go to Sleep Assessment
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#0f2744]">
            Possible Factors Affecting Your Sleep
          </h1>
          <p className="mt-1.5 text-sm text-slate-600 max-w-3xl leading-relaxed">
            These observations highlight lifestyle, schedule, and environmental factors from your assessment that may contribute to your sleep pattern. They are educational possibilities supported by retrieved public-health literature—not a confirmed medical cause or clinical diagnosis.
          </p>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('recommendations')}
          className="px-4 py-2 rounded-lg bg-[#0f2744] text-white text-sm font-medium hover:bg-[#173861] whitespace-nowrap shrink-0"
        >
          View Improvement Plan
        </button>
      </div>

      {record.factors.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-8 flex items-start gap-3">
          <CheckCircle2 className="h-5 w-5 text-emerald-600 shrink-0 mt-0.5" />
          <div>
            <h2 className="font-display text-base font-semibold text-slate-900">
              No Major Contributing Risk Factors Flagged
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Your reported duration, schedule consistency, stress, stimulants, and sleep environment align closely with general healthy sleep guidelines.
            </p>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          {record.factors.map((factor) => (
            <article
              key={factor.id}
              className="bg-white border border-slate-200 rounded-xl p-6 space-y-4"
            >
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 border-b border-slate-100 pb-4">
                <div>
                  <h2 className="font-display text-lg font-semibold text-[#0f2744]">
                    {factor.factorName}
                  </h2>
                  <p className="mt-1 text-xs text-slate-500 font-mono tabular-nums">
                    Recorded value: {factor.recordedValue}
                  </p>
                </div>
                <span
                  className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-md border text-xs font-semibold whitespace-nowrap shrink-0 ${impactColors(
                    factor.potentialImpact
                  )}`}
                >
                  <AlertTriangle className="h-3.5 w-3.5" />
                  <span>Potential Impact: {factor.potentialImpact}</span>
                </span>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="space-y-3">
                  <div>
                    <h3 className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                      Why It May Affect Sleep
                    </h3>
                    <p className="mt-1 text-sm text-slate-700 leading-relaxed">
                      {factor.whyItMayAffectSleep}
                    </p>
                  </div>
                  <div>
                    <h3 className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                      Suggested Lifestyle Measure
                    </h3>
                    <p className="mt-1 text-sm text-teal-900 font-medium leading-relaxed">
                      {factor.suggestedMeasure}
                    </p>
                  </div>
                </div>

                <div className="bg-slate-50 border border-slate-200 rounded-lg p-4 space-y-2">
                  <div className="flex items-center gap-2 text-xs font-semibold text-[#0f2744]">
                    <BookOpen className="h-3.5 w-3.5 text-teal-700" />
                    <span>Retrieved Healthcare Context</span>
                  </div>
                  <p className="text-xs text-slate-700 leading-relaxed">
                    {factor.retrievedHealthInfo}
                  </p>
                  <p className="text-[11px] text-slate-500 pt-1 border-t border-slate-200">
                    Source: {factor.sourceCitation}
                  </p>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
