import os
from pathlib import Path
from dotenv import load_dotenv

BACKEND_DIR = Path(__file__).resolve().parent.parent
load_dotenv(BACKEND_DIR / ".env")

PLACEHOLDER_KEYS = {"", "your_gemini_api_key_here", "YOUR_API_KEY"}


class Settings:
    def __init__(self) -> None:
        self.gemini_api_key: str = os.getenv("GEMINI_API_KEY", "").strip()
        self.embedding_model: str = os.getenv("EMBEDDING_MODEL", "gemini-embedding-2").strip()
        self.embedding_dim: int = int(os.getenv("EMBEDDING_DIM", "768"))
        self.gemini_model: str = os.getenv("GEMINI_MODEL", "gemini-3.5-flash-lite").strip()

        raw_persist = os.getenv("CHROMA_PERSIST_DIR", "./chroma_db").strip()
        persist_path = Path(raw_persist)
        self.chroma_persist_dir: Path = (
            persist_path if persist_path.is_absolute() else (BACKEND_DIR / persist_path).resolve()
        )

        raw_origins = os.getenv(
            "FRONTEND_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173"
        )
        self.frontend_origins: list[str] = [
            origin.strip() for origin in raw_origins.split(",") if origin.strip()
        ]

        self.chunk_size: int = 1200
        self.chunk_overlap: int = 200
        self.embedding_batch_size: int = max(1, min(100, int(os.getenv("EMBEDDING_BATCH_SIZE", "25"))))
        self.embedding_batch_delay: float = max(0.0, float(os.getenv("EMBEDDING_BATCH_DELAY", "0.5")))
        self.max_upload_bytes: int = 50 * 1024 * 1024  # 50 MB

    @property
    def has_api_key(self) -> bool:
        return bool(self.gemini_api_key) and self.gemini_api_key not in PLACEHOLDER_KEYS


settings = Settings()
