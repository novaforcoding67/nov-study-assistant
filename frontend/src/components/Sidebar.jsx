import { useRef, useState } from 'react';
import {
  BrainCircuit,
  FileText,
  Layers,
  Loader2,
  Sparkles,
  Trash2,
  UploadCloud,
  X,
} from 'lucide-react';

export default function Sidebar({
  documents,
  selectedDoc,
  onSelectDoc,
  onUploadPdf,
  onDeleteDoc,
  uploading,
  uploadStatus,
  onGenerateQuiz,
  onGenerateFlashcards,
  generatingMode,
  health,
  backendOffline,
  mobileOpen,
  onCloseMobile,
}) {
  const fileInputRef = useRef(null);
  const [isDragging, setIsDragging] = useState(false);

  const handleFiles = (fileList) => {
    const file = fileList?.[0];
    if (!file) return;
    onUploadPdf(file);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleDrop = (event) => {
    event.preventDefault();
    event.stopPropagation();
    setIsDragging(false);
    handleFiles(event.dataTransfer.files);
  };

  const handleDragOver = (event) => {
    event.preventDefault();
    event.stopPropagation();
    if (!isDragging) setIsDragging(true);
  };

  const handleDragLeave = (event) => {
    event.preventDefault();
    event.stopPropagation();
    setIsDragging(false);
  };

  const apiReady = !backendOffline && health?.api_key_configured;
  const actionsDisabled = !selectedDoc || Boolean(generatingMode) || uploading;

  return (
    <>
      {/* Mobile backdrop */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-30 bg-black/70 backdrop-blur-sm lg:hidden"
          onClick={onCloseMobile}
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-80 shrink-0 flex-col border-r border-zinc-800/90 bg-[#0d111a]/95 backdrop-blur-xl transition-transform duration-300 lg:static lg:translate-x-0 ${
          mobileOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        {/* Brand Header */}
        <div className="flex items-center justify-between border-b border-zinc-800/80 px-5 py-4">
          <div className="flex items-center gap-3">
            <div className="relative flex h-10 w-10 items-center justify-center rounded-xl border border-cyan-400/40 bg-gradient-to-br from-cyan-500/20 via-indigo-500/20 to-zinc-900 shadow-neon-cyan">
              <Sparkles className="h-5 w-5 text-cyan-300" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-base font-bold tracking-tight text-white">NOV</h1>
                <span className="rounded-full border border-cyan-400/30 bg-cyan-500/10 px-2 py-0.5 font-mono text-[10px] font-medium uppercase tracking-wider text-cyan-300">
                  RAG AI
                </span>
              </div>
              <p className="text-xs text-zinc-400">PDF Study Assistant</p>
            </div>
          </div>

          <button
            type="button"
            onClick={onCloseMobile}
            className="rounded-lg p-1.5 text-zinc-400 transition hover:bg-zinc-800 hover:text-zinc-200 lg:hidden"
            aria-label="Close sidebar"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Status Indicator Pill */}
        <div className="border-b border-zinc-800/70 px-5 py-2.5">
          <div className="flex items-center justify-between text-[11px]">
            <span className="flex items-center gap-2 text-zinc-400">
              <span
                className={`h-2 w-2 rounded-full ${
                  apiReady
                    ? 'bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.85)]'
                    : backendOffline
                      ? 'bg-rose-400 shadow-[0_0_8px_rgba(251,113,133,0.85)]'
                      : 'bg-amber-400 shadow-[0_0_8px_rgba(251,191,36,0.85)]'
                }`}
              />
              {apiReady
                ? 'Gemini Connected'
                : backendOffline
                  ? 'Backend Offline'
                  : 'API Key Missing'}
            </span>
            {health?.chat_model && (
              <span className="truncate font-mono text-[10px] text-zinc-500">
                {health.chat_model}
              </span>
            )}
          </div>
        </div>

        {/* Upload Zone */}
        <div className="p-4">
          <div
            onDrop={handleDrop}
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onClick={() => !uploading && fileInputRef.current?.click()}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if ((e.key === 'Enter' || e.key === ' ') && !uploading) {
                e.preventDefault();
                fileInputRef.current?.click();
              }
            }}
            className={`group relative flex cursor-pointer flex-col items-center justify-center rounded-2xl border border-dashed px-4 py-6 text-center transition-all duration-200 ${
              isDragging
                ? 'border-cyan-400 bg-cyan-500/10 shadow-neon-cyan'
                : uploading
                  ? 'cursor-wait border-cyan-500/40 bg-zinc-900/80'
                  : 'border-zinc-700/90 bg-[#111827]/70 hover:border-cyan-400/60 hover:bg-[#111827] hover:shadow-neon-cyan'
            }`}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept="application/pdf,.pdf"
              className="hidden"
              onChange={(e) => handleFiles(e.target.files)}
            />

            {uploading ? (
              <>
                <div className="mb-2.5 flex h-11 w-11 items-center justify-center rounded-xl border border-cyan-400/30 bg-cyan-500/10">
                  <Loader2 className="h-5 w-5 animate-spin text-cyan-300" />
                </div>
                <p className="text-sm font-medium text-cyan-200">Indexing PDF…</p>
                <p className="mt-1 text-[11px] text-zinc-400">
                  {uploadStatus || 'Chunking & generating Gemini embeddings'}
                </p>
                <div className="mt-3 h-1 w-full overflow-hidden rounded-full bg-zinc-800">
                  <div className="skeleton h-full w-full bg-cyan-400/40" />
                </div>
              </>
            ) : (
              <>
                <div className="mb-2.5 flex h-11 w-11 items-center justify-center rounded-xl border border-zinc-700/80 bg-zinc-900/90 text-zinc-300 transition group-hover:border-cyan-400/40 group-hover:text-cyan-300">
                  <UploadCloud className="h-5 w-5" />
                </div>
                <p className="text-sm font-medium text-zinc-200">
                  Drop PDF here or <span className="text-cyan-300">browse</span>
                </p>
                <p className="mt-1 text-[11px] text-zinc-500">
                  Lecture notes, syllabi, or research papers
                </p>
              </>
            )}
          </div>
        </div>

        {/* Document List */}
        <div className="flex min-h-0 flex-1 flex-col px-4">
          <div className="mb-2 flex items-center justify-between px-1">
            <h2 className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
              Library ({documents.length})
            </h2>
            {documents.length > 1 && (
              <button
                type="button"
                onClick={() => onSelectDoc(null)}
                className={`text-[11px] font-medium transition ${
                  selectedDoc === null
                    ? 'text-cyan-300'
                    : 'text-zinc-500 hover:text-zinc-300'
                }`}
              >
                All docs
              </button>
            )}
          </div>

          <div className="flex-1 space-y-2 overflow-y-auto pr-1">
            {documents.length === 0 ? (
              <div className="rounded-xl border border-zinc-800/80 bg-zinc-900/40 p-4 text-center">
                <FileText className="mx-auto mb-2 h-6 w-6 text-zinc-600" />
                <p className="text-xs font-medium text-zinc-400">No documents yet</p>
                <p className="mt-1 text-[11px] text-zinc-600">
                  Upload a PDF above to start chatting, quizzing, and flipping cards.
                </p>
              </div>
            ) : (
              documents.map((doc) => {
                const isActive = selectedDoc === doc.filename;
                return (
                  <div
                    key={doc.filename}
                    onClick={() => onSelectDoc(doc.filename)}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        onSelectDoc(doc.filename);
                      }
                    }}
                    className={`group flex cursor-pointer items-start gap-3 rounded-xl border p-3 transition-all duration-200 ${
                      isActive
                        ? 'border-cyan-400/50 bg-cyan-500/10 shadow-neon-cyan'
                        : 'border-zinc-800/80 bg-[#111827]/60 hover:border-zinc-700 hover:bg-[#111827]'
                    }`}
                  >
                    <div
                      className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border ${
                        isActive
                          ? 'border-cyan-400/40 bg-cyan-500/15 text-cyan-300'
                          : 'border-zinc-700/70 bg-zinc-900/80 text-zinc-400'
                      }`}
                    >
                      <FileText className="h-4 w-4" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p
                        className={`truncate text-xs font-medium ${
                          isActive ? 'text-cyan-100' : 'text-zinc-200'
                        }`}
                        title={doc.filename}
                      >
                        {doc.filename}
                      </p>
                      <div className="mt-1 flex items-center gap-2 font-mono text-[10px] text-zinc-500">
                        <span>{doc.pages} {doc.pages === 1 ? 'page' : 'pages'}</span>
                        <span>•</span>
                        <span>{doc.chunks} chunks</span>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onDeleteDoc(doc.filename);
                      }}
                      className="rounded-md p-1 text-zinc-600 opacity-0 transition hover:bg-rose-500/15 hover:text-rose-400 group-hover:opacity-100 focus:opacity-100"
                      title={`Delete ${doc.filename}`}
                      aria-label={`Delete ${doc.filename}`}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Neon Study Aid Action Buttons */}
        <div className="space-y-2.5 border-t border-zinc-800/80 bg-[#0a0d14]/90 p-4">
          <p className="px-0.5 text-[10px] font-medium uppercase tracking-wider text-zinc-500">
            {selectedDoc ? `Active: ${selectedDoc}` : 'Select a PDF for study aids'}
          </p>

          <button
            type="button"
            onClick={onGenerateQuiz}
            disabled={actionsDisabled}
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-cyan-400/50 bg-gradient-to-r from-cyan-500/20 to-sky-500/20 px-4 py-2.5 text-sm font-semibold text-cyan-100 shadow-neon-cyan transition-all duration-200 hover:border-cyan-300/80 hover:from-cyan-500/30 hover:to-sky-500/30 hover:shadow-neon-cyan-strong disabled:cursor-not-allowed disabled:opacity-40 disabled:shadow-none"
          >
            {generatingMode === 'quiz' ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin text-cyan-300" />
                Generating Quiz…
              </>
            ) : (
              <>
                <BrainCircuit className="h-4 w-4 text-cyan-300" />
                Generate 5-Q Quiz
              </>
            )}
          </button>

          <button
            type="button"
            onClick={onGenerateFlashcards}
            disabled={actionsDisabled}
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-indigo-400/50 bg-gradient-to-r from-indigo-500/20 to-violet-500/20 px-4 py-2.5 text-sm font-semibold text-indigo-100 shadow-neon-indigo transition-all duration-200 hover:border-indigo-300/80 hover:from-indigo-500/30 hover:to-violet-500/30 hover:shadow-neon-indigo-strong disabled:cursor-not-allowed disabled:opacity-40 disabled:shadow-none"
          >
            {generatingMode === 'flashcards' ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin text-indigo-300" />
                Generating Deck…
              </>
            ) : (
              <>
                <Layers className="h-4 w-4 text-indigo-300" />
                Generate Flashcards
              </>
            )}
          </button>
        </div>
      </aside>
    </>
  );
}
