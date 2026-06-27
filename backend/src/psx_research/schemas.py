from __future__ import annotations

from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field


class ResearchRequest(BaseModel):
    company: str = Field(min_length=1, max_length=16)


class ResearchResponse(BaseModel):
    task_id: str
    status: str


class ReportPayload(BaseModel):
    content: str | None = None
    download_url: str | None = None


class SipScorecardCategory(BaseModel):
    name: str
    weight: float
    score: float
    weighted_score: float
    rationale: str


class SipKeyMetric(BaseModel):
    metric: str
    value: str | int | float | None = None
    benchmark: str | int | float | None = None
    signal: str
    explanation: str


SipVerdict = Literal["SIP", "Watchlist", "Avoid"]


class SipScorecard(BaseModel):
    verdict: SipVerdict
    weighted_score: float
    confidence_score: float
    categories: list[SipScorecardCategory]
    key_metrics: list[SipKeyMetric]
    risks: list[str]
    unavailable_metrics: list[str]


class SipReportPayload(ReportPayload):
    verdict: SipVerdict | None = None
    weighted_score: float | None = None
    confidence_score: float | None = None
    scorecard: SipScorecard | None = None


class StatusData(BaseModel):
    analysis: ReportPayload | None = None
    sip: SipReportPayload | None = None
    stock: ReportPayload | None = Field(default=None, deprecated=True)


class StatusResponse(BaseModel):
    task_id: str
    analysis_id: str
    ticker_symbol: str
    status: str
    data: StatusData | None = None
    error: str | None = None
    started_at: datetime
    completed_at: datetime | None = None
    updated_at: datetime


class MeResponse(BaseModel):
    clerk_user_id: str
    email: str | None
    name: str | None
    avatar_url: str | None
    ticker_allowance: int
    used_tickers: int
    remaining_tickers: int


class AnalysisListItem(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    task_id: str
    ticker_symbol: str
    status: str
    verdict: SipVerdict | None = None
    weighted_score: float | None = None
    confidence_score: float | None = None
    started_at: datetime
    completed_at: datetime | None
    updated_at: datetime


class AnalysisListResponse(BaseModel):
    items: list[AnalysisListItem]
    total: int


class AdminTickerAllowanceRequest(BaseModel):
    ticker_allowance: int = Field(ge=0, le=100000)


class AdminTickerAllowanceResponse(BaseModel):
    clerk_user_id: str
    ticker_allowance: int


class TickerResult(BaseModel):
    symbol: str
    name: str
    sector_name: str
    is_gem: bool


class TickerSearchResponse(BaseModel):
    results: list[TickerResult]
