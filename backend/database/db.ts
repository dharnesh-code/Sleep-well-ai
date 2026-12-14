import fs from 'fs';
import path from 'path';
import { DatabaseSync } from 'node:sqlite';

const DB_PATH = path.resolve(process.cwd(), 'backend/database/sleepwell.sqlite');

let dbInstance: DatabaseSync | null = null;

export function getDb(): DatabaseSync {
  if (!dbInstance) {
    fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });
    dbInstance = new DatabaseSync(DB_PATH);
    dbInstance.exec('PRAGMA journal_mode = WAL;');
    dbInstance.exec('PRAGMA foreign_keys = ON;');
    initSchema(dbInstance);
  }
  return dbInstance;
}

function initSchema(db: DatabaseSync): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS documents (
      document_id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      source TEXT NOT NULL,
      author TEXT NOT NULL,
      publication_date TEXT,
      page_number TEXT,
      category TEXT NOT NULL,
      format TEXT NOT NULL,
      content_hash TEXT NOT NULL UNIQUE,
      chunk_size INTEGER NOT NULL,
      chunk_overlap INTEGER NOT NULL,
      chunk_count INTEGER NOT NULL DEFAULT 0,
      char_count INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS document_chunks (
      chunk_id TEXT PRIMARY KEY,
      document_id TEXT NOT NULL,
      chunk_index INTEGER NOT NULL,
      page_number TEXT,
      content TEXT NOT NULL,
      embedding_json TEXT NOT NULL,
      embedding_dim INTEGER NOT NULL,
      FOREIGN KEY (document_id) REFERENCES documents(document_id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_chunks_document_id ON document_chunks(document_id);

    CREATE TABLE IF NOT EXISTS assessments (
      id TEXT PRIMARY KEY,
      created_at TEXT NOT NULL,
      input_json TEXT NOT NULL,
      prediction_json TEXT NOT NULL,
      sleep_score_json TEXT NOT NULL,
      factors_json TEXT NOT NULL,
      recommendations_json TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_assessments_created_at ON assessments(created_at DESC);
  `);
}
