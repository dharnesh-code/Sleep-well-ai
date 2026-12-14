export const SLEEP_CATEGORIES = [
  'Insufficient Sleep',
  'Very Poor',
  'Poor',
  'Average',
  'Good',
  'Excellent',
] as const;

export type SleepCategory = (typeof SLEEP_CATEGORIES)[number];

export interface RawDatasetRow {
  personId: number;
  gender: string | null;
  age: number | null;
  occupation: string | null;
  sleepDuration: number | null;
  qualityOfSleep: number; // 1-10 dataset target source
  physicalActivityLevel: number | null; // minutes/day
  stressLevel: number | null; // 1-10
  bmiCategory: string | null;
  bloodPressure: string | null;
  heartRate: number | null; // bpm
  dailySteps: number | null;
  sleepDisorder: string | null; // None | Insomnia | Sleep Apnea
}

export interface ModelInputFeatures {
  age: number;
  gender: string;
  sleepDuration: number;
  physicalActivityLevel: number;
  stressLevel: number;
  bmiCategory: string;
  heartRate: number | null;
  dailySteps: number;
  sleepDisorder: string;
}

export interface PreprocessingStats {
  featureNames: string[];
  numericMedians: Record<string, number>;
  categoricalModes: Record<string, string>;
  outlierBounds: Record<string, { q1: number; q3: number; lower: number; upper: number; outlierCountTrain: number }>;
  scalerMeans: number[];
  scalerStds: number[];
  missingValuesImputedTrain: number;
  missingValuesImputedTest: number;
}

export interface ClassMetrics {
  category: SleepCategory;
  precision: number;
  recall: number;
  f1Score: number;
  support: number;
}

export interface ModelEvaluationReport {
  algorithmName: string;
  displayName: string;
  accuracy: number;
  macroPrecision: number;
  macroRecall: number;
  macroF1: number;
  weightedF1: number;
  cvMeanAccuracy: number;
  cvStdAccuracy: number;
  cvFoldAccuracies: number[];
  confusionMatrix: number[][]; // rows = actual, cols = predicted (ordered by SLEEP_CATEGORIES)
  classMetrics: ClassMetrics[];
  trainingDurationMs: number;
}

export interface SerializedModelBundle {
  version: string;
  trainedAt: string;
  datasetSummary: {
    totalRows: number;
    trainRows: number;
    testRows: number;
    cvFolds: number;
    featuresUsed: string[];
    excludedTargetLeakageFeatures: string[];
    categoryDistribution: Record<SleepCategory, number>;
    labelMappingDocumentation: Array<{
      category: SleepCategory;
      rule: string;
      rationale: string;
    }>;
  };
  preprocessing: PreprocessingStats;
  selectedAlgorithm: string;
  evaluations: ModelEvaluationReport[];
  serializedModel: unknown;
}

export interface PredictionOutput {
  predictedCategory: SleepCategory;
  confidence: number; // max probability 0..1
  probabilityMargin: number; // top1 - top2
  isUncertain: boolean;
  uncertaintyReason: string | null;
  classProbabilities: Array<{ category: SleepCategory; probability: number }>;
  outOfDistributionWarnings: string[];
  imputedFields: string[];
  algorithmUsed: string;
}
