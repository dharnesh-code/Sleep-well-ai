import assert from 'assert';
import { getModelBundle, predictWithModel } from '../model/trainer.ts';
import { chunkTextContextAware } from '../rag/chunking.ts';
import { extractTextFromBuffer } from '../rag/ingestion.ts';
import {
  computeSleepHealthScore,
  extractModelSupportedFeatures,
  validateAssessmentInput,
} from '../services/sleep_assessment.ts';

async function runTests() {
  console.log('1. Verifying ML model bundle & evaluation metrics...');
  const bundle = getModelBundle();
  assert(bundle.evaluations.length === 4, 'Expected 4 evaluated ML models');
  for (const ev of bundle.evaluations) {
    assert(ev.accuracy > 0.5 && ev.accuracy <= 1.0, `Unexpected accuracy for ${ev.displayName}`);
    assert(ev.confusionMatrix.length === 6, 'Expected 6x6 confusion matrix');
  }

  console.log('2. Verifying ML prediction, missing-value imputation & OOD flagging...');
  const validInputCheck = validateAssessmentInput({
    age: 35,
    gender: 'Prefer not to say',
    heightCm: 170,
    weightKg: 70,
    bmiCategory: 'Normal Weight',
    sleepDuration: 4.8,
    selfRatedSleepQuality: 4,
    sleepConsistency: 'Irregular',
    sleepInterruptions: 3,
    timeToFallAsleepMin: 40,
    bedtime: '01:00',
    wakeUpTime: '05:50',
    daytimeSleepiness: 8,
    physicalActivityMinutes: 20,
    dailySteps: 3500,
    stressLevel: 9,
    caffeineCups: 4,
    screenTimeBeforeBedMin: 90,
    alcoholConsumption: 'Occasional',
    smokingStatus: 'Non-smoker',
    restingHeartRate: null,
    knownSleepDisorder: 'None',
    existingHealthConcerns: '',
    noiseLevel: 'Moderate',
    roomTemperatureC: 24,
    lightingConditions: 'Dim',
    sleepingEnvironment: 'Private Bedroom',
    consentAccepted: true,
  });
  assert(validInputCheck.valid && validInputCheck.data, 'Valid input should pass validation');

  const mlInput = extractModelSupportedFeatures(validInputCheck.data);
  const pred = predictWithModel(mlInput);
  assert(pred.imputedFields.includes('heartRate'), 'Null heartRate should be imputed');
  assert(pred.imputedFields.includes('gender'), 'Prefer not to say gender should be imputed');
  assert(pred.predictedCategory === 'Insufficient Sleep', `Expected Insufficient Sleep, got ${pred.predictedCategory}`);

  console.log('3. Verifying invalid input rejection (missing consent & invalid age)...');
  const invalidCheck = validateAssessmentInput({ age: 10, consentAccepted: false });
  assert(!invalidCheck.valid && invalidCheck.errors.length >= 2, 'Invalid inputs must fail validation');

  console.log('4. Verifying transparent Sleep Health Score computation...');
  const score = computeSleepHealthScore(validInputCheck.data);
  assert(score.overallScore >= 0 && score.overallScore <= 100, 'Score must be 0-100');
  assert(score.isClinicallyValidated === false, 'Score must declare non-clinical validation');
  assert(score.components.length === 5, 'Expected 5 score components');

  console.log('5. Verifying multi-format document extraction & context-aware chunking...');
  const htmlDoc = Buffer.from(
    '<html><head><script>alert(1)</script></head><body><h1>Sleep Hygiene</h1><p>Keep a consistent bedtime and wake time every day to support circadian rhythm stability. Avoid caffeine late in the afternoon.</p></body></html>'
  );
  const extracted = await extractTextFromBuffer(htmlDoc, 'guide.html', 'text/html');
  assert(!extracted.text.includes('alert(1)'), 'HTML scripts must be stripped');
  const chunks = chunkTextContextAware(extracted.text, { chunkSize: 300, chunkOverlap: 60 });
  assert(chunks.length >= 1, 'Expected at least 1 chunk');

  console.log('All backend verification assertions passed!');
}

runTests().catch((err) => {
  console.error('Verification failed:', err);
  process.exit(1);
});
