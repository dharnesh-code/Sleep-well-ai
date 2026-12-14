import crypto from 'crypto';
import { getDb } from '../database/db.ts';
import { PredictionOutput } from '../model/types.ts';
import { ContributingFactorItem, PersonalizedRecommendationItem } from './causes_and_recommendations.ts';
import { SleepAssessmentInput, SleepHealthScoreResult } from './sleep_assessment.ts';

export interface StoredAssessmentRecord {
  id: string;
  createdAt: string;
  input: SleepAssessmentInput;
  prediction: PredictionOutput;
  sleepScore: SleepHealthScoreResult;
  factors: ContributingFactorItem[];
  recommendations: PersonalizedRecommendationItem[];
}

export function saveAssessmentRecord(record: {
  input: SleepAssessmentInput;
  prediction: PredictionOutput;
  sleepScore: SleepHealthScoreResult;
  factors: ContributingFactorItem[];
  recommendations: PersonalizedRecommendationItem[];
}): StoredAssessmentRecord {
  const db = getDb();
  const id = `asmt_${crypto.randomUUID().slice(0, 12)}`;
  const createdAt = new Date().toISOString();

  db.prepare(
    `INSERT INTO assessments (
      id, created_at, input_json, prediction_json, sleep_score_json, factors_json, recommendations_json
    ) VALUES (?, ?, ?, ?, ?, ?, ?)`
  ).run(
    id,
    createdAt,
    JSON.stringify(record.input),
    JSON.stringify(record.prediction),
    JSON.stringify(record.sleepScore),
    JSON.stringify(record.factors),
    JSON.stringify(record.recommendations)
  );

  return {
    id,
    createdAt,
    ...record,
  };
}

function mapAssessmentRow(row: Record<string, unknown>): StoredAssessmentRecord {
  return {
    id: String(row.id),
    createdAt: String(row.created_at),
    input: JSON.parse(String(row.input_json)) as SleepAssessmentInput,
    prediction: JSON.parse(String(row.prediction_json)) as PredictionOutput,
    sleepScore: JSON.parse(String(row.sleep_score_json)) as SleepHealthScoreResult,
    factors: JSON.parse(String(row.factors_json)) as ContributingFactorItem[],
    recommendations: JSON.parse(String(row.recommendations_json)) as PersonalizedRecommendationItem[],
  };
}

export function getAssessmentHistory(limit = 100): StoredAssessmentRecord[] {
  const db = getDb();
  const rows = db
    .prepare('SELECT * FROM assessments ORDER BY created_at DESC LIMIT ?')
    .all(limit) as Record<string, unknown>[];
  return rows.map(mapAssessmentRow);
}

export function getAssessmentById(id: string): StoredAssessmentRecord | null {
  const db = getDb();
  const row = db
    .prepare('SELECT * FROM assessments WHERE id = ?')
    .get(id) as Record<string, unknown> | undefined;
  return row ? mapAssessmentRow(row) : null;
}

export function deleteAssessmentById(id: string): boolean {
  const db = getDb();
  const res = db.prepare('DELETE FROM assessments WHERE id = ?').run(id);
  return Number(res.changes) > 0;
}

export interface AnalyticsSummary {
  totalAssessments: number;
  hasSufficientHistory: boolean;
  averages: {
    sleepDuration: number | null;
    sleepHealthScore: number | null;
    stressLevel: number | null;
    physicalActivityMinutes: number | null;
    dailySteps: number | null;
  };
  timelineSeries: Array<{
    id: string;
    dateLabel: string;
    isoDate: string;
    sleepDuration: number;
    sleepHealthScore: number;
    selfRatedQuality: number;
    stressLevel: number;
    physicalActivityMinutes: number;
    predictedCategory: string;
  }>;
  consistencyBreakdown: Array<{
    consistency: string;
    count: number;
    avgSleepScore: number;
    avgDuration: number;
  }>;
  categoryDistribution: Array<{
    category: string;
    count: number;
  }>;
  topLifestyleFactors: Array<{
    factorName: string;
    count: number;
    highImpactCount: number;
  }>;
  periodComparison: {
    last7DaysCount: number;
    last7DaysAvgScore: number | null;
    last30DaysCount: number;
    last30DaysAvgScore: number | null;
  };
}

export function computeHistoricalAnalytics(): AnalyticsSummary {
  // Retrieve strictly real SQLite records ordered chronologically
  const records = getAssessmentHistory(500).reverse();
  const total = records.length;

  if (total === 0) {
    return {
      totalAssessments: 0,
      hasSufficientHistory: false,
      averages: {
        sleepDuration: null,
        sleepHealthScore: null,
        stressLevel: null,
        physicalActivityMinutes: null,
        dailySteps: null,
      },
      timelineSeries: [],
      consistencyBreakdown: [],
      categoryDistribution: [],
      topLifestyleFactors: [],
      periodComparison: {
        last7DaysCount: 0,
        last7DaysAvgScore: null,
        last30DaysCount: 0,
        last30DaysAvgScore: null,
      },
    };
  }

  let sumDur = 0;
  let sumScore = 0;
  let sumStress = 0;
  let sumAct = 0;
  let sumSteps = 0;

  const consistencyMap = new Map<string, { count: number; scoreSum: number; durSum: number }>();
  const categoryMap = new Map<string, number>();
  const factorMap = new Map<string, { count: number; high: number }>();

  const nowMs = Date.now();
  const day7Ms = 7 * 24 * 3600 * 1000;
  const day30Ms = 30 * 24 * 3600 * 1000;
  let d7Count = 0;
  let d7Score = 0;
  let d30Count = 0;
  let d30Score = 0;

  const timelineSeries = records.map((r, idx) => {
    sumDur += r.input.sleepDuration;
    sumScore += r.sleepScore.overallScore;
    sumStress += r.input.stressLevel;
    sumAct += r.input.physicalActivityMinutes;
    sumSteps += r.input.dailySteps;

    const cKey = r.input.sleepConsistency;
    const cPrev = consistencyMap.get(cKey) ?? { count: 0, scoreSum: 0, durSum: 0 };
    cPrev.count++;
    cPrev.scoreSum += r.sleepScore.overallScore;
    cPrev.durSum += r.input.sleepDuration;
    consistencyMap.set(cKey, cPrev);

    const cat = r.prediction.predictedCategory;
    categoryMap.set(cat, (categoryMap.get(cat) ?? 0) + 1);

    for (const f of r.factors) {
      const fp = factorMap.get(f.factorName) ?? { count: 0, high: 0 };
      fp.count++;
      if (f.potentialImpact === 'High') fp.high++;
      factorMap.set(f.factorName, fp);
    }

    const ts = new Date(r.createdAt).getTime();
    if (nowMs - ts <= day7Ms) {
      d7Count++;
      d7Score += r.sleepScore.overallScore;
    }
    if (nowMs - ts <= day30Ms) {
      d30Count++;
      d30Score += r.sleepScore.overallScore;
    }

    const d = new Date(r.createdAt);
    const dateLabel = `${d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })} #${idx + 1}`;

    return {
      id: r.id,
      dateLabel,
      isoDate: r.createdAt,
      sleepDuration: r.input.sleepDuration,
      sleepHealthScore: r.sleepScore.overallScore,
      selfRatedQuality: r.input.selfRatedSleepQuality,
      stressLevel: r.input.stressLevel,
      physicalActivityMinutes: r.input.physicalActivityMinutes,
      predictedCategory: cat,
    };
  });

  return {
    totalAssessments: total,
    hasSufficientHistory: total >= 2,
    averages: {
      sleepDuration: Number((sumDur / total).toFixed(1)),
      sleepHealthScore: Math.round(sumScore / total),
      stressLevel: Number((sumStress / total).toFixed(1)),
      physicalActivityMinutes: Math.round(sumAct / total),
      dailySteps: Math.round(sumSteps / total),
    },
    timelineSeries,
    consistencyBreakdown: Array.from(consistencyMap.entries()).map(([consistency, v]) => ({
      consistency,
      count: v.count,
      avgSleepScore: Math.round(v.scoreSum / v.count),
      avgDuration: Number((v.durSum / v.count).toFixed(1)),
    })),
    categoryDistribution: Array.from(categoryMap.entries()).map(([category, count]) => ({
      category,
      count,
    })),
    topLifestyleFactors: Array.from(factorMap.entries())
      .map(([factorName, v]) => ({
        factorName,
        count: v.count,
        highImpactCount: v.high,
      }))
      .sort((a, b) => b.count - a.count),
    periodComparison: {
      last7DaysCount: d7Count,
      last7DaysAvgScore: d7Count > 0 ? Math.round(d7Score / d7Count) : null,
      last30DaysCount: d30Count,
      last30DaysAvgScore: d30Count > 0 ? Math.round(d30Score / d30Count) : null,
    },
  };
}
