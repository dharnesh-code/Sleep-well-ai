import {
  ModelInputFeatures,
  PreprocessingStats,
  RawDatasetRow,
  SLEEP_CATEGORIES,
  SleepCategory,
} from '../model/types.ts';

export const LABEL_MAPPING_DOCS: Array<{
  category: SleepCategory;
  rule: string;
  rationale: string;
}> = [
  {
    category: 'Insufficient Sleep',
    rule: 'Sleep Duration < 5.5 hours (takes precedence over subjective score)',
    rationale:
      'Aligns with CDC/AASM guidance distinguishing severe short sleep duration from qualitative sleep disturbance.',
  },
  {
    category: 'Very Poor',
    rule: 'Sleep Duration >= 5.5 h AND Dataset Quality Score <= 2',
    rationale: 'Captures severe sleep dissatisfaction despite adequate time in bed.',
  },
  {
    category: 'Poor',
    rule: 'Sleep Duration >= 5.5 h AND Dataset Quality Score 3–4',
    rationale: 'Represents frequent disruption or low restorative sleep quality.',
  },
  {
    category: 'Average',
    rule: 'Sleep Duration >= 5.5 h AND Dataset Quality Score 5–6',
    rationale: 'Moderate sleep quality with identifiable lifestyle improvement opportunities.',
  },
  {
    category: 'Good',
    rule: 'Sleep Duration >= 6.5 h AND Dataset Quality Score 7–8 (or 5.5–6.4 h with score >= 7)',
    rationale: 'Restorative sleep within recommended adult health ranges.',
  },
  {
    category: 'Excellent',
    rule: 'Sleep Duration >= 7.0 h AND Dataset Quality Score >= 9',
    rationale: 'Optimal duration paired with high perceived sleep quality.',
  },
];

export function mapDatasetRowToCategory(row: RawDatasetRow): SleepCategory {
  const dur = row.sleepDuration ?? 7.0;
  const q = row.qualityOfSleep;
  if (dur < 5.5) return 'Insufficient Sleep';
  if (q <= 2) return 'Very Poor';
  if (q <= 4) return 'Poor';
  if (q <= 6) return 'Average';
  if (q >= 9 && dur >= 7.0) return 'Excellent';
  return 'Good';
}

export function parseDatasetCsv(csvContent: string): RawDatasetRow[] {
  const lines = csvContent
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);
  if (lines.length < 2) {
    throw new Error('Dataset CSV must contain a header and at least one data row.');
  }
  const parseNum = (val: string): number | null => {
    const t = val.trim();
    if (!t || t.toLowerCase() === 'na' || t.toLowerCase() === 'null') return null;
    const n = Number(t);
    return Number.isFinite(n) ? n : null;
  };
  const parseStr = (val: string): string | null => {
    const t = val.trim();
    if (!t || t.toLowerCase() === 'na' || t.toLowerCase() === 'null') return null;
    return t;
  };

  const rows: RawDatasetRow[] = [];
  for (let i = 1; i < lines.length; i++) {
    const cols = lines[i].split(',');
    if (cols.length < 13) continue;
    const qualityOfSleep = parseNum(cols[5]);
    if (qualityOfSleep === null) continue;
    rows.push({
      personId: Number(cols[0]) || i,
      gender: parseStr(cols[1]),
      age: parseNum(cols[2]),
      occupation: parseStr(cols[3]),
      sleepDuration: parseNum(cols[4]),
      qualityOfSleep,
      physicalActivityLevel: parseNum(cols[6]),
      stressLevel: parseNum(cols[7]),
      bmiCategory: parseStr(cols[8]),
      bloodPressure: parseStr(cols[9]),
      heartRate: parseNum(cols[10]),
      dailySteps: parseNum(cols[11]),
      sleepDisorder: parseStr(cols[12]),
    });
  }
  return rows;
}

function median(values: number[]): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0 ? (sorted[mid - 1] + sorted[mid]) / 2 : sorted[mid];
}

function quantile(sorted: number[], q: number): number {
  if (sorted.length === 0) return 0;
  const pos = (sorted.length - 1) * q;
  const base = Math.floor(pos);
  const rest = pos - base;
  if (sorted[base + 1] !== undefined) {
    return sorted[base] + rest * (sorted[base + 1] - sorted[base]);
  }
  return sorted[base];
}

function mode(values: string[]): string {
  const counts = new Map<string, number>();
  for (const v of values) {
    counts.set(v, (counts.get(v) ?? 0) + 1);
  }
  let best = 'None';
  let bestCount = -1;
  for (const [k, c] of counts.entries()) {
    if (c > bestCount) {
      best = k;
      bestCount = c;
    }
  }
  return best;
}

export function normalizeBmiCategory(raw: string): string {
  const s = raw.trim().toLowerCase();
  if (s === 'normal' || s === 'normal weight' || s === 'underweight') return 'Normal Weight';
  if (s === 'overweight') return 'Overweight';
  if (s === 'obese') return 'Obese';
  return 'Normal Weight';
}

export function normalizeDisorder(raw: string): string {
  const s = raw.trim().toLowerCase();
  if (s.includes('apnea')) return 'Sleep Apnea';
  if (s.includes('insomnia')) return 'Insomnia';
  return 'None';
}

export const FEATURE_NAMES = [
  'age',
  'sleepDuration',
  'physicalActivityLevel',
  'stressLevel',
  'heartRate',
  'dailySteps',
  'genderMale',
  'bmiOrdinal',
  'disorderInsomnia',
  'disorderSleepApnea',
  'sleepStressRatio',
  'stepsPerActivityMin',
];

export function fitPreprocessingPipeline(trainRows: RawDatasetRow[]): {
  stats: PreprocessingStats;
  XTrain: number[][];
  yTrain: number[];
} {
  const numericFields: Array<keyof RawDatasetRow> = [
    'age',
    'sleepDuration',
    'physicalActivityLevel',
    'stressLevel',
    'heartRate',
    'dailySteps',
  ];

  const numericMedians: Record<string, number> = {};
  const outlierBounds: PreprocessingStats['outlierBounds'] = {};

  for (const field of numericFields) {
    const vals = trainRows
      .map((r) => r[field])
      .filter((v): v is number => typeof v === 'number' && Number.isFinite(v));
    numericMedians[field] = median(vals);
    const sorted = [...vals].sort((a, b) => a - b);
    const q1 = quantile(sorted, 0.25);
    const q3 = quantile(sorted, 0.75);
    const iqr = q3 - q1;
    const lower = q1 - 1.5 * iqr;
    const upper = q3 + 1.5 * iqr;
    const outlierCountTrain = vals.filter((v) => v < lower || v > upper).length;
    outlierBounds[field] = { q1, q3, lower, upper, outlierCountTrain };
  }

  const categoricalModes: Record<string, string> = {
    gender: mode(trainRows.map((r) => r.gender).filter((v): v is string => !!v)),
    bmiCategory: mode(
      trainRows.map((r) => (r.bmiCategory ? normalizeBmiCategory(r.bmiCategory) : null)).filter((v): v is string => !!v)
    ),
    sleepDisorder: mode(
      trainRows.map((r) => (r.sleepDisorder ? normalizeDisorder(r.sleepDisorder) : null)).filter((v): v is string => !!v)
    ),
  };

  let missingTrain = 0;
  const rawVectors: number[][] = [];
  const yTrain: number[] = [];

  for (const row of trainRows) {
    const imputed = extractAndImputeFeatures(row, numericMedians, categoricalModes, outlierBounds);
    missingTrain += imputed.missingCount;
    rawVectors.push(imputed.vector);
    const cat = mapDatasetRowToCategory(row);
    yTrain.push(SLEEP_CATEGORIES.indexOf(cat));
  }

  // Fit StandardScaler strictly on training vectors
  const numFeatures = FEATURE_NAMES.length;
  const scalerMeans = new Array<number>(numFeatures).fill(0);
  const scalerStds = new Array<number>(numFeatures).fill(1);

  for (let j = 0; j < numFeatures; j++) {
    let sum = 0;
    for (let i = 0; i < rawVectors.length; i++) sum += rawVectors[i][j];
    scalerMeans[j] = sum / rawVectors.length;

    let sq = 0;
    for (let i = 0; i < rawVectors.length; i++) {
      const diff = rawVectors[i][j] - scalerMeans[j];
      sq += diff * diff;
    }
    const std = Math.sqrt(sq / rawVectors.length);
    scalerStds[j] = std > 1e-6 ? std : 1;
  }

  const XTrain = rawVectors.map((vec) => vec.map((v, j) => (v - scalerMeans[j]) / scalerStds[j]));

  return {
    stats: {
      featureNames: FEATURE_NAMES,
      numericMedians,
      categoricalModes,
      outlierBounds,
      scalerMeans,
      scalerStds,
      missingValuesImputedTrain: missingTrain,
      missingValuesImputedTest: 0,
    },
    XTrain,
    yTrain,
  };
}

function clipToBounds(val: number, bounds: { lower: number; upper: number } | undefined): number {
  if (!bounds) return val;
  if (val < bounds.lower) return bounds.lower;
  if (val > bounds.upper) return bounds.upper;
  return val;
}

function extractAndImputeFeatures(
  row: {
    age: number | null;
    gender: string | null;
    sleepDuration: number | null;
    physicalActivityLevel: number | null;
    stressLevel: number | null;
    bmiCategory: string | null;
    heartRate: number | null;
    dailySteps: number | null;
    sleepDisorder: string | null;
  },
  numericMedians: Record<string, number>,
  categoricalModes: Record<string, string>,
  outlierBounds: PreprocessingStats['outlierBounds'],
  applyWinsorization = true
): { vector: number[]; missingCount: number; imputedFields: string[]; oodWarnings: string[] } {
  let missingCount = 0;
  const imputedFields: string[] = [];
  const oodWarnings: string[] = [];

  const getNum = (val: number | null, key: string): number => {
    let v = val;
    if (v === null || !Number.isFinite(v)) {
      missingCount++;
      imputedFields.push(key);
      v = numericMedians[key];
    }
    const b = outlierBounds[key];
    if (b && (v < b.lower || v > b.upper)) {
      oodWarnings.push(`${key} (${v}) lies outside typical training bounds [${b.lower.toFixed(1)}, ${b.upper.toFixed(1)}]`);
      if (applyWinsorization) {
        v = clipToBounds(v, b);
      }
    }
    return v;
  };

  const age = getNum(row.age, 'age');
  const sleepDuration = getNum(row.sleepDuration, 'sleepDuration');
  const physicalActivityLevel = getNum(row.physicalActivityLevel, 'physicalActivityLevel');
  const stressLevel = getNum(row.stressLevel, 'stressLevel');
  const heartRate = getNum(row.heartRate, 'heartRate');
  const dailySteps = getNum(row.dailySteps, 'dailySteps');

  let gender = row.gender;
  if (!gender) {
    missingCount++;
    imputedFields.push('gender');
    gender = categoricalModes.gender;
  }
  const genderMale = gender.trim().toLowerCase() === 'male' ? 1 : 0;

  let bmi = row.bmiCategory ? normalizeBmiCategory(row.bmiCategory) : null;
  if (!bmi) {
    missingCount++;
    imputedFields.push('bmiCategory');
    bmi = categoricalModes.bmiCategory;
  }
  const bmiOrdinal = bmi === 'Obese' ? 2 : bmi === 'Overweight' ? 1 : 0;

  let disorder = row.sleepDisorder ? normalizeDisorder(row.sleepDisorder) : null;
  if (!disorder) {
    missingCount++;
    imputedFields.push('sleepDisorder');
    disorder = categoricalModes.sleepDisorder;
  }
  const disorderInsomnia = disorder === 'Insomnia' ? 1 : 0;
  const disorderSleepApnea = disorder === 'Sleep Apnea' ? 1 : 0;

  // Engineered features
  const sleepStressRatio = sleepDuration / (stressLevel + 1);
  const stepsPerActivityMin = dailySteps / Math.max(physicalActivityLevel, 10);

  return {
    vector: [
      age,
      sleepDuration,
      physicalActivityLevel,
      stressLevel,
      heartRate,
      dailySteps,
      genderMale,
      bmiOrdinal,
      disorderInsomnia,
      disorderSleepApnea,
      sleepStressRatio,
      stepsPerActivityMin,
    ],
    missingCount,
    imputedFields,
    oodWarnings,
  };
}

export function transformDatasetRows(
  rows: RawDatasetRow[],
  stats: PreprocessingStats
): { X: number[][]; y: number[]; missingCount: number } {
  let missingCount = 0;
  const X: number[][] = [];
  const y: number[] = [];

  for (const row of rows) {
    const { vector, missingCount: mc } = extractAndImputeFeatures(
      row,
      stats.numericMedians,
      stats.categoricalModes,
      stats.outlierBounds,
      true
    );
    missingCount += mc;
    X.push(vector.map((v, j) => (v - stats.scalerMeans[j]) / stats.scalerStds[j]));
    y.push(SLEEP_CATEGORIES.indexOf(mapDatasetRowToCategory(row)));
  }

  return { X, y, missingCount };
}

export function transformSingleInput(
  input: ModelInputFeatures,
  stats: PreprocessingStats
): {
  scaledVector: number[];
  imputedFields: string[];
  oodWarnings: string[];
} {
  const { vector, imputedFields, oodWarnings } = extractAndImputeFeatures(
    {
      age: input.age,
      gender: input.gender || null,
      sleepDuration: input.sleepDuration,
      physicalActivityLevel: input.physicalActivityLevel,
      stressLevel: input.stressLevel,
      bmiCategory: input.bmiCategory || null,
      heartRate: input.heartRate,
      dailySteps: input.dailySteps,
      sleepDisorder: input.sleepDisorder || 'None',
    },
    stats.numericMedians,
    stats.categoricalModes,
    stats.outlierBounds,
    true
  );

  const scaledVector = vector.map((v, j) => (v - stats.scalerMeans[j]) / stats.scalerStds[j]);
  return { scaledVector, imputedFields, oodWarnings };
}
