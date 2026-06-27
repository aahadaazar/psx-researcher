import { AlertTriangle, CheckCircle2, Clock3, Loader2, Sparkles } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { TaskStatus } from "@/lib/api/types";

const statusMeta: Record<
  Exclude<TaskStatus, "failed">,
  { icon: typeof Clock3; title: string; description: string }
> = {
  Queued: {
    icon: Clock3,
    title: "Queued",
    description: "The crew is being scheduled and market context is being prepared.",
  },
  Analyzing: {
    icon: Loader2,
    title: "Analyzing",
    description: "Agents are parsing filings, sentiment, and company fundamentals.",
  },
  "Generating Report": {
    icon: Sparkles,
    title: "Generating report",
    description: "The final markdown brief and SIP scorecard are being assembled and written.",
  },
  Ready: {
    icon: CheckCircle2,
    title: "Ready",
    description: "The evaluation is ready to review in the reading workspace.",
  },
};

interface RunStatusBannerProps {
  status?: TaskStatus;
  taskId?: string | null;
  ticker?: string;
  isFetching?: boolean;
  onOpenReport?: () => void;
}

export function RunStatusBanner({
  status,
  taskId,
  ticker,
  isFetching,
  onOpenReport,
}: RunStatusBannerProps) {
  if (!status) return null;

  const failed = status === "failed";
  const meta = failed
    ? {
        icon: AlertTriangle,
        title: "Run failed",
        description: "The research run halted. Clear the selection or retry with a ticker.",
      }
    : statusMeta[status];
  const Icon = meta.icon;

  return (
    <div
      className={cn(
        "rounded-[26px] border px-5 py-5 shadow-[0_18px_60px_rgba(0,0,0,0.25)]",
        failed
          ? "border-rose-500/30 bg-rose-950/35"
          : "border-emerald-400/20 bg-emerald-500/[0.06]"
      )}
    >
      <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-3">
            <Badge variant={failed ? "danger" : "default"}>{meta.title}</Badge>
            {ticker ? (
              <span className="text-xs uppercase tracking-[0.18em] text-slate-400">
                {ticker}
              </span>
            ) : null}
            {taskId ? (
              <code className="rounded-full border border-slate-800 bg-slate-950/70 px-3 py-1 text-xs text-slate-300">
                {taskId}
              </code>
            ) : null}
          </div>
          <div className="flex items-start gap-3">
            <div
              className={cn(
                "rounded-2xl border p-3",
                failed
                  ? "border-rose-500/30 bg-rose-500/10 text-rose-200"
                  : "border-emerald-400/20 bg-emerald-500/10 text-emerald-200"
              )}
            >
              <Icon className={cn("h-5 w-5", status === "Analyzing" && "animate-spin")} />
            </div>
            <div>
              <p className="text-lg font-semibold text-emerald-50">{meta.title}</p>
              <p className="mt-1 max-w-2xl text-sm leading-relaxed text-slate-300">
                {meta.description}
              </p>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3 self-start">
          {isFetching ? <Loader2 className="h-4 w-4 animate-spin text-emerald-300" /> : null}
          {!failed && status === "Ready" && onOpenReport ? (
            <Button type="button" variant="outline" size="sm" onClick={onOpenReport}>
              Open Report
            </Button>
          ) : null}
        </div>
      </div>
    </div>
  );
}
