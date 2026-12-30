import { useEffect, useRef, useState } from 'react';
import {
  BookOpen,
  Bot,
  ChevronDown,
  ChevronUp,
  FileText,
  Send,
  Sparkles,
  User,
} from 'lucide-react';

const STARTER_PROMPTS = [
  'Summarize the core concepts covered in this PDF.',
  'List the key definitions or formulas with exact page citations.',
  'What are the most likely exam questions based on these notes?',
  'Explain the methodology or main argument step by step.',
];

/**
 * Splits inline text on [Page X] or [Pages X, Y] markers so each page reference
 * renders as an interactive hoverable/clickable citation badge.
 */
function parseCitations(text) {
  const regex = /(\[Pages?\s+[\d,\s–-]+\])/gi;
  const parts = text.split(regex);
  return parts.map((part, idx) => {
    const match = part.match(/^\[Pages?\s+([\d,\s–-]+)\]$/i);
    if (!match) {
      return { type: 'text', value: part, key: `t-${idx}` };
    }
    const pageNums = [];
    for (const token of match[1].split(',')) {
      const rangeMatch = token.trim().match(/^(\d+)\s*[–-]\s*(\d+)$/);
      if (rangeMatch) {
        const start = parseInt(rangeMatch[1], 10);
        const end = parseInt(rangeMatch[2], 10);
        if (start <= end && end - start < 20) {
          for (let n = start; n <= end; n += 1) pageNums.push(n);
          continue;
        }
      }
      const single = parseInt(token.trim(), 10);
      if (!Number.isNaN(single)) pageNums.push(single);
    }
    return {
      type: 'citation',
      raw: part,
      pages: pageNums.length ? pageNums : [match[1].trim()],
      key: `c-${idx}`,
    };
  });
}

function CitationBadge({ page, sources, isExpanded, onToggle }) {
  const matching = sources.filter((s) => Number(s.page) === Number(page));
  const preview = matching[0];

  return (
    <span className="group/cite relative mx-0.5 inline-flex align-baseline">
      <button
        type="button"
        onClick={() => onToggle(page)}
        className={`inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 font-mono text-[11px] font-medium transition-all duration-150 ${
          isExpanded
            ? 'border-cyan-300/80 bg-cyan-500/25 text-cyan-100 shadow-neon-cyan'
            : 'border-cyan-400/35 bg-cyan-500/10 text-cyan-300 hover:border-cyan-300/70 hover:bg-cyan-500/20'
        }`}
      >
        <BookOpen className="h-2.5 w-2.5" />
        Page {page}
      </button>

      {/* Hover tooltip preview */}
      {preview && (
        <span className="pointer-events-none invisible absolute bottom-full left-1/2 z-30 mb-2 w-72 -translate-x-1/2 rounded-xl border border-cyan-400/35 bg-[#0b101b]/95 p-3 text-left opacity-0 shadow-2xl backdrop-blur-xl transition-all duration-150 group-hover/cite:visible group-hover/cite:opacity-100">
          <span className="mb-1 flex items-center justify-between gap-2 text-[10px]">
            <span className="truncate font-semibold text-cyan-300">
              {preview.filename} • p.{preview.page}
            </span>
            <span className="shrink-0 rounded bg-cyan-500/15 px-1.5 py-0.5 font-mono text-cyan-200">
              {Math.round((preview.relevance || 0) * 100)}%
            </span>
          </span>
          <span className="block text-[11px] leading-relaxed text-zinc-300">
            “{preview.snippet}”
          </span>
          <span className="mt-1.5 block text-[10px] text-zinc-500">
            Click to {isExpanded ? 'collapse' : 'expand'} source snippet
          </span>
        </span>
      )}
    </span>
  );
}

function AssistantMessage({ message }) {
  const [expandedPage, setExpandedPage] = useState(null);
  const [showAllSources, setShowAllSources] = useState(false);

  const sources = message.sources || [];
  const paragraphs = (message.content || '').split('\n');

  const togglePage = (page) => {
    setExpandedPage((prev) => (prev === page ? null : page));
  };

  const expandedSnippets =
    expandedPage !== null
      ? sources.filter((s) => Number(s.page) === Number(expandedPage))
      : [];

  return (
    <div className="flex items-start gap-3 animate-slide-up">
      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-cyan-400/35 bg-gradient-to-br from-cyan-500/20 to-indigo-500/20 text-cyan-300 shadow-neon-cyan">
        <Bot className="h-4 w-4" />
      </div>

      <div className="min-w-0 flex-1 space-y-2.5">
        <div
          className={`rounded-2xl rounded-tl-md border px-4 py-3.5 text-sm leading-relaxed ${
            message.isError
              ? 'border-rose-500/40 bg-rose-950/30 text-rose-200'
              : 'border-zinc-800/90 bg-[#111827]/90 text-zinc-200'
          }`}
        >
          <div className="space-y-2">
            {paragraphs.map((line, lineIdx) => {
              if (!line.trim()) {
                return <div key={lineIdx} className="h-1" />;
              }
              const tokens = parseCitations(line);
              return (
                <p key={lineIdx} className="whitespace-pre-wrap break-words">
                  {tokens.map((tok) => {
                    if (tok.type === 'text') {
                      return <span key={tok.key}>{tok.value}</span>;
                    }
                    return tok.pages.map((p, pIdx) => (
                      <CitationBadge
                        key={`${tok.key}-${pIdx}`}
                        page={p}
                        sources={sources}
                        isExpanded={expandedPage === p}
                        onToggle={togglePage}
                      />
                    ));
                  })}
                </p>
              );
            })}
          </div>
        </div>

        {/* Expanded snippet for clicked citation badge */}
        {expandedPage !== null && (
          <div className="rounded-xl border border-cyan-400/35 bg-cyan-950/20 p-3.5 animate-slide-up">
            <div className="mb-2 flex items-center justify-between">
              <span className="flex items-center gap-1.5 font-mono text-xs font-medium text-cyan-300">
                <BookOpen className="h-3.5 w-3.5" />
                Source Snippet — Page {expandedPage}
              </span>
              <button
                type="button"
                onClick={() => setExpandedPage(null)}
                className="text-[11px] text-zinc-400 transition hover:text-zinc-200"
              >
                Close
              </button>
            </div>
            {expandedSnippets.length > 0 ? (
              <div className="space-y-2">
                {expandedSnippets.map((src, i) => (
                  <div
                    key={i}
                    className="rounded-lg border border-zinc-800/80 bg-[#09090b]/80 p-3"
                  >
                    <div className="mb-1 flex items-center justify-between gap-2 text-[11px] text-zinc-400">
                      <span className="truncate font-medium text-zinc-300">
                        {src.filename}
                      </span>
                      <span className="font-mono text-cyan-300">
                        Match {Math.round((src.relevance || 0) * 100)}%
                      </span>
                    </div>
                    <p className="text-xs italic leading-relaxed text-zinc-300">
                      “{src.snippet}”
                    </p>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-zinc-400">
                Page {expandedPage} was cited in the answer; expand the sources tray below to inspect retrieved chunks.
              </p>
            )}
          </div>
        )}

        {/* Collapsible Sources Tray */}
        {sources.length > 0 && (
          <div>
            <button
              type="button"
              onClick={() => setShowAllSources((prev) => !prev)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-800 bg-zinc-900/70 px-2.5 py-1 text-[11px] font-medium text-zinc-400 transition hover:border-cyan-400/40 hover:text-cyan-200"
            >
              <FileText className="h-3 w-3 text-cyan-400" />
              {sources.length} Retrieved {sources.length === 1 ? 'Source' : 'Sources'}
              {showAllSources ? (
                <ChevronUp className="h-3 w-3" />
              ) : (
                <ChevronDown className="h-3 w-3" />
              )}
            </button>

            {showAllSources && (
              <div className="mt-2 grid gap-2 sm:grid-cols-2 animate-fade-in">
                {sources.map((src, idx) => (
                  <div
                    key={idx}
                    className="rounded-xl border border-zinc-800/90 bg-[#0d111a]/90 p-3 text-xs"
                  >
                    <div className="mb-1.5 flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1 rounded border border-cyan-400/30 bg-cyan-500/10 px-1.5 py-0.5 font-mono text-[10px] font-medium text-cyan-300">
                        Page {src.page}
                      </span>
                      <span className="font-mono text-[10px] text-zinc-500">
                        {Math.round((src.relevance || 0) * 100)}% match
                      </span>
                    </div>
                    <p className="mb-1 truncate text-[11px] font-medium text-zinc-300">
                      {src.filename}
                    </p>
                    <p className="line-clamp-3 leading-relaxed text-zinc-400">
                      “{src.snippet}”
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

export default function ChatTab({
  messages,
  onSendMessage,
  loading,
  selectedDoc,
  documentsCount,
}) {
  const [input, setInput] = useState('');
  const bottomRef = useRef(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, loading]);

  const submit = (text) => {
    const trimmed = (text ?? input).trim();
    if (!trimmed || loading || documentsCount === 0) return;
    onSendMessage(trimmed);
    setInput('');
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      submit();
    }
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      {/* Scrollable conversation */}
      <div className="flex-1 overflow-y-auto px-4 py-6 sm:px-8">
        <div className="mx-auto max-w-3xl space-y-6">
          {messages.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-10 text-center animate-fade-in">
              <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl border border-cyan-400/35 bg-gradient-to-br from-cyan-500/20 via-indigo-500/15 to-zinc-900 shadow-neon-cyan">
                <Sparkles className="h-7 w-7 text-cyan-300" />
              </div>
              <h2 className="text-xl font-bold tracking-tight text-white">
                Ask anything about your PDFs
              </h2>
              <p className="mt-2 max-w-md text-sm text-zinc-400">
                {documentsCount === 0
                  ? 'Upload a lecture PDF, syllabus, or paper in the sidebar to begin grounded Q&A with exact page citations.'
                  : selectedDoc
                    ? `Answers are strictly grounded in "${selectedDoc}" with clickable [Page X] citations.`
                    : 'Searching across all uploaded documents with clickable [Page X] citations.'}
              </p>

              <div className="mt-7 grid w-full max-w-xl gap-2.5 sm:grid-cols-2">
                {STARTER_PROMPTS.map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    disabled={documentsCount === 0 || loading}
                    onClick={() => submit(prompt)}
                    className="rounded-xl border border-zinc-800/90 bg-[#111827]/70 p-3.5 text-left text-xs text-zinc-300 transition hover:border-cyan-400/45 hover:bg-[#111827] hover:text-cyan-100 hover:shadow-neon-cyan disabled:cursor-not-allowed disabled:opacity-45"
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            messages.map((msg) =>
              msg.role === 'user' ? (
                <div key={msg.id} className="flex items-start justify-end gap-3 animate-slide-up">
                  <div className="max-w-[82%] rounded-2xl rounded-tr-md border border-indigo-400/35 bg-gradient-to-br from-indigo-500/25 to-cyan-500/15 px-4 py-3 text-sm leading-relaxed text-zinc-100 shadow-neon-indigo">
                    {msg.content}
                  </div>
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-indigo-400/35 bg-indigo-500/15 text-indigo-300">
                    <User className="h-4 w-4" />
                  </div>
                </div>
              ) : (
                <AssistantMessage key={msg.id} message={msg} />
              )
            )
          )}

          {/* Loading skeleton */}
          {loading && (
            <div className="flex items-start gap-3 animate-fade-in">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-cyan-400/35 bg-cyan-500/15 text-cyan-300">
                <Bot className="h-4 w-4 animate-pulse" />
              </div>
              <div className="flex-1 space-y-2 rounded-2xl rounded-tl-md border border-zinc-800 bg-[#111827]/80 p-4">
                <div className="skeleton h-3 w-3/4 rounded" />
                <div className="skeleton h-3 w-full rounded" />
                <div className="skeleton h-3 w-2/5 rounded" />
              </div>
            </div>
          )}

          <div ref={bottomRef} />
        </div>
      </div>

      {/* Bottom input bar */}
      <div className="border-t border-zinc-800/80 bg-[#09090b]/85 px-4 py-4 backdrop-blur-xl sm:px-8">
        <div className="mx-auto max-w-3xl">
          <div className="mb-2 flex items-center justify-between text-[11px] text-zinc-500">
            <span className="inline-flex items-center gap-1.5">
              <FileText className="h-3 w-3 text-cyan-400" />
              Scope:{' '}
              <span className="font-medium text-zinc-300">
                {selectedDoc || (documentsCount > 0 ? 'All uploaded documents' : 'No PDF uploaded')}
              </span>
            </span>
            <span className="hidden sm:inline">Enter to send • Shift+Enter for newline</span>
          </div>

          <div className="flex items-end gap-2 rounded-2xl border border-zinc-800 bg-[#111827]/95 p-2 transition focus-within:border-cyan-400/60 focus-within:shadow-neon-cyan">
            <textarea
              rows={1}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              disabled={documentsCount === 0 || loading}
              placeholder={
                documentsCount === 0
                  ? 'Upload a PDF first to ask questions…'
                  : 'Ask a grounded question about your study material…'
              }
              className="max-h-36 min-h-[40px] flex-1 resize-none bg-transparent px-2.5 py-2 text-sm text-zinc-100 placeholder-zinc-500 focus:outline-none disabled:cursor-not-allowed"
            />
            <button
              type="button"
              onClick={() => submit()}
              disabled={!input.trim() || loading || documentsCount === 0}
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-cyan-400/50 bg-cyan-500/20 text-cyan-200 transition hover:bg-cyan-500/35 hover:shadow-neon-cyan disabled:cursor-not-allowed disabled:opacity-35"
              aria-label="Send message"
            >
              <Send className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
