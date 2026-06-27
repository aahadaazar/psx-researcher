from __future__ import annotations

import os
from dataclasses import dataclass
from functools import lru_cache
from pathlib import Path


BASE_DIR = Path(__file__).resolve().parents[2]
REPORTS_DIR = BASE_DIR / "src" / "report"
ENV_FILE = BASE_DIR / ".env"


def _load_env_file() -> None:
    if not ENV_FILE.exists():
        return
    for raw_line in ENV_FILE.read_text(encoding="utf-8").splitlines():
        line = raw_line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, value = line.split("=", 1)
        os.environ.setdefault(key.strip(), value.strip().strip("\"'"))


_load_env_file()


def _split_csv(value: str | None) -> tuple[str, ...]:
    if not value:
        return ("http://localhost:3000",)
    return tuple(item.strip() for item in value.split(",") if item.strip())


@dataclass(frozen=True)
class Settings:
    database_url: str = os.getenv("DATABASE_URL", "sqlite:///./psx_research.db")
    cors_origins: tuple[str, ...] = _split_csv(os.getenv("CORS_ORIGINS"))
    app_host: str = os.getenv("APP_HOST", "0.0.0.0")
    app_port: int = int(os.getenv("APP_PORT", "8000"))
    app_reload: bool = os.getenv("APP_RELOAD", "true").lower() in {"1", "true", "yes", "on"}
    clerk_secret_key: str | None = os.getenv("CLERK_SECRET_KEY")
    clerk_jwks_url: str | None = os.getenv("CLERK_JWKS_URL")
    clerk_issuer: str | None = os.getenv("CLERK_ISSUER")
    clerk_api_url: str = os.getenv("CLERK_API_URL", "https://api.clerk.com/v1")
    admin_api_token: str = os.getenv("ADMIN_API_TOKEN", "dev-admin-token")
    kickoff_rate_limit: int = int(os.getenv("KICKOFF_RATE_LIMIT", "5"))
    kickoff_rate_window_seconds: int = int(
        os.getenv("KICKOFF_RATE_WINDOW_SECONDS", "60")
    )
    status_rate_limit: int = int(os.getenv("STATUS_RATE_LIMIT", "60"))
    status_rate_window_seconds: int = int(
        os.getenv("STATUS_RATE_WINDOW_SECONDS", "60")
    )


@lru_cache(maxsize=1)
def get_settings() -> Settings:
    REPORTS_DIR.mkdir(parents=True, exist_ok=True)
    return Settings()
