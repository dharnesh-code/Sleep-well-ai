import { AlertCircle, BookOpen, ChevronDown, ChevronUp, Loader2, Send } from 'lucide-react';
import { FormEvent, useState } from 'react';
import { api } from '../services/api.ts';
import { RagSourceCitation, StoredAssessmentRecord } from '../types/sleep.ts';

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  sourcesUsed?: RagSourceCitation[];
  evidenceStatus?: 'grounded' | 'insufficient_evidence';
}

interface RagAssistantPageProps {
  latestRecord: StoredAssessmentRecord | null;
}

const SUGGESTED_QUESTIONS = [
  'Why is my sleep quality poor?',
  'How does caffeine affect sleep?',
  'What is the relationship between stress and sleep?',
  'What is sleep hygiene and how can I keep a regular schedule?',
  'What are common signs of sleep apnea?',
  'What is the difference between sleep duration and sleep quality?',
];

export function RagAssistantPage({ latestRecord }: RagAssistantPageProps) {
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome',
      role: 'assistant',
      content:
        'Hello, I am SleepWell AI Assistant. Ask me any sleep-health question—I retrieve passages from our ingested healthcare knowledge base before answering and list every source used below my response.',
    },
  ]);
  const [input, setInput] = useState('');
  const [attachAssessment, setAttachAssessment] = useState(Boolean(latestRecord));
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [expandedSources, setExpandedSources] = useState<Record<string, boolean>>({});

  const sendQuestion = async (q: string) => {
    const trimmed = q.trim();
    if (!trimmed || loading) return;

    setError(null);
    const userMsg: ChatMessage = {
      id: `u_${Date.now()}`,
      role: 'user',
      content: trimmed,
    };

    const historyForApi = messages
      .filter((m) => m.id !== 'welcome')
      .map((m) => ({ role: m.role, content: m.content }));

    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setLoading(true);

    try {
      const res = await api.ragChat({
        question: trimmed,
        history: historyForApi,
        assessmentId: attachAssessment && latestRecord ? latestRecord.id : null,
      });

      const assistantMsg: ChatMessage = {
        id: `a_${Date.now()}`,
        role: 'assistant',
        content: res.answer,
        sourcesUsed: res.sourcesUsed,
        evidenceStatus: res.evidenceStatus,
      };
      setMessages((prev) => [...prev, assistantMsg]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to reach RAG assistant.');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    void sendQuestion(input);
  };

  return (
    <div className="space-y-6">
      {/* Assistant Header */}
      <div className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <img
            src="/src/assets/images/sleep_specialist_avatar_1797227138500.jpg"
            alt="SleepWell AI Healthcare Assistant educational avatar"
            referrerPolicy="no-referrer"
            className="h-14 w-14 rounded-full object-cover border border-slate-200 shrink-0"
          />
          <div>
            <h1 className="font-display text-xl sm:text-2xl font-bold text-[#0f2744]">
              SleepWell AI Assistant
            </h1>
            <p className="text-xs sm:text-sm text-slate-600 mt-0.5">
              Retrieval-Augmented Healthcare Assistant · Grounded strictly in ingested sleep-health documents
            </p>
          </div>
        </div>

        <label className="flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer shrink-0">
          <input
            type="checkbox"
            checked={attachAssessment && Boolean(latestRecord)}
            disabled={!latestRecord}
            onChange={(e) => setAttachAssessment(e.target.checked)}
            className="rounded border-slate-300 text-teal-700 focus:ring-teal-600"
          />
          <span>
            {latestRecord
              ? `Include latest assessment (${latestRecord.prediction.predictedCategory})`
              : 'No saved assessment to attach'}
          </span>
        </label>
      </div>

      {/* Quick Prompt Chips (Interactive Buttons) */}
      <div className="flex flex-wrap gap-2">
        {SUGGESTED_QUESTIONS.map((q) => (
          <button
            key={q}
            type="button"
            disabled={loading}
            onClick={() => void sendQuestion(q)}
            className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700 hover:border-teal-600 hover:text-[#0f2744] transition-colors disabled:opacity-50"
          >
            {q}
          </button>
        ))}
      </div>

      {/* Conversation Transcript */}
      <div className="bg-white border border-slate-200 rounded-xl flex flex-col min-h-[460px] max-h-[640px]">
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {messages.map((msg) => (
            <div
              key={msg.id}
              className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}
            >
              <div
                className={`max-w-3xl rounded-xl px-4 py-3 text-sm leading-relaxed whitespace-pre-wrap ${
                  msg.role === 'user'
                    ? 'bg-[#0f2744] text-white'
                    : 'bg-slate-50 border border-slate-200 text-slate-800'
                }`}
              >
                {msg.evidenceStatus === 'insufficient_evidence' && (
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-amber-800 mb-2">
                    <AlertCircle className="h-4 w-4" />
                    <span>Insufficient Evidence in Knowledge Base</span>
                  </div>
                )}
                {msg.content}
              </div>

              {msg.role === 'assistant' && msg.sourcesUsed && (
                <div className="mt-2 max-w-3xl w-full">
                  <button
                    type="button"
                    onClick={() =>
                      setExpandedSources((prev) => ({ ...prev, [msg.id]: !prev[msg.id] }))
                    }
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-teal-800 hover:text-teal-900"
                  >
                    <BookOpen className="h-3.5 w-3.5" />
                    <span>Sources Used ({msg.sourcesUsed.length})</span>
                    {expandedSources[msg.id] ? (
                      <ChevronUp className="h-3.5 w-3.5" />
                    ) : (
                      <ChevronDown className="h-3.5 w-3.5" />
                    )}
                  </button>

                  {expandedSources[msg.id] && (
                    <div className="mt-2 space-y-2">
                      {msg.sourcesUsed.length === 0 ? (
                        <p className="text-xs text-slate-500">
                          No retrieved documents exceeded the similarity threshold for this query.
                        </p>
                      ) : (
                        msg.sourcesUsed.map((s) => (
                          <div
                            key={s.chunkId}
                            className="rounded-lg border border-slate-200 bg-white p-3 text-xs space-y-1"
                          >
                            <div className="flex items-center justify-between gap-2 font-medium text-[#0f2744]">
                              <span>{s.title}</span>
                              <span className="font-mono text-teal-700 tabular-nums">
                                Similarity {(s.similarity * 100).toFixed(1)}%
                              </span>
                            </div>
                            <p className="text-slate-500">
                              {s.source} · {s.author}
                              {s.pageNumber ? ` · p. ${s.pageNumber}` : ''}
                            </p>
                            <p className="text-slate-700 leading-relaxed pt-1">{s.excerpt}</p>
                          </div>
                        ))
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>
          ))}

          {loading && (
            <div className="flex items-center gap-2 text-xs text-slate-500">
              <Loader2 className="h-4 w-4 animate-spin text-teal-700" />
              <span>Searching vector store and generating cited response...</span>
            </div>
          )}
        </div>

        {error && (
          <div className="mx-6 mb-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="border-t border-slate-200 p-4 flex items-center gap-3">
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask a sleep health question (e.g., How does caffeine affect deep sleep?)..."
            className="flex-1 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm text-slate-900 focus:border-teal-600 focus:outline-none"
          />
          <button
            type="submit"
            disabled={loading || !input.trim()}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#0f2744] text-white text-sm font-medium hover:bg-[#173861] disabled:opacity-50 transition-colors shrink-0"
          >
            <Send className="h-4 w-4" />
            <span>Send</span>
          </button>
        </form>
      </div>
    </div>
  );
}
