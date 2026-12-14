import { generateEmbedding } from './embeddings.ts';
import { searchVectorStore, StoredChunkWithMeta } from './vector_store.ts';

export interface RetrievalResult {
  query: string;
  passages: StoredChunkWithMeta[];
  hasSufficientContext: boolean;
  topSimilarity: number;
}

export async function retrieveRelevantPassages(
  query: string,
  topK = 5,
  minSimilarityThreshold = 0.56
): Promise<RetrievalResult> {
  const queryEmbedding = await generateEmbedding(query);
  const candidates = searchVectorStore(queryEmbedding, topK);

  const filtered = candidates.filter((c) => c.similarity >= minSimilarityThreshold);
  const topSimilarity = candidates.length > 0 ? candidates[0].similarity : 0;

  return {
    query,
    passages: filtered,
    hasSufficientContext: filtered.length > 0,
    topSimilarity,
  };
}
