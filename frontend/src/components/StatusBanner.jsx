import { AlertTriangle, KeyRound, RefreshCw, WifiOff } from 'lucide-react';

export default function StatusBanner({ health, backendOffline, onRetry, retrying }) {
  if (!backendOffline && health?.api_key_configured !== false) {
    return null;
  }

  const isKeyMissing = !backendOffline && health?.api_key_configured === false;

  return (
    <div
      role="alert"
      className="mx-4 mt-3 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-500/35 bg-amber-950/35 px-4 py-2.5 text-sm text-amber-100 backdrop-blur-sm animate-fade-in"
    >
      <div className="flex items-start gap-2.5">
        {isKeyMissing ? (
          <KeyRound className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
        ) : backendOffline ? (
          <WifiOff className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
        ) : (
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
        )}
        <div>
          <p className="font-medium text-amber-100">
            {isKeyMissing
              ? 'GEMINI_API_KEY is missing on the backend'
              : 'Backend server is unreachable'}
          </p>
          <p className="mt-0.5 text-xs text-amber-200/80">
            {isKeyMissing ? (
              <>
                Copy <code className="rounded bg-black/40 px-1.5 py-0.5 font-mono text-amber-200">backend/.env.example</code> to{' '}
                <code className="rounded bg-black/40 px-1.5 py-0.5 font-mono text-amber-200">backend/.env</code>, add your Gemini API key, and restart FastAPI.
              </>
            ) : (
              <>
                Start the API with{' '}
                <code className="rounded bg-black/40 px-1.5 py-0.5 font-mono text-amber-200">
                  uvicorn main:app --reload
                </code>{' '}
                inside <code className="rounded bg-black/40 px-1.5 py-0.5 font-mono text-amber-200">backend/</code>.
              </>
            )}
          </p>
        </div>
      </div>

      <button
        type="button"
        onClick={onRetry}
        disabled={retrying}
        className="inline-flex items-center gap-1.5 rounded-lg border border-amber-400/35 bg-amber-500/15 px-3 py-1.5 text-xs font-medium text-amber-100 transition hover:bg-amber-500/25 disabled:opacity-50"
      >
        <RefreshCw className={`h-3.5 w-3.5 ${retrying ? 'animate-spin' : ''}`} />
        Retry
      </button>
    </div>
  );
}
