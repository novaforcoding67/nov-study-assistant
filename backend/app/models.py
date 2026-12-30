from typing import Literal
from pydantic import BaseModel, Field


class UploadResponse(BaseModel):
    filename: str
    pages: int
    chunks_indexed: int
    message: str


class DocumentInfo(BaseModel):
    filename: str
    pages: int
    chunks: int


class DocumentsResponse(BaseModel):
    documents: list[DocumentInfo]


class DeleteDocumentResponse(BaseModel):
    filename: str
    deleted_chunks: int
    message: str


class ChatRequest(BaseModel):
    query: str = Field(..., min_length=1, max_length=2000)
    filename: str | None = None
    top_k: int = Field(default=4, ge=1, le=8)


class SourceSnippet(BaseModel):
    filename: str
    page: int
    snippet: str
    full_text: str
    relevance: float


class ChatResponse(BaseModel):
    answer: str
    sources: list[SourceSnippet]
    model: str


class StudyAidRequest(BaseModel):
    filename: str = Field(..., min_length=1)
    mode: Literal["quiz", "flashcards"]


class QuizQuestion(BaseModel):
    question: str = Field(..., description="Clear multiple-choice question grounded in the PDF text.")
    options: list[str] = Field(
        ...,
        min_length=4,
        max_length=4,
        description="Exactly 4 distinct plausible answer options.",
    )
    correct_answer: str = Field(
        ...,
        description="Must match one of the strings in options verbatim.",
    )
    explanation: str = Field(
        ...,
        description="Concise explanation grounded in the text, ending with the exact page reference like (Page 3).",
    )


class QuizPayload(BaseModel):
    questions: list[QuizQuestion] = Field(
        ...,
        min_length=5,
        max_length=5,
        description="Exactly 5 multiple-choice questions.",
    )


class Flashcard(BaseModel):
    front: str = Field(..., description="Key concept, term, or focused study question.")
    back: str = Field(
        ...,
        description="Concise accurate answer grounded in the document, ending with the exact page reference like (Page 2).",
    )


class FlashcardsPayload(BaseModel):
    flashcards: list[Flashcard] = Field(
        ...,
        min_length=5,
        max_length=5,
        description="Exactly 5 study flashcards.",
    )


class StudyAidResponse(BaseModel):
    filename: str
    mode: Literal["quiz", "flashcards"]
    quiz: list[QuizQuestion] | None = None
    flashcards: list[Flashcard] | None = None
    model: str


class HealthResponse(BaseModel):
    status: str
    api_key_configured: bool
    embedding_model: str
    chat_model: str
    document_count: int
