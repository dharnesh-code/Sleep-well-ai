import { BookOpen, ShieldAlert } from 'lucide-react';
import { PageId, StoredAssessmentRecord } from '../types/sleep.ts';

interface RecommendationsPageProps {
  record: StoredAssessmentRecord | null;
  onNavigate: (page: PageId) => void;
}

export function RecommendationsPage({ record, onNavigate }: RecommendationsPageProps) {
  if (!record) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-4">
        <h1 className="font-display text-2xl font-bold text-[#0f2744]">
          Personalized Sleep Improvement Plan
        </h1>
        <p className="text-sm text-slate-600 max-w-lg mx-auto">
          Complete a Sleep Assessment to generate a tailored, evidence-grounded improvement plan built from your recorded habits and retrieved healthcare documents.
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

  return (
    <div className="space-y-6">
      <div className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#0f2744]">
            Personalized Sleep Improvement Plan
          </h1>
          <p className="mt-1.5 text-sm text-slate-600 max-w-3xl leading-relaxed">
            Evidence-grounded behavioral and lifestyle recommendations tailored to your assessment ({record.prediction.predictedCategory} · Score {record.sleepScore.overallScore}/100). SleepWell AI never prescribes medications, supplements, or clinical treatment plans.
          </p>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('assistant')}
          className="px-4 py-2 rounded-lg bg-[#0f2744] text-white text-sm font-medium hover:bg-[#173861] whitespace-nowrap shrink-0"
        >
          Ask Follow-up Questions
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {record.recommendations.map((rec, idx) => (
          <article
            key={rec.id}
            className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between gap-5"
          >
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
                <span className="font-mono tabular-nums">0{idx + 1}</span>
                <span className="font-medium text-teal-800">Priority: {rec.priority}</span>
              </div>
              <h2 className="font-display text-lg font-semibold text-[#0f2744]">{rec.title}</h2>
              <div>
                <h3 className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                  Why It Matters
                </h3>
                <p className="mt-1 text-sm text-slate-700 leading-relaxed">{rec.whyItMatters}</p>
              </div>
              <div>
                <h3 className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                  Suggested Measure
                </h3>
                <p className="mt-1 text-sm text-slate-900 font-medium leading-relaxed">
                  {rec.suggestedMeasure}
                </p>
              </div>
              <div>
                <h3 className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                  Expected Benefit (Cautious)
                </h3>
                <p className="mt-1 text-sm text-slate-600 leading-relaxed">{rec.expectedBenefit}</p>
              </div>
            </div>

            <div className="bg-slate-50 border border-slate-200 rounded-lg p-3.5 space-y-1.5">
              <div className="flex items-center gap-2 text-xs font-semibold text-[#0f2744]">
                <BookOpen className="h-3.5 w-3.5 text-teal-700" />
                <span>Supporting Healthcare Source</span>
              </div>
              {rec.retrievedExcerpt && (
                <p className="text-xs text-slate-600 leading-relaxed">{rec.retrievedExcerpt}</p>
              )}
              <p className="text-[11px] text-slate-500">{rec.supportingSource}</p>
            </div>
          </article>
        ))}
      </div>

      <div className="bg-slate-100 border border-slate-200 rounded-xl p-5 flex items-start gap-3">
        <ShieldAlert className="h-5 w-5 text-[#0f2744] shrink-0 mt-0.5" />
        <p className="text-xs text-slate-700 leading-relaxed">
          If you experience persistent insomnia (3+ nights/week), loud snoring with breathing pauses, or severe daytime drowsiness, please speak with a qualified healthcare professional or sleep specialist for proper clinical evaluation.
        </p>
      </div>
    </div>
  );
}
