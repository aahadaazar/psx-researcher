import {
  type AnalysisListResponse,
  type ApiErrorShape,
  type KickoffPayload,
  type KickoffResponse,
  type MeResponse,
  type StatusResponse,
  type TickerSearchResponse,
} from "./types";

const DEFAULT_BASE_URL = "http://localhost:8000";

const normalizedBaseUrl =
  process.env.NEXT_PUBLIC_API_BASE_URL?.replace(/\/$/, "") ?? DEFAULT_BASE_URL;

export const API_BASE_URL = normalizedBaseUrl;

type AccessTokenGetter = () => Promise<string | null>;

let accessTokenGetter: AccessTokenGetter | null = null;

export function configureAccessTokenGetter(getter: AccessTokenGetter | null) {
  accessTokenGetter = getter;
}

export class ApiError extends Error {
  status: number;
  body?: unknown;

  constructor(message: string, status: number, body?: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.body = body;
  }
}

async function request<T>(
  path: string,
  init?: RequestInit,
  authRequired = true
): Promise<T> {
  const token = authRequired ? await accessTokenGetter?.() : null;
  if (authRequired && !token) {
    throw new ApiError("You must sign in before using the API.", 401);
  }

  const response = await fetch(`${API_BASE_URL}${path}`, {
    cache: "no-store",
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(init?.headers ?? {}),
    },
  });

  const contentType = response.headers.get("content-type");
  const isJson = contentType?.includes("application/json");
  const payload = isJson ? await response.json() : await response.text();

  if (!response.ok) {
    const errorBody: ApiErrorShape | string | undefined =
      typeof payload === "string" ? payload : payload ?? undefined;
    const message =
      typeof errorBody === "string"
        ? errorBody
        : errorBody?.detail || errorBody?.error || errorBody?.message || "API request failed";
    throw new ApiError(message, response.status, errorBody);
  }

  return payload as T;
}

export async function kickoffResearch(company: string): Promise<KickoffResponse> {
  const ticker = company.trim();
  if (!ticker) {
    throw new Error("Company ticker is required.");
  }

  const body: KickoffPayload = { company: ticker };

  return request<KickoffResponse>("/kickoff", {
    method: "POST",
    body: JSON.stringify(body),
  });
}

export async function getTaskStatus(taskId: string): Promise<StatusResponse> {
  if (!taskId) {
    throw new Error("taskId is required to check status.");
  }

  return request<StatusResponse>(`/status/${encodeURIComponent(taskId)}`);
}

export async function getMe(): Promise<MeResponse> {
  return request<MeResponse>("/me");
}

export async function getAnalyses(): Promise<AnalysisListResponse> {
  return request<AnalysisListResponse>("/analyses");
}

export async function getAnalysis(analysisId: string): Promise<StatusResponse> {
  if (!analysisId) {
    throw new Error("analysisId is required.");
  }
  return request<StatusResponse>(`/analyses/${encodeURIComponent(analysisId)}`);
}

export async function searchTickers(q: string): Promise<TickerSearchResponse> {
  const trimmed = q.trim();
  if (!trimmed) return { results: [] };
  return request<TickerSearchResponse>(
    `/tickers/search?q=${encodeURIComponent(trimmed)}`,
    undefined,
    false,
  );
}

export function resolveReportUrl(reportPath: string): string {
  if (reportPath.startsWith("http")) {
    return reportPath;
  }

  const normalizedPath = reportPath.startsWith("/")
    ? reportPath.slice(1)
    : reportPath;

  return `${API_BASE_URL}/${normalizedPath}`;
}
