import logging
from pathlib import Path

from fastapi import FastAPI, File, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from google.genai.errors import APIError

from .config import settings
from .gemini_service import generate_flashcards, generate_grounded_answer, generate_quiz
from .models import (
    ChatRequest,
    ChatResponse,
    DeleteDocumentResponse,
    DocumentsResponse,
    HealthResponse,
    StudyAidRequest,
    StudyAidResponse,
    UploadResponse,
)
from .pdf_processor import extract_pdf_chunks
from .vector_store import MissingAPIKeyError, vector_store

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger("nov-study-assistant")

app = FastAPI(
    title="NOV PDF Chatbot — AI-Powered Study Assistant API",
    description="RAG-powered PDF study assistant using FastAPI, PyMuPDF, ChromaDB, and Google Gemini.",
    version="1.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.frontend_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.exception_handler(MissingAPIKeyError)
async def missing_api_key_handler(_, exc: MissingAPIKeyError) -> JSONResponse:
    return JSONResponse(
        status_code=503,
        content={"error_code": "MISSING_API_KEY", "detail": str(exc)},
    )


@app.exception_handler(APIError)
async def gemini_api_error_handler(_, exc: APIError) -> JSONResponse:
    logger.exception("Gemini API error")
    status = getattr(exc, "code", None)
    http_status = status if isinstance(status, int) and 400 <= status < 600 else 502
    detail = getattr(exc, "message", None) or str(exc)
    if http_status in (401, 403) or "api key" in detail.lower():
        return JSONResponse(
            status_code=401,
            content={
                "error_code": "INVALID_API_KEY",
                "detail": f"Gemini API authentication failed: {detail}",
            },
        )
    return JSONResponse(
        status_code=http_status,
        content={"error_code": "GEMINI_API_ERROR", "detail": f"Gemini API error: {detail}"},
    )


@app.get("/health", response_model=HealthResponse)
def health_check() -> HealthResponse:
    return HealthResponse(
        status="ok",
        api_key_configured=settings.has_api_key,
        embedding_model=settings.embedding_model,
        chat_model=settings.gemini_model,
        document_count=vector_store.document_count(),
    )


@app.get("/documents", response_model=DocumentsResponse)
def list_documents() -> DocumentsResponse:
    return DocumentsResponse(documents=vector_store.list_documents())


@app.delete("/documents/{filename}", response_model=DeleteDocumentResponse)
def delete_document(filename: str) -> DeleteDocumentResponse:
    clean_name = Path(filename).name
    deleted = vector_store.delete_document(clean_name)
    if deleted == 0:
        raise HTTPException(status_code=404, detail=f"Document '{clean_name}' was not found.")
    return DeleteDocumentResponse(
        filename=clean_name,
        deleted_chunks=deleted,
        message=f"Removed '{clean_name}' ({deleted} chunks deleted).",
    )


@app.post("/upload", response_model=UploadResponse)
async def upload_pdf(file: UploadFile = File(...)) -> UploadResponse:
    if not file.filename:
        raise HTTPException(status_code=400, detail="Missing filename.")

    clean_name = Path(file.filename).name
    if not clean_name.lower().endswith(".pdf"):
        raise HTTPException(status_code=400, detail="Only PDF files (.pdf) are supported.")

    if not settings.has_api_key:
        raise MissingAPIKeyError(
            "GEMINI_API_KEY is not configured. Copy backend/.env.example to backend/.env "
            "and add your Google AI Studio API key before indexing PDFs."
        )

    pdf_bytes = await file.read()
    if len(pdf_bytes) > settings.max_upload_bytes:
        raise HTTPException(status_code=413, detail="PDF file exceeds the 50 MB upload limit.")

    try:
        page_count, chunks = extract_pdf_chunks(
            pdf_bytes=pdf_bytes,
            filename=clean_name,
            chunk_size=settings.chunk_size,
            overlap=settings.chunk_overlap,
        )
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    except Exception as exc:
        logger.exception("Failed to parse PDF '%s'", clean_name)
        raise HTTPException(status_code=400, detail=f"Could not read PDF file: {exc}") from exc

    chunk_count = vector_store.upsert_document(clean_name, chunks)
    logger.info("Indexed '%s': %d pages, %d chunks", clean_name, page_count, chunk_count)

    return UploadResponse(
        filename=clean_name,
        pages=page_count,
        chunks_indexed=chunk_count,
        message=f"Indexed '{clean_name}' ({page_count} pages, {chunk_count} chunks).",
    )


@app.post("/chat", response_model=ChatResponse)
def chat(request: ChatRequest) -> ChatResponse:
    query = request.query.strip()
    if not query:
        raise HTTPException(status_code=400, detail="Query cannot be empty.")

    if vector_store.document_count() == 0:
        raise HTTPException(
            status_code=400,
            detail="No PDF documents are indexed yet. Upload a PDF first.",
        )

    filter_name = Path(request.filename).name if request.filename else None
    retrieved = vector_store.query(
        query_text=query,
        filename=filter_name,
        top_k=request.top_k,
    )

    answer, sources = generate_grounded_answer(query=query, retrieved_chunks=retrieved)
    return ChatResponse(
        answer=answer,
        sources=sources,
        model=settings.gemini_model,
    )


@app.post("/generate-study-aid", response_model=StudyAidResponse)
def generate_study_aid(request: StudyAidRequest) -> StudyAidResponse:
    clean_name = Path(request.filename).name
    chunks = vector_store.get_representative_chunks(filename=clean_name, max_chunks=14)
    if not chunks:
        raise HTTPException(
            status_code=404,
            detail=f"Document '{clean_name}' was not found or has no indexed chunks.",
        )

    if request.mode == "quiz":
        questions = generate_quiz(filename=clean_name, chunks=chunks)
        return StudyAidResponse(
            filename=clean_name,
            mode="quiz",
            quiz=questions,
            model=settings.gemini_model,
        )

    flashcards = generate_flashcards(filename=clean_name, chunks=chunks)
    return StudyAidResponse(
        filename=clean_name,
        mode="flashcards",
        flashcards=flashcards,
        model=settings.gemini_model,
    )
