export interface ChunkOptions {
  chunkSize: number;
  chunkOverlap: number;
}

export interface TextChunk {
  chunkIndex: number;
  pageNumber?: string;
  content: string;
}

export function cleanExtractedText(raw: string): string {
  return raw
    .replace(/\r\n/g, '\n')
    .replace(/\u0000/g, '')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .replace(/[ \t]{2,}/g, ' ')
    .trim();
}

function splitIntoParagraphsAndSentences(text: string): string[] {
  const paragraphs = text
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter((p) => p.length > 0);

  const units: string[] = [];
  for (const para of paragraphs) {
    // Keep short headings or paragraphs intact; split long paragraphs on sentence boundaries
    if (para.length <= 500) {
      units.push(para);
    } else {
      const sentences = para.match(/[^.!?]+[.!?]+(?:\s+|$)|[^.!?]+$/g) ?? [para];
      for (const s of sentences) {
        const trimmed = s.trim();
        if (trimmed) units.push(trimmed);
      }
    }
  }
  return units;
}

export function chunkTextContextAware(
  text: string,
  options: ChunkOptions = { chunkSize: 650, chunkOverlap: 120 },
  defaultPage?: string
): TextChunk[] {
  const chunkSize = Math.max(200, Math.min(2000, options.chunkSize));
  const chunkOverlap = Math.max(0, Math.min(Math.floor(chunkSize * 0.45), options.chunkOverlap));

  const cleaned = cleanExtractedText(text);
  if (!cleaned) return [];

  const units = splitIntoParagraphsAndSentences(cleaned);
  const chunks: TextChunk[] = [];
  let currentParts: string[] = [];
  let currentLen = 0;

  const flushChunk = () => {
    const joined = currentParts.join(' ').trim();
    if (joined.length > 0) {
      chunks.push({
        chunkIndex: chunks.length,
        pageNumber: defaultPage,
        content: joined,
      });
    }
  };

  for (const unit of units) {
    // Handle single oversized unit gracefully
    if (unit.length > chunkSize) {
      if (currentParts.length > 0) {
        flushChunk();
        currentParts = [];
        currentLen = 0;
      }
      let start = 0;
      while (start < unit.length) {
        const slice = unit.slice(start, start + chunkSize).trim();
        if (slice) {
          chunks.push({
            chunkIndex: chunks.length,
            pageNumber: defaultPage,
            content: slice,
          });
        }
        if (start + chunkSize >= unit.length) break;
        start += chunkSize - chunkOverlap;
      }
      continue;
    }

    const projectedLen = currentLen + (currentParts.length > 0 ? 1 : 0) + unit.length;
    if (projectedLen > chunkSize && currentParts.length > 0) {
      flushChunk();

      // Build overlap buffer from tail of currentParts
      const overlapParts: string[] = [];
      let overlapLen = 0;
      for (let i = currentParts.length - 1; i >= 0; i--) {
        const p = currentParts[i];
        if (overlapLen + p.length + 1 <= chunkOverlap || overlapParts.length === 0) {
          overlapParts.unshift(p);
          overlapLen += p.length + 1;
        } else {
          break;
        }
      }
      currentParts = overlapParts;
      currentLen = overlapParts.join(' ').length;
    }

    currentParts.push(unit);
    currentLen = currentParts.join(' ').length;
  }

  if (currentParts.length > 0) {
    flushChunk();
  }

  return chunks;
}
