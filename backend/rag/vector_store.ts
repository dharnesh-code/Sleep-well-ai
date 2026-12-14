import crypto from 'crypto';
import { getDb } from '../database/db.ts';
import { chunkTextContextAware } from './chunking.ts';
import { cosineSimilarity, generateEmbeddingsBatch } from './embeddings.ts';
import { DocumentMetadataInput, SupportedFormat } from './ingestion.ts';

export interface StoredDocumentRecord {
  documentId: string;
  title: string;
  source: string;
  author: string;
  publicationDate: string | null;
  pageNumber: string | null;
  category: string;
  format: string;
  contentHash: string;
  chunkSize: number;
  chunkOverlap: number;
  chunkCount: number;
  charCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface StoredChunkWithMeta {
  chunkId: string;
  documentId: string;
  chunkIndex: number;
  pageNumber: string | null;
  content: string;
  title: string;
  source: string;
  author: string;
  publicationDate: string | null;
  category: string;
  similarity: number;
}

export interface IngestDocumentParams {
  text: string;
  format: SupportedFormat;
  contentHash: string;
  metadata: DocumentMetadataInput;
  chunkSize?: number;
  chunkOverlap?: number;
  replaceIfTitleExists?: boolean;
}

export interface IngestDocumentResult {
  status: 'ingested' | 'updated' | 'duplicate_skipped';
  document: StoredDocumentRecord;
}

function mapDocRow(row: Record<string, unknown>): StoredDocumentRecord {
  return {
    documentId: String(row.document_id),
    title: String(row.title),
    source: String(row.source),
    author: String(row.author),
    publicationDate: row.publication_date ? String(row.publication_date) : null,
    pageNumber: row.page_number ? String(row.page_number) : null,
    category: String(row.category),
    format: String(row.format),
    contentHash: String(row.content_hash),
    chunkSize: Number(row.chunk_size),
    chunkOverlap: Number(row.chunk_overlap),
    chunkCount: Number(row.chunk_count),
    charCount: Number(row.char_count),
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  };
}

export async function ingestDocumentToVectorStore(
  params: IngestDocumentParams
): Promise<IngestDocumentResult> {
  const db = getDb();
  const chunkSize = params.chunkSize ?? 650;
  const chunkOverlap = params.chunkOverlap ?? 120;

  // Duplicate check by content hash
  const existingByHash = db
    .prepare('SELECT * FROM documents WHERE content_hash = ?')
    .get(params.contentHash) as Record<string, unknown> | undefined;

  if (existingByHash) {
    return {
      status: 'duplicate_skipped',
      document: mapDocRow(existingByHash),
    };
  }

  // Optional update by title
  let existingByTitle: Record<string, unknown> | undefined;
  if (params.replaceIfTitleExists) {
    existingByTitle = db
      .prepare('SELECT * FROM documents WHERE title = ?')
      .get(params.metadata.title) as Record<string, unknown> | undefined;
  }

  const chunks = chunkTextContextAware(
    params.text,
    { chunkSize, chunkOverlap },
    params.metadata.pageNumber
  );

  if (chunks.length === 0) {
    throw new Error('Document produced zero valid chunks after cleaning.');
  }

  // Generate real embeddings via Gemini before writing transaction
  const embeddings = await generateEmbeddingsBatch(chunks.map((c) => c.content));

  const now = new Date().toISOString();
  const documentId = existingByTitle
    ? String(existingByTitle.document_id)
    : `doc_${crypto.randomUUID().slice(0, 12)}`;

  if (existingByTitle) {
    db.prepare('DELETE FROM document_chunks WHERE document_id = ?').run(documentId);
    db.prepare(
      `UPDATE documents
       SET source = ?, author = ?, publication_date = ?, page_number = ?, category = ?,
           format = ?, content_hash = ?, chunk_size = ?, chunk_overlap = ?,
           chunk_count = ?, char_count = ?, updated_at = ?
       WHERE document_id = ?`
    ).run(
      params.metadata.source,
      params.metadata.author,
      params.metadata.publicationDate ?? null,
      params.metadata.pageNumber ?? null,
      params.metadata.category,
      params.format,
      params.contentHash,
      chunkSize,
      chunkOverlap,
      chunks.length,
      params.text.length,
      now,
      documentId
    );
  } else {
    db.prepare(
      `INSERT INTO documents (
        document_id, title, source, author, publication_date, page_number,
        category, format, content_hash, chunk_size, chunk_overlap,
        chunk_count, char_count, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      documentId,
      params.metadata.title,
      params.metadata.source,
      params.metadata.author,
      params.metadata.publicationDate ?? null,
      params.metadata.pageNumber ?? null,
      params.metadata.category,
      params.format,
      params.contentHash,
      chunkSize,
      chunkOverlap,
      chunks.length,
      params.text.length,
      now,
      now
    );
  }

  const insertChunk = db.prepare(
    `INSERT INTO document_chunks (
      chunk_id, document_id, chunk_index, page_number, content, embedding_json, embedding_dim
    ) VALUES (?, ?, ?, ?, ?, ?, ?)`
  );

  for (let i = 0; i < chunks.length; i++) {
    const ch = chunks[i];
    const emb = embeddings[i];
    insertChunk.run(
      `${documentId}_c${ch.chunkIndex}`,
      documentId,
      ch.chunkIndex,
      ch.pageNumber ?? null,
      ch.content,
      JSON.stringify(emb),
      emb.length
    );
  }

  const saved = db
    .prepare('SELECT * FROM documents WHERE document_id = ?')
    .get(documentId) as Record<string, unknown>;

  return {
    status: existingByTitle ? 'updated' : 'ingested',
    document: mapDocRow(saved),
  };
}

export function listStoredDocuments(): StoredDocumentRecord[] {
  const db = getDb();
  const rows = db
    .prepare('SELECT * FROM documents ORDER BY created_at DESC')
    .all() as Record<string, unknown>[];
  return rows.map(mapDocRow);
}

export function getDocumentChunks(documentId: string): Array<{
  chunkId: string;
  chunkIndex: number;
  pageNumber: string | null;
  content: string;
  embeddingDim: number;
}> {
  const db = getDb();
  const rows = db
    .prepare(
      'SELECT chunk_id, chunk_index, page_number, content, embedding_dim FROM document_chunks WHERE document_id = ? ORDER BY chunk_index ASC'
    )
    .all(documentId) as Record<string, unknown>[];

  return rows.map((r) => ({
    chunkId: String(r.chunk_id),
    chunkIndex: Number(r.chunk_index),
    pageNumber: r.page_number ? String(r.page_number) : null,
    content: String(r.content),
    embeddingDim: Number(r.embedding_dim),
  }));
}

export function deleteStoredDocument(documentId: string): boolean {
  const db = getDb();
  const existing = db
    .prepare('SELECT document_id FROM documents WHERE document_id = ?')
    .get(documentId);
  if (!existing) return false;
  db.prepare('DELETE FROM document_chunks WHERE document_id = ?').run(documentId);
  db.prepare('DELETE FROM documents WHERE document_id = ?').run(documentId);
  return true;
}

export function searchVectorStore(
  queryEmbedding: number[],
  topK = 5,
  categoryFilter?: string
): StoredChunkWithMeta[] {
  const db = getDb();
  const sql = categoryFilter
    ? `SELECT c.chunk_id, c.document_id, c.chunk_index, c.page_number, c.content, c.embedding_json,
              d.title, d.source, d.author, d.publication_date, d.category
       FROM document_chunks c
       JOIN documents d ON c.document_id = d.document_id
       WHERE d.category = ?`
    : `SELECT c.chunk_id, c.document_id, c.chunk_index, c.page_number, c.content, c.embedding_json,
              d.title, d.source, d.author, d.publication_date, d.category
       FROM document_chunks c
       JOIN documents d ON c.document_id = d.document_id`;

  const rows = (categoryFilter
    ? db.prepare(sql).all(categoryFilter)
    : db.prepare(sql).all()) as Record<string, unknown>[];

  const scored: StoredChunkWithMeta[] = [];
  for (const r of rows) {
    const emb = JSON.parse(String(r.embedding_json)) as number[];
    const sim = cosineSimilarity(queryEmbedding, emb);
    scored.push({
      chunkId: String(r.chunk_id),
      documentId: String(r.document_id),
      chunkIndex: Number(r.chunk_index),
      pageNumber: r.page_number ? String(r.page_number) : null,
      content: String(r.content),
      title: String(r.title),
      source: String(r.source),
      author: String(r.author),
      publicationDate: r.publication_date ? String(r.publication_date) : null,
      category: String(r.category),
      similarity: Number(sim.toFixed(4)),
    });
  }

  scored.sort((a, b) => b.similarity - a.similarity);
  return scored.slice(0, topK);
}

export function keywordFallbackSearch(query: string, topK = 5): StoredChunkWithMeta[] {
  const db = getDb();
  const rows = db
    .prepare(
      `SELECT c.chunk_id, c.document_id, c.chunk_index, c.page_number, c.content,
              d.title, d.source, d.author, d.publication_date, d.category
       FROM document_chunks c
       JOIN documents d ON c.document_id = d.document_id`
    )
    .all() as Record<string, unknown>[];

  const terms = query
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((w) => w.length >= 3);

  const scored = rows.map((r) => {
    const text = `${String(r.title)} ${String(r.category)} ${String(r.content)}`.toLowerCase();
    let hits = 0;
    for (const t of terms) {
      if (text.includes(t)) hits++;
    }
    const sim = terms.length > 0 ? Math.min(0.85, (hits / terms.length) * 0.75) : 0;
    return {
      chunkId: String(r.chunk_id),
      documentId: String(r.document_id),
      chunkIndex: Number(r.chunk_index),
      pageNumber: r.page_number ? String(r.page_number) : null,
      content: String(r.content),
      title: String(r.title),
      source: String(r.source),
      author: String(r.author),
      publicationDate: r.publication_date ? String(r.publication_date) : null,
      category: String(r.category),
      similarity: Number(sim.toFixed(4)),
    };
  });

  scored.sort((a, b) => b.similarity - a.similarity);
  return scored.slice(0, topK);
}
