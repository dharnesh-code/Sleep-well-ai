export type PageId =
  | 'home'
  | 'assessment'
  | 'results'
  | 'causes'
  | 'recommendations'
  | 'analytics'
  | 'assistant'
  | 'knowledge'
  | 'history'
  | 'about';

export type SleepCategory =
  | 'Insufficient Sleep'
  | 'Very Poor'
  | 'Poor'
  | 'Average'
  | 'Good'
  | 'Excellent';

export interface SleepAssessmentInput {
  age: number;
  gender: 'Male' | 'Female' | 'Prefer not to say' | 'Other';
  heightCm: number;
  weightKg: number;
  bmiCategory: 'Normal Weight' | 'Overweight' | 'Obese';
  sleepDuration: number;
  selfRatedSleepQuality: number;
  sleepConsistency: 'Consistent' | 'Moderately Variable' | 'Irregular';
  sleepInterruptions: number;
  timeToFallAsleepMin: number;
  bedtime: string;
  wakeUpTime: string;
  daytimeSleepiness: number;
  physicalActivityMinutes: number;
  dailySteps: number;
  stressLevel: number;
  caffeineCups: number;
  screenTimeBeforeBedMin: number;
  alcoholConsumption: 'None' | 'Occasional' | 'Moderate' | 'Frequent';
  smokingStatus: 'Non-smoker' | 'Former smoker' | 'Current smoker';
  restingHeartRate: number | null;
  knownSleepDisorder: 'None' | 'Insomnia' | 'Sleep Apnea' | 'Unsure';
  existingHealthConcerns: string;
  noiseLevel: 'Quiet' | 'Moderate' | 'Noisy';
  roomTemperatureC: number;
  lightingConditions: 'Dark' | 'Dim' | 'Bright';
  sleepingEnvironment: 'Private Bedroom' | 'Shared Bedroom' | 'Dorm / Shared Living' | 'Shift-Work Setup';
  consentAccepted: boolean;
}

export interface PredictionOutput {
  predictedCategory: SleepCategory;
  confidence: number;
  probabilityMargin: number;
  isUncertain: boolean;
  uncertaintyReason: string | null;
  classProbabilities: Array<{ category: SleepCategory; probability: number }>;
  outOfDistributionWarnings: string[];
  imputedFields: string[];
  algorithmUsed: string;
}

export interface SleepScoreComponent {
  id: string;
  label: string;
  score: number;
  maxScore: number;
  summary: string;
}

export interface SleepHealthScoreResult {
  overallScore: number;
  band: 'Optimal' | 'Good' | 'Moderate' | 'Needs Attention';
  isClinicallyValidated: false;
  disclaimer: string;
  components: SleepScoreComponent[];
  positiveIndicators: string[];
  areasForImprovement: string[];
  scoringFormulaExplanation: string;
}

export interface ContributingFactorItem {
  id: string;
  factorName: string;
  recordedValue: string;
  whyItMayAffectSleep: string;
  potentialImpact: 'Low' | 'Moderate' | 'High';
  retrievedHealthInfo: string;
  sourceCitation: string;
  suggestedMeasure: string;
}

export interface PersonalizedRecommendationItem {
  id: string;
  title: string;
  priority: 'High' | 'Medium' | 'Foundational';
  whyItMatters: string;
  suggestedMeasure: string;
  supportingSource: string;
  retrievedExcerpt: string;
  expectedBenefit: string;
}

export interface StoredAssessmentRecord {
  id: string;
  createdAt: string;
  input: SleepAssessmentInput;
  prediction: PredictionOutput;
  sleepScore: SleepHealthScoreResult;
  factors: ContributingFactorItem[];
  recommendations: PersonalizedRecommendationItem[];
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
  confusionMatrix: number[][];
  classMetrics: Array<{
    category: SleepCategory;
    precision: number;
    recall: number;
    f1Score: number;
    support: number;
  }>;
  trainingDurationMs: number;
}

export interface ModelInfoResponse {
  version: string;
  trainedAt: string;
  selectedAlgorithm: string;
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
  preprocessing: {
    featureNames: string[];
    numericMedians: Record<string, number>;
    categoricalModes: Record<string, string>;
    missingValuesImputedTrain: number;
    missingValuesImputedTest: number;
  };
  evaluations: ModelEvaluationReport[];
}

export interface StoredDocumentRecord {
  documentId: string;
  title: string;
  source: string;
  author: string;
  publicationDate: string | null;
  pageNumber: string | null;
  category: string;
  format: string;
  contentHash: string;
  chunkSize: number;
  chunkOverlap: number;
  chunkCount: number;
  charCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface RagSourceCitation {
  documentId: string;
  chunkId: string;
  title: string;
  source: string;
  author: string;
  publicationDate: string | null;
  pageNumber: string | null;
  category: string;
  similarity: number;
  excerpt: string;
}

export interface RagChatResponse {
  answer: string;
  sourcesUsed: RagSourceCitation[];
  evidenceStatus: 'grounded' | 'insufficient_evidence';
  topSimilarity: number;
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

export interface HealthStatus {
  status: string;
  timestamp: string;
  mlModelReady: boolean;
  selectedAlgorithm: string;
  knowledgeBaseDocuments: number;
  storedAssessmentsCount: number;
  latestAssessmentAt: string | null;
  geminiConfigured: boolean;
}
