import hashlib
import logging
import math
import random
import re
import time
from typing import Any, Callable, TypeVar

import chromadb
from google import genai
from google.genai import types
from google.genai.errors import APIError

from .config import settings
from .pdf_processor import TextChunk

logger = logging.getLogger("nov-study-assistant")
T = TypeVar("T")


class MissingAPIKeyError(RuntimeError):
    """Raised when GEMINI_API_KEY is missing or still set to the placeholder."""


def get_genai_client() -> genai.Client:
    if not settings.has_api_key:
        raise MissingAPIKeyError(
            "GEMINI_API_KEY is not configured. Copy backend/.env.example to backend/.env "
            "and add your Google AI Studio API key."
        )
    return genai.Client(api_key=settings.gemini_api_key)


def _l2_normalize(vector: list[float]) -> list[float]:
    norm = math.sqrt(sum(v * v for v in vector))
    if norm == 0.0:
        return vector
    return [v / norm for v in vector]


def _safe_slug(name: str) -> str:
    slug = re.sub(r"[^a-zA-Z0-9]+", "_", name).strip("_").lower()[:32]
    digest = hashlib.sha1(name.encode("utf-8")).hexdigest()[:8]
    return f"{slug or 'doc'}_{digest}"


def _collection_name() -> str:
    model_slug = re.sub(r"[^a-zA-Z0-9]+", "_", settings.embedding_model).strip("_").lower()
    return f"nov_study_{model_slug}_{settings.embedding_dim}"


def _is_rate_limit_error(exc: Exception) -> bool:
    code = getattr(exc, "code", None)
    if code == 429:
        return True
    status = str(getattr(exc, "status", "") or "").upper()
    if "RESOURCE_EXHAUSTED" in status:
        return True
    msg = str(exc).upper()
    return "429" in msg or "RESOURCE_EXHAUSTED" in msg


def _extract_retry_delay(exc: Exception) -> float | None:
    """Parse a server-suggested retry delay in seconds when present in the error text."""
    text = str(exc)
    for pattern in (
        r"retry(?:\s+in)?\s+([\d.]+)s",
        r"retryDelay['\"]?\s*[:=]\s*['\"]?([\d.]+)s",
    ):
        match = re.search(pattern, text, flags=re.IGNORECASE)
        if match:
            try:
                return min(float(match.group(1)), 90.0)
            except ValueError:
                return None
    return None


def _call_with_backoff(
    operation: Callable[[], T],
    *,
    label: str = "embedding request",
    max_retries: int = 5,
    base_delay: float = 2.0,
) -> T:
    """Execute a Gemini API call with exponential backoff on 429 RESOURCE_EXHAUSTED errors."""
    for attempt in range(max_retries + 1):
        try:
            return operation()
        except APIError as exc:
            if not _is_rate_limit_error(exc) or attempt >= max_retries:
                raise
            suggested = _extract_retry_delay(exc)
            delay = (
                suggested + random.uniform(0.2, 0.8)
                if suggested is not None
                else min(base_delay * (2 ** attempt), 60.0) + random.uniform(0.1, 0.8)
            )
            logger.warning(
                "Rate limited (429 RESOURCE_EXHAUSTED) during %s; retrying in %.1fs (attempt %d/%d).",
                label,
                delay,
                attempt + 1,
                max_retries,
            )
            time.sleep(delay)

    raise RuntimeError(f"Exhausted retries for {label}.")


def _embed_batch(client: genai.Client, texts: list[str], is_query: bool) -> list[list[float]]:
    model = settings.embedding_model
    dim = settings.embedding_dim

    if "embedding-2" in model:
        # Wrapping each string in a Content object tells gemini-embedding-2 to return one
        # separate embedding per item in a single batch call (plain strings get aggregated).
        contents = [
            types.Content(parts=[types.Part.from_text(text=text)])
            for text in texts
        ]
        response = client.models.embed_content(
            model=model,
            contents=contents,
            config=types.EmbedContentConfig(output_dimensionality=dim),
        )
        vectors = [list(emb.values) for emb in (response.embeddings or [])]
        if len(vectors) != len(texts):
            raise RuntimeError(
                f"Expected {len(texts)} embeddings from '{model}', received {len(vectors)}."
            )
        return vectors

    # Compatibility path for gemini-embedding-001 (requires task_type and L2 norm below 3072 dims).
    task_type = "QUESTION_ANSWERING" if is_query else "RETRIEVAL_DOCUMENT"
    response = client.models.embed_content(
        model=model,
        contents=texts,
        config=types.EmbedContentConfig(
            task_type=task_type,
            output_dimensionality=dim,
        ),
    )
    vectors = [list(emb.values) for emb in (response.embeddings or [])]
    if len(vectors) != len(texts):
        raise RuntimeError(
            f"Expected {len(texts)} embeddings from '{model}', received {len(vectors)}."
        )
    return [_l2_normalize(vec) for vec in vectors] if dim < 3072 else vectors


def _format_document_input(filename: str, text: str) -> str:
    if "embedding-2" in settings.embedding_model:
        return f"title: {filename} | text: {text}"
    return text


def _format_query_input(query: str) -> str:
    if "embedding-2" in settings.embedding_model:
        return f"task: question answering | query: {query}"
    return query


class VectorStore:
    def __init__(self) -> None:
        settings.chroma_persist_dir.mkdir(parents=True, exist_ok=True)
        self._client = chromadb.PersistentClient(path=str(settings.chroma_persist_dir))
        self._collection = self._client.get_or_create_collection(
            name=_collection_name(),
            metadata={"hnsw:space": "cosine"},
        )

    def embed_documents(self, chunks: list[TextChunk]) -> list[list[float]]:
        """Embed document chunks in batches with 429 retry/backoff.

        For gemini-embedding-2, each chunk is wrapped in a `types.Content` object inside
        `_embed_batch` so a single `embed_content` call returns one vector per chunk.
        """
        if not chunks:
            return []

        client = get_genai_client()
        inputs = [
            _format_document_input(str(chunk.metadata["filename"]), chunk.text)
            for chunk in chunks
        ]
        batch_size = settings.embedding_batch_size
        total_batches = math.ceil(len(inputs) / batch_size)
        all_embeddings: list[list[float]] = []

        for batch_index, start in enumerate(range(0, len(inputs), batch_size), start=1):
            batch = inputs[start : start + batch_size]
            vectors = _call_with_backoff(
                lambda b=batch: _embed_batch(client, b, is_query=False),
                label=f"embedding batch {batch_index}/{total_batches} ({len(batch)} chunks)",
            )
            all_embeddings.extend(vectors)
            logger.info(
                "Embedded batch %d/%d (%d chunks)",
                batch_index,
                total_batches,
                len(batch),
            )
            if batch_index < total_batches and settings.embedding_batch_delay > 0:
                time.sleep(settings.embedding_batch_delay)

        return all_embeddings

    def embed_query(self, query: str) -> list[float]:
        client = get_genai_client()
        formatted = _format_query_input(query)
        return _call_with_backoff(
            lambda: _embed_batch(client, [formatted], is_query=True)[0],
            label="query embedding",
        )

    def upsert_document(self, filename: str, chunks: list[TextChunk]) -> int:
        embeddings = self.embed_documents(chunks)

        # Idempotent re-indexing: remove existing chunks for the same filename first.
        self.delete_document(filename)

        slug = _safe_slug(filename)
        ids = [
            f"{slug}_p{int(chunk.metadata['page']):04d}_c{idx:05d}"
            for idx, chunk in enumerate(chunks)
        ]
        documents = [chunk.text for chunk in chunks]
        metadatas: list[dict[str, Any]] = [
            {"filename": str(chunk.metadata["filename"]), "page": int(chunk.metadata["page"])}
            for chunk in chunks
        ]

        batch_size = 100
        for start in range(0, len(chunks), batch_size):
            end = start + batch_size
            self._collection.upsert(
                ids=ids[start:end],
                documents=documents[start:end],
                embeddings=embeddings[start:end],
                metadatas=metadatas[start:end],
            )

        return len(chunks)

    def query(
        self,
        query_text: str,
        filename: str | None = None,
        top_k: int = 4,
    ) -> list[dict[str, Any]]:
        count = self._collection.count()
        if count == 0:
            return []

        query_embedding = self.embed_query(query_text)
        query_kwargs: dict[str, Any] = {
            "query_embeddings": [query_embedding],
            "n_results": min(top_k, count),
            "include": ["documents", "metadatas", "distances"],
        }
        if filename:
            query_kwargs["where"] = {"filename": filename}

        results = self._collection.query(**query_kwargs)
        docs = (results.get("documents") or [[]])[0]
        metas = (results.get("metadatas") or [[]])[0]
        distances = (results.get("distances") or [[]])[0]

        hits: list[dict[str, Any]] = []
        for doc_text, meta, distance in zip(docs, metas, distances):
            # Cosine distance is in [0, 2]; convert to a friendly similarity score in [0, 1].
            relevance = max(0.0, min(1.0, 1.0 - float(distance)))
            hits.append(
                {
                    "text": doc_text,
                    "filename": str(meta.get("filename", "")),
                    "page": int(meta.get("page", 0)),
                    "relevance": round(relevance, 3),
                }
            )
        return hits

    def list_documents(self) -> list[dict[str, Any]]:
        data = self._collection.get(include=["metadatas"])
        metadatas = data.get("metadatas") or []
        summary: dict[str, dict[str, Any]] = {}

        for meta in metadatas:
            if not meta:
                continue
            fname = str(meta.get("filename", ""))
            page = int(meta.get("page", 0))
            if not fname:
                continue
            if fname not in summary:
                summary[fname] = {"filename": fname, "pages_set": set(), "chunks": 0}
            summary[fname]["pages_set"].add(page)
            summary[fname]["chunks"] += 1

        docs = [
            {
                "filename": entry["filename"],
                "pages": max(entry["pages_set"]) if entry["pages_set"] else 0,
                "chunks": entry["chunks"],
            }
            for entry in summary.values()
        ]
        docs.sort(key=lambda item: item["filename"].lower())
        return docs

    def get_representative_chunks(self, filename: str, max_chunks: int = 14) -> list[dict[str, Any]]:
        """Return chunks evenly sampled across the document in page order."""
        data = self._collection.get(
            where={"filename": filename},
            include=["documents", "metadatas"],
        )
        ids = data.get("ids") or []
        docs = data.get("documents") or []
        metas = data.get("metadatas") or []

        if not docs:
            return []

        entries = [
            {
                "id": doc_id,
                "text": text,
                "filename": str(meta.get("filename", filename)),
                "page": int(meta.get("page", 0)),
            }
            for doc_id, text, meta in zip(ids, docs, metas)
        ]
        entries.sort(key=lambda item: (item["page"], item["id"]))

        if len(entries) <= max_chunks:
            return entries

        step = (len(entries) - 1) / (max_chunks - 1)
        indices = sorted({round(i * step) for i in range(max_chunks)})
        return [entries[idx] for idx in indices]

    def delete_document(self, filename: str) -> int:
        existing = self._collection.get(where={"filename": filename}, include=[])
        ids = existing.get("ids") or []
        if not ids:
            return 0
        self._collection.delete(ids=ids)
        return len(ids)

    def document_count(self) -> int:
        return len(self.list_documents())


vector_store = VectorStore()
