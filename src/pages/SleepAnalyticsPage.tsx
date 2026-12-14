import { useEffect, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Scatter,
  ScatterChart,
  Tooltip,
  XAxis,
  YAxis,
  ZAxis,
} from 'recharts';
import { api } from '../services/api.ts';
import { AnalyticsSummary, PageId } from '../types/sleep.ts';

interface SleepAnalyticsPageProps {
  onNavigate: (page: PageId) => void;
}

export function SleepAnalyticsPage({ onNavigate }: SleepAnalyticsPageProps) {
  const [data, setData] = useState<AnalyticsSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setLoading(true);
    api
      .getAnalytics()
      .then((res) => setData(res))
      .catch((err) => setError(err instanceof Error ? err.message : 'Failed to load analytics.'))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-8 space-y-4 animate-pulse">
        <div className="h-6 w-64 bg-slate-200 rounded" />
        <div className="h-64 w-full bg-slate-100 rounded" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="bg-red-50 border border-red-200 rounded-xl p-6 text-sm text-red-800">
        {error}
      </div>
    );
  }

  if (!data || data.totalAssessments === 0) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-4">
        <h1 className="font-display text-2xl font-bold text-[#0f2744]">
          Sleep Analytics &amp; Historical Trends
        </h1>
        <p className="text-sm text-slate-600 max-w-lg mx-auto">
          No saved sleep assessments exist in SQLite yet. SleepWell AI never fabricates historical charts—complete at least one assessment (two or more for trend lines) to visualize real patterns.
        </p>
        <button
          type="button"
          onClick={() => onNavigate('assessment')}
          className="px-5 py-2.5 rounded-lg bg-[#0f2744] text-white text-sm font-medium hover:bg-[#173861]"
        >
          Log First Sleep Assessment
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <div className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#0f2744]">
            Sleep Analytics &amp; Lifestyle Trends
          </h1>
          <p className="mt-1 text-sm text-slate-600 tabular-nums">
            Computed exclusively from {data.totalAssessments} actual assessment{' '}
            {data.totalAssessments === 1 ? 'record' : 'records'} persisted in SQLite.
          </p>
        </div>
        {!data.hasSufficientHistory && (
          <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
            Only 1 assessment logged. Complete 1+ more assessment for multi-point trend comparisons.
          </p>
        )}
      </div>

      {/* Averages & Period Comparison */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs text-slate-500">Avg Sleep Duration</p>
          <p className="mt-1 font-mono text-2xl font-semibold text-[#0f2744] tabular-nums">
            {data.averages.sleepDuration} h
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs text-slate-500">Avg Health Score</p>
          <p className="mt-1 font-mono text-2xl font-semibold text-teal-700 tabular-nums">
            {data.averages.sleepHealthScore} / 100
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs text-slate-500">Avg Stress Level</p>
          <p className="mt-1 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
            {data.averages.stressLevel} / 10
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs text-slate-500">7-Day Score Avg</p>
          <p className="mt-1 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
            {data.periodComparison.last7DaysAvgScore ?? '—'}
          </p>
          <p className="text-[11px] text-slate-500 tabular-nums">
            {data.periodComparison.last7DaysCount} records (last 7d)
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs text-slate-500">30-Day Score Avg</p>
          <p className="mt-1 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
            {data.periodComparison.last30DaysAvgScore ?? '—'}
          </p>
          <p className="text-[11px] text-slate-500 tabular-nums">
            {data.periodComparison.last30DaysCount} records (last 30d)
          </p>
        </div>
      </div>

      {/* Charts Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* 1. Sleep Duration Analysis */}
        <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-3">
          <h2 className="font-display text-base font-semibold text-[#0f2744]">
            Sleep Duration Across Assessments (Hours)
          </h2>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={data.timelineSeries}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="dateLabel" tick={{ fontSize: 11 }} />
                <YAxis domain={[3, 11]} unit="h" tick={{ fontSize: 11 }} />
                <Tooltip />
                <Area
                  type="monotone"
                  dataKey="sleepDuration"
                  name="Sleep Duration (h)"
                  stroke="#0f2744"
                  fill="#0f2744"
                  fillOpacity={0.14}
                  strokeWidth={2}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </section>

        {/* 2. Sleep Quality & Score Trend */}
        <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-3">
          <h2 className="font-display text-base font-semibold text-[#0f2744]">
            Sleep Health Score &amp; Perceived Quality Trend
          </h2>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={data.timelineSeries}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="dateLabel" tick={{ fontSize: 11 }} />
                <YAxis yAxisId="left" domain={[0, 100]} tick={{ fontSize: 11 }} />
                <YAxis yAxisId="right" orientation="right" domain={[1, 10]} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Legend />
                <Line
                  yAxisId="left"
                  type="monotone"
                  dataKey="sleepHealthScore"
                  name="Health Score (0-100)"
                  stroke="#0d9488"
                  strokeWidth={2}
                  dot={{ r: 4 }}
                />
                <Line
                  yAxisId="right"
                  type="monotone"
                  dataKey="selfRatedQuality"
                  name="Perceived Quality (1-10)"
                  stroke="#0f2744"
                  strokeWidth={2}
                  dot={{ r: 4 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </section>

        {/* 3. Stress vs Sleep Quality */}
        <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-3">
          <h2 className="font-display text-base font-semibold text-[#0f2744]">
            Stress Level vs. Perceived Sleep Quality
          </h2>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <ScatterChart>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis
                  type="number"
                  dataKey="stressLevel"
                  name="Stress"
                  domain={[1, 10]}
                  tick={{ fontSize: 11 }}
                  label={{ value: 'Stress (1-10)', position: 'insideBottom', offset: -4, fontSize: 11 }}
                />
                <YAxis
                  type="number"
                  dataKey="selfRatedQuality"
                  name="Quality"
                  domain={[1, 10]}
                  tick={{ fontSize: 11 }}
                />
                <ZAxis range={[70, 120]} />
                <Tooltip cursor={{ strokeDasharray: '3 3' }} />
                <Scatter name="Assessments" data={data.timelineSeries} fill="#dc2626" />
              </ScatterChart>
            </ResponsiveContainer>
          </div>
        </section>

        {/* 4. Physical Activity vs Sleep Quality */}
        <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-3">
          <h2 className="font-display text-base font-semibold text-[#0f2744]">
            Physical Activity (min) vs. Sleep Health Score
          </h2>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <ScatterChart>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis
                  type="number"
                  dataKey="physicalActivityMinutes"
                  name="Activity (min)"
                  domain={[0, 150]}
                  tick={{ fontSize: 11 }}
                />
                <YAxis
                  type="number"
                  dataKey="sleepHealthScore"
                  name="Score"
                  domain={[0, 100]}
                  tick={{ fontSize: 11 }}
                />
                <ZAxis range={[70, 120]} />
                <Tooltip cursor={{ strokeDasharray: '3 3' }} />
                <Scatter name="Assessments" data={data.timelineSeries} fill="#0d9488" />
              </ScatterChart>
            </ResponsiveContainer>
          </div>
        </section>

        {/* 5. Sleep Consistency Analysis */}
        <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-3">
          <h2 className="font-display text-base font-semibold text-[#0f2744]">
            Sleep Consistency vs. Average Health Score
          </h2>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.consistencyBreakdown}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="consistency" tick={{ fontSize: 11 }} />
                <YAxis domain={[0, 100]} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar dataKey="avgSleepScore" name="Avg Health Score" fill="#0f2744" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        {/* 6. Recurring Lifestyle Factors */}
        <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-3">
          <h2 className="font-display text-base font-semibold text-[#0f2744]">
            Lifestyle Factor Frequency Across Assessments
          </h2>
          {data.topLifestyleFactors.length === 0 ? (
            <p className="text-sm text-slate-500 py-12 text-center">
              No recurring lifestyle risk factors detected in recorded assessments.
            </p>
          ) : (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={data.topLifestyleFactors.slice(0, 6)}
                  layout="vertical"
                  margin={{ left: 20, right: 16 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" horizontal={false} />
                  <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11 }} />
                  <YAxis type="category" dataKey="factorName" width={160} tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Bar dataKey="count" name="Occurrences" fill="#0d9488" radius={[0, 6, 6, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
