# NOV — AI-Powered Study Assistant (PDF RAG Chatbot)

A full-stack **Retrieval-Augmented Generation (RAG)** study assistant built for student portfolios. Upload lecture notes, syllabi, or research papers as PDFs, chat with **exact clickable page citations**, generate **5-question multiple-choice quizzes**, and study with an **interactive 3D flip-card deck**.

## Tech Stack

- **Backend (`/backend`):** Python, FastAPI, PyMuPDF (`fitz`), ChromaDB (local persistent vector store), Google Gen AI SDK (`google-genai`), `python-dotenv`, `python-multipart`
- **Frontend (`/frontend`):** React 18, Vite, Tailwind CSS, Lucide Icons
- **UI Aesthetic:** Obsidian dark mode (`#09090b` / `#111827`) with subtle neon cyan/indigo glowing accents, smooth transitions, skeletons, and 3D CSS flip animations

## Project Structure

```text
rag-study-assistant/
├── .gitignore
├── README.md
├── backend/
│   ├── .env.example
│   ├── requirements.txt
│   ├── main.py                  # Convenience entrypoint (uvicorn main:app --reload)
│   └── app/
│       ├── config.py            # Environment & model configuration
│       ├── models.py            # Pydantic API & Gemini structured-output schemas
│       ├── pdf_processor.py     # PyMuPDF page-by-page extraction & ~800/150 chunking
│       ├── vector_store.py      # Persistent ChromaDB + Gemini embeddings
│       ├── gemini_service.py    # Grounded Q&A, quiz & flashcard generation
│       └── main.py              # FastAPI routes & CORS middleware
└── frontend/
    ├── index.html
    ├── package.json
    ├── vite.config.js
    ├── tailwind.config.js
    ├── postcss.config.js
    └── src/
        ├── index.css            # Dark theme, neon glow shadows, 3D flip utilities
        ├── api/client.js        # Fetch wrapper with structured error handling
        ├── components/
        │   ├── Sidebar.jsx      # Drag-and-drop upload, library & neon action buttons
        │   ├── ChatTab.jsx      # Grounded chat with hoverable/clickable [Page X] badges
        │   ├── QuizTab.jsx      # Interactive 5-Q MCQ quiz with instant feedback & score
        │   ├── FlashcardsTab.jsx# 3D flip-card deck with keyboard shortcuts & mastery
        │   └── StatusBanner.jsx # Clear banner when API key is missing or backend is down
        └── App.jsx              # Split-screen layout & tab switcher
```

## Model Compatibility Note

- **Embeddings:** `text-embedding-004` was shut down on January 14, 2026. This project defaults to **`gemini-embedding-2`** (`768` dimensions, cosine similarity) using the recommended `title: ... | text: ...` and `task: question answering | query: ...` retrieval format.
- **Chat & Study Aids:** `gemini-2.5-flash` is deprecated and auto-routes to **`gemini-3.5-flash-lite`** effective December 1, 2026. This project defaults to **`gemini-3.5-flash-lite`** with strict structured JSON schemas via `response_json_schema`.
- Both models can be customized in `backend/.env` via `EMBEDDING_MODEL` and `GEMINI_MODEL`.

## Getting Started

### 1. Backend Setup

```bash
cd backend
python -m venv venv
# Windows PowerShell:
.\venv\Scripts\Activate.ps1
# macOS / Linux:
# source venv/bin/activate

pip install -r requirements.txt
copy .env.example .env   # Windows (use `cp` on macOS/Linux)
```

Open `backend/.env` and add your **Google AI Studio** key:

```env
GEMINI_API_KEY=your_actual_api_key_here
```

Start the FastAPI server:

```bash
uvicorn main:app --reload
```

The API runs at `http://127.0.0.1:8000` (interactive docs at `http://127.0.0.1:8000/docs`).

### 2. Frontend Setup

```bash
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173` in your browser.

## API Endpoints

| Method | Endpoint | Description |
| --- | --- | --- |
| `GET` | `/health` | Returns backend status, active models, API key state, and document count |
| `GET` | `/documents` | Lists indexed PDFs with page and chunk counts |
| `POST` | `/upload` | Accepts a `.pdf` upload, chunks page-by-page (~800 chars, 150 overlap), embeds, and stores in ChromaDB |
| `DELETE` | `/documents/{filename}` | Removes a PDF's chunks from ChromaDB |
| `POST` | `/chat` | Retrieves top 4 relevant chunks (optional `filename` filter) and returns a grounded answer with exact source snippets |
| `POST` | `/generate-study-aid` | Takes `{ filename, mode: "quiz" \| "flashcards" }` and returns strict structured JSON (5 questions or 5 flashcards) |
