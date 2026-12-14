import { Info, Loader2 } from 'lucide-react';
import { FormEvent, useState } from 'react';
import { api } from '../services/api.ts';
import { SleepAssessmentInput, StoredAssessmentRecord } from '../types/sleep.ts';

interface SleepAssessmentPageProps {
  onSuccess: (record: StoredAssessmentRecord) => void;
}

interface SliderControlProps {
  id: string;
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  unit: string;
  tooltip: string;
  mlSupported?: boolean;
  onChange: (val: number) => void;
}

function SliderControl({
  id,
  label,
  value,
  min,
  max,
  step = 1,
  unit,
  tooltip,
  mlSupported,
  onChange,
}: SliderControlProps) {
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 min-w-0">
          <label htmlFor={id} className="text-sm font-medium text-slate-800">
            {label}
          </label>
          <span title={tooltip} className="text-slate-400 hover:text-slate-700 cursor-help shrink-0">
            <Info className="h-3.5 w-3.5" />
          </span>
          {mlSupported && (
            <span className="text-[11px] text-teal-700 font-medium whitespace-nowrap">
              · ML Input
            </span>
          )}
        </div>
        <span className="font-mono text-sm font-semibold text-[#0f2744] tabular-nums whitespace-nowrap">
          {value} {unit}
        </span>
      </div>
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="clinical-slider w-full"
      />
      <div className="flex items-center justify-between text-[11px] font-mono text-slate-400 tabular-nums">
        <span>
          Min: {min} {unit}
        </span>
        <span>
          Max: {max} {unit}
        </span>
      </div>
      <p className="text-xs text-slate-500 leading-snug">{tooltip}</p>
    </div>
  );
}

const DEFAULT_FORM: SleepAssessmentInput = {
  age: 32,
  gender: 'Female',
  heightCm: 168,
  weightKg: 64,
  bmiCategory: 'Normal Weight',
  sleepDuration: 6.5,
  selfRatedSleepQuality: 6,
  sleepConsistency: 'Moderately Variable',
  sleepInterruptions: 2,
  timeToFallAsleepMin: 25,
  bedtime: '23:30',
  wakeUpTime: '06:30',
  daytimeSleepiness: 5,
  physicalActivityMinutes: 40,
  dailySteps: 6500,
  stressLevel: 6,
  caffeineCups: 2,
  screenTimeBeforeBedMin: 45,
  alcoholConsumption: 'Occasional',
  smokingStatus: 'Non-smoker',
  restingHeartRate: 70,
  knownSleepDisorder: 'None',
  existingHealthConcerns: '',
  noiseLevel: 'Moderate',
  roomTemperatureC: 21,
  lightingConditions: 'Dim',
  sleepingEnvironment: 'Private Bedroom',
  consentAccepted: false,
};

export function SleepAssessmentPage({ onSuccess }: SleepAssessmentPageProps) {
  const [form, setForm] = useState<SleepAssessmentInput>(DEFAULT_FORM);
  const [useHeartRate, setUseHeartRate] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const computedBmi = form.weightKg / ((form.heightCm / 100) ** 2);
  const bmiLabel =
    computedBmi >= 30 ? 'Obese' : computedBmi >= 25 ? 'Overweight' : 'Normal Weight';

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!form.consentAccepted) {
      setError('Please acknowledge the educational data-use consent checkbox before submitting.');
      return;
    }

    if (form.age < 18 || form.age > 100) {
      setError('Age must be between 18 and 100 years.');
      return;
    }

    setSubmitting(true);
    try {
      const payload: SleepAssessmentInput = {
        ...form,
        restingHeartRate: useHeartRate ? form.restingHeartRate : null,
      };
      const saved = await api.submitAssessment(payload);
      onSuccess(saved);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to complete assessment.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-8">
      <div className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#0f2744] text-balance">
            Interactive Sleep Health Assessment
          </h1>
          <p className="mt-1.5 text-sm text-slate-600 max-w-2xl leading-relaxed">
            Enter your recent sleep patterns, lifestyle habits, and environment. Only features supported by our trained model (marked <span className="font-medium text-teal-700">ML Input</span>) are passed into the ML classifier; all parameters contribute to your holistic Sleep Health Score and personalized RAG guidance.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setForm(DEFAULT_FORM);
            setUseHeartRate(true);
            setError(null);
          }}
          className="px-4 py-2 rounded-lg border border-slate-300 text-sm font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0 self-start sm:self-center"
        >
          Reset Defaults
        </button>
      </div>

      {/* Section 1: Personal Information */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 space-y-6">
        <div className="border-b border-slate-100 pb-4">
          <h2 className="font-display text-lg font-semibold text-[#0f2744]">
            01. Personal Information
          </h2>
          <p className="text-xs text-slate-500 mt-1">
            Demographic and body-composition context used for model prediction and sleep-health risk factors.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          <SliderControl
            id="age"
            label="Age"
            value={form.age}
            min={18}
            max={90}
            unit="yrs"
            mlSupported
            tooltip="Dataset covers adults aged 21–68; values outside this range trigger an out-of-distribution notice."
            onChange={(age) => setForm((f) => ({ ...f, age }))}
          />

          <SliderControl
            id="heightCm"
            label="Height"
            value={form.heightCm}
            min={130}
            max={220}
            unit="cm"
            tooltip="Used alongside weight to calculate Body Mass Index (BMI) transparently."
            onChange={(heightCm) => setForm((f) => ({ ...f, heightCm }))}
          />

          <SliderControl
            id="weightKg"
            label="Weight"
            value={form.weightKg}
            min={40}
            max={180}
            unit="kg"
            tooltip="Combined with height to estimate BMI category."
            onChange={(weightKg) => setForm((f) => ({ ...f, weightKg }))}
          />

          <div className="space-y-1.5">
            <label htmlFor="gender" className="block text-sm font-medium text-slate-800">
              Gender (Optional) <span className="text-[11px] text-teal-700">· ML Input</span>
            </label>
            <select
              id="gender"
              value={form.gender}
              onChange={(e) =>
                setForm((f) => ({ ...f, gender: e.target.value as SleepAssessmentInput['gender'] }))
              }
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-600 focus:outline-none"
            >
              <option value="Female">Female</option>
              <option value="Male">Male</option>
              <option value="Other">Other</option>
              <option value="Prefer not to say">Prefer not to say (imputed via mode)</option>
            </select>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="bmiCategory" className="block text-sm font-medium text-slate-800">
              BMI Category <span className="text-[11px] text-teal-700">· ML Input</span>
            </label>
            <select
              id="bmiCategory"
              value={form.bmiCategory}
              onChange={(e) =>
                setForm((f) => ({
                  ...f,
                  bmiCategory: e.target.value as SleepAssessmentInput['bmiCategory'],
                }))
              }
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-600 focus:outline-none"
            >
              <option value="Normal Weight">Normal Weight</option>
              <option value="Overweight">Overweight</option>
              <option value="Obese">Obese</option>
            </select>
            <p className="text-xs text-slate-500 tabular-nums">
              Calculated BMI from height/weight: {computedBmi.toFixed(1)} kg/m² ({bmiLabel})
            </p>
          </div>
        </div>
      </section>

      {/* Section 2: Sleep Parameters */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 space-y-6">
        <div className="border-b border-slate-100 pb-4">
          <h2 className="font-display text-lg font-semibold text-[#0f2744]">
            02. Sleep Parameters
          </h2>
          <p className="text-xs text-slate-500 mt-1">
            Self-rated sleep quality is used for your Sleep Health Score &amp; analytics, never leaked into the ML classifier.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          <SliderControl
            id="sleepDuration"
            label="Sleep Duration"
            value={form.sleepDuration}
            min={3.0}
            max={12.0}
            step={0.1}
            unit="hrs"
            mlSupported
            tooltip="CDC/AASM recommends 7–9 hours for most adults. Under 5.5 hours triggers Insufficient Sleep."
            onChange={(sleepDuration) => setForm((f) => ({ ...f, sleepDuration }))}
          />

          <SliderControl
            id="selfRatedSleepQuality"
            label="Perceived Sleep Quality"
            value={form.selfRatedSleepQuality}
            min={1}
            max={10}
            unit="/ 10"
            tooltip="Subjective rating (1 = very poor, 10 = deeply restorative). Excluded from ML input to prevent target leakage."
            onChange={(selfRatedSleepQuality) => setForm((f) => ({ ...f, selfRatedSleepQuality }))}
          />

          <SliderControl
            id="sleepInterruptions"
            label="Nighttime Awakenings"
            value={form.sleepInterruptions}
            min={0}
            max={10}
            unit="times"
            tooltip="Number of times you wake up during a typical night."
            onChange={(sleepInterruptions) => setForm((f) => ({ ...f, sleepInterruptions }))}
          />

          <SliderControl
            id="timeToFallAsleepMin"
            label="Time to Fall Asleep"
            value={form.timeToFallAsleepMin}
            min={0}
            max={120}
            step={5}
            unit="min"
            tooltip="Sleep onset latency; 10–20 minutes is typical for rested adults."
            onChange={(timeToFallAsleepMin) => setForm((f) => ({ ...f, timeToFallAsleepMin }))}
          />

          <SliderControl
            id="daytimeSleepiness"
            label="Daytime Sleepiness"
            value={form.daytimeSleepiness}
            min={1}
            max={10}
            unit="/ 10"
            tooltip="How fatigued or drowsy you feel during daytime activities (1 = alert, 10 = severe sleepiness)."
            onChange={(daytimeSleepiness) => setForm((f) => ({ ...f, daytimeSleepiness }))}
          />

          <div className="space-y-4">
            <div className="space-y-1.5">
              <label htmlFor="sleepConsistency" className="block text-sm font-medium text-slate-800">
                Sleep Schedule Consistency
              </label>
              <select
                id="sleepConsistency"
                value={form.sleepConsistency}
                onChange={(e) =>
                  setForm((f) => ({
                    ...f,
                    sleepConsistency: e.target.value as SleepAssessmentInput['sleepConsistency'],
                  }))
                }
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-600 focus:outline-none"
              >
                <option value="Consistent">Consistent (within 30 min daily)</option>
                <option value="Moderately Variable">Moderately Variable (30–90 min shift)</option>
                <option value="Irregular">Irregular (&gt;90 min shift / rotating)</option>
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="bedtime" className="block text-xs font-medium text-slate-700 mb-1">
                  Typical Bedtime
                </label>
                <input
                  id="bedtime"
                  type="time"
                  value={form.bedtime}
                  onChange={(e) => setForm((f) => ({ ...f, bedtime: e.target.value }))}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-mono text-slate-900 focus:border-teal-600 focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="wakeUpTime" className="block text-xs font-medium text-slate-700 mb-1">
                  Wake-up Time
                </label>
                <input
                  id="wakeUpTime"
                  type="time"
                  value={form.wakeUpTime}
                  onChange={(e) => setForm((f) => ({ ...f, wakeUpTime: e.target.value }))}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-mono text-slate-900 focus:border-teal-600 focus:outline-none"
                />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Section 3: Lifestyle Parameters */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 space-y-6">
        <div className="border-b border-slate-100 pb-4">
          <h2 className="font-display text-lg font-semibold text-[#0f2744]">
            03. Lifestyle Parameters
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          <SliderControl
            id="physicalActivityMinutes"
            label="Daily Physical Activity"
            value={form.physicalActivityMinutes}
            min={0}
            max={150}
            step={5}
            unit="min"
            mlSupported
            tooltip="Moderate-to-vigorous daily exercise minutes. Public health guidance suggests ~150 min/week."
            onChange={(physicalActivityMinutes) => setForm((f) => ({ ...f, physicalActivityMinutes }))}
          />

          <SliderControl
            id="dailySteps"
            label="Daily Steps"
            value={form.dailySteps}
            min={1000}
            max={20000}
            step={250}
            unit="steps"
            mlSupported
            tooltip="Average daily step count."
            onChange={(dailySteps) => setForm((f) => ({ ...f, dailySteps }))}
          />

          <SliderControl
            id="stressLevel"
            label="Stress Level"
            value={form.stressLevel}
            min={1}
            max={10}
            unit="/ 10"
            mlSupported
            tooltip="Perceived daily stress (1 = very calm, 10 = severe chronic stress)."
            onChange={(stressLevel) => setForm((f) => ({ ...f, stressLevel }))}
          />

          <SliderControl
            id="caffeineCups"
            label="Caffeine Consumption"
            value={form.caffeineCups}
            min={0}
            max={10}
            unit="cups/day"
            tooltip="Caffeinated coffee, tea, or energy drinks per day."
            onChange={(caffeineCups) => setForm((f) => ({ ...f, caffeineCups }))}
          />

          <SliderControl
            id="screenTimeBeforeBedMin"
            label="Screen Time Before Bed"
            value={form.screenTimeBeforeBedMin}
            min={0}
            max={180}
            step={5}
            unit="min"
            tooltip="Minutes spent on phones, tablets, laptops, or TV in the hour+ before sleep."
            onChange={(screenTimeBeforeBedMin) => setForm((f) => ({ ...f, screenTimeBeforeBedMin }))}
          />

          <div className="space-y-4">
            <div className="space-y-1.5">
              <label htmlFor="alcohol" className="block text-sm font-medium text-slate-800">
                Alcohol Consumption (Optional)
              </label>
              <select
                id="alcohol"
                value={form.alcoholConsumption}
                onChange={(e) =>
                  setForm((f) => ({
                    ...f,
                    alcoholConsumption: e.target.value as SleepAssessmentInput['alcoholConsumption'],
                  }))
                }
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-600 focus:outline-none"
              >
                <option value="None">None</option>
                <option value="Occasional">Occasional (1–2 drinks/week)</option>
                <option value="Moderate">Moderate (3–6 drinks/week)</option>
                <option value="Frequent">Frequent (7+ drinks/week)</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="smoking" className="block text-sm font-medium text-slate-800">
                Smoking / Nicotine Status (Optional)
              </label>
              <select
                id="smoking"
                value={form.smokingStatus}
                onChange={(e) =>
                  setForm((f) => ({
                    ...f,
                    smokingStatus: e.target.value as SleepAssessmentInput['smokingStatus'],
                  }))
                }
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-600 focus:outline-none"
              >
                <option value="Non-smoker">Non-smoker</option>
                <option value="Former smoker">Former smoker</option>
                <option value="Current smoker">Current smoker</option>
              </select>
            </div>
          </div>
        </div>
      </section>

      {/* Section 4 & 5: Health Parameters & Sleep Environment */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 space-y-5">
          <div className="border-b border-slate-100 pb-3">
            <h2 className="font-display text-lg font-semibold text-[#0f2744]">
              04. Health-Related Parameters (Optional)
            </h2>
          </div>

          <div className="space-y-3">
            <label className="flex items-center gap-2 text-sm font-medium text-slate-800 cursor-pointer">
              <input
                type="checkbox"
                checked={useHeartRate}
                onChange={(e) => setUseHeartRate(e.target.checked)}
                className="rounded border-slate-300 text-teal-700 focus:ring-teal-600"
              />
              <span>Include Resting Heart Rate measurement</span>
            </label>
            {useHeartRate ? (
              <SliderControl
                id="restingHeartRate"
                label="Resting Heart Rate"
                value={form.restingHeartRate ?? 70}
                min={45}
                max={120}
                unit="bpm"
                mlSupported
                tooltip="Typical resting adult heart rate is 60–100 bpm. Unchecked values are imputed via training median."
                onChange={(restingHeartRate) => setForm((f) => ({ ...f, restingHeartRate }))}
              />
            ) : (
              <p className="text-xs text-slate-500">
                Heart rate omitted; the preprocessing pipeline will impute using the training set median.
              </p>
            )}
          </div>

          <div className="space-y-1.5">
            <label htmlFor="knownSleepDisorder" className="block text-sm font-medium text-slate-800">
              Known Sleep Disorder History <span className="text-[11px] text-teal-700">· ML Input</span>
            </label>
            <select
              id="knownSleepDisorder"
              value={form.knownSleepDisorder}
              onChange={(e) =>
                setForm((f) => ({
                  ...f,
                  knownSleepDisorder: e.target.value as SleepAssessmentInput['knownSleepDisorder'],
                }))
              }
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-600 focus:outline-none"
            >
              <option value="None">None known</option>
              <option value="Insomnia">Insomnia</option>
              <option value="Sleep Apnea">Sleep Apnea</option>
              <option value="Unsure">Unsure / Not evaluated</option>
            </select>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="concerns" className="block text-sm font-medium text-slate-800">
              Existing Health Concerns (Optional Notes)
            </label>
            <textarea
              id="concerns"
              rows={2}
              value={form.existingHealthConcerns}
              onChange={(e) => setForm((f) => ({ ...f, existingHealthConcerns: e.target.value }))}
              placeholder="e.g., occasional snoring, shift work, evening anxiety..."
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-600 focus:outline-none"
            />
          </div>
        </section>

        <section className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 space-y-5">
          <div className="border-b border-slate-100 pb-3">
            <h2 className="font-display text-lg font-semibold text-[#0f2744]">
              05. Sleep Environment
            </h2>
          </div>

          <SliderControl
            id="roomTemperatureC"
            label="Bedroom Temperature"
            value={form.roomTemperatureC}
            min={12}
            max={32}
            step={0.5}
            unit="°C"
            tooltip="Cooler bedrooms (~16–19°C / 60–67°F) support natural overnight thermoregulation."
            onChange={(roomTemperatureC) => setForm((f) => ({ ...f, roomTemperatureC }))}
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label htmlFor="noiseLevel" className="block text-sm font-medium text-slate-800">
                Noise Level
              </label>
              <select
                id="noiseLevel"
                value={form.noiseLevel}
                onChange={(e) =>
                  setForm((f) => ({
                    ...f,
                    noiseLevel: e.target.value as SleepAssessmentInput['noiseLevel'],
                  }))
                }
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-600 focus:outline-none"
              >
                <option value="Quiet">Quiet</option>
                <option value="Moderate">Moderate</option>
                <option value="Noisy">Noisy</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="lighting" className="block text-sm font-medium text-slate-800">
                Lighting Conditions
              </label>
              <select
                id="lighting"
                value={form.lightingConditions}
                onChange={(e) =>
                  setForm((f) => ({
                    ...f,
                    lightingConditions: e.target.value as SleepAssessmentInput['lightingConditions'],
                  }))
                }
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-600 focus:outline-none"
              >
                <option value="Dark">Dark (blackout / low ambient)</option>
                <option value="Dim">Dim (hallway / street glow)</option>
                <option value="Bright">Bright</option>
              </select>
            </div>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="sleepingEnv" className="block text-sm font-medium text-slate-800">
              Sleeping Environment
            </label>
            <select
              id="sleepingEnv"
              value={form.sleepingEnvironment}
              onChange={(e) =>
                setForm((f) => ({
                  ...f,
                  sleepingEnvironment: e.target.value as SleepAssessmentInput['sleepingEnvironment'],
                }))
              }
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-600 focus:outline-none"
            >
              <option value="Private Bedroom">Private Bedroom</option>
              <option value="Shared Bedroom">Shared Bedroom</option>
              <option value="Dorm / Shared Living">Dorm / Shared Living</option>
              <option value="Shift-Work Setup">Shift-Work Setup</option>
            </select>
          </div>
        </section>
      </div>

      {/* Consent & Submit */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 space-y-4">
        <label className="flex items-start gap-3 text-sm text-slate-700 cursor-pointer">
          <input
            type="checkbox"
            checked={form.consentAccepted}
            onChange={(e) => setForm((f) => ({ ...f, consentAccepted: e.target.checked }))}
            className="mt-1 rounded border-slate-300 text-teal-700 focus:ring-teal-600"
          />
          <span className="leading-relaxed">
            I understand that SleepWell AI stores my assessment locally in SQLite to generate educational sleep-health predictions, scoring, and historical analytics, and that this tool is not a medical diagnosis system.
          </span>
        </label>

        {error && (
          <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
            {error}
          </div>
        )}

        <div className="flex items-center justify-end gap-4 pt-2">
          <button
            type="submit"
            disabled={submitting}
            className="inline-flex items-center gap-2 px-6 py-3 rounded-lg bg-[#0f2744] text-white text-sm font-semibold hover:bg-[#173861] disabled:opacity-60 transition-colors"
          >
            {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
            <span>{submitting ? 'Running ML & RAG Analysis...' : 'Analyze & Predict Sleep Quality'}</span>
          </button>
        </div>
      </section>
    </form>
  );
}
