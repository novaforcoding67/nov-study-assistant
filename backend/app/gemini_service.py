import re
from typing import Any

from google.genai import types

from .config import settings
from .models import Flashcard, FlashcardsPayload, QuizPayload, QuizQuestion, SourceSnippet
from .vector_store import get_genai_client

GROUNDED_SYSTEM_PROMPT = (
    "You are NOV, a strict, helpful AI study assistant. "
    "Answer ONLY using the provided context excerpts from the uploaded PDF documents. "
    "If the answer is not explicitly supported by the provided context, clearly say so "
    "(e.g., 'I could not find this information in the provided document context.'). "
    "Always cite the exact page number(s) inline using the exact bracket format [Page X] "
    "(for example: [Page 4] or [Page 2] [Page 5]). Never fabricate page numbers or facts."
)


def make_short_quote(text: str, query: str, max_chars: int = 240) -> str:
    """Select the most query-relevant short quote from a chunk for source inspection."""
    compact = re.sub(r"\s+", " ", text).strip()
    if len(compact) <= max_chars:
        return compact

    query_terms = {
        term for term in re.findall(r"[a-zA-Z0-9]{3,}", query.lower())
    }
    sentences = re.split(r"(?<=[.!?])\s+", compact)

    if query_terms and sentences:
        best_sentence = max(
            sentences,
            key=lambda s: sum(1 for term in query_terms if term in s.lower()),
        )
        if len(best_sentence) <= max_chars:
            return best_sentence
        return best_sentence[: max_chars - 1].rstrip() + "…"

    return compact[: max_chars - 1].rstrip() + "…"


def generate_grounded_answer(
    query: str,
    retrieved_chunks: list[dict[str, Any]],
) -> tuple[str, list[SourceSnippet]]:
    if not retrieved_chunks:
        return (
            "I could not find any relevant context in the uploaded documents to answer this question.",
            [],
        )

    context_blocks = []
    sources: list[SourceSnippet] = []

    for idx, chunk in enumerate(retrieved_chunks, start=1):
        fname = chunk["filename"]
        page = chunk["page"]
        text = chunk["text"]
        context_blocks.append(f"[Source {idx} | File: {fname} | Page {page}]\n{text}")
        sources.append(
            SourceSnippet(
                filename=fname,
                page=page,
                snippet=make_short_quote(text, query),
                full_text=text,
                relevance=chunk["relevance"],
            )
        )

    context_text = "\n\n---\n\n".join(context_blocks)
    user_prompt = (
        f"CONTEXT EXCERPTS:\n{context_text}\n\n"
        f"STUDENT QUESTION:\n{query}\n\n"
        "Respond clearly and concisely using ONLY the context above, citing exact pages inline as [Page X]."
    )

    client = get_genai_client()
    response = client.models.generate_content(
        model=settings.gemini_model,
        contents=user_prompt,
        config=types.GenerateContentConfig(
            system_instruction=GROUNDED_SYSTEM_PROMPT,
        ),
    )

    answer_text = (response.text or "").strip()
    if not answer_text:
        answer_text = "I was unable to generate an answer from the retrieved context."

    return answer_text, sources


def _format_study_context(chunks: list[dict[str, Any]]) -> str:
    return "\n\n---\n\n".join(
        f"[Page {chunk['page']}]\n{chunk['text']}" for chunk in chunks
    )


def generate_quiz(filename: str, chunks: list[dict[str, Any]]) -> list[QuizQuestion]:
    context = _format_study_context(chunks)
    prompt = (
        f"Document: {filename}\n\n"
        f"SOURCE EXCERPTS:\n{context}\n\n"
        "Generate exactly 5 high-quality multiple-choice study questions based ONLY on the source excerpts above. "
        "Cover different concepts and pages from the document. Each question must have 4 distinct options, "
        "the correct_answer matching one option verbatim, and a brief explanation citing the exact page number like (Page 3)."
    )

    client = get_genai_client()
    response = client.models.generate_content(
        model=settings.gemini_model,
        contents=prompt,
        config=types.GenerateContentConfig(
            system_instruction=(
                "You are an expert university tutor creating exam-ready quiz questions "
                "strictly grounded in the provided document excerpts."
            ),
            response_mime_type="application/json",
            response_json_schema=QuizPayload.model_json_schema(),
        ),
    )

    if not response.text:
        raise ValueError("Gemini returned an empty response while generating the quiz.")
    payload = QuizPayload.model_validate_json(response.text)
    return payload.questions


def generate_flashcards(filename: str, chunks: list[dict[str, Any]]) -> list[Flashcard]:
    context = _format_study_context(chunks)
    prompt = (
        f"Document: {filename}\n\n"
        f"SOURCE EXCERPTS:\n{context}\n\n"
        "Generate exactly 5 concise, high-yield study flashcards based ONLY on the source excerpts above. "
        "Cover distinct key concepts across different pages. Each back must be concise, accurate, and include "
        "the exact page reference like (Page 2)."
    )

    client = get_genai_client()
    response = client.models.generate_content(
        model=settings.gemini_model,
        contents=prompt,
        config=types.GenerateContentConfig(
            system_instruction=(
                "You are an expert university tutor distilling key concepts into memorable flashcards "
                "strictly grounded in the provided document excerpts."
            ),
            response_mime_type="application/json",
            response_json_schema=FlashcardsPayload.model_json_schema(),
        ),
    )

    if not response.text:
        raise ValueError("Gemini returned an empty response while generating flashcards.")
    payload = FlashcardsPayload.model_validate_json(response.text)
    return payload.flashcards
