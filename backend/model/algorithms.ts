// Real, deterministic TypeScript implementations of 4 supervised classification algorithms:
// 1. Decision Tree Classifier (CART with Gini impurity)
// 2. Random Forest Classifier (Bootstrap + random subspace feature bagging)
// 3. Multinomial Logistic Regression (Softmax + L2 regularization)
// 4. Gradient Boosting Classifier (Multi-class stagewise additive regression trees)

export class SeededRng {
  private state: number;
  constructor(seed = 42) {
    this.state = seed >>> 0;
  }
  next(): number {
    // Mulberry32
    let t = (this.state += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  randInt(maxExclusive: number): number {
    return Math.floor(this.next() * maxExclusive);
  }
}

// ============================================================================
// 1. CART Classification Decision Tree (supports feature subsampling for RF)
// ============================================================================
export interface TreeNode {
  isLeaf: boolean;
  classProbs?: number[];
  featureIndex?: number;
  threshold?: number;
  left?: TreeNode;
  right?: TreeNode;
}

export interface DecisionTreeParams {
  maxDepth: number;
  minSamplesSplit: number;
  maxFeatures?: number; // If set, samples random subset of features at each split
}

function giniFromCounts(counts: number[], total: number): number {
  if (total === 0) return 0;
  let sumSq = 0;
  for (let c = 0; c < counts.length; c++) {
    const p = counts[c] / total;
    sumSq += p * p;
  }
  return 1 - sumSq;
}

export function trainDecisionTree(
  X: number[][],
  y: number[],
  numClasses: number,
  params: DecisionTreeParams,
  rng?: SeededRng
): TreeNode {
  const nFeatures = X[0].length;
  const indices = Array.from({ length: X.length }, (_, i) => i);

  function build(sampleIdx: number[], depth: number): TreeNode {
    const counts = new Array<number>(numClasses).fill(0);
    for (const idx of sampleIdx) counts[y[idx]]++;
    const total = sampleIdx.length;
    const probs = counts.map((c) => c / total);

    const isPure = counts.some((c) => c === total);
    if (isPure || depth >= params.maxDepth || total < params.minSamplesSplit) {
      return { isLeaf: true, classProbs: probs };
    }

    // Choose candidate features
    let candidateFeatures: number[];
    if (params.maxFeatures && params.maxFeatures < nFeatures && rng) {
      const pool = Array.from({ length: nFeatures }, (_, i) => i);
      for (let i = pool.length - 1; i > 0; i--) {
        const j = rng.randInt(i + 1);
        [pool[i], pool[j]] = [pool[j], pool[i]];
      }
      candidateFeatures = pool.slice(0, params.maxFeatures);
    } else {
      candidateFeatures = Array.from({ length: nFeatures }, (_, i) => i);
    }

    const parentGini = giniFromCounts(counts, total);
    let bestGain = 1e-7;
    let bestFeature = -1;
    let bestThreshold = 0;

    for (const f of candidateFeatures) {
      // Sort sample indices by feature f
      const pairs = sampleIdx.map((idx) => ({ val: X[idx][f], label: y[idx] }));
      pairs.sort((a, b) => a.val - b.val);

      const leftCounts = new Array<number>(numClasses).fill(0);
      const rightCounts = [...counts];

      for (let i = 0; i < pairs.length - 1; i++) {
        const lbl = pairs[i].label;
        leftCounts[lbl]++;
        rightCounts[lbl]--;

        if (pairs[i].val === pairs[i + 1].val) continue;

        const leftN = i + 1;
        const rightN = total - leftN;
        const weightedGini =
          (leftN / total) * giniFromCounts(leftCounts, leftN) +
          (rightN / total) * giniFromCounts(rightCounts, rightN);
        const gain = parentGini - weightedGini;

        if (gain > bestGain) {
          bestGain = gain;
          bestFeature = f;
          bestThreshold = (pairs[i].val + pairs[i + 1].val) / 2;
        }
      }
    }

    if (bestFeature === -1) {
      return { isLeaf: true, classProbs: probs };
    }

    const leftIdx: number[] = [];
    const rightIdx: number[] = [];
    for (const idx of sampleIdx) {
      if (X[idx][bestFeature] <= bestThreshold) leftIdx.push(idx);
      else rightIdx.push(idx);
    }

    if (leftIdx.length === 0 || rightIdx.length === 0) {
      return { isLeaf: true, classProbs: probs };
    }

    return {
      isLeaf: false,
      featureIndex: bestFeature,
      threshold: bestThreshold,
      left: build(leftIdx, depth + 1),
      right: build(rightIdx, depth + 1),
    };
  }

  return build(indices, 0);
}

export function predictTreeProbs(node: TreeNode, x: number[]): number[] {
  let curr = node;
  while (!curr.isLeaf) {
    if (x[curr.featureIndex!] <= curr.threshold!) curr = curr.left!;
    else curr = curr.right!;
  }
  return curr.classProbs!;
}

// ============================================================================
// 2. Random Forest Classifier
// ============================================================================
export interface RandomForestModel {
  algorithm: 'random_forest';
  numClasses: number;
  trees: TreeNode[];
}

export function trainRandomForest(
  X: number[][],
  y: number[],
  numClasses: number,
  nTrees = 40,
  maxDepth = 8,
  seed = 42
): RandomForestModel {
  const rng = new SeededRng(seed);
  const n = X.length;
  const maxFeatures = Math.max(2, Math.round(Math.sqrt(X[0].length)));
  const trees: TreeNode[] = [];

  for (let t = 0; t < nTrees; t++) {
    const bootX: number[][] = [];
    const bootY: number[] = [];
    for (let i = 0; i < n; i++) {
      const idx = rng.randInt(n);
      bootX.push(X[idx]);
      bootY.push(y[idx]);
    }
    const tree = trainDecisionTree(
      bootX,
      bootY,
      numClasses,
      { maxDepth, minSamplesSplit: 4, maxFeatures },
      rng
    );
    trees.push(tree);
  }

  return { algorithm: 'random_forest', numClasses, trees };
}

export function predictRandomForestProbs(model: RandomForestModel, x: number[]): number[] {
  const sums = new Array<number>(model.numClasses).fill(0);
  for (const tree of model.trees) {
    const p = predictTreeProbs(tree, x);
    for (let c = 0; c < model.numClasses; c++) sums[c] += p[c];
  }
  return sums.map((s) => s / model.trees.length);
}

// ============================================================================
// 3. Multinomial Logistic Regression (Softmax with L2 regularization)
// ============================================================================
export interface LogisticRegressionModel {
  algorithm: 'logistic_regression';
  numClasses: number;
  weights: number[][]; // [numClasses][numFeatures]
  biases: number[]; // [numClasses]
}

function softmax(logits: number[]): number[] {
  const maxLogit = Math.max(...logits);
  const exps = logits.map((z) => Math.exp(Math.min(50, Math.max(-50, z - maxLogit))));
  const sum = exps.reduce((a, b) => a + b, 0);
  return exps.map((e) => e / sum);
}

export function trainLogisticRegression(
  X: number[][],
  y: number[],
  numClasses: number,
  epochs = 350,
  learningRate = 0.15,
  l2Lambda = 0.01
): LogisticRegressionModel {
  const n = X.length;
  const d = X[0].length;
  const weights = Array.from({ length: numClasses }, () => new Array<number>(d).fill(0));
  const biases = new Array<number>(numClasses).fill(0);

  for (let epoch = 0; epoch < epochs; epoch++) {
    const gradW = Array.from({ length: numClasses }, () => new Array<number>(d).fill(0));
    const gradB = new Array<number>(numClasses).fill(0);

    for (let i = 0; i < n; i++) {
      const xi = X[i];
      const logits = new Array<number>(numClasses);
      for (let c = 0; c < numClasses; c++) {
        let z = biases[c];
        for (let j = 0; j < d; j++) z += weights[c][j] * xi[j];
        logits[c] = z;
      }
      const probs = softmax(logits);
      for (let c = 0; c < numClasses; c++) {
        const err = probs[c] - (y[i] === c ? 1 : 0);
        gradB[c] += err;
        for (let j = 0; j < d; j++) gradW[c][j] += err * xi[j];
      }
    }

    const lr = learningRate / (1 + 0.003 * epoch);
    for (let c = 0; c < numClasses; c++) {
      biases[c] -= lr * (gradB[c] / n);
      for (let j = 0; j < d; j++) {
        weights[c][j] -= lr * (gradW[c][j] / n + l2Lambda * weights[c][j]);
      }
    }
  }

  return { algorithm: 'logistic_regression', numClasses, weights, biases };
}

export function predictLogisticProbs(model: LogisticRegressionModel, x: number[]): number[] {
  const logits = new Array<number>(model.numClasses);
  for (let c = 0; c < model.numClasses; c++) {
    let z = model.biases[c];
    for (let j = 0; j < x.length; j++) z += model.weights[c][j] * x[j];
    logits[c] = z;
  }
  return softmax(logits);
}

// ============================================================================
// 4. Multi-Class Gradient Boosting Classifier (Stagewise Regression Trees)
// ============================================================================
export interface RegressionTreeNode {
  isLeaf: boolean;
  value?: number;
  featureIndex?: number;
  threshold?: number;
  left?: RegressionTreeNode;
  right?: RegressionTreeNode;
}

export interface GradientBoostingModel {
  algorithm: 'gradient_boosting';
  numClasses: number;
  learningRate: number;
  initLogits: number[];
  stages: RegressionTreeNode[][]; // [stage][class]
}

function trainRegressionTree(
  X: number[][],
  residuals: number[],
  maxDepth = 3,
  minSamplesSplit = 5
): RegressionTreeNode {
  const nFeatures = X[0].length;
  const indices = Array.from({ length: X.length }, (_, i) => i);

  function build(sampleIdx: number[], depth: number): RegressionTreeNode {
    const total = sampleIdx.length;
    let sum = 0;
    for (const idx of sampleIdx) sum += residuals[idx];
    const mean = sum / total;

    if (depth >= maxDepth || total < minSamplesSplit) {
      return { isLeaf: true, value: mean };
    }

    let bestScore = -1e18;
    let bestFeature = -1;
    let bestThreshold = 0;

    // Total SSE reduction = (sumL^2 / nL) + (sumR^2 / nR) - (sum^2 / n)
    const parentTerm = (sum * sum) / total;

    for (let f = 0; f < nFeatures; f++) {
      const pairs = sampleIdx.map((idx) => ({ val: X[idx][f], r: residuals[idx] }));
      pairs.sort((a, b) => a.val - b.val);

      let leftSum = 0;
      for (let i = 0; i < pairs.length - 1; i++) {
        leftSum += pairs[i].r;
        if (pairs[i].val === pairs[i + 1].val) continue;
        const leftN = i + 1;
        const rightN = total - leftN;
        const rightSum = sum - leftSum;
        const gain = (leftSum * leftSum) / leftN + (rightSum * rightSum) / rightN - parentTerm;
        if (gain > bestScore) {
          bestScore = gain;
          bestFeature = f;
          bestThreshold = (pairs[i].val + pairs[i + 1].val) / 2;
        }
      }
    }

    if (bestFeature === -1 || bestScore <= 1e-7) {
      return { isLeaf: true, value: mean };
    }

    const leftIdx: number[] = [];
    const rightIdx: number[] = [];
    for (const idx of sampleIdx) {
      if (X[idx][bestFeature] <= bestThreshold) leftIdx.push(idx);
      else rightIdx.push(idx);
    }
    if (leftIdx.length === 0 || rightIdx.length === 0) {
      return { isLeaf: true, value: mean };
    }

    return {
      isLeaf: false,
      featureIndex: bestFeature,
      threshold: bestThreshold,
      left: build(leftIdx, depth + 1),
      right: build(rightIdx, depth + 1),
    };
  }

  return build(indices, 0);
}

function predictRegressionTree(node: RegressionTreeNode, x: number[]): number {
  let curr = node;
  while (!curr.isLeaf) {
    if (x[curr.featureIndex!] <= curr.threshold!) curr = curr.left!;
    else curr = curr.right!;
  }
  return curr.value!;
}

export function trainGradientBoosting(
  X: number[][],
  y: number[],
  numClasses: number,
  nEstimators = 35,
  learningRate = 0.14,
  maxDepth = 3
): GradientBoostingModel {
  const n = X.length;
  const counts = new Array<number>(numClasses).fill(1); // Laplace smoothing for log-prior
  for (const label of y) counts[label]++;
  const total = counts.reduce((a, b) => a + b, 0);
  const initLogits = counts.map((c) => Math.log(c / total));

  // Current F_{m}(x_i) logits
  const F = Array.from({ length: n }, () => [...initLogits]);
  const stages: RegressionTreeNode[][] = [];

  for (let m = 0; m < nEstimators; m++) {
    const probs = F.map((logits) => softmax(logits));
    const stageTrees: RegressionTreeNode[] = [];

    for (let c = 0; c < numClasses; c++) {
      const residuals = new Array<number>(n);
      for (let i = 0; i < n; i++) {
        residuals[i] = (y[i] === c ? 1 : 0) - probs[i][c];
      }
      const tree = trainRegressionTree(X, residuals, maxDepth, 5);
      stageTrees.push(tree);
      for (let i = 0; i < n; i++) {
        F[i][c] += learningRate * predictRegressionTree(tree, X[i]);
      }
    }
    stages.push(stageTrees);
  }

  return { algorithm: 'gradient_boosting', numClasses, learningRate, initLogits, stages };
}

export function predictGradientBoostingProbs(model: GradientBoostingModel, x: number[]): number[] {
  const logits = [...model.initLogits];
  for (const stageTrees of model.stages) {
    for (let c = 0; c < model.numClasses; c++) {
      logits[c] += model.learningRate * predictRegressionTree(stageTrees[c], x);
    }
  }
  return softmax(logits);
}

// Unified prediction dispatcher
export type AnyTrainedModel =
  | { algorithm: 'decision_tree'; numClasses: number; tree: TreeNode }
  | RandomForestModel
  | LogisticRegressionModel
  | GradientBoostingModel;

export function predictProbs(model: AnyTrainedModel, x: number[]): number[] {
  switch (model.algorithm) {
    case 'decision_tree':
      return predictTreeProbs(model.tree, x);
    case 'random_forest':
      return predictRandomForestProbs(model, x);
    case 'logistic_regression':
      return predictLogisticProbs(model, x);
    case 'gradient_boosting':
      return predictGradientBoostingProbs(model, x);
  }
}
