import { ArrowRight, BarChart3, ClipboardCheck, Database, MessageSquareText, ShieldCheck } from 'lucide-react';
import { HealthStatus, ModelInfoResponse, PageId, StoredAssessmentRecord } from '../types/sleep.ts';

interface HomeDashboardProps {
  health: HealthStatus | null;
  modelInfo: ModelInfoResponse | null;
  latestRecord: StoredAssessmentRecord | null;
  onNavigate: (page: PageId) => void;
}

export function HomeDashboard({
  health,
  modelInfo,
  latestRecord,
  onNavigate,
}: HomeDashboardProps) {
  const bestEval = modelInfo?.evaluations[0] ?? null;

  return (
    <div className="space-y-8">
      {/* Editorial 2-Column Hero Split */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch">
        <div className="lg:col-span-7 p-6 sm:p-10 flex flex-col justify-between gap-6">
          <div className="space-y-4">
            <p className="text-xs font-medium text-teal-700 tracking-wide">
              SleepWell AI · ML Prediction &amp; RAG Healthcare Assistant
            </p>
            <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#0f2744] text-balance leading-tight">
              Understand Your Sleep. Discover Possible Causes. Improve Your Sleep Health.
            </h1>
            <p className="text-base text-slate-600 leading-relaxed max-w-2xl">
              Intelligent Sleep Analysis Powered by Machine Learning and Retrieval-Augmented Generation. Complete an interactive lifestyle assessment, review transparent sleep quality predictions, and explore evidence-grounded guidance.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-4 pt-2">
            <button
              type="button"
              onClick={() => onNavigate('assessment')}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#0f2744] text-white text-sm font-medium hover:bg-[#173861] transition-colors whitespace-nowrap shrink-0"
            >
              <span>Start Sleep Assessment</span>
              <ArrowRight className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => onNavigate('assistant')}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg border border-slate-300 bg-white text-slate-800 text-sm font-medium hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
            >
              <MessageSquareText className="h-4 w-4 text-teal-700" />
              <span>Ask SleepWell Assistant</span>
            </button>
          </div>
        </div>

        <div className="lg:col-span-5 relative min-h-[240px] bg-gradient-to-br from-slate-100 to-teal-50">
          <img
            src="/src/assets/images/sleepwell_sanctuary_hero_1797227137787.jpg"
            alt="Calm, sunlit minimalist bedroom sanctuary representing restorative sleep hygiene"
            referrerPolicy="no-referrer"
            className="w-full h-full lg:h-full object-cover"
          />
        </div>
      </section>

      {/* 4-Column KPI Strip */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">Latest Predicted Category</p>
          <p className="mt-2 font-display text-xl font-semibold text-[#0f2744]">
            {latestRecord ? latestRecord.prediction.predictedCategory : 'No assessment yet'}
          </p>
          <p className="mt-1 text-xs text-slate-500 tabular-nums">
            {latestRecord
              ? `Model confidence ${(latestRecord.prediction.confidence * 100).toFixed(1)}% · ${latestRecord.input.sleepDuration} h`
              : 'Complete assessment to generate prediction'}
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">Sleep Health Score</p>
          <p className="mt-2 font-mono text-2xl font-semibold text-teal-700 tabular-nums">
            {latestRecord ? `${latestRecord.sleepScore.overallScore} / 100` : '— / 100'}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {latestRecord
              ? `${latestRecord.sleepScore.band} · Educational composite index`
              : 'Transparent 5-component index'}
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">Active ML Model (Held-Out)</p>
          <p className="mt-2 font-display text-lg font-semibold text-slate-900 truncate">
            {bestEval ? bestEval.displayName : 'Loading...'}
          </p>
          <p className="mt-1 text-xs text-slate-500 tabular-nums">
            {bestEval
              ? `Accuracy ${(bestEval.accuracy * 100).toFixed(1)}% · Macro F1 ${(bestEval.macroF1 * 100).toFixed(1)}%`
              : 'Evaluated on held-out test split'}
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">Knowledge Base &amp; Records</p>
          <p className="mt-2 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
            {health ? `${health.knowledgeBaseDocuments} docs · ${health.storedAssessmentsCount} logs` : '—'}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Persistent SQLite &amp; vector store
          </p>
        </div>
      </section>

      {/* Distinction Between Platform Capabilities */}
      <section className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <button
          type="button"
          onClick={() => onNavigate('assessment')}
          className="text-left bg-white border border-slate-200 rounded-xl p-5 hover:border-teal-600 transition-colors"
        >
          <ClipboardCheck className="h-5 w-5 text-[#0f2744] mb-3" />
          <h2 className="font-display text-base font-semibold text-slate-900">
            1. Sleep Quality Prediction
          </h2>
          <p className="mt-1.5 text-sm text-slate-600 leading-relaxed">
            Trained ML models classify sleep quality into 6 transparent categories using supported lifestyle &amp; health features.
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate(latestRecord ? 'causes' : 'assessment')}
          className="text-left bg-white border border-slate-200 rounded-xl p-5 hover:border-teal-600 transition-colors"
        >
          <ShieldCheck className="h-5 w-5 text-teal-700 mb-3" />
          <h2 className="font-display text-base font-semibold text-slate-900">
            2. Sleep Health Assessment
          </h2>
          <p className="mt-1.5 text-sm text-slate-600 leading-relaxed">
            Evaluates duration, schedule consistency, awakenings, and bedroom environment to flag possible contributing factors.
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('assistant')}
          className="text-left bg-white border border-slate-200 rounded-xl p-5 hover:border-teal-600 transition-colors"
        >
          <Database className="h-5 w-5 text-[#0f2744] mb-3" />
          <h2 className="font-display text-base font-semibold text-slate-900">
            3. RAG Information Retrieval
          </h2>
          <p className="mt-1.5 text-sm text-slate-600 leading-relaxed">
            Semantic vector search retrieves trusted public-health passages before generating cited, plain-English explanations.
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate(latestRecord ? 'recommendations' : 'analytics')}
          className="text-left bg-white border border-slate-200 rounded-xl p-5 hover:border-teal-600 transition-colors"
        >
          <BarChart3 className="h-5 w-5 text-teal-700 mb-3" />
          <h2 className="font-display text-base font-semibold text-slate-900">
            4. Personalized Guidance &amp; Trends
          </h2>
          <p className="mt-1.5 text-sm text-slate-600 leading-relaxed">
            Builds non-prescriptive lifestyle action plans and tracks real historical assessment trends in SQLite.
          </p>
        </button>
      </section>
    </div>
  );
}
