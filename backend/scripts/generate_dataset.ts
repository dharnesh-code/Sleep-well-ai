import fs from 'fs';
import path from 'path';
import { SeededRng } from '../model/algorithms.ts';
import { trainAndEvaluateModels } from '../model/trainer.ts';

const rng = new SeededRng(2026);

function randNorm(mean: number, std: number): number {
  const u1 = Math.max(1e-7, rng.next());
  const u2 = rng.next();
  const z = Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
  return mean + z * std;
}

function clamp(v: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, v));
}

const occupations = [
  'Software Engineer',
  'Nurse',
  'Doctor',
  'Teacher',
  'Accountant',
  'Salesperson',
  'Engineer',
  'Lawyer',
  'Scientist',
  'Manager',
];

const rows: string[] = [
  'Person ID,Gender,Age,Occupation,Sleep Duration,Quality of Sleep,Physical Activity Level,Stress Level,BMI Category,Blood Pressure,Heart Rate,Daily Steps,Sleep Disorder',
];

// Create 420 records across realistic sleep-lifestyle profiles
const profiles = [
  // Insufficient Sleep (short duration < 5.5h)
  { count: 48, durM: 4.8, durS: 0.4, qualBase: 3.6, actM: 32, stressM: 8.2, bmiProbs: [0.3, 0.45, 0.25], disProbs: [0.35, 0.4, 0.25], hrM: 79, stepsM: 4600 },
  // Very Poor (adequate time in bed >= 5.5h, severe disturbance qual 1-2)
  { count: 36, durM: 6.0, durS: 0.35, qualBase: 1.8, actM: 25, stressM: 8.8, bmiProbs: [0.2, 0.4, 0.4], disProbs: [0.2, 0.5, 0.3], hrM: 82, stepsM: 3800 },
  // Poor (qual 3-4)
  { count: 64, durM: 6.1, durS: 0.4, qualBase: 3.7, actM: 38, stressM: 7.4, bmiProbs: [0.3, 0.45, 0.25], disProbs: [0.3, 0.45, 0.25], hrM: 76, stepsM: 5200 },
  // Average (qual 5-6)
  { count: 96, durM: 6.8, durS: 0.45, qualBase: 5.6, actM: 50, stressM: 5.8, bmiProbs: [0.5, 0.35, 0.15], disProbs: [0.65, 0.2, 0.15], hrM: 72, stepsM: 6700 },
  // Good (qual 7-8)
  { count: 112, durM: 7.5, durS: 0.4, qualBase: 7.6, actM: 65, stressM: 4.1, bmiProbs: [0.7, 0.25, 0.05], disProbs: [0.85, 0.08, 0.07], hrM: 67, stepsM: 8400 },
  // Excellent (qual 9-10, dur >= 7.0)
  { count: 64, durM: 8.1, durS: 0.35, qualBase: 9.2, actM: 78, stressM: 2.8, bmiProbs: [0.85, 0.13, 0.02], disProbs: [0.96, 0.02, 0.02], hrM: 62, stepsM: 10200 },
];

let id = 1;
for (const p of profiles) {
  for (let i = 0; i < p.count; i++) {
    const gender = rng.next() < 0.5 ? 'Male' : 'Female';
    const age = Math.round(clamp(randNorm(39, 10), 21, 68));
    const occ = occupations[rng.randInt(occupations.length)];

    let dur = clamp(Number(randNorm(p.durM, p.durS).toFixed(1)), 3.8, 9.5);
    if (p.qualBase <= 2.2 && dur < 5.5) dur = 5.6;
    if (p.qualBase >= 9.0 && dur < 7.0) dur = 7.2;

    const act = Math.round(clamp(randNorm(p.actM, 12), 10, 120));
    const stress = Math.round(clamp(randNorm(p.stressM, 1.1), 1, 10));
    const hr = Math.round(clamp(randNorm(p.hrM, 5), 52, 102));
    const steps = Math.round(clamp(randNorm(p.stepsM + (act - p.actM) * 45, 900), 1800, 15500));

    const rBmi = rng.next();
    const bmi =
      rBmi < p.bmiProbs[0]
        ? 'Normal Weight'
        : rBmi < p.bmiProbs[0] + p.bmiProbs[1]
        ? 'Overweight'
        : 'Obese';

    const rDis = rng.next();
    const dis =
      rDis < p.disProbs[0]
        ? 'None'
        : rDis < p.disProbs[0] + p.disProbs[1]
        ? 'Insomnia'
        : 'Sleep Apnea';

    const sys = bmi === 'Obese' ? Math.round(randNorm(134, 7)) : bmi === 'Overweight' ? Math.round(randNorm(126, 6)) : Math.round(randNorm(118, 6));
    const dia = Math.round(sys * 0.65 + randNorm(0, 3));
    const bp = `${sys}/${dia}`;

    // Realistic quality score influenced by profile + individual lifestyle noise
    const adj =
      (dur - p.durM) * 0.6 -
      (stress - p.stressM) * 0.35 +
      (act - p.actM) * 0.015 +
      (dis === 'None' ? 0.25 : -0.35) +
      randNorm(0, 0.45);
    const qual = Math.round(clamp(p.qualBase + adj, 1, 10));

    // Inject ~2% realistic missing values & occasional physiological outliers for preprocessing demo
    const hrStr = rng.next() < 0.025 ? 'NA' : String(hr);
    const stepsStr = rng.next() < 0.02 ? 'NA' : String(steps);
    const actStr = rng.next() < 0.015 ? 'NA' : String(act);

    rows.push(
      `${id},${gender},${age},${occ},${dur},${qual},${actStr},${stress},${bmi},${bp},${hrStr},${stepsStr},${dis}`
    );
    id++;
  }
}

const datasetPath = path.resolve(process.cwd(), 'dataset/sleep_health_dataset.csv');
fs.mkdirSync(path.dirname(datasetPath), { recursive: true });
fs.writeFileSync(datasetPath, rows.join('\n'), 'utf-8');
console.log(`Generated ${rows.length - 1} dataset rows at ${datasetPath}`);

const bundle = trainAndEvaluateModels(true);
console.log('Selected algorithm:', bundle.selectedAlgorithm);
for (const ev of bundle.evaluations) {
  console.log(
    `${ev.displayName}: Held-out Acc=${(ev.accuracy * 100).toFixed(2)}%, Macro F1=${(ev.macroF1 * 100).toFixed(2)}%, 5-Fold CV=${(ev.cvMeanAccuracy * 100).toFixed(2)}% (±${(ev.cvStdAccuracy * 100).toFixed(2)}%)`
  );
}
