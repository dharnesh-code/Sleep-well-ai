import { retrieveRelevantPassages } from '../rag/retrieval.ts';
import { keywordFallbackSearch, StoredChunkWithMeta } from '../rag/vector_store.ts';
import { SleepAssessmentInput } from './sleep_assessment.ts';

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

async function fetchEvidencePassage(query: string): Promise<StoredChunkWithMeta | null> {
  try {
    const res = await retrieveRelevantPassages(query, 2, 0.35);
    if (res.passages.length > 0) return res.passages[0];
  } catch {
    // Fallback strictly to stored SQLite documents via lexical matching (never fabricated citations)
  }
  const lexical = keywordFallbackSearch(query, 1);
  return lexical.length > 0 && lexical[0].similarity > 0 ? lexical[0] : null;
}

export async function analyzeContributingFactors(
  input: SleepAssessmentInput
): Promise<ContributingFactorItem[]> {
  const factors: Array<{
    id: string;
    factorName: string;
    recordedValue: string;
    whyItMayAffectSleep: string;
    potentialImpact: 'Low' | 'Moderate' | 'High';
    ragQuery: string;
    suggestedMeasure: string;
  }> = [];

  if (input.sleepDuration < 7.0) {
    factors.push({
      id: 'insufficient_duration',
      factorName: 'Insufficient Sleep Duration',
      recordedValue: `${input.sleepDuration} hours/night`,
      whyItMayAffectSleep:
        'Consistently sleeping below the 7-hour adult guideline may limit full progression through deep slow-wave and REM cycles, contributing to accumulated sleep debt and daytime fatigue.',
      potentialImpact: input.sleepDuration < 5.5 ? 'High' : 'Moderate',
      ragQuery: 'recommended adult sleep duration insufficient sleep REM deep sleep',
      suggestedMeasure:
        'Gradually shift your bedtime earlier by 15–20 minutes every few nights to allow a 7–8 hour sleep opportunity.',
    });
  }

  if (input.stressLevel >= 6) {
    factors.push({
      id: 'high_stress',
      factorName: 'Elevated Stress & Evening Arousal',
      recordedValue: `${input.stressLevel} / 10 stress level`,
      whyItMayAffectSleep:
        'Elevated psychological stress can activate sympathetic nervous system arousal and stress hormones, which may make it harder to transition smoothly into restful sleep.',
      potentialImpact: input.stressLevel >= 8 ? 'High' : 'Moderate',
      ragQuery: 'stress cortisol psychological arousal nighttime awakenings relaxation',
      suggestedMeasure:
        'Practice a 15-minute calming wind-down routine (slow breathing, journaling next-day tasks, or light reading) before getting into bed.',
    });
  }

  if (input.sleepConsistency !== 'Consistent') {
    factors.push({
      id: 'irregular_schedule',
      factorName: 'Irregular Sleep Schedule',
      recordedValue: `${input.sleepConsistency} (${input.bedtime} – ${input.wakeUpTime})`,
      whyItMayAffectSleep:
        'Shifting bedtimes and wake-up times can desynchronize your internal circadian clock from light and behavioral cues, potentially reducing sleep efficiency.',
      potentialImpact: input.sleepConsistency === 'Irregular' ? 'High' : 'Moderate',
      ragQuery: 'irregular sleep schedule circadian rhythm social jetlag consistent wake time',
      suggestedMeasure:
        'Aim to wake up within the same 30-minute window every morning—including weekends—and get bright daylight shortly after waking.',
    });
  }

  if (input.screenTimeBeforeBedMin >= 30) {
    factors.push({
      id: 'screen_exposure',
      factorName: 'Pre-Bedtime Screen Exposure',
      recordedValue: `${input.screenTimeBeforeBedMin} minutes before bed`,
      whyItMayAffectSleep:
        'Bright short-wavelength screen light and mentally engaging digital content before bedtime may delay natural melatonin onset and shift sleep timing later.',
      potentialImpact: input.screenTimeBeforeBedMin >= 60 ? 'High' : 'Moderate',
      ragQuery: 'evening screen time blue light melatonin suppression bedtime',
      suggestedMeasure:
        'Create a 30–60 minute screen-free buffer before sleep, or switch devices to dim warm audio/offline rest.',
    });
  }

  if (input.caffeineCups >= 2) {
    factors.push({
      id: 'caffeine_intake',
      factorName: 'Caffeine Consumption',
      recordedValue: `${input.caffeineCups} cups/day`,
      whyItMayAffectSleep:
        'Caffeine blocks adenosine receptors that build sleep pressure; with a multi-hour half-life, afternoon or high daily intake may reduce deep slow-wave sleep.',
      potentialImpact: input.caffeineCups >= 4 ? 'High' : 'Low',
      ragQuery: 'caffeine adenosine receptors half-life deep slow-wave sleep',
      suggestedMeasure:
        'Keep total daily caffeine moderate and avoid caffeinated beverages within 6–8 hours of your target bedtime.',
    });
  }

  if (input.sleepInterruptions >= 2 || input.timeToFallAsleepMin > 25) {
    factors.push({
      id: 'sleep_fragmentation',
      factorName: 'Frequent Nighttime Awakenings or Delayed Onset',
      recordedValue: `${input.sleepInterruptions} awakenings · ${input.timeToFallAsleepMin} min to fall asleep`,
      whyItMayAffectSleep:
        'Repeated nighttime awakenings or prolonged sleep onset latency can fragment sleep continuity and limit sustained time in restorative sleep stages.',
      potentialImpact: input.sleepInterruptions >= 3 || input.timeToFallAsleepMin >= 45 ? 'High' : 'Moderate',
      ragQuery: 'frequent nighttime awakenings sleep latency stimulus control continuity',
      suggestedMeasure:
        'If awake in bed for more than ~20 minutes, step into dim light for a calm quiet activity and return to bed only when drowsy.',
    });
  }

  if (input.physicalActivityMinutes < 30 || input.dailySteps < 5000) {
    factors.push({
      id: 'low_activity',
      factorName: 'Low Daily Physical Activity',
      recordedValue: `${input.physicalActivityMinutes} min/day · ${input.dailySteps.toLocaleString()} steps`,
      whyItMayAffectSleep:
        'Lower daytime movement can reduce natural homeostatic sleep drive and slow-wave sleep depth.',
      potentialImpact: input.physicalActivityMinutes < 15 && input.dailySteps < 3500 ? 'Moderate' : 'Low',
      ragQuery: 'physical activity moderate exercise daily steps slow-wave sleep',
      suggestedMeasure:
        'Incorporate 20–30 minutes of daytime walking or moderate movement, finishing vigorous workouts at least 1–2 hours before bed.',
    });
  }

  if (
    input.noiseLevel !== 'Quiet' ||
    input.lightingConditions !== 'Dark' ||
    input.roomTemperatureC < 15.5 ||
    input.roomTemperatureC > 21.5
  ) {
    factors.push({
      id: 'sleep_environment',
      factorName: 'Suboptimal Sleep Environment',
      recordedValue: `${input.roomTemperatureC}°C · ${input.noiseLevel} noise · ${input.lightingConditions} lighting`,
      whyItMayAffectSleep:
        'Excess warmth, ambient noise, or room light can interfere with thermoregulation and trigger subtle micro-arousals during sleep.',
      potentialImpact:
        input.noiseLevel === 'Noisy' || input.lightingConditions === 'Bright' || input.roomTemperatureC > 24
          ? 'High'
          : 'Moderate',
      ragQuery: 'bedroom temperature thermoregulation noise lighting dark quiet sleep environment',
      suggestedMeasure:
        'Target a cool (16–19°C / 60–67°F), dark, and quiet bedroom using blackout shades, breathable bedding, or steady low-level masking sound.',
    });
  }

  if (
    input.alcoholConsumption === 'Moderate' ||
    input.alcoholConsumption === 'Frequent' ||
    input.smokingStatus === 'Current smoker' ||
    input.knownSleepDisorder !== 'None' ||
    input.daytimeSleepiness >= 7
  ) {
    factors.push({
      id: 'lifestyle_disturbances',
      factorName: 'Possible Lifestyle or Symptom-Related Sleep Disturbances',
      recordedValue: `Alcohol: ${input.alcoholConsumption} · Smoking: ${input.smokingStatus} · Sleepiness: ${input.daytimeSleepiness}/10`,
      whyItMayAffectSleep:
        'Alcohol near bedtime can trigger rebound nighttime awakenings, nicotine acts as a stimulant, and marked daytime sleepiness or breathing-related symptoms warrant professional evaluation.',
      potentialImpact: input.knownSleepDisorder !== 'None' || input.daytimeSleepiness >= 8 ? 'High' : 'Moderate',
      ragQuery: 'alcohol nicotine sleep apnea insomnia warning signs daytime sleepiness medical evaluation',
      suggestedMeasure:
        'Avoid alcohol within 3–4 hours of bedtime, limit evening nicotine, and discuss persistent sleepiness or snoring with a qualified healthcare clinician.',
    });
  }

  // Ground each factor with actual retrieved document text & exact source citation
  const enriched: ContributingFactorItem[] = [];
  for (const f of factors) {
    const passage = await fetchEvidencePassage(f.ragQuery);
    enriched.push({
      id: f.id,
      factorName: f.factorName,
      recordedValue: f.recordedValue,
      whyItMayAffectSleep: f.whyItMayAffectSleep,
      potentialImpact: f.potentialImpact,
      retrievedHealthInfo: passage
        ? passage.content
        : 'No matching passage was retrieved from the current knowledge base for this specific factor.',
      sourceCitation: passage
        ? `${passage.title} — ${passage.source}${passage.pageNumber ? ` (p. ${passage.pageNumber})` : ''}`
        : 'Internal knowledge base unavailable for this factor',
      suggestedMeasure: f.suggestedMeasure,
    });
  }

  return enriched;
}

export async function generatePersonalizedRecommendations(
  input: SleepAssessmentInput,
  factors: ContributingFactorItem[]
): Promise<PersonalizedRecommendationItem[]> {
  const candidates: Array<{
    id: string;
    title: string;
    priority: 'High' | 'Medium' | 'Foundational';
    whyItMatters: string;
    suggestedMeasure: string;
    ragQuery: string;
    expectedBenefit: string;
  }> = [];

  if (input.sleepConsistency !== 'Consistent' || input.sleepDuration < 7.0) {
    candidates.push({
      id: 'rec_schedule',
      title: 'Maintain a Consistent Sleep-Wake Schedule',
      priority: 'High',
      whyItMatters:
        'Your recorded schedule and duration indicate potential circadian misalignment or insufficient sleep opportunity.',
      suggestedMeasure:
        'Set a fixed wake-up time 7 days a week and plan a bedtime that provides a 7–8.5 hour sleep window, pairing mornings with 20–30 minutes of natural daylight.',
      ragQuery: 'consistent wake-up time bedtime circadian rhythm morning daylight',
      expectedBenefit:
        'May gradually stabilize your biological clock, ease sleep onset, and improve daytime alertness over 1–3 weeks.',
    });
  }

  if (input.stressLevel >= 6 || input.timeToFallAsleepMin > 25) {
    candidates.push({
      id: 'rec_winddown',
      title: 'Develop a Structured 30-Minute Bedtime Wind-Down Routine',
      priority: 'High',
      whyItMatters:
        'Elevated stress or longer sleep onset latency suggests your nervous system may benefit from a clearer transition out of daytime alertness.',
      suggestedMeasure:
        'Reserve the final 30–45 minutes before bed for dim lighting, slow diaphragmatic breathing, gentle stretching, or reading—keeping work and problem-solving out of the bedroom.',
      ragQuery: 'wind-down routine relaxation breathing stimulus control hyperarousal',
      expectedBenefit:
        'May help lower evening physiological arousal and shorten the time needed to fall asleep.',
    });
  }

  if (input.caffeineCups >= 2) {
    candidates.push({
      id: 'rec_caffeine',
      title: 'Set an Afternoon Caffeine Cutoff',
      priority: input.caffeineCups >= 4 ? 'High' : 'Medium',
      whyItMatters:
        `With ${input.caffeineCups} cups/day, residual caffeine in the evening can block adenosine receptors even if you feel tired.`,
      suggestedMeasure:
        'Shift caffeinated coffee, tea, or energy drinks to morning hours and switch to decaffeinated or caffeine-free herbal options at least 6–8 hours before bedtime.',
      ragQuery: 'caffeine afternoon evening adenosine deep sleep',
      expectedBenefit:
        'May support smoother sleep initiation and deeper restorative slow-wave sleep stages.',
    });
  }

  if (input.screenTimeBeforeBedMin >= 30) {
    candidates.push({
      id: 'rec_screens',
      title: 'Reduce Bright Screen Exposure Before Bedtime',
      priority: input.screenTimeBeforeBedMin >= 60 ? 'High' : 'Medium',
      whyItMatters:
        `${input.screenTimeBeforeBedMin} minutes of pre-sleep screen use exposes your eyes to alerting blue-wavelength light and stimulating content.`,
      suggestedMeasure:
        'Enable automated night-mode dimming 2 hours prior and put phones or laptops away 30–60 minutes before lights out.',
      ragQuery: 'blue light screens melatonin secretion bedtime routine',
      expectedBenefit:
        'May allow natural evening melatonin rise to occur on schedule without cognitive overstimulation.',
    });
  }

  if (
    input.noiseLevel !== 'Quiet' ||
    input.lightingConditions !== 'Dark' ||
    input.roomTemperatureC < 15.5 ||
    input.roomTemperatureC > 21.5
  ) {
    candidates.push({
      id: 'rec_environment',
      title: 'Optimize Bedroom Temperature, Darkness, and Acoustics',
      priority: 'Medium',
      whyItMatters:
        'Your environment settings indicate light, noise, or thermal factors that can disrupt sleep continuity.',
      suggestedMeasure:
        'Cool your sleeping area toward 16–19°C (60–67°F), block external light with curtains or an eye mask, and mask unpredictable noise with steady low-volume sound or earplugs.',
      ragQuery: 'bedroom temperature cool dark quiet blackout curtains noise',
      expectedBenefit:
        'May reduce nighttime micro-awakenings and support natural overnight body temperature regulation.',
    });
  }

  if (input.physicalActivityMinutes < 40 || input.dailySteps < 7000) {
    candidates.push({
      id: 'rec_activity',
      title: 'Increase Daytime Moderate Physical Activity',
      priority: 'Medium',
      whyItMatters:
        `Current activity (${input.physicalActivityMinutes} min, ${input.dailySteps.toLocaleString()} steps) leaves room to strengthen daytime sleep pressure.`,
      suggestedMeasure:
        'Aim for at least 30 minutes of brisk walking or moderate exercise most days, ideally earlier in the day or at least 2 hours prior to sleep.',
      ragQuery: 'physical activity 150 minutes brisk walking slow-wave sleep',
      expectedBenefit:
        'May promote deeper restorative sleep and help buffer daytime stress.',
    });
  }

  // Always include foundational guidance on seeking clinical care for persistent issues
  if (
    factors.some((f) => f.potentialImpact === 'High') ||
    input.knownSleepDisorder !== 'None' ||
    input.daytimeSleepiness >= 7 ||
    candidates.length < 3
  ) {
    candidates.push({
      id: 'rec_clinical_guidance',
      title: 'Track Patterns & Consult a Healthcare Professional When Persistent',
      priority: 'Foundational',
      whyItMatters:
        'Educational assessments cannot diagnose underlying conditions such as sleep apnea, chronic insomnia, or medical contributors to fatigue.',
      suggestedMeasure:
        'Keep a simple 2-week sleep log and speak with a primary care clinician or board-certified sleep specialist if sleep difficulties, loud snoring, or daytime sleepiness persist.',
      ragQuery: 'sleep apnea insomnia medical evaluation healthcare professional polysomnography',
      expectedBenefit:
        'Ensures persistent or concerning symptoms receive safe, evidence-based clinical evaluation rather than guesswork.',
    });
  }

  const recommendations: PersonalizedRecommendationItem[] = [];
  for (const c of candidates) {
    const passage = await fetchEvidencePassage(c.ragQuery);
    recommendations.push({
      id: c.id,
      title: c.title,
      priority: c.priority,
      whyItMatters: c.whyItMatters,
      suggestedMeasure: c.suggestedMeasure,
      supportingSource: passage
        ? `${passage.title} — ${passage.source}`
        : 'No matching document found in current knowledge base',
      retrievedExcerpt: passage
        ? passage.content.length > 240
          ? `${passage.content.slice(0, 240)}...`
          : passage.content
        : '',
      expectedBenefit: c.expectedBenefit,
    });
  }

  return recommendations;
}
