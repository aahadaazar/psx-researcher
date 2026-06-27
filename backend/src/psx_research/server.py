from __future__ import annotations

import json
import re
import uuid
from datetime import datetime, timezone
from pathlib import Path

import uvicorn
from fastapi import BackgroundTasks, Depends, FastAPI, HTTPException, Query, Response
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from psx_research.auth import get_current_user, require_admin_token
from psx_research.config import BASE_DIR, REPORTS_DIR, get_settings
from psx_research.database import SessionLocal, get_db
from psx_research.models import AdminAuditLog, AnalysisRun, AppUser, UserTicker
from psx_research.rate_limit import rate_limiter
from psx_research.schemas import (
    AdminTickerAllowanceRequest,
    AdminTickerAllowanceResponse,
    AnalysisListItem,
    AnalysisListResponse,
    MeResponse,
    ResearchRequest,
    ResearchResponse,
    SipReportPayload,
    SipScorecard,
    StatusData,
    StatusResponse,
    ReportPayload,
    TickerResult,
    TickerSearchResponse,
)
from psx_research.sip_summary import extract_sip_summary


settings = get_settings()
app = FastAPI(title="PsxResearch Crew API")

# ---------------------------------------------------------------------------
# Ticker data — loaded once at import time from psx_equities.json
# ---------------------------------------------------------------------------
_EQUITIES_FILE = BASE_DIR / "psx_equities.json"

def _load_equities() -> list[dict]:
    if not _EQUITIES_FILE.exists():
        return []
    data = json.loads(_EQUITIES_FILE.read_text(encoding="utf-8"))
    return data.get("equities", [])

_EQUITIES: list[dict] = _load_equities()

app.add_middleware(
    CORSMiddleware,
    allow_origins=list(settings.cors_origins),
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


def normalize_ticker(raw_value: str) -> str:
    ticker = raw_value.strip().upper()
    if not re.fullmatch(r"[A-Z0-9.-]{1,16}", ticker):
        raise HTTPException(status_code=422, detail="Ticker must be 1-16 chars using A-Z, 0-9, . or -.")
    return ticker


def _report_path(ticker: str, suffix: str) -> Path:
    return REPORTS_DIR / f"{ticker}_{suffix}.md"


def _serialize_run(run: AnalysisRun) -> StatusResponse:
    data = None
    if run.analysis_markdown or run.stock_markdown:
        scorecard = None
        if run.sip_scorecard_json:
            try:
                scorecard = SipScorecard.model_validate(run.sip_scorecard_json)
            except Exception:  # noqa: BLE001
                scorecard = None
        sip_payload = None
        if run.stock_markdown:
            sip_payload = SipReportPayload(
                content=run.stock_markdown,
                download_url=f"/analyses/{run.id}/reports/sip",
                verdict=run.verdict,
                weighted_score=run.sip_weighted_score,
                confidence_score=run.sip_confidence_score,
                scorecard=scorecard,
            )
        data = StatusData(
            analysis=ReportPayload(
                content=run.analysis_markdown,
                download_url=f"/analyses/{run.id}/reports/analysis" if run.analysis_markdown else None,
            ),
            sip=sip_payload,
            stock=ReportPayload(
                content=run.stock_markdown,
                download_url=f"/analyses/{run.id}/reports/stock" if run.stock_markdown else None,
            ),
        )

    return StatusResponse(
        task_id=run.task_id,
        analysis_id=run.id,
        ticker_symbol=run.ticker_symbol,
        status=run.status,
        data=data,
        error=run.error_message,
        started_at=run.started_at,
        completed_at=run.completed_at,
        updated_at=run.updated_at,
    )


def _update_run_status(task_id: str, status: str, *, db: Session) -> AnalysisRun:
    run = db.scalar(select(AnalysisRun).where(AnalysisRun.task_id == task_id))
    if run is None:
        raise RuntimeError(f"Task {task_id} no longer exists.")
    run.status = status
    run.error_message = None
    db.commit()
    db.refresh(run)
    return run


def run_crew(task_id: str, company: str) -> None:
    from psx_research.crew import PsxResearch

    db = SessionLocal()
    try:
        def status_callback(status_name: str) -> None:
            _update_run_status(task_id, status_name, db=db)

        status_callback("Analyzing")
        PsxResearch(status_callback=status_callback).crew().kickoff(inputs={"company": company})

        analysis_path = _report_path(company, "analysis")
        stock_path = _report_path(company, "stock")
        analysis_content = analysis_path.read_text(encoding="utf-8") if analysis_path.exists() else None
        stock_content = stock_path.read_text(encoding="utf-8") if stock_path.exists() else None
        sip_summary = extract_sip_summary(stock_content)

        run = db.scalar(select(AnalysisRun).where(AnalysisRun.task_id == task_id))
        if run is None:
            return
        run.status = "Ready"
        run.analysis_markdown = analysis_content
        run.stock_markdown = stock_content
        run.sip_verdict = sip_summary.verdict if sip_summary else None
        run.sip_weighted_score = sip_summary.weighted_score if sip_summary else None
        run.sip_confidence_score = sip_summary.confidence_score if sip_summary else None
        run.sip_scorecard_json = sip_summary.model_dump(mode="json") if sip_summary else None
        run.completed_at = datetime.now(timezone.utc)
        run.error_message = None
        db.commit()
    except Exception as exc:  # noqa: BLE001
        run = db.scalar(select(AnalysisRun).where(AnalysisRun.task_id == task_id))
        if run is not None:
            run.status = "failed"
            run.error_message = str(exc)
            db.commit()
    finally:
        db.close()


def _enforce_kickoff_rate_limit(user: AppUser) -> None:
    rate_limiter.check(
        f"kickoff:{user.id}",
        limit=settings.kickoff_rate_limit,
        window_seconds=settings.kickoff_rate_window_seconds,
    )


def _enforce_status_rate_limit(user: AppUser) -> None:
    rate_limiter.check(
        f"status:{user.id}",
        limit=settings.status_rate_limit,
        window_seconds=settings.status_rate_window_seconds,
    )


@app.post("/kickoff", response_model=ResearchResponse)
async def kickoff_research(
    request: ResearchRequest,
    background_tasks: BackgroundTasks,
    db: Session = Depends(get_db),
    current_user: AppUser = Depends(get_current_user),
):
    _enforce_kickoff_rate_limit(current_user)
    ticker = normalize_ticker(request.company)
    existing_ticker = db.scalar(
        select(UserTicker).where(
            UserTicker.user_id == current_user.id,
            UserTicker.ticker_symbol == ticker,
        )
    )
    if existing_ticker is None:
        used_tickers = db.scalar(
            select(func.count(UserTicker.id)).where(UserTicker.user_id == current_user.id)
        ) or 0
        if used_tickers >= current_user.ticker_allowance:
            raise HTTPException(
                status_code=403,
                detail=f"Ticker limit reached. You can unlock up to {current_user.ticker_allowance} distinct tickers.",
            )
        db.add(UserTicker(user_id=current_user.id, ticker_symbol=ticker))

    task_id = str(uuid.uuid4())
    analysis_run = AnalysisRun(
        user_id=current_user.id,
        task_id=task_id,
        ticker_symbol=ticker,
        status="Queued",
    )
    db.add(analysis_run)
    db.commit()

    background_tasks.add_task(run_crew, task_id, ticker)
    return ResearchResponse(task_id=task_id, status="Queued")


@app.get("/status/{task_id}", response_model=StatusResponse)
async def get_status(
    task_id: str,
    db: Session = Depends(get_db),
    current_user: AppUser = Depends(get_current_user),
):
    _enforce_status_rate_limit(current_user)
    run = db.scalar(
        select(AnalysisRun).where(
            AnalysisRun.task_id == task_id,
            AnalysisRun.user_id == current_user.id,
        )
    )
    if run is None:
        raise HTTPException(status_code=404, detail="Task not found")
    return _serialize_run(run)


@app.get("/me", response_model=MeResponse)
async def get_me(
    db: Session = Depends(get_db),
    current_user: AppUser = Depends(get_current_user),
):
    used_tickers = db.scalar(
        select(func.count(UserTicker.id)).where(UserTicker.user_id == current_user.id)
    ) or 0
    return MeResponse(
        clerk_user_id=current_user.clerk_user_id,
        email=current_user.email,
        name=current_user.name,
        avatar_url=current_user.avatar_url,
        ticker_allowance=current_user.ticker_allowance,
        used_tickers=used_tickers,
        remaining_tickers=max(current_user.ticker_allowance - used_tickers, 0),
    )


@app.get("/analyses", response_model=AnalysisListResponse)
async def list_analyses(
    limit: int = Query(default=20, ge=1, le=100),
    offset: int = Query(default=0, ge=0),
    db: Session = Depends(get_db),
    current_user: AppUser = Depends(get_current_user),
):
    total = db.scalar(
        select(func.count(AnalysisRun.id)).where(AnalysisRun.user_id == current_user.id)
    ) or 0
    runs = (
        db.scalars(
            select(AnalysisRun)
            .where(AnalysisRun.user_id == current_user.id)
            .order_by(AnalysisRun.updated_at.desc())
            .offset(offset)
            .limit(limit)
        )
        .unique()
        .all()
    )
    return AnalysisListResponse(
        items=[AnalysisListItem.model_validate(run) for run in runs],
        total=total,
    )


@app.get("/analyses/{analysis_id}", response_model=StatusResponse)
async def get_analysis(
    analysis_id: str,
    db: Session = Depends(get_db),
    current_user: AppUser = Depends(get_current_user),
):
    run = db.scalar(
        select(AnalysisRun).where(
            AnalysisRun.id == analysis_id,
            AnalysisRun.user_id == current_user.id,
        )
    )
    if run is None:
        raise HTTPException(status_code=404, detail="Analysis not found")
    return _serialize_run(run)


@app.get("/analyses/{analysis_id}/reports/{report_type}")
async def download_report(
    analysis_id: str,
    report_type: str,
    db: Session = Depends(get_db),
    current_user: AppUser = Depends(get_current_user),
):
    run = db.scalar(
        select(AnalysisRun).where(
            AnalysisRun.id == analysis_id,
            AnalysisRun.user_id == current_user.id,
        )
    )
    if run is None:
        raise HTTPException(status_code=404, detail="Analysis not found")

    if report_type == "analysis":
        content = run.analysis_markdown
    elif report_type in {"sip", "stock"}:
        content = run.stock_markdown
    else:
        raise HTTPException(status_code=404, detail="Report not found")

    if not content:
        raise HTTPException(status_code=404, detail="Report not found")

    return Response(
        content=content,
        media_type="text/markdown",
        headers={
            "Content-Disposition": f'attachment; filename="{run.ticker_symbol}_{report_type}.md"'
        },
    )


@app.patch(
    "/admin/users/{clerk_user_id}/ticker-allowance",
    response_model=AdminTickerAllowanceResponse,
)
async def update_ticker_allowance(
    clerk_user_id: str,
    request: AdminTickerAllowanceRequest,
    _: str = Depends(require_admin_token),
    db: Session = Depends(get_db),
):
    user = db.scalar(select(AppUser).where(AppUser.clerk_user_id == clerk_user_id))
    if user is None:
        raise HTTPException(status_code=404, detail="User not found")

    user.ticker_allowance = request.ticker_allowance
    db.add(
        AdminAuditLog(
            actor="admin_api_token",
            action="update_ticker_allowance",
            target_user_id=user.id,
            payload_json={"ticker_allowance": request.ticker_allowance},
        )
    )
    db.commit()
    db.refresh(user)
    return AdminTickerAllowanceResponse(
        clerk_user_id=user.clerk_user_id,
        ticker_allowance=user.ticker_allowance,
    )


@app.get("/tickers/search", response_model=TickerSearchResponse)
async def search_tickers(q: str = Query(default="", max_length=50)):
    query = q.strip().upper()
    if len(query) < 1:
        return TickerSearchResponse(results=[])

    matches: list[TickerResult] = []
    for item in _EQUITIES:
        symbol: str = item.get("symbol", "")
        name: str = item.get("name", "")
        if query in symbol.upper() or query in name.upper():
            matches.append(
                TickerResult(
                    symbol=symbol,
                    name=name,
                    sector_name=item.get("sectorName", ""),
                    is_gem=item.get("isGEM", False),
                )
            )
        if len(matches) == 10:
            break

    return TickerSearchResponse(results=matches)


@app.get("/health")
async def health_check():
    return {"status": "ok"}


def start():
    uvicorn.run(
        "psx_research.server:app",
        host=settings.app_host,
        port=settings.app_port,
        reload=settings.app_reload,
        reload_dirs=[str(REPORTS_DIR.parent), str(Path(__file__).resolve().parent)],
    )


if __name__ == "__main__":
    start()
