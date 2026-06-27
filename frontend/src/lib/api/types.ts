export type TaskStatus =
  | "Queued"
  | "Analyzing"
  | "Generating Report"
  | "Ready"
  | "failed";

export type ApiStatus = TaskStatus | "unknown";

export interface KickoffPayload {
  company: string;
}

export interface KickoffResponse {
  task_id: string;
  status: TaskStatus;
}

export interface ReportPayload {
  content?: string;
  download_url?: string;
}

export type SipVerdict = "SIP" | "Watchlist" | "Avoid";

export interface SipScorecardCategory {
  name: string;
  weight: number;
  score: number;
  weighted_score: number;
  rationale: string;
}

export interface SipScorecardMetric {
  metric: string;
  value: string | number | null;
  benchmark: string | number | null;
  signal: string;
  explanation: string;
}

export interface SipScorecard {
  verdict?: SipVerdict | null;
  weighted_score?: number | null;
  confidence_score?: number | null;
  categories?: SipScorecardCategory[];
  key_metrics?: SipScorecardMetric[];
  risks?: string[];
  unavailable_metrics?: string[];
}

export interface SipReportPayload extends ReportPayload {
  verdict?: SipVerdict | null;
  weighted_score?: number | null;
  confidence_score?: number | null;
  scorecard?: SipScorecard | null;
}

export interface StatusData {
  analysis?: ReportPayload;
  sip?: SipReportPayload;
  /** @deprecated Use sip instead. */
  stock?: ReportPayload;
}

export interface StatusResponse {
  task_id: string;
  analysis_id: string;
  ticker_symbol: string;
  status: TaskStatus;
  data?: StatusData;
  error?: string;
  started_at: string;
  completed_at?: string | null;
  updated_at: string;
}

export interface ApiErrorShape {
  detail?: string;
  error?: string;
  message?: string;
}

export interface MeResponse {
  clerk_user_id: string;
  email?: string | null;
  name?: string | null;
  avatar_url?: string | null;
  ticker_allowance: number;
  used_tickers: number;
  remaining_tickers: number;
}

export interface AnalysisListItem {
  id: string;
  task_id: string;
  ticker_symbol: string;
  status: TaskStatus;
  verdict?: SipVerdict | null;
  weighted_score?: number | null;
  confidence_score?: number | null;
  started_at: string;
  completed_at?: string | null;
  updated_at: string;
}

export interface AnalysisListResponse {
  items: AnalysisListItem[];
  total: number;
}

export interface TickerResult {
  symbol: string;
  name: string;
  sector_name: string;
  is_gem: boolean;
}

export interface TickerSearchResponse {
  results: TickerResult[];
}
