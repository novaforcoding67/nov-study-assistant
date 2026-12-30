import re
from dataclasses import dataclass
import fitz  # PyMuPDF


@dataclass
class TextChunk:
    text: str
    metadata: dict[str, str | int]


def _normalize_whitespace(text: str) -> str:
    """Collapse excessive blank lines and horizontal spaces while keeping paragraphs readable."""
    text = text.replace("\r\n", "\n").replace("\r", "\n")
    text = re.sub(r"[ \t]+", " ", text)
    text = re.sub(r"\n{3,}", "\n\n", text)
    return text.strip()


def _split_overlapping(text: str, chunk_size: int = 1200, overlap: int = 200) -> list[str]:
    """Split text into overlapping chunks (~chunk_size chars, ~overlap overlap).

    Prefers breaking on paragraph, sentence, or word boundaries so snippets stay readable.
    """
    cleaned = _normalize_whitespace(text)
    if not cleaned:
        return []
    if len(cleaned) <= chunk_size:
        return [cleaned]

    chunks: list[str] = []
    start = 0
    total_len = len(cleaned)

    while start < total_len:
        end = min(start + chunk_size, total_len)

        if end < total_len:
            # Look backward in the final ~25% of the window for a clean boundary.
            search_floor = start + int(chunk_size * 0.72)
            split_pos = -1

            for sep in ("\n\n", ". ", "? ", "! ", "\n", " "):
                pos = cleaned.rfind(sep, search_floor, end)
                if pos != -1:
                    split_pos = pos + (0 if sep.startswith("\n") else 1)
                    break

            if split_pos > start:
                end = split_pos

        piece = cleaned[start:end].strip()
        if piece:
            chunks.append(piece)

        if end >= total_len:
            break

        next_start = max(end - overlap, start + 1)
        # Align start forward to a word boundary when possible.
        if next_start < total_len and not cleaned[next_start].isspace():
            space_pos = cleaned.find(" ", next_start, min(next_start + 40, total_len))
            if space_pos != -1 and space_pos < end:
                next_start = space_pos + 1

        start = next_start

    return chunks


def extract_pdf_chunks(
    pdf_bytes: bytes,
    filename: str,
    chunk_size: int = 1200,
    overlap: int = 200,
) -> tuple[int, list[TextChunk]]:
    """Extract PDF text page-by-page using PyMuPDF and return (page_count, chunks).

    Every chunk preserves exact metadata: {"filename": str, "page": int}.
    """
    if not pdf_bytes:
        raise ValueError("The uploaded PDF file is empty.")

    doc = fitz.open(stream=pdf_bytes, filetype="pdf")
    try:
        if doc.is_encrypted:
            raise ValueError("Password-protected PDFs are not supported. Please unlock the file and try again.")

        page_count = doc.page_count
        chunks: list[TextChunk] = []

        for page_index in range(page_count):
            page = doc.load_page(page_index)
            page_text = page.get_text("text") or ""
            page_number = page_index + 1

            for piece in _split_overlapping(page_text, chunk_size=chunk_size, overlap=overlap):
                chunks.append(
                    TextChunk(
                        text=piece,
                        metadata={"filename": filename, "page": page_number},
                    )
                )

        if not chunks:
            raise ValueError(
                "No extractable text was found in this PDF. It may contain only scanned images."
            )

        return page_count, chunks
    finally:
        doc.close()
