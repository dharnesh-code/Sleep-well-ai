import crypto from 'crypto';
import mammoth from 'mammoth';
import { createRequire } from 'module';
import { cleanExtractedText } from './chunking.ts';

const require = createRequire(import.meta.url);

export type SupportedFormat = 'pdf' | 'txt' | 'docx' | 'html' | 'md';

export interface DocumentMetadataInput {
  title: string;
  source: string;
  author: string;
  publicationDate?: string;
  pageNumber?: string;
  category: string;
}

export interface ExtractedDocument {
  text: string;
  format: SupportedFormat;
  contentHash: string;
  detectedPages?: number;
}

export function detectFormat(filename: string, mimeType?: string): SupportedFormat {
  const lower = filename.toLowerCase();
  if (lower.endsWith('.pdf') || mimeType === 'application/pdf') return 'pdf';
  if (lower.endsWith('.docx') || mimeType === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document')
    return 'docx';
  if (lower.endsWith('.html') || lower.endsWith('.htm') || mimeType === 'text/html') return 'html';
  if (lower.endsWith('.md') || lower.endsWith('.markdown') || mimeType === 'text/markdown') return 'md';
  return 'txt';
}

function stripHtml(html: string): string {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<\/(p|div|h1|h2|h3|h4|h5|h6|li|tr|section|article)>/gi, '\n\n')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'");
}

function stripMarkdownSyntax(md: string): string {
  return md
    .replace(/^---[\s\S]*?---\s*/m, '') // frontmatter if any
    .replace(/!\[[^\]]*\]\([^)]*\)/g, '') // images
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1') // links -> label
    .replace(/^#{1,6}\s+/gm, '') // headings
    .replace(/`{1,3}([^`]+)`{1,3}/g, '$1');
}

export async function extractTextFromBuffer(
  buffer: Buffer,
  filename: string,
  mimeType?: string
): Promise<ExtractedDocument> {
  const format = detectFormat(filename, mimeType);
  let rawText = '';
  let detectedPages: number | undefined;

  if (format === 'pdf') {
    const pdfParseModule = require('pdf-parse');
    const pdfParse = typeof pdfParseModule === 'function' ? pdfParseModule : pdfParseModule.default;
    if (typeof pdfParse !== 'function') {
      throw new Error('PDF parser module could not be initialized.');
    }
    const parsed = await pdfParse(buffer);
    rawText = parsed.text ?? '';
    detectedPages = parsed.numpages;
  } else if (format === 'docx') {
    const res = await mammoth.extractRawText({ buffer });
    rawText = res.value ?? '';
  } else if (format === 'html') {
    rawText = stripHtml(buffer.toString('utf-8'));
  } else if (format === 'md') {
    rawText = stripMarkdownSyntax(buffer.toString('utf-8'));
  } else {
    rawText = buffer.toString('utf-8');
  }

  const text = cleanExtractedText(rawText);
  if (text.length < 20) {
    throw new Error('Extracted text is empty or too short to index as a healthcare document.');
  }

  const contentHash = crypto.createHash('sha256').update(text).digest('hex');

  return {
    text,
    format,
    contentHash,
    detectedPages,
  };
}
