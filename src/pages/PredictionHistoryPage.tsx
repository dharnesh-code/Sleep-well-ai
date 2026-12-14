import { ArrowUpRight, Search, Trash2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { api } from '../services/api.ts';
import { PageId, StoredAssessmentRecord } from '../types/sleep.ts';

interface PredictionHistoryPageProps {
  onSelectRecord: (record: StoredAssessmentRecord, targetPage: PageId) => void;
  onNavigate: (page: PageId) => void;
}

export function PredictionHistoryPage({ onSelectRecord, onNavigate }: PredictionHistoryPageProps) {
  const [records, setRecords] = useState<StoredAssessmentRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('ALL');

  const load = () => {
    setLoading(true);
    api
      .getHistory()
      .then((res) => setRecords(res.records))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, []);

  const handleDelete = async (id: string) => {
    await api.deleteHistoryRecord(id);
    setRecords((prev) => prev.filter((r) => r.id !== id));
  };

  const filtered = records.filter((r) => {
    if (categoryFilter !== 'ALL' && r.prediction.predictedCategory !== categoryFilter) {
      return false;
    }
    if (search.trim()) {
      const q = search.toLowerCase();
      return (
        r.id.toLowerCase().includes(q) ||
        r.prediction.predictedCategory.toLowerCase().includes(q) ||
        r.input.sleepConsistency.toLowerCase().includes(q)
      );
    }
    return true;
  });

  return (
    <div className="space-y-6">
      <div className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#0f2744]">
            Prediction &amp; Assessment History
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Real persisted assessments from SQLite. Click any record to inspect its prediction, contributing factors, and improvement plan.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="relative">
            <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search records..."
              className="pl-9 pr-3 py-2 rounded-lg border border-slate-300 text-sm focus:border-teal-600 focus:outline-none"
            />
          </div>
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white focus:border-teal-600 focus:outline-none"
          >
            <option value="ALL">All Categories</option>
            <option value="Excellent">Excellent</option>
            <option value="Good">Good</option>
            <option value="Average">Average</option>
            <option value="Poor">Poor</option>
            <option value="Very Poor">Very Poor</option>
            <option value="Insufficient Sleep">Insufficient Sleep</option>
          </select>
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        {loading ? (
          <div className="p-8 text-sm text-slate-500">Loading history...</div>
        ) : filtered.length === 0 ? (
          <div className="p-10 text-center space-y-3">
            <p className="text-sm text-slate-600">
              {records.length === 0
                ? 'No assessments recorded yet.'
                : 'No records match your current search or category filter.'}
            </p>
            {records.length === 0 && (
              <button
                type="button"
                onClick={() => onNavigate('assessment')}
                className="px-4 py-2 rounded-lg bg-[#0f2744] text-white text-sm font-medium hover:bg-[#173861]"
              >
                Create First Assessment
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                  <th className="py-3 px-4">Date</th>
                  <th className="py-3 px-4">Predicted Category</th>
                  <th className="py-3 px-4 text-right">Confidence</th>
                  <th className="py-3 px-4 text-right">Health Score</th>
                  <th className="py-3 px-4 text-right">Duration</th>
                  <th className="py-3 px-4 text-right">Stress</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((rec) => (
                  <tr key={rec.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4 font-mono text-xs text-slate-600 tabular-nums whitespace-nowrap">
                      {new Date(rec.createdAt).toLocaleString()}
                    </td>
                    <td className="py-3 px-4 font-medium text-[#0f2744]">
                      {rec.prediction.predictedCategory}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700">
                      {(rec.prediction.confidence * 100).toFixed(1)}%
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold text-teal-700">
                      {rec.sleepScore.overallScore} / 100
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700">
                      {rec.input.sleepDuration} h
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700">
                      {rec.input.stressLevel} / 10
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => onSelectRecord(rec, 'results')}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-slate-300 text-xs font-medium text-slate-700 hover:bg-slate-100"
                        >
                          <span>Inspect</span>
                          <ArrowUpRight className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDelete(rec.id)}
                          aria-label={`Delete assessment ${rec.id}`}
                          className="inline-flex items-center gap-1 px-2 py-1 rounded border border-red-200 text-xs text-red-700 hover:bg-red-50"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
