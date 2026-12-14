import { ModelInputFeatures } from '../model/types.ts';

export interface SleepAssessmentInput {
  // Personal information
  age: number;
  gender: 'Male' | 'Female' | 'Prefer not to say' | 'Other';
  heightCm: number;
  weightKg: number;
  bmiCategory: 'Normal Weight' | 'Overweight' | 'Obese';

  // Sleep parameters
  sleepDuration: number; // hours (3.0 - 12.0)
  selfRatedSleepQuality: number; // 1 - 10 (NOT passed to ML model to prevent leakage)
  sleepConsistency: 'Consistent' | 'Moderately Variable' | 'Irregular';
  sleepInterruptions: number; // awakenings per night (0 - 10)
  timeToFallAsleepMin: number; // sleep latency in minutes (0 - 120)
  bedtime: string; // HH:MM
  wakeUpTime: string; // HH:MM
  daytimeSleepiness: number; // 1 - 10

  // Lifestyle parameters
  physicalActivityMinutes: number; // min/day (0 - 180)
  dailySteps: number; // steps/day (500 - 25000)
  stressLevel: number; // 1 - 10
  caffeineCups: number; // cups/day (0 - 10)
  screenTimeBeforeBedMin: number; // min (0 - 240)
  alcoholConsumption: 'None' | 'Occasional' | 'Moderate' | 'Frequent';
  smokingStatus: 'Non-smoker' | 'Former smoker' | 'Current smoker';

  // Health-related parameters (optional)
  restingHeartRate: number | null; // bpm (40 - 130)
  knownSleepDisorder: 'None' | 'Insomnia' | 'Sleep Apnea' | 'Unsure';
  existingHealthConcerns: string;

  // Sleep environment
  noiseLevel: 'Quiet' | 'Moderate' | 'Noisy';
  roomTemperatureC: number; // 12 - 32 C
  lightingConditions: 'Dark' | 'Dim' | 'Bright';
  sleepingEnvironment: 'Private Bedroom' | 'Shared Bedroom' | 'Dorm / Shared Living' | 'Shift-Work Setup';

  consentAccepted: boolean;
}

export interface SleepScoreComponent {
  id: string;
  label: string;
  score: number;
  maxScore: number;
  summary: string;
}

export interface SleepHealthScoreResult {
  overallScore: number; // 0-100
  band: 'Optimal' | 'Good' | 'Moderate' | 'Needs Attention';
  isClinicallyValidated: false;
  disclaimer: string;
  components: SleepScoreComponent[];
  positiveIndicators: string[];
  areasForImprovement: string[];
  scoringFormulaExplanation: string;
}

export function validateAssessmentInput(raw: unknown): {
  valid: boolean;
  errors: string[];
  data?: SleepAssessmentInput;
} {
  if (!raw || typeof raw !== 'object') {
    return { valid: false, errors: ['Request body must be a JSON object.'] };
  }
  const b = raw as Record<string, unknown>;
  const errors: string[] = [];

  const num = (key: string, min: number, max: number, required = true): number | null => {
    const v = b[key];
    if (v === null || v === undefined || v === '') {
      if (required) errors.push(`${key} is required.`);
      return null;
    }
    const n = Number(v);
    if (!Number.isFinite(n) || n < min || n > max) {
      errors.push(`${key} must be between ${min} and ${max}.`);
      return null;
    }
    return n;
  };

  const age = num('age', 18, 100);
  const heightCm = num('heightCm', 120, 230);
  const weightKg = num('weightKg', 35, 250);
  const sleepDuration = num('sleepDuration', 2.5, 14);
  const selfRatedSleepQuality = num('selfRatedSleepQuality', 1, 10);
  const sleepInterruptions = num('sleepInterruptions', 0, 15);
  const timeToFallAsleepMin = num('timeToFallAsleepMin', 0, 180);
  const daytimeSleepiness = num('daytimeSleepiness', 1, 10);
  const physicalActivityMinutes = num('physicalActivityMinutes', 0, 240);
  const dailySteps = num('dailySteps', 0, 35000);
  const stressLevel = num('stressLevel', 1, 10);
  const caffeineCups = num('caffeineCups', 0, 12);
  const screenTimeBeforeBedMin = num('screenTimeBeforeBedMin', 0, 300);
  const restingHeartRate = num('restingHeartRate', 38, 140, false);
  const roomTemperatureC = num('roomTemperatureC', 10, 35);

  if (b.consentAccepted !== true) {
    errors.push('User consent for educational sleep assessment analysis is required.');
  }

  const timeRe = /^([01]\d|2[0-3]):([0-5]\d)$/;
  const bedtime = typeof b.bedtime === 'string' && timeRe.test(b.bedtime) ? b.bedtime : '';
  const wakeUpTime = typeof b.wakeUpTime === 'string' && timeRe.test(b.wakeUpTime) ? b.wakeUpTime : '';
  if (!bedtime) errors.push('bedtime must be in HH:MM (24-hour) format.');
  if (!wakeUpTime) errors.push('wakeUpTime must be in HH:MM (24-hour) format.');

  if (errors.length > 0) {
    return { valid: false, errors };
  }

  // Compute BMI category transparently if height/weight provided, or trust explicit selection
  const bmi = weightKg! / ((heightCm! / 100) ** 2);
  const derivedBmi: 'Normal Weight' | 'Overweight' | 'Obese' =
    bmi >= 30 ? 'Obese' : bmi >= 25 ? 'Overweight' : 'Normal Weight';

  const validBmi =
    b.bmiCategory === 'Normal Weight' || b.bmiCategory === 'Overweight' || b.bmiCategory === 'Obese'
      ? b.bmiCategory
      : derivedBmi;

  const gender: SleepAssessmentInput['gender'] =
    b.gender === 'Male' || b.gender === 'Female' || b.gender === 'Other' || b.gender === 'Prefer not to say'
      ? b.gender
      : 'Prefer not to say';

  const sleepConsistency: SleepAssessmentInput['sleepConsistency'] =
    b.sleepConsistency === 'Consistent' ||
    b.sleepConsistency === 'Moderately Variable' ||
    b.sleepConsistency === 'Irregular'
      ? b.sleepConsistency
      : 'Moderately Variable';

  const alcoholConsumption: SleepAssessmentInput['alcoholConsumption'] =
    b.alcoholConsumption === 'None' ||
    b.alcoholConsumption === 'Occasional' ||
    b.alcoholConsumption === 'Moderate' ||
    b.alcoholConsumption === 'Frequent'
      ? b.alcoholConsumption
      : 'None';

  const smokingStatus: SleepAssessmentInput['smokingStatus'] =
    b.smokingStatus === 'Non-smoker' ||
    b.smokingStatus === 'Former smoker' ||
    b.smokingStatus === 'Current smoker'
      ? b.smokingStatus
      : 'Non-smoker';

  const knownSleepDisorder: SleepAssessmentInput['knownSleepDisorder'] =
    b.knownSleepDisorder === 'None' ||
    b.knownSleepDisorder === 'Insomnia' ||
    b.knownSleepDisorder === 'Sleep Apnea' ||
    b.knownSleepDisorder === 'Unsure'
      ? b.knownSleepDisorder
      : 'None';

  const noiseLevel: SleepAssessmentInput['noiseLevel'] =
    b.noiseLevel === 'Quiet' || b.noiseLevel === 'Moderate' || b.noiseLevel === 'Noisy'
      ? b.noiseLevel
      : 'Quiet';

  const lightingConditions: SleepAssessmentInput['lightingConditions'] =
    b.lightingConditions === 'Dark' || b.lightingConditions === 'Dim' || b.lightingConditions === 'Bright'
      ? b.lightingConditions
      : 'Dark';

  const sleepingEnvironment: SleepAssessmentInput['sleepingEnvironment'] =
    b.sleepingEnvironment === 'Private Bedroom' ||
    b.sleepingEnvironment === 'Shared Bedroom' ||
    b.sleepingEnvironment === 'Dorm / Shared Living' ||
    b.sleepingEnvironment === 'Shift-Work Setup'
      ? b.sleepingEnvironment
      : 'Private Bedroom';

  return {
    valid: true,
    errors: [],
    data: {
      age: age!,
      gender,
      heightCm: heightCm!,
      weightKg: weightKg!,
      bmiCategory: validBmi,
      sleepDuration: sleepDuration!,
      selfRatedSleepQuality: selfRatedSleepQuality!,
      sleepConsistency,
      sleepInterruptions: sleepInterruptions!,
      timeToFallAsleepMin: timeToFallAsleepMin!,
      bedtime,
      wakeUpTime,
      daytimeSleepiness: daytimeSleepiness!,
      physicalActivityMinutes: physicalActivityMinutes!,
      dailySteps: dailySteps!,
      stressLevel: stressLevel!,
      caffeineCups: caffeineCups!,
      screenTimeBeforeBedMin: screenTimeBeforeBedMin!,
      alcoholConsumption,
      smokingStatus,
      restingHeartRate,
      knownSleepDisorder,
      existingHealthConcerns: typeof b.existingHealthConcerns === 'string' ? b.existingHealthConcerns.slice(0, 400) : '',
      noiseLevel,
      roomTemperatureC: roomTemperatureC!,
      lightingConditions,
      sleepingEnvironment,
      consentAccepted: true,
    },
  };
}

export function extractModelSupportedFeatures(input: SleepAssessmentInput): ModelInputFeatures {
  // Strictly pass ONLY features that the trained ML pipeline supports (never selfRatedSleepQuality)
  return {
    age: input.age,
    gender: input.gender === 'Prefer not to say' || input.gender === 'Other' ? '' : input.gender,
    sleepDuration: input.sleepDuration,
    physicalActivityLevel: input.physicalActivityMinutes,
    stressLevel: input.stressLevel,
    bmiCategory: input.bmiCategory,
    heartRate: input.restingHeartRate,
    dailySteps: input.dailySteps,
    sleepDisorder: input.knownSleepDisorder === 'Unsure' ? 'None' : input.knownSleepDisorder,
  };
}

export function computeSleepHealthScore(input: SleepAssessmentInput): SleepHealthScoreResult {
  // 1. Sleep Duration (0 - 25 points)
  let durationScore = 25;
  if (input.sleepDuration >= 7.0 && input.sleepDuration <= 9.0) {
    durationScore = 25;
  } else if (input.sleepDuration < 7.0) {
    durationScore = Math.max(0, Math.round(25 - (7.0 - input.sleepDuration) * 7.5));
  } else {
    durationScore = Math.max(10, Math.round(25 - (input.sleepDuration - 9.0) * 5));
  }

  // 2. Sleep Consistency (0 - 20 points)
  const consistencyScore =
    input.sleepConsistency === 'Consistent' ? 20 : input.sleepConsistency === 'Moderately Variable' ? 12 : 5;

  // 3. Sleep Interruptions & Onset Latency (0 - 20 points)
  const interruptionPenalty = Math.min(12, input.sleepInterruptions * 3);
  const latencyPenalty =
    input.timeToFallAsleepMin <= 20 ? 0 : Math.min(8, Math.round((input.timeToFallAsleepMin - 20) / 8));
  const continuityScore = Math.max(0, 20 - interruptionPenalty - latencyPenalty);

  // 4. Subjective Quality & Daytime Alertness (0 - 15 points)
  const qualPart = ((input.selfRatedSleepQuality - 1) / 9) * 8;
  const alertnessPart = ((10 - input.daytimeSleepiness) / 9) * 7;
  const restorativeScore = Math.round(qualPart + alertnessPart);

  // 5. Lifestyle & Sleep Environment (0 - 20 points)
  let lifestyleEnv = 0;
  // Physical activity / steps (0-5)
  if (input.physicalActivityMinutes >= 45 || input.dailySteps >= 7500) lifestyleEnv += 5;
  else if (input.physicalActivityMinutes >= 25 || input.dailySteps >= 5000) lifestyleEnv += 3;
  else lifestyleEnv += 1;

  // Stress (0-5)
  if (input.stressLevel <= 3) lifestyleEnv += 5;
  else if (input.stressLevel <= 6) lifestyleEnv += 3;
  else lifestyleEnv += 1;

  // Evening stimulants & screens (0-5)
  let habitPts = 5;
  if (input.caffeineCups >= 4) habitPts -= 2;
  else if (input.caffeineCups >= 2) habitPts -= 1;
  if (input.screenTimeBeforeBedMin >= 60) habitPts -= 2;
  else if (input.screenTimeBeforeBedMin >= 30) habitPts -= 1;
  if (input.alcoholConsumption === 'Moderate' || input.alcoholConsumption === 'Frequent') habitPts -= 1;
  lifestyleEnv += Math.max(0, habitPts);

  // Environment (0-5)
  let envPts = 5;
  if (input.noiseLevel === 'Noisy') envPts -= 2;
  else if (input.noiseLevel === 'Moderate') envPts -= 1;
  if (input.lightingConditions === 'Bright') envPts -= 2;
  else if (input.lightingConditions === 'Dim') envPts -= 0.5;
  if (input.roomTemperatureC < 15.5 || input.roomTemperatureC > 22) envPts -= 1.5;
  lifestyleEnv += Math.max(0, Math.round(envPts));

  const overallScore = Math.min(
    100,
    Math.max(0, durationScore + consistencyScore + continuityScore + restorativeScore + lifestyleEnv)
  );

  const band: SleepHealthScoreResult['band'] =
    overallScore >= 80
      ? 'Optimal'
      : overallScore >= 65
      ? 'Good'
      : overallScore >= 45
      ? 'Moderate'
      : 'Needs Attention';

  const positiveIndicators: string[] = [];
  const areasForImprovement: string[] = [];

  if (input.sleepDuration >= 7 && input.sleepDuration <= 9) {
    positiveIndicators.push(`Sleep duration (${input.sleepDuration} h) aligns with the 7–9 hour adult guideline.`);
  } else {
    areasForImprovement.push(
      input.sleepDuration < 7
        ? `Sleep duration (${input.sleepDuration} h) is below the 7-hour adult recommendation.`
        : `Long sleep duration (${input.sleepDuration} h) exceeds typical 7–9 hour ranges.`
    );
  }

  if (input.sleepConsistency === 'Consistent') {
    positiveIndicators.push('Consistent bedtime and wake schedule supports circadian rhythm stability.');
  } else {
    areasForImprovement.push(`Schedule variability (${input.sleepConsistency}) may desynchronize circadian timing.`);
  }

  if (input.sleepInterruptions <= 1 && input.timeToFallAsleepMin <= 20) {
    positiveIndicators.push('Low nighttime awakenings and healthy sleep onset latency (≤20 min).');
  } else {
    if (input.sleepInterruptions >= 2) {
      areasForImprovement.push(`Frequent nighttime awakenings (${input.sleepInterruptions}/night) fragment sleep cycles.`);
    }
    if (input.timeToFallAsleepMin > 25) {
      areasForImprovement.push(`Extended time to fall asleep (${input.timeToFallAsleepMin} min).`);
    }
  }

  if (input.physicalActivityMinutes >= 30 || input.dailySteps >= 7000) {
    positiveIndicators.push(`Active daily routine (${input.physicalActivityMinutes} min, ${input.dailySteps.toLocaleString()} steps).`);
  } else {
    areasForImprovement.push('Low daily physical activity may reduce slow-wave sleep drive.');
  }

  if (input.stressLevel >= 7) {
    areasForImprovement.push(`Elevated stress (${input.stressLevel}/10) can heighten evening arousal.`);
  } else if (input.stressLevel <= 4) {
    positiveIndicators.push(`Well-managed stress levels (${input.stressLevel}/10).`);
  }

  if (input.screenTimeBeforeBedMin >= 45) {
    areasForImprovement.push(`Pre-bed screen exposure (${input.screenTimeBeforeBedMin} min) may delay melatonin release.`);
  }
  if (input.caffeineCups >= 3) {
    areasForImprovement.push(`Higher caffeine intake (${input.caffeineCups} cups/day) can interfere with adenosine sleep pressure.`);
  }
  if (input.noiseLevel === 'Noisy' || input.lightingConditions === 'Bright' || input.roomTemperatureC > 22) {
    areasForImprovement.push('Bedroom environment (noise, light, or temperature) could be made more sleep-conducive.');
  }

  return {
    overallScore,
    band,
    isClinicallyValidated: false,
    disclaimer:
      'This 0–100 Sleep Health Score is a transparent educational composite index based on public sleep-hygiene guidelines. It is distinct from the ML model prediction and is NOT a validated clinical diagnostic score.',
    components: [
      {
        id: 'duration',
        label: 'Sleep Duration',
        score: durationScore,
        maxScore: 25,
        summary: `${input.sleepDuration} hours/night (optimal 7–9 h)`,
      },
      {
        id: 'consistency',
        label: 'Sleep Consistency',
        score: consistencyScore,
        maxScore: 20,
        summary: `${input.sleepConsistency} schedule (${input.bedtime} – ${input.wakeUpTime})`,
      },
      {
        id: 'continuity',
        label: 'Sleep Continuity',
        score: continuityScore,
        maxScore: 20,
        summary: `${input.sleepInterruptions} awakenings · ${input.timeToFallAsleepMin} min onset`,
      },
      {
        id: 'restorative',
        label: 'Restorative Quality & Alertness',
        score: restorativeScore,
        maxScore: 15,
        summary: `Quality ${input.selfRatedSleepQuality}/10 · Daytime sleepiness ${input.daytimeSleepiness}/10`,
      },
      {
        id: 'lifestyle_env',
        label: 'Lifestyle & Environment',
        score: lifestyleEnv,
        maxScore: 20,
        summary: `Activity ${input.physicalActivityMinutes}m · Stress ${input.stressLevel}/10 · Room ${input.roomTemperatureC}°C`,
      },
    ],
    positiveIndicators,
    areasForImprovement,
    scoringFormulaExplanation:
      'Computed deterministically out of 100 points: Sleep Duration (25 pts) + Sleep Consistency (20 pts) + Sleep Continuity & Latency (20 pts) + Restorative Quality & Daytime Alertness (15 pts) + Lifestyle & Bedroom Environment (20 pts).',
  };
}
