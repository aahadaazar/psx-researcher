"use client";

import React, { useEffect, useMemo, useState } from "react";
import { SignInButton, UserButton, useAuth, useUser } from "@clerk/nextjs";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { AlertCircle, ArrowRight, BarChart3, Loader2, Lock, Sparkles } from "lucide-react";
import {
  getAnalyses,
  getAnalysis,
  getMe,
  getTaskStatus,
  kickoffResearch,
} from "@/lib/api/client";
import type { StatusResponse, TaskStatus } from "@/lib/api/types";
import { Button, buttonVariants } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ReportViewer } from "@/components/report-viewer";
import { AnalysisHistory } from "@/components/analysis-history";
import { WorkbenchNav, type WorkbenchView } from "@/components/workbench-nav";
import { RunStatusBanner } from "@/components/run-status-banner";
import { Skeleton } from "@/components/ui/skeleton";
import { TickerCombobox } from "@/components/ui/ticker-combobox";
import { cn } from "@/lib/utils";

function getProgressBadge(status: TaskStatus | undefined, isLoading: boolean) {
  if (isLoading) return { label: "Loading", variant: "slate" as const };
  if (status === "Queued" || status === "Analyzing" || status === "Generating Report") {
    return { label: "Active Run", variant: "default" as const };
  }
  if (status === "Ready") return { label: "Ready", variant: "default" as const };
  if (status === "failed") return { label: "Needs Attention", variant: "danger" as const };
  return { label: "Idle", variant: "slate" as const };
}

function formatSipScore(score?: number | null) {
  if (score == null) return null;
  return Number.isInteger(score) ? String(score) : score.toFixed(1);
}

function SignedOutState() {
  return (
    <main className="relative min-h-screen overflow-hidden bg-[radial-gradient(circle_at_top_left,rgba(16,185,129,0.12),transparent_24%),linear-gradient(135deg,#05121e_0%,#071624_46%,#0a201d_100%)]">
      <div className="absolute inset-0 bg-[linear-gradient(rgba(148,163,184,0.06)_1px,transparent_1px),linear-gradient(90deg,rgba(148,163,184,0.05)_1px,transparent_1px)] bg-[size:34px_34px] opacity-20" />
      <section className="relative mx-auto flex min-h-screen max-w-2xl flex-col items-center justify-center gap-8 px-6 py-16">
        <div className="w-full space-y-6 rounded-2xl border border-emerald-500/20 bg-slate-950/75 p-8 shadow-[0_40px_120px_rgba(0,0,0,0.35)]">
          <div className="space-y-3">
            <Badge variant="slate" className="w-fit">PSX Research</Badge>
            <h1 className="text-3xl font-semibold text-emerald-50">
              Sign in to get started
            </h1>
            <p className="text-sm leading-7 text-slate-400">
              Google SSO required. Your quota, run history, and reports are scoped to your account.
            </p>
          </div>
          <div className="grid gap-2 sm:grid-cols-3">
            {[
              "User-scoped analyses in Postgres",
              "Distinct ticker allowance enforced",
              "Past research available on sign-in",
            ].map((item) => (
              <div key={item} className="rounded-lg border border-slate-800 bg-slate-900/60 p-3 text-xs text-slate-400">
                {item}
              </div>
            ))}
          </div>
          <SignInButton mode="modal">
            <button type="button" className={buttonVariants({ variant: "default" })}>
              Continue with Google
            </button>
          </SignInButton>
        </div>
      </section>
    </main>
  );
}

function SessionLoadingState() {
  return (
    <main className="flex h-screen items-center justify-center bg-[linear-gradient(135deg,#05121e_0%,#071624_46%,#0a201d_100%)]">
      <div className="flex items-center gap-2 text-sm text-slate-400">
        <Loader2 className="h-4 w-4 animate-spin text-emerald-400" />
        Loading workspace...
      </div>
    </main>
  );
}

function SignedInState() {
  const queryClient = useQueryClient();
  const { isLoaded, isSignedIn } = useAuth();
  const { user } = useUser();
  const [ticker, setTicker] = useState("");
  const [historyQuery, setHistoryQuery] = useState("");
  const [taskId, setTaskId] = useState<string | null>(null);
  const [selectedAnalysisId, setSelectedAnalysisId] = useState<string | null>(null);
  const [activeView, setActiveView] = useState<WorkbenchView>("research");

  const meQuery = useQuery({
    queryKey: ["me"],
    queryFn: getMe,
    enabled: isLoaded && isSignedIn,
  });

  const analysesQuery = useQuery({
    queryKey: ["analyses"],
    queryFn: getAnalyses,
    enabled: isLoaded && isSignedIn,
  });

  const kickoffMutation = useMutation({
    mutationFn: kickoffResearch,
    onSuccess: (data, variables) => {
      setTaskId(data.task_id);
      setSelectedAnalysisId(null);
      setTicker(variables.toUpperCase());
      setActiveView("research");
      void queryClient.invalidateQueries({ queryKey: ["analyses"] });
    },
  });

  const statusQuery = useQuery({
    queryKey: ["task-status", taskId],
    queryFn: () => getTaskStatus(taskId as string),
    enabled: Boolean(taskId && isLoaded && isSignedIn),
    refetchInterval: (query) => {
      const status = query.state.data?.status;
      return status === "Ready" || status === "failed" ? false : 5000;
    },
  });

  const selectedAnalysisQuery = useQuery({
    queryKey: ["analysis", selectedAnalysisId],
    queryFn: () => getAnalysis(selectedAnalysisId as string),
    enabled: Boolean(selectedAnalysisId && !taskId && isLoaded && isSignedIn),
  });

  const prevStatusRef = React.useRef<TaskStatus | undefined>(undefined);
  useEffect(() => {
    const status = statusQuery.data?.status;
    const prev = prevStatusRef.current;
    prevStatusRef.current = status;

    if (status === prev) return;

    if (status === "Ready") {
      setTimeout(() => setActiveView("report"), 0);
      void queryClient.invalidateQueries({ queryKey: ["analyses"] });
      void queryClient.invalidateQueries({ queryKey: ["me"] });
    } else if (status === "failed") {
      void queryClient.invalidateQueries({ queryKey: ["analyses"] });
      void queryClient.invalidateQueries({ queryKey: ["me"] });
    }
  }, [queryClient, statusQuery.data?.status]);

  const activeResult: StatusResponse | undefined = taskId
    ? statusQuery.data
    : selectedAnalysisQuery.data;
  const latestStatus = activeResult?.status;
  const isPending =
    latestStatus === "Queued" ||
    latestStatus === "Analyzing" ||
    latestStatus === "Generating Report";
  const actionsDisabled = isPending || kickoffMutation.isPending || meQuery.isLoading;
  const progressBadge = getProgressBadge(
    latestStatus,
    kickoffMutation.isPending || statusQuery.isLoading || meQuery.isLoading
  );

  const statusError =
    kickoffMutation.error ||
    statusQuery.error ||
    selectedAnalysisQuery.error ||
    meQuery.error ||
    analysesQuery.error ||
    (activeResult?.error ? new Error(activeResult.error) : null);

  const quotaSummary = useMemo(() => {
    if (!meQuery.data) return null;
    return {
      allowance: meQuery.data.ticker_allowance,
      used: meQuery.data.used_tickers,
      remaining: meQuery.data.remaining_tickers,
    };
  }, [meQuery.data]);

  const filteredAnalyses = useMemo(() => {
    const items = analysesQuery.data?.items ?? [];
    const query = historyQuery.trim().toUpperCase();
    if (!query) return items;
    return items.filter((item) => item.ticker_symbol.includes(query));
  }, [analysesQuery.data?.items, historyQuery]);

  const handleKickoff = (value?: string) => {
    if (actionsDisabled) return;
    const target = (value ?? ticker).trim();
    if (!target) return;
    kickoffMutation.mutate(target.toUpperCase());
  };

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    handleKickoff();
  };

  const resetAndRetry = () => {
    setTaskId(null);
    setSelectedAnalysisId(null);
    setActiveView("research");
  };

  const renderResearchView = () => (
    <div className="flex h-full flex-col gap-4 p-6">
      {/* Input form */}
      <form
        onSubmit={handleSubmit}
        className="flex flex-col gap-3 sm:flex-row sm:items-end"
      >
        <div className="flex-1 space-y-1.5">
          <label className="text-[11px] uppercase tracking-widest text-slate-500">
            Ticker / Company
          </label>
          <TickerCombobox
            value={ticker}
            onChange={setTicker}
            disabled={actionsDisabled}
          />
        </div>
        <div className="flex gap-2">
          <Button
            type="submit"
            className="h-14 gap-2 rounded-2xl px-5"
            disabled={actionsDisabled}
          >
            {kickoffMutation.isPending ? (
              <><Loader2 className="h-4 w-4 animate-spin" />Dispatching</>
            ) : (
              <>Start Research<ArrowRight className="h-4 w-4" /></>
            )}
          </Button>
          {(taskId || selectedAnalysisId) && (
            <Button
              type="button"
              variant="outline"
              className="h-14 rounded-2xl px-4 text-xs"
              onClick={resetAndRetry}
              disabled={actionsDisabled}
            >
              Clear
            </Button>
          )}
        </div>
      </form>

      {/* Quota stats */}
      {meQuery.isLoading ? (
        <div className="grid grid-cols-3 gap-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="rounded-xl border border-slate-800/70 bg-slate-900/50 p-3">
              <Skeleton className="h-2.5 w-16 rounded-full" />
              <Skeleton className="mt-3 h-6 w-8 rounded-md" />
            </div>
          ))}
        </div>
      ) : quotaSummary ? (
        <div className="grid grid-cols-3 gap-3">
          {[
            { label: "Allowance", value: quotaSummary.allowance, icon: Lock },
            { label: "Used", value: quotaSummary.used, icon: BarChart3 },
            { label: "Remaining", value: quotaSummary.remaining, icon: Sparkles },
          ].map(({ label, value, icon: Icon }) => (
            <div
              key={label}
              className="rounded-xl border border-slate-800/70 bg-slate-900/50 p-3"
            >
              <div className="flex items-center gap-1.5 text-[10px] uppercase tracking-widest text-slate-500">
                <Icon className="h-3 w-3 text-emerald-400" />
                {label}
              </div>
              <p className="mt-2 text-2xl font-semibold text-emerald-50">{value}</p>
            </div>
          ))}
        </div>
      ) : null}

      {/* Status banner */}
      <RunStatusBanner
        status={latestStatus}
        taskId={taskId}
        ticker={activeResult?.ticker_symbol ?? (ticker || undefined)}
        isFetching={statusQuery.isFetching}
        onOpenReport={() => setActiveView("report")}
      />

      {/* Error */}
      {statusError && (
        <div className="flex items-start gap-2 rounded-xl border border-rose-600/40 bg-rose-950/40 px-4 py-3 text-sm text-rose-200">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>
            {statusError instanceof Error ? statusError.message : "Request failed. Try again."}
          </span>
        </div>
      )}

      {/* Recent analyses */}
      <div className="min-h-0 flex-1 overflow-hidden">
        <div className="mb-2 text-[11px] uppercase tracking-widest text-slate-500">Recent</div>
        {analysesQuery.isLoading ? (
          <div className="grid gap-2">
            {Array.from({ length: 3 }).map((_, i) => (
              <div key={i} className="rounded-xl border border-slate-800/60 bg-slate-900/50 px-4 py-3">
                <Skeleton className="h-3.5 w-16 rounded-full" />
                <Skeleton className="mt-2 h-2.5 w-24 rounded-full" />
              </div>
            ))}
          </div>
        ) : filteredAnalyses.length ? (
          <div className="grid gap-2 overflow-y-auto">
            {filteredAnalyses.slice(0, 5).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setTaskId(null);
                  setSelectedAnalysisId(item.id);
                  setTicker(item.ticker_symbol);
                  setActiveView("report");
                }}
                className={cn(
                  "flex items-center justify-between rounded-xl border border-slate-800/60 bg-slate-900/50 px-4 py-3 text-left transition",
                  "hover:border-emerald-400/30 hover:bg-emerald-500/[0.04]"
                )}
              >
                <div>
                  <p className="text-sm font-semibold text-emerald-50">{item.ticker_symbol}</p>
                  <p className="text-xs text-slate-500">
                    {item.verdict
                      ? `${item.status} · ${item.verdict}${
                          formatSipScore(item.weighted_score)
                            ? ` ${formatSipScore(item.weighted_score)}`
                            : ""
                        }`
                      : item.status}
                  </p>
                </div>
                <ArrowRight className="h-3.5 w-3.5 text-slate-600" />
              </button>
            ))}
            {filteredAnalyses.length > 5 && (
              <button
                type="button"
                onClick={() => setActiveView("history")}
                className="rounded-xl border border-dashed border-slate-800 py-2.5 text-center text-xs text-slate-500 transition hover:border-emerald-500/30 hover:text-emerald-400"
              >
                View all {filteredAnalyses.length} analyses
              </button>
            )}
          </div>
        ) : (
          <div className="rounded-xl border border-dashed border-slate-800 px-4 py-6 text-center text-xs text-slate-500">
            No analyses yet — start your first run above.
          </div>
        )}
      </div>
    </div>
  );

  const renderHistoryView = () => (
    <div className="h-full overflow-y-auto p-6">
      <AnalysisHistory
        items={filteredAnalyses}
        activeAnalysisId={selectedAnalysisId}
        disabled={actionsDisabled}
        loading={analysesQuery.isLoading}
        query={historyQuery}
        onQueryChange={setHistoryQuery}
        onSelect={(analysisId, symbol) => {
          setTaskId(null);
          setSelectedAnalysisId(analysisId);
          setTicker(symbol);
          setActiveView("report");
        }}
        onGoToResearch={() => setActiveView("research")}
      />
    </div>
  );

  const renderReportView = () => (
    <div className="flex h-full gap-4 p-6">
      <div className="min-w-0 flex-1 overflow-y-auto">
        {activeResult?.data ? (
          <ReportViewer
            analysis={activeResult.data.analysis}
            sip={activeResult.data.sip ?? activeResult.data.stock}
            stock={activeResult.data.stock}
            disabledActions={actionsDisabled}
          />
        ) : (
          <div className="flex h-full flex-col items-center justify-center gap-3 rounded-2xl border border-dashed border-slate-800 text-center">
            <Sparkles className="h-6 w-6 text-slate-600" />
            <p className="text-sm font-medium text-slate-300">No report selected</p>
            <p className="max-w-xs text-xs text-slate-500">
              Select a past analysis from History or start a new run in Research.
            </p>
            <Button type="button" variant="outline" size="sm" onClick={() => setActiveView("research")}>
              Go to Research
            </Button>
          </div>
        )}
      </div>

      {/* Slim metadata sidebar */}
      <div className="flex w-52 shrink-0 flex-col gap-3">
        {activeResult ? (
          <>
            <div className="rounded-xl border border-slate-800/70 bg-slate-900/50 p-3">
              <p className="text-[10px] uppercase tracking-widest text-slate-500">Ticker</p>
              <p className="mt-1.5 text-lg font-semibold text-emerald-50">
                {activeResult.ticker_symbol}
              </p>
            </div>
            <div className="rounded-xl border border-slate-800/70 bg-slate-900/50 p-3">
              <p className="text-[10px] uppercase tracking-widest text-slate-500">Status</p>
              <p className="mt-1.5 text-sm font-medium text-emerald-50">
                {activeResult.status}
              </p>
            </div>
          </>
        ) : null}
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="w-full"
          onClick={() => setActiveView("history")}
        >
          Open History
        </Button>
      </div>
    </div>
  );

  return (
    <main className="flex h-screen flex-col overflow-hidden bg-[radial-gradient(circle_at_top_left,rgba(16,185,129,0.1),transparent_30%),linear-gradient(135deg,#05121e_0%,#071624_46%,#0a201d_100%)]">
      <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(rgba(148,163,184,0.04)_1px,transparent_1px),linear-gradient(90deg,rgba(148,163,184,0.04)_1px,transparent_1px)] bg-[size:32px_32px]" />

      {/* Topbar */}
      <header className="relative z-10 flex h-12 shrink-0 items-center justify-between border-b border-slate-800/60 bg-slate-950/70 px-5 backdrop-blur">
        <div className="flex items-center gap-3">
          <span className="text-sm font-semibold tracking-tight text-emerald-50">
            PSX Research
          </span>
          <div className="h-4 w-px bg-slate-800" />
          <span className="max-w-[180px] truncate text-xs text-slate-500">
            {user?.primaryEmailAddress?.emailAddress ?? meQuery.data?.email ?? ""}
          </span>
          <Badge variant={progressBadge.variant} className="text-[10px]">
            {progressBadge.label}
          </Badge>
        </div>

        <WorkbenchNav activeView={activeView} onChange={setActiveView} />

        <UserButton />
      </header>

      {/* Content area */}
      <div className="relative flex min-h-0 flex-1">
        {/* Research panel — always mounted, hidden when not active */}
        <div className={cn("absolute inset-0", activeView !== "research" && "hidden")}>
          {renderResearchView()}
        </div>
        <div className={cn("absolute inset-0", activeView !== "history" && "hidden")}>
          {renderHistoryView()}
        </div>
        <div className={cn("absolute inset-0", activeView !== "report" && "hidden")}>
          {renderReportView()}
        </div>
      </div>
    </main>
  );
}

export default function Home() {
  const { isLoaded, isSignedIn } = useAuth();

  if (!isLoaded) {
    return <SessionLoadingState />;
  }

  return isSignedIn ? <SignedInState /> : <SignedOutState />;
}
