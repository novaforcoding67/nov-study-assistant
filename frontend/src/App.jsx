import { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  BrainCircuit,
  CheckCircle2,
  Layers,
  Menu,
  MessageSquareText,
  X,
} from 'lucide-react';
import {
  deleteDocument,
  fetchDocuments,
  fetchHealth,
  generateStudyAid,
  sendChatQuery,
  uploadPdf,
} from './api/client.js';
import ChatTab from './components/ChatTab.jsx';
import FlashcardsTab from './components/FlashcardsTab.jsx';
import QuizTab from './components/QuizTab.jsx';
import Sidebar from './components/Sidebar.jsx';
import StatusBanner from './components/StatusBanner.jsx';

const TABS = [
  { id: 'chat', label: 'Chat', icon: MessageSquareText },
  { id: 'quiz', label: 'Quiz', icon: BrainCircuit },
  { id: 'flashcards', label: 'Flashcards', icon: Layers },
];

export default function App() {
  const [health, setHealth] = useState(null);
  const [backendOffline, setBackendOffline] = useState(false);
  const [retryingHealth, setRetryingHealth] = useState(false);

  const [documents, setDocuments] = useState([]);
  const [selectedDoc, setSelectedDoc] = useState(null);
  const [activeTab, setActiveTab] = useState('chat');
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);

  const [uploading, setUploading] = useState(false);
  const [uploadStatus, setUploadStatus] = useState('');

  const [messages, setMessages] = useState([]);
  const [chatLoading, setChatLoading] = useState(false);

  const [generatingMode, setGeneratingMode] = useState(null);
  const [quizData, setQuizData] = useState(null);
  const [flashcardsData, setFlashcardsData] = useState(null);

  const [toast, setToast] = useState(null);

  const showToast = useCallback((type, message) => {
    setToast({ type, message, id: Date.now() });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 4500);
    return () => clearTimeout(timer);
  }, [toast]);

  const loadInitialState = useCallback(async () => {
    setRetryingHealth(true);
    try {
      const [healthRes, docsRes] = await Promise.all([
        fetchHealth(),
        fetchDocuments(),
      ]);
      setHealth(healthRes);
      setBackendOffline(false);
      const list = docsRes?.documents || [];
      setDocuments(list);
      setSelectedDoc((prev) => {
        if (prev && list.some((d) => d.filename === prev)) return prev;
        return list.length > 0 ? list[0].filename : null;
      });
    } catch {
      setBackendOffline(true);
      setHealth(null);
    } finally {
      setRetryingHealth(false);
    }
  }, []);

  useEffect(() => {
    loadInitialState();
  }, [loadInitialState]);

  const handleUploadPdf = async (file) => {
    if (!file.name.toLowerCase().endsWith('.pdf')) {
      showToast('error', 'Please upload a valid .pdf file.');
      return;
    }

    setUploading(true);
    setUploadStatus(`Extracting text from ${file.name}…`);
    try {
      const result = await uploadPdf(file);
      const docsRes = await fetchDocuments();
      setDocuments(docsRes?.documents || []);
      setSelectedDoc(result.filename);
      setActiveTab('chat');
      setMobileSidebarOpen(false);
      showToast(
        'success',
        `Indexed "${result.filename}" (${result.pages} pages, ${result.chunks_indexed} chunks).`
      );
    } catch (err) {
      showToast('error', err.message || 'Failed to upload PDF.');
      if (err.code === 'MISSING_API_KEY') {
        setHealth((prev) => (prev ? { ...prev, api_key_configured: false } : prev));
      }
    } finally {
      setUploading(false);
      setUploadStatus('');
    }
  };

  const handleDeleteDoc = async (filename) => {
    try {
      await deleteDocument(filename);
      const docsRes = await fetchDocuments();
      const updated = docsRes?.documents || [];
      setDocuments(updated);
      if (selectedDoc === filename) {
        setSelectedDoc(updated.length > 0 ? updated[0].filename : null);
      }
      if (quizData?.filename === filename) setQuizData(null);
      if (flashcardsData?.filename === filename) setFlashcardsData(null);
      showToast('success', `Removed "${filename}".`);
    } catch (err) {
      showToast('error', err.message || 'Could not delete document.');
    }
  };

  const handleSendMessage = async (queryText) => {
    const userMsg = { id: `u-${Date.now()}`, role: 'user', content: queryText };
    setMessages((prev) => [...prev, userMsg]);
    setChatLoading(true);

    try {
      const data = await sendChatQuery({ query: queryText, filename: selectedDoc });
      const assistantMsg = {
        id: `a-${Date.now()}`,
        role: 'assistant',
        content: data.answer,
        sources: data.sources || [],
      };
      setMessages((prev) => [...prev, assistantMsg]);
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          id: `e-${Date.now()}`,
          role: 'assistant',
          isError: true,
          content: err.message || 'Failed to generate an answer.',
          sources: [],
        },
      ]);
      if (err.code === 'MISSING_API_KEY') {
        setHealth((prev) => (prev ? { ...prev, api_key_configured: false } : prev));
      }
    } finally {
      setChatLoading(false);
    }
  };

  const handleGenerateAid = async (mode) => {
    if (!selectedDoc) {
      showToast('error', 'Select a PDF document from the sidebar first.');
      return;
    }

    setGeneratingMode(mode);
    setActiveTab(mode === 'quiz' ? 'quiz' : 'flashcards');
    setMobileSidebarOpen(false);

    try {
      const data = await generateStudyAid({ filename: selectedDoc, mode });
      if (mode === 'quiz') {
        setQuizData({ filename: data.filename, questions: data.quiz || [] });
        showToast('success', `Generated 5-question quiz for "${data.filename}".`);
      } else {
        setFlashcardsData({ filename: data.filename, flashcards: data.flashcards || [] });
        showToast('success', `Generated 5 flashcards for "${data.filename}".`);
      }
    } catch (err) {
      showToast('error', err.message || `Failed to generate ${mode}.`);
      if (err.code === 'MISSING_API_KEY') {
        setHealth((prev) => (prev ? { ...prev, api_key_configured: false } : prev));
      }
    } finally {
      setGeneratingMode(null);
    }
  };

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-[#09090b] text-zinc-100 bg-grid-ambient">
      <Sidebar
        documents={documents}
        selectedDoc={selectedDoc}
        onSelectDoc={(doc) => {
          setSelectedDoc(doc);
          setMobileSidebarOpen(false);
        }}
        onUploadPdf={handleUploadPdf}
        onDeleteDoc={handleDeleteDoc}
        uploading={uploading}
        uploadStatus={uploadStatus}
        onGenerateQuiz={() => handleGenerateAid('quiz')}
        onGenerateFlashcards={() => handleGenerateAid('flashcards')}
        generatingMode={generatingMode}
        health={health}
        backendOffline={backendOffline}
        mobileOpen={mobileSidebarOpen}
        onCloseMobile={() => setMobileSidebarOpen(false)}
      />

      {/* Main Content Panel */}
      <main className="flex min-w-0 flex-1 flex-col">
        {/* Top Bar with Tab Switcher */}
        <header className="flex items-center justify-between gap-3 border-b border-zinc-800/80 bg-[#09090b]/80 px-4 py-3 backdrop-blur-xl sm:px-6">
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => setMobileSidebarOpen(true)}
              className="rounded-lg border border-zinc-800 bg-zinc-900 p-2 text-zinc-300 transition hover:border-cyan-400/50 lg:hidden"
              aria-label="Open sidebar"
            >
              <Menu className="h-4 w-4" />
            </button>

            <nav
              className="inline-flex items-center rounded-xl border border-zinc-800/90 bg-[#111827]/90 p-1"
              aria-label="Study workspace tabs"
            >
              {TABS.map(({ id, label, icon: Icon }) => {
                const isActive = activeTab === id;
                const badgeCount =
                  id === 'quiz'
                    ? quizData?.questions?.length
                    : id === 'flashcards'
                      ? flashcardsData?.flashcards?.length
                      : null;

                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setActiveTab(id)}
                    className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-all duration-200 sm:text-sm ${
                      isActive
                        ? id === 'flashcards'
                          ? 'border border-indigo-400/45 bg-indigo-500/20 text-indigo-100 shadow-neon-indigo'
                          : 'border border-cyan-400/45 bg-cyan-500/15 text-cyan-100 shadow-neon-cyan'
                        : 'border border-transparent text-zinc-400 hover:bg-zinc-800/60 hover:text-zinc-200'
                    }`}
                  >
                    <Icon className="h-4 w-4" />
                    <span>{label}</span>
                    {badgeCount ? (
                      <span className="rounded-full bg-white/10 px-1.5 py-0.5 font-mono text-[10px] leading-none">
                        {badgeCount}
                      </span>
                    ) : null}
                  </button>
                );
              })}
            </nav>
          </div>

          <div className="hidden items-center gap-2 md:flex">
            {selectedDoc && (
              <span className="max-w-[240px] truncate rounded-full border border-zinc-800 bg-[#111827]/90 px-3 py-1 font-mono text-[11px] text-zinc-300">
                {selectedDoc}
              </span>
            )}
          </div>
        </header>

        {/* Health / API Key Banner */}
        <StatusBanner
          health={health}
          backendOffline={backendOffline}
          onRetry={loadInitialState}
          retrying={retryingHealth}
        />

        {/* Active Tab View */}
        {activeTab === 'chat' && (
          <ChatTab
            messages={messages}
            onSendMessage={handleSendMessage}
            loading={chatLoading}
            selectedDoc={selectedDoc}
            documentsCount={documents.length}
          />
        )}

        {activeTab === 'quiz' && (
          <QuizTab
            quizData={quizData}
            loading={generatingMode === 'quiz'}
            selectedDoc={selectedDoc}
            onGenerateQuiz={() => handleGenerateAid('quiz')}
          />
        )}

        {activeTab === 'flashcards' && (
          <FlashcardsTab
            flashcardsData={flashcardsData}
            loading={generatingMode === 'flashcards'}
            selectedDoc={selectedDoc}
            onGenerateFlashcards={() => handleGenerateAid('flashcards')}
          />
        )}
      </main>

      {/* Toast Notification */}
      {toast && (
        <div
          role="status"
          className={`fixed bottom-5 right-5 z-50 flex max-w-sm items-start gap-2.5 rounded-xl border px-4 py-3 text-xs shadow-2xl backdrop-blur-xl animate-slide-up ${
            toast.type === 'error'
              ? 'border-rose-500/45 bg-rose-950/90 text-rose-100'
              : 'border-cyan-400/45 bg-[#0e1525]/95 text-cyan-100 shadow-neon-cyan'
          }`}
        >
          {toast.type === 'error' ? (
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
          ) : (
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-cyan-300" />
          )}
          <span className="flex-1 leading-relaxed">{toast.message}</span>
          <button
            type="button"
            onClick={() => setToast(null)}
            className="text-zinc-400 hover:text-white"
            aria-label="Dismiss notification"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}
    </div>
  );
}
