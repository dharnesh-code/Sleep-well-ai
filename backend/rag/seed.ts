import fs from 'fs';
import path from 'path';
import { extractTextFromBuffer } from './ingestion.ts';
import { ingestDocumentToVectorStore } from './vector_store.ts';

interface SeedMeta {
  filename: string;
  title: string;
  source: string;
  author: string;
  publicationDate: string;
  category: string;
}

const SEED_DOCS: SeedMeta[] = [
  {
    filename: '01_sleep_duration_and_architecture.md',
    title: 'Sleep Duration, Sleep Architecture, and Adult Health Guidance',
    source: 'CDC & American Academy of Sleep Medicine (AASM) Public Guidance',
    author: 'CDC / AASM Sleep Health Education',
    publicationDate: '2024',
    category: 'Sleep Duration & Architecture',
  },
  {
    filename: '02_circadian_rhythm_and_hygiene.md',
    title: 'Circadian Rhythm, Sleep Consistency, and Sleep Hygiene',
    source: 'NIH / NHLBI Sleep Deprivation & Deficiency Educational Guide',
    author: 'National Heart, Lung, and Blood Institute',
    publicationDate: '2024',
    category: 'Circadian Rhythm & Consistency',
  },
  {
    filename: '03_stress_and_sleep_arousal.md',
    title: 'Stress, Psychological Arousal, and Sleep Quality',
    source: 'NIMH & AASM Sleep Education Resources',
    author: 'NIMH / AASM',
    publicationDate: '2024',
    category: 'Stress & Mental Health',
  },
  {
    filename: '04_caffeine_screens_and_substances.md',
    title: 'Caffeine, Evening Screen Exposure, Alcohol, and Sleep Disruption',
    source: 'Sleep Foundation & CDC Healthy Sleep Educational Guidance',
    author: 'Sleep Health Educational Panel',
    publicationDate: '2024',
    category: 'Stimulants & Evening Habits',
  },
  {
    filename: '05_environment_and_physical_activity.md',
    title: 'Physical Activity, Bedroom Environment, and Thermoregulation',
    source: 'NIH / NHLBI & AASM Environmental Sleep Recommendations',
    author: 'NHLBI / AASM',
    publicationDate: '2024',
    category: 'Lifestyle & Environment',
  },
  {
    filename: '06_sleep_disturbances_warning_signs.md',
    title: 'Common Sleep Disturbances: Signs of Insomnia and Sleep Apnea',
    source: 'NIH / NHLBI & AASM Clinical Education Overview',
    author: 'NHLBI / AASM',
    publicationDate: '2024',
    category: 'Sleep Disturbances & Safety',
  },
];

let seedAttempted = false;
let inFlightSeed: Promise<{
  seededCount: number;
  skippedCount: number;
  error?: string;
}> | null = null;

export function ensureKnowledgeBaseSeeded(): Promise<{
  seededCount: number;
  skippedCount: number;
  error?: string;
}> {
  if (inFlightSeed) return inFlightSeed;

  inFlightSeed = (async () => {
    if (!process.env.GEMINI_API_KEY || process.env.GEMINI_API_KEY === 'MY_GEMINI_API_KEY') {
      return {
        seededCount: 0,
        skippedCount: SEED_DOCS.length,
        error: 'GEMINI_API_KEY not configured yet; vector indexing deferred until key is available.',
      };
    }

    let seededCount = 0;
    let skippedCount = 0;
    const kbDir = path.resolve(process.cwd(), 'knowledge_base');

    for (const meta of SEED_DOCS) {
      const filePath = path.join(kbDir, meta.filename);
      if (!fs.existsSync(filePath)) continue;
      const buffer = fs.readFileSync(filePath);
      const extracted = await extractTextFromBuffer(buffer, meta.filename, 'text/markdown');
      const result = await ingestDocumentToVectorStore({
        text: extracted.text,
        format: extracted.format,
        contentHash: extracted.contentHash,
        metadata: {
          title: meta.title,
          source: meta.source,
          author: meta.author,
          publicationDate: meta.publicationDate,
          pageNumber: '1',
          category: meta.category,
        },
        chunkSize: 650,
        chunkOverlap: 120,
        replaceIfTitleExists: false,
      });
      if (result.status === 'duplicate_skipped') skippedCount++;
      else seededCount++;
    }

    seedAttempted = true;
    return { seededCount, skippedCount };
  })().finally(() => {
    inFlightSeed = null;
  });

  return inFlightSeed;
}

export function isKnowledgeBaseSeedAttempted(): boolean {
  return seedAttempted;
}
