from __future__ import annotations

import json
import logging
from dataclasses import dataclass
from datetime import datetime, timezone
from functools import lru_cache
from urllib.error import HTTPError, URLError
from urllib.request import Request, urlopen

import jwt
from fastapi import Depends, Header, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from psx_research.config import get_settings
from psx_research.database import get_db
from psx_research.models import AppUser


bearer_scheme = HTTPBearer(auto_error=False)
logger = logging.getLogger(__name__)


@dataclass(frozen=True)
class ClerkPrincipal:
    clerk_user_id: str
    session_id: str | None
    email: str | None
    name: str | None
    avatar_url: str | None


def _fetch_json(url: str, headers: dict[str, str] | None = None) -> dict:
    request = Request(url, headers=headers or {})
    try:
        with urlopen(request, timeout=10) as response:
            return json.loads(response.read().decode("utf-8"))
    except HTTPError as exc:
        response_body = exc.read().decode("utf-8", errors="replace")
        logger.exception(
            "External API HTTP error",
            extra={
                "external_url": url,
                "status_code": exc.code,
                "reason": exc.reason,
                "response_body": response_body,
            },
        )
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Unable to reach authentication provider.",
        ) from exc
    except URLError as exc:
        logger.exception(
            "External API URL error",
            extra={
                "external_url": url,
                "reason": str(exc.reason),
            },
        )
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Unable to reach authentication provider.",
        ) from exc
    except TimeoutError as exc:
        logger.exception(
            "External API timeout",
            extra={
                "external_url": url,
            },
        )
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Unable to reach authentication provider.",
        ) from exc


@lru_cache(maxsize=1)
def _get_jwks() -> dict:
    settings = get_settings()
    if not settings.clerk_jwks_url:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="CLERK_JWKS_URL is not configured.",
        )
    return _fetch_json(settings.clerk_jwks_url)


def _resolve_signing_key(token: str):
    header = jwt.get_unverified_header(token)
    kid = header.get("kid")
    jwks = _get_jwks()
    for key in jwks.get("keys", []):
        if key.get("kid") == kid:
            return jwt.algorithms.RSAAlgorithm.from_jwk(json.dumps(key))
    _get_jwks.cache_clear()
    jwks = _get_jwks()
    for key in jwks.get("keys", []):
        if key.get("kid") == kid:
            return jwt.algorithms.RSAAlgorithm.from_jwk(json.dumps(key))
    raise HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid session token."
    )


def verify_clerk_token(
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer_scheme),
) -> ClerkPrincipal:
    settings = get_settings()
    if credentials is None or credentials.scheme.lower() != "bearer":
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED, detail="Authentication required."
        )
    if not settings.clerk_issuer:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="CLERK_ISSUER is not configured.",
        )

    token = credentials.credentials
    try:
        payload = jwt.decode(
            token,
            _resolve_signing_key(token),
            algorithms=["RS256"],
            issuer=settings.clerk_issuer,
            options={"verify_aud": False},
        )
    except jwt.InvalidTokenError as exc:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid session token."
        ) from exc

    clerk_user_id = payload.get("sub")
    if not clerk_user_id:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid session token."
        )

    email = (
        payload.get("email")
        or payload.get("email_address")
        or payload.get("primary_email_address")
    )
    first_name = payload.get("first_name") or ""
    last_name = payload.get("last_name") or ""
    full_name = f"{first_name} {last_name}".strip()
    name = (
        full_name
        or payload.get("name")
        or payload.get("username")
        or payload.get("preferred_username")
    )
    avatar_url = payload.get("image_url") or payload.get("picture") or payload.get("avatar_url")

    logger.debug(
        "Verified Clerk session token",
        extra={
            "clerk_user_id": clerk_user_id,
            "session_id": payload.get("sid"),
            "has_email_claim": bool(email),
            "has_name_claim": bool(name),
        },
    )
    return ClerkPrincipal(
        clerk_user_id=clerk_user_id,
        session_id=payload.get("sid"),
        email=email if isinstance(email, str) else None,
        name=name if isinstance(name, str) else None,
        avatar_url=avatar_url if isinstance(avatar_url, str) else None,
    )


def get_current_user(
    principal: ClerkPrincipal = Depends(verify_clerk_token),
    db: Session = Depends(get_db),
) -> AppUser:
    now = datetime.now(timezone.utc)
    email = principal.email
    name = principal.name
    avatar_url = principal.avatar_url

    def apply_updates(user: AppUser) -> AppUser:
        user.email = email or user.email
        user.name = name or user.name
        user.avatar_url = avatar_url or user.avatar_url
        user.last_seen_at = now
        return user

    user = db.scalar(
        select(AppUser).where(AppUser.clerk_user_id == principal.clerk_user_id)
    )
    if user is None:
        user = apply_updates(
            AppUser(
                clerk_user_id=principal.clerk_user_id,
                ticker_allowance=3,
            )
        )
        db.add(user)
    else:
        apply_updates(user)

    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        logger.warning(
            "Recovered from duplicate app user insert",
            extra={"clerk_user_id": principal.clerk_user_id},
        )
        user = db.scalar(
            select(AppUser).where(AppUser.clerk_user_id == principal.clerk_user_id)
        )
        if user is None:
            raise
        apply_updates(user)
        db.commit()
    db.refresh(user)
    return user


def require_admin_token(x_admin_token: str | None = Header(default=None)) -> str:
    settings = get_settings()
    if x_admin_token != settings.admin_api_token:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid admin token."
        )
    return x_admin_token
