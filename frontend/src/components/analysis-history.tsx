import { Clock3, FileSearch } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import type { AnalysisListItem } from "@/lib/api/types";

interface AnalysisHistoryProps {
  items: AnalysisListItem[];
  activeAnalysisId?: string | null;
  disabled?: boolean;
  loading?: boolean;
  query?: string;
  onQueryChange?: (query: string) => void;
  onSelect: (analysisId: string, ticker: string) => void;
  onGoToResearch?: () => void;
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
}

function formatSipScore(score?: number | null) {
  if (score == null) return null;
  return Number.isInteger(score) ? String(score) : score.toFixed(1);
}

export function AnalysisHistory({
  items,
  activeAnalysisId,
  disabled,
  loading,
  query,
  onQueryChange,
  onSelect,
  onGoToResearch,
}: AnalysisHistoryProps) {
  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
        <div className="flex items-center gap-2 text-xs uppercase tracking-[0.14em] text-slate-400">
          <Clock3 className="h-4 w-4 text-emerald-300" />
          Past Analyses
        </div>
        <div className="w-full max-w-sm">
          <Input
            value={query ?? ""}
            onChange={(event) => onQueryChange?.(event.target.value)}
            placeholder="Filter by ticker"
            disabled={disabled}
          />
        </div>
      </div>

      {loading ? (
        <div className="grid gap-3">
          {Array.from({ length: 5 }).map((_, index) => (
            <div
              key={index}
              className="rounded-[22px] border border-slate-800/70 bg-slate-950/55 px-4 py-4"
            >
              <div className="flex items-center justify-between gap-4">
                <div className="space-y-2">
                  <Skeleton className="h-4 w-24 rounded-full" />
                  <Skeleton className="h-3 w-32 rounded-full" />
                </div>
                <Skeleton className="h-8 w-24 rounded-full" />
              </div>
            </div>
          ))}
        </div>
      ) : items.length ? (
        <div className="grid gap-3">
          {items.map((item) => {
            const isActive = item.id === activeAnalysisId;
            const sipScore = formatSipScore(item.weighted_score);
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelect(item.id, item.ticker_symbol)}
                disabled={disabled}
                className={cn(
                  "rounded-[22px] border px-5 py-4 text-left transition",
                  "border-slate-800/80 bg-slate-950/65 hover:border-emerald-400/30 hover:bg-emerald-500/[0.04]",
                  isActive &&
                    "border-emerald-400/60 bg-emerald-500/[0.09] shadow-[0_16px_40px_rgba(16,185,129,0.1)]"
                )}
              >
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-base font-semibold tracking-wide text-emerald-50">
                        {item.ticker_symbol}
                      </p>
                      {item.verdict ? (
                        <Badge variant="slate" className="text-[10px]">
                          {item.verdict}
                          {sipScore ? ` ${sipScore}` : ""}
                        </Badge>
                      ) : null}
                    </div>
                    <p className="mt-1 text-xs text-slate-400">
                      {formatDate(item.updated_at)}
                    </p>
                  </div>
                  <Badge
                    variant={isActive ? "default" : "slate"}
                    className="gap-2"
                  >
                    <FileSearch className="h-4 w-4" />
                    {item.status}
                  </Badge>
                </div>
              </button>
            );
          })}
        </div>
      ) : (
        <div className="rounded-[24px] border border-dashed border-slate-700 bg-slate-950/50 px-6 py-8 text-sm text-slate-400">
          <p className="text-base font-medium text-slate-200">No analyses yet</p>
          <p className="mt-2 max-w-md leading-relaxed">
            Your completed and in-progress ticker analyses will appear here once you run your first research job.
          </p>
          {onGoToResearch ? (
            <Button
              type="button"
              variant="outline"
              className="mt-5"
              onClick={onGoToResearch}
            >
              Start a Research Run
            </Button>
          ) : null}
        </div>
      )}
    </div>
  );
}
