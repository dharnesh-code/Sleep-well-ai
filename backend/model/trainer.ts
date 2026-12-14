import fs from 'fs';
import path from 'path';
import {
  AnyTrainedModel,
  predictProbs,
  SeededRng,
  trainDecisionTree,
  trainGradientBoosting,
  trainLogisticRegression,
  trainRandomForest,
} from './algorithms.ts';
import {
  ClassMetrics,
  ModelEvaluationReport,
  ModelInputFeatures,
  PredictionOutput,
  RawDatasetRow,
  SerializedModelBundle,
  SLEEP_CATEGORIES,
  SleepCategory,
} from './types.ts';
import {
  FEATURE_NAMES,
  fitPreprocessingPipeline,
  LABEL_MAPPING_DOCS,
  mapDatasetRowToCategory,
  parseDatasetCsv,
  transformDatasetRows,
  transformSingleInput,
} from '../preprocessing/pipeline.ts';

const BUNDLE_PATH = path.resolve(process.cwd(), 'backend/model/sleep_model_bundle.json');
const DATASET_PATH = path.resolve(process.cwd(), 'dataset/sleep_health_dataset.csv');

function stratifiedSplit(
  rows: RawDatasetRow[],
  testRatio = 0.2,
  seed = 42
): { trainRows: RawDatasetRow[]; testRows: RawDatasetRow[] } {
  const rng = new SeededRng(seed);
  const buckets = new Map<SleepCategory, RawDatasetRow[]>();
  for (const cat of SLEEP_CATEGORIES) buckets.set(cat, []);
  for (const row of rows) {
    buckets.get(mapDatasetRowToCategory(row))!.push(row);
  }

  const trainRows: RawDatasetRow[] = [];
  const testRows: RawDatasetRow[] = [];

  for (const [, bucket] of buckets.entries()) {
    const shuffled = [...bucket];
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = rng.randInt(i + 1);
      [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }
    const nTest = Math.max(1, Math.round(shuffled.length * testRatio));
    testRows.push(...shuffled.slice(0, nTest));
    trainRows.push(...shuffled.slice(nTest));
  }

  return { trainRows, testRows };
}

function makeStratifiedFolds(rows: RawDatasetRow[], k = 5, seed = 101): RawDatasetRow[][] {
  const rng = new SeededRng(seed);
  const folds: RawDatasetRow[][] = Array.from({ length: k }, () => []);
  const buckets = new Map<SleepCategory, RawDatasetRow[]>();
  for (const cat of SLEEP_CATEGORIES) buckets.set(cat, []);
  for (const r of rows) buckets.get(mapDatasetRowToCategory(r))!.push(r);

  for (const [, bucket] of buckets.entries()) {
    const shuffled = [...bucket];
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = rng.randInt(i + 1);
      [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }
    shuffled.forEach((r, idx) => folds[idx % k].push(r));
  }
  return folds;
}

function argmax(arr: number[]): number {
  let best = 0;
  for (let i = 1; i < arr.length; i++) {
    if (arr[i] > arr[best]) best = i;
  }
  return best;
}

function computeMetrics(yTrue: number[], yPred: number[]): {
  accuracy: number;
  macroPrecision: number;
  macroRecall: number;
  macroF1: number;
  weightedF1: number;
  confusionMatrix: number[][];
  classMetrics: ClassMetrics[];
} {
  const k = SLEEP_CATEGORIES.length;
  const cm = Array.from({ length: k }, () => new Array<number>(k).fill(0));
  let correct = 0;
  for (let i = 0; i < yTrue.length; i++) {
    cm[yTrue[i]][yPred[i]]++;
    if (yTrue[i] === yPred[i]) correct++;
  }

  const classMetrics: ClassMetrics[] = [];
  let sumP = 0;
  let sumR = 0;
  let sumF1 = 0;
  let weightedF1Sum = 0;
  let activeClasses = 0;

  for (let c = 0; c < k; c++) {
    const tp = cm[c][c];
    let fp = 0;
    let fn = 0;
    for (let i = 0; i < k; i++) {
      if (i !== c) {
        fp += cm[i][c];
        fn += cm[c][i];
      }
    }
    const support = tp + fn;
    const precision = tp + fp > 0 ? tp / (tp + fp) : 0;
    const recall = tp + fn > 0 ? tp / (tp + fn) : 0;
    const f1Score = precision + recall > 0 ? (2 * precision * recall) / (precision + recall) : 0;

    classMetrics.push({
      category: SLEEP_CATEGORIES[c],
      precision,
      recall,
      f1Score,
      support,
    });

    if (support > 0) {
      sumP += precision;
      sumR += recall;
      sumF1 += f1Score;
      weightedF1Sum += f1Score * support;
      activeClasses++;
    }
  }

  return {
    accuracy: yTrue.length > 0 ? correct / yTrue.length : 0,
    macroPrecision: activeClasses > 0 ? sumP / activeClasses : 0,
    macroRecall: activeClasses > 0 ? sumR / activeClasses : 0,
    macroF1: activeClasses > 0 ? sumF1 / activeClasses : 0,
    weightedF1: yTrue.length > 0 ? weightedF1Sum / yTrue.length : 0,
    confusionMatrix: cm,
    classMetrics,
  };
}

interface AlgoSpec {
  key: string;
  displayName: string;
  train: (X: number[][], y: number[]) => AnyTrainedModel;
}

const ALGO_SPECS: AlgoSpec[] = [
  {
    key: 'random_forest',
    displayName: 'Random Forest Classifier',
    train: (X, y) => trainRandomForest(X, y, SLEEP_CATEGORIES.length, 40, 8, 42),
  },
  {
    key: 'gradient_boosting',
    displayName: 'Gradient Boosting Classifier',
    train: (X, y) => trainGradientBoosting(X, y, SLEEP_CATEGORIES.length, 32, 0.14, 3),
  },
  {
    key: 'decision_tree',
    displayName: 'Decision Tree Classifier',
    train: (X, y) => ({
      algorithm: 'decision_tree',
      numClasses: SLEEP_CATEGORIES.length,
      tree: trainDecisionTree(X, y, SLEEP_CATEGORIES.length, { maxDepth: 7, minSamplesSplit: 5 }),
    }),
  },
  {
    key: 'logistic_regression',
    displayName: 'Logistic Regression (Multinomial)',
    train: (X, y) => trainLogisticRegression(X, y, SLEEP_CATEGORIES.length, 350, 0.18, 0.008),
  },
];

export function trainAndEvaluateModels(forceRetrain = false): SerializedModelBundle {
  if (!forceRetrain && fs.existsSync(BUNDLE_PATH)) {
    const raw = fs.readFileSync(BUNDLE_PATH, 'utf-8');
    return JSON.parse(raw) as SerializedModelBundle;
  }

  if (!fs.existsSync(DATASET_PATH)) {
    throw new Error(`Dataset not found at ${DATASET_PATH}`);
  }

  const csvContent = fs.readFileSync(DATASET_PATH, 'utf-8');
  const allRows = parseDatasetCsv(csvContent);

  const categoryDistribution = Object.fromEntries(
    SLEEP_CATEGORIES.map((c) => [c, 0])
  ) as Record<SleepCategory, number>;
  for (const r of allRows) {
    categoryDistribution[mapDatasetRowToCategory(r)]++;
  }

  // Stratified 80/20 held-out split
  const { trainRows, testRows } = stratifiedSplit(allRows, 0.2, 42);

  // Fit preprocessing strictly on trainRows
  const { stats, XTrain, yTrain } = fitPreprocessingPipeline(trainRows);
  const { X: XTest, y: yTest, missingCount: missingTest } = transformDatasetRows(testRows, stats);
  stats.missingValuesImputedTest = missingTest;

  // 5-fold stratified CV on trainRows (fitting preprocessing per fold to avoid leakage)
  const cvFolds = 5;
  const folds = makeStratifiedFolds(trainRows, cvFolds, 101);

  const evaluations: ModelEvaluationReport[] = [];
  const trainedModels = new Map<string, AnyTrainedModel>();

  for (const spec of ALGO_SPECS) {
    const t0 = Date.now();

    // Cross-validation
    const cvFoldAccuracies: number[] = [];
    for (let f = 0; f < cvFolds; f++) {
      const valFoldRows = folds[f];
      const trFoldRows = folds.filter((_, idx) => idx !== f).flat();
      const foldPrep = fitPreprocessingPipeline(trFoldRows);
      const { X: XVal, y: yVal } = transformDatasetRows(valFoldRows, foldPrep.stats);
      const foldModel = spec.train(foldPrep.XTrain, foldPrep.yTrain);
      const preds = XVal.map((x) => argmax(predictProbs(foldModel, x)));
      const acc = preds.filter((p, idx) => p === yVal[idx]).length / yVal.length;
      cvFoldAccuracies.push(acc);
    }

    const cvMeanAccuracy = cvFoldAccuracies.reduce((a, b) => a + b, 0) / cvFoldAccuracies.length;
    const cvVariance =
      cvFoldAccuracies.reduce((acc, v) => acc + (v - cvMeanAccuracy) ** 2, 0) / cvFoldAccuracies.length;
    const cvStdAccuracy = Math.sqrt(cvVariance);

    // Train final model on full training split & evaluate on held-out test set
    const finalModel = spec.train(XTrain, yTrain);
    trainedModels.set(spec.key, finalModel);
    const testPreds = XTest.map((x) => argmax(predictProbs(finalModel, x)));
    const metrics = computeMetrics(yTest, testPreds);
    const trainingDurationMs = Date.now() - t0;

    evaluations.push({
      algorithmName: spec.key,
      displayName: spec.displayName,
      accuracy: metrics.accuracy,
      macroPrecision: metrics.macroPrecision,
      macroRecall: metrics.macroRecall,
      macroF1: metrics.macroF1,
      weightedF1: metrics.weightedF1,
      cvMeanAccuracy,
      cvStdAccuracy,
      cvFoldAccuracies,
      confusionMatrix: metrics.confusionMatrix,
      classMetrics: metrics.classMetrics,
      trainingDurationMs,
    });
  }

  // Select best model by held-out Macro F1, tie-broken by CV mean accuracy
  evaluations.sort((a, b) => b.macroF1 - a.macroF1 || b.cvMeanAccuracy - a.cvMeanAccuracy);
  const selectedAlgorithm = evaluations[0].algorithmName;
  const serializedModel = trainedModels.get(selectedAlgorithm)!;

  const bundle: SerializedModelBundle = {
    version: '1.0.0',
    trainedAt: new Date().toISOString(),
    datasetSummary: {
      totalRows: allRows.length,
      trainRows: trainRows.length,
      testRows: testRows.length,
      cvFolds,
      featuresUsed: FEATURE_NAMES,
      excludedTargetLeakageFeatures: ['Quality of Sleep (target source)', 'Person ID', 'Occupation', 'Blood Pressure'],
      categoryDistribution,
      labelMappingDocumentation: LABEL_MAPPING_DOCS,
    },
    preprocessing: stats,
    selectedAlgorithm,
    evaluations,
    serializedModel,
  };

  fs.mkdirSync(path.dirname(BUNDLE_PATH), { recursive: true });
  fs.writeFileSync(BUNDLE_PATH, JSON.stringify(bundle, null, 2), 'utf-8');
  return bundle;
}

let cachedBundle: SerializedModelBundle | null = null;

export function getModelBundle(): SerializedModelBundle {
  if (!cachedBundle) {
    cachedBundle = trainAndEvaluateModels(false);
  }
  return cachedBundle;
}

export function predictWithModel(input: ModelInputFeatures): PredictionOutput {
  const bundle = getModelBundle();
  const { scaledVector, imputedFields, oodWarnings } = transformSingleInput(input, bundle.preprocessing);
  const model = bundle.serializedModel as AnyTrainedModel;
  const probs = predictProbs(model, scaledVector);

  const pairs = SLEEP_CATEGORIES.map((category, idx) => ({
    category,
    probability: Number(probs[idx].toFixed(4)),
  })).sort((a, b) => b.probability - a.probability);

  const top = pairs[0];
  const second = pairs[1];
  const margin = Number((top.probability - second.probability).toFixed(4));

  const uncertaintyReasons: string[] = [];
  if (top.probability < 0.55) {
    uncertaintyReasons.push(
      `Top class probability (${(top.probability * 100).toFixed(1)}%) is below 55%, indicating overlapping sleep profiles.`
    );
  }
  if (margin < 0.15) {
    uncertaintyReasons.push(
      `Small probability gap (${(margin * 100).toFixed(1)}%) between ${top.category} and ${second.category}.`
    );
  }
  if (oodWarnings.length > 0) {
    uncertaintyReasons.push('One or more inputs fall outside the primary training distribution and were Winsorized.');
  }

  return {
    predictedCategory: top.category,
    confidence: top.probability,
    probabilityMargin: margin,
    isUncertain: uncertaintyReasons.length > 0,
    uncertaintyReason: uncertaintyReasons.length > 0 ? uncertaintyReasons.join(' ') : null,
    classProbabilities: pairs,
    outOfDistributionWarnings: oodWarnings,
    imputedFields,
    algorithmUsed: bundle.selectedAlgorithm,
  };
}
