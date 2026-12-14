import { Eye, FileUp, Loader2, RefreshCw, Trash2 } from 'lucide-react';
import { FormEvent, useEffect, useState } from 'react';
import { api } from '../services/api.ts';
import { StoredDocumentRecord } from '../types/sleep.ts';

export function KnowledgeBasePage() {
  const [docs, setDocs] = useState<StoredDocumentRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [seeding, setSeeding] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Ingestion form state
  const [mode, setMode] = useState<'file' | 'text'>('file');
  const [file, setFile] = useState<File | null>(null);
  const [textContent, setTextContent] = useState('');
  const [title, setTitle] = useState('');
  const [source, setSource] = useState('');
  const [author, setAuthor] = useState('');
  const [publicationDate, setPublicationDate] = useState('2025');
  const [pageNumber, setPageNumber] = useState('');
  const [category, setCategory] = useState('Sleep Hygiene');
  const [chunkSize, setChunkSize] = useState(650);
  const [chunkOverlap, setChunkOverlap] = useState(120);
  const [replaceIfExists, setReplaceIfExists] = useState(true);

  // Chunk inspector state
  const [inspectedDoc, setInspectedDoc] = useState<StoredDocumentRecord | null>(null);
  const [chunks, setChunks] = useState<
    Array<{ chunkId: string; chunkIndex: number; pageNumber: string | null; content: string; embeddingDim: number }>
  >([]);

  const loadSources = async () => {
    setLoading(true);
    try {
      const res = await api.listSources();
      setDocs(res.documents);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load knowledge base.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadSources();
  }, []);

  const handleIngest = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setStatusMsg(null);

    const fd = new FormData();
    fd.append('title', title);
    fd.append('source', source);
    fd.append('author', author || 'Authorized Contributor');
    if (publicationDate) fd.append('publicationDate', publicationDate);
    if (pageNumber) fd.append('pageNumber', pageNumber);
    fd.append('category', category);
    fd.append('chunkSize', String(chunkSize));
    fd.append('chunkOverlap', String(chunkOverlap));
    fd.append('replaceIfTitleExists', String(replaceIfExists));

    if (mode === 'file') {
      if (!file) {
        setError('Select a PDF, TXT, DOCX, HTML, or Markdown file to ingest.');
        return;
      }
      fd.append('file', file);
    } else {
      if (textContent.trim().length < 20) {
        setError('Provide at least 20 characters of healthcare document text.');
        return;
      }
      fd.append('content', textContent);
      fd.append('format', 'txt');
    }

    setSubmitting(true);
    try {
      const res = await api.ingestDocument(fd);
      setStatusMsg(
        res.status === 'duplicate_skipped'
          ? `Duplicate content detected—skipped re-indexing "${res.document.title}".`
          : `Successfully ${res.status} "${res.document.title}" (${res.document.chunkCount} chunks).`
      );
      setTitle('');
      setSource('');
      setAuthor('');
      setTextContent('');
      setFile(null);
      await loadSources();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Document ingestion failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (doc: StoredDocumentRecord) => {
    setError(null);
    setStatusMsg(null);
    try {
      await api.deleteSource(doc.documentId);
      setStatusMsg(`Removed "${doc.title}" and its ${doc.chunkCount} vector chunks.`);
      if (inspectedDoc?.documentId === doc.documentId) {
        setInspectedDoc(null);
        setChunks([]);
      }
      await loadSources();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete document.');
    }
  };

  const handleInspectChunks = async (doc: StoredDocumentRecord) => {
    setInspectedDoc(doc);
    try {
      const res = await api.getDocumentChunks(doc.documentId);
      setChunks(res.chunks);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to fetch chunks.');
    }
  };

  const handleSeedDefault = async () => {
    setSeeding(true);
    setError(null);
    setStatusMsg(null);
    try {
      const res = await api.seedKnowledgeBase();
      if (res.error) setError(res.error);
      else setStatusMsg(`Indexed ${res.seededCount} baseline documents (${res.skippedCount} already stored).`);
      await loadSources();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Seeding failed.');
    } finally {
      setSeeding(false);
    }
  };

  return (
    <div className="space-y-8">
      <div className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#0f2744]">
            Knowledge Base &amp; Vector Store Management
          </h1>
          <p className="mt-1 text-sm text-slate-600 max-w-2xl">
            Ingest authorized sleep-health documents (PDF, TXT, DOCX, HTML, Markdown) with metadata, configurable context-aware chunking, SHA-256 deduplication, and Gemini embeddings.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void handleSeedDefault()}
          disabled={seeding}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-slate-300 bg-white text-sm font-medium text-slate-800 hover:bg-slate-50 whitespace-nowrap shrink-0"
        >
          <RefreshCw className={`h-4 w-4 ${seeding ? 'animate-spin' : ''}`} />
          <span>Sync Baseline Documents</span>
        </button>
      </div>

      {/* Ingestion Form */}
      <form onSubmit={handleIngest} className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 pb-4">
          <h2 className="font-display text-lg font-semibold text-[#0f2744]">
            Ingest New Healthcare Document
          </h2>
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg self-start">
            <button
              type="button"
              onClick={() => setMode('file')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors ${
                mode === 'file' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
              }`}
            >
              Upload File
            </button>
            <button
              type="button"
              onClick={() => setMode('text')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors ${
                mode === 'text' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
              }`}
            >
              Paste Text
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Document Title *</label>
            <input
              required
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., CDC Adult Sleep Guidelines"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Source / Organization *</label>
            <input
              required
              type="text"
              value={source}
              onChange={(e) => setSource(e.target.value)}
              placeholder="e.g., Centers for Disease Control"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Author</label>
            <input
              type="text"
              value={author}
              onChange={(e) => setAuthor(e.target.value)}
              placeholder="e.g., Division of Population Health"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Category</label>
            <input
              type="text"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Publication Date</label>
            <input
              type="text"
              value={publicationDate}
              onChange={(e) => setPublicationDate(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono focus:border-teal-600 focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Page Number (Optional)</label>
            <input
              type="text"
              value={pageNumber}
              onChange={(e) => setPageNumber(e.target.value)}
              placeholder="e.g., 1-4"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono focus:border-teal-600 focus:outline-none"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-end">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Chunk Size (chars): <span className="font-mono">{chunkSize}</span>
            </label>
            <input
              type="range"
              min={300}
              max={1500}
              step={50}
              value={chunkSize}
              onChange={(e) => setChunkSize(Number(e.target.value))}
              className="clinical-slider w-full"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Chunk Overlap (chars): <span className="font-mono">{chunkOverlap}</span>
            </label>
            <input
              type="range"
              min={0}
              max={300}
              step={20}
              value={chunkOverlap}
              onChange={(e) => setChunkOverlap(Number(e.target.value))}
              className="clinical-slider w-full"
            />
          </div>
          <label className="flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer pb-1">
            <input
              type="checkbox"
              checked={replaceIfExists}
              onChange={(e) => setReplaceIfExists(e.target.checked)}
              className="rounded border-slate-300 text-teal-700"
            />
            <span>Update existing document if title matches</span>
          </label>
        </div>

        {mode === 'file' ? (
          <div className="border border-dashed border-slate-300 rounded-lg p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-slate-50/70">
            <div className="flex items-center gap-3 text-sm text-slate-700">
              <FileUp className="h-5 w-5 text-teal-700 shrink-0" />
              <span>
                {file ? `Selected: ${file.name} (${(file.size / 1024).toFixed(1)} KB)` : 'Accepts .pdf, .txt, .docx, .html, .md (max 10 MB)'}
              </span>
            </div>
            <input
              type="file"
              accept=".pdf,.txt,.docx,.html,.htm,.md,.markdown"
              onChange={(e) => setFile(e.target.files?.[0] ?? null)}
              className="text-xs text-slate-600 file:mr-3 file:py-2 file:px-4 file:rounded-lg file:border-0 file:text-xs file:font-medium file:bg-[#0f2744] file:text-white hover:file:bg-[#173861]"
            />
          </div>
        ) : (
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Document Text *</label>
            <textarea
              rows={5}
              value={textContent}
              onChange={(e) => setTextContent(e.target.value)}
              placeholder="Paste authorized healthcare guidance text here..."
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
            />
          </div>
        )}

        {error && (
          <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-xs text-red-800">
            {error}
          </div>
        )}
        {statusMsg && (
          <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs text-emerald-800">
            {statusMsg}
          </div>
        )}

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={submitting}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#0f2744] text-white text-sm font-medium hover:bg-[#173861] disabled:opacity-60"
          >
            {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
            <span>{submitting ? 'Chunking & Generating Embeddings...' : 'Ingest Document'}</span>
          </button>
        </div>
      </form>

      {/* Indexed Sources Table */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <h2 className="font-display text-lg font-semibold text-[#0f2744]">
            Indexed Knowledge Base Sources ({docs.length})
          </h2>
        </div>

        {loading ? (
          <div className="p-6 text-sm text-slate-500">Loading documents...</div>
        ) : docs.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">
            No documents indexed yet. Click &ldquo;Sync Baseline Documents&rdquo; or upload a file above.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                  <th className="py-3 px-4">Title &amp; Source</th>
                  <th className="py-3 px-4">Category</th>
                  <th className="py-3 px-4">Format</th>
                  <th className="py-3 px-4 text-right">Chunks</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {docs.map((doc) => (
                  <tr key={doc.documentId} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4">
                      <p className="font-medium text-slate-900">{doc.title}</p>
                      <p className="text-xs text-slate-500">
                        {doc.source} · {doc.author}
                        {doc.publicationDate ? ` · ${doc.publicationDate}` : ''}
                      </p>
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-700">{doc.category}</td>
                    <td className="py-3 px-4 font-mono text-xs uppercase text-slate-600">{doc.format}</td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-800">
                      {doc.chunkCount}
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => void handleInspectChunks(doc)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-slate-300 text-xs font-medium text-slate-700 hover:bg-slate-100"
                        >
                          <Eye className="h-3.5 w-3.5" />
                          <span>Chunks</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDelete(doc)}
                          aria-label={`Delete ${doc.title}`}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-red-200 text-xs font-medium text-red-700 hover:bg-red-50"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          <span>Delete</span>
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Chunk Inspector */}
      {inspectedDoc && (
        <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="font-display text-base font-semibold text-[#0f2744]">
                Stored Chunks: {inspectedDoc.title}
              </h3>
              <p className="text-xs text-slate-500 font-mono">
                Chunk Size {inspectedDoc.chunkSize} · Overlap {inspectedDoc.chunkOverlap} · SHA-256{' '}
                {inspectedDoc.contentHash.slice(0, 12)}...
              </p>
            </div>
            <button
              type="button"
              onClick={() => setInspectedDoc(null)}
              className="text-xs font-medium text-slate-600 hover:text-slate-900"
            >
              Close
            </button>
          </div>
          <div className="space-y-3 max-h-96 overflow-y-auto">
            {chunks.map((c) => (
              <div key={c.chunkId} className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs space-y-1">
                <p className="font-mono text-slate-500">
                  Chunk #{c.chunkIndex + 1} · Embedding dim {c.embeddingDim}
                </p>
                <p className="text-slate-800 leading-relaxed">{c.content}</p>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
