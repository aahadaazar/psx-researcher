import type React from "react";
import { AlertTriangle, CheckCircle2, Clock3, Loader2, Sparkles } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import type { BadgeProps } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import type { TaskStatus } from "@/lib/api/types";

type Step = {
  id: string;
  title: string;
  description: string;
  icon: React.ComponentType<React.SVGProps<SVGSVGElement>>;
};

const steps: Step[] = [
  {
    id: "queued",
    title: "Queued",
    description: "Scheduling research crew and fetching market data.",
    icon: Clock3,
  },
  {
    id: "analyzing",
    title: "Analyzing",
    description: "Agents parsing filings, sentiment, and fundamentals.",
    icon: Loader2,
  },
  {
    id: "generating",
    title: "Generating Report",
    description: "Stitching markdown brief with the SIP scorecard.",
    icon: Sparkles,
  },
  {
    id: "ready",
    title: "Ready",
    description: "Evaluation compiled. Download or review below.",
    icon: CheckCircle2,
  },
];

function stepIndexForStatus(status: TaskStatus | undefined) {
  if (!status) return -1;

  switch (status) {
    case "Queued":
      return 0;
    case "Analyzing":
      return 1;
    case "Generating Report":
      return 2;
    case "Ready":
      return 3;
    case "failed":
      return 1;
    default:
      return -1;
  }
}

export function StatusTimeline({ status }: { status?: TaskStatus }) {
  const activeIndex = stepIndexForStatus(status);
  const failed = status === "failed";

  return (
    <div className="grid gap-4 sm:grid-cols-4">
      {steps.map((step, idx) => {
        const Icon = step.icon;
        const isDone = (idx < activeIndex && !failed) || (status === "Ready" && idx === activeIndex);
        const isCurrent = idx === activeIndex && !failed && status !== "Ready";
        const isActive = idx <= activeIndex && !failed;

        const iconStyles = cn(
          failed && idx >= activeIndex ? "text-rose-300" : isActive ? "text-emerald-400" : "text-slate-500",
          isCurrent && "animate-pulse"
        );

        const badgeVariant: BadgeProps["variant"] = failed && isCurrent
          ? "danger"
          : isDone
            ? "default"
            : "slate";
        const badgeLabel = failed && isCurrent ? "Failed" : isDone ? "Done" : isCurrent ? "Active" : "Queued";

        return (
          <div
            key={step.id}
            className={cn(
              "relative overflow-hidden rounded-xl border border-slate-800/80 bg-slate-950/60 p-4 shadow-lg shadow-black/30",
              isCurrent && "border-emerald-400/50 shadow-emerald-900/50",
              failed && isCurrent && "border-rose-500/60 shadow-rose-900/40",
            )}
          >
            <div className="flex items-center justify-between">
              <Badge variant={badgeVariant} className="uppercase text-[10px] tracking-wider">
                {badgeLabel}
              </Badge>
              <Icon className={cn("h-5 w-5", iconStyles)} />
            </div>
            <h4 className="mt-3 text-base font-semibold text-emerald-50">{step.title}</h4>
            <p className="mt-1 text-sm text-slate-300 leading-relaxed">{step.description}</p>

            {idx < steps.length - 1 && (
              <div
                className={cn(
                  "absolute inset-y-0 right-[-1px] w-px bg-gradient-to-b from-transparent via-slate-700 to-transparent sm:hidden",
                )}
              />
            )}
          </div>
        );
      })}

      {failed && (
        <div className="sm:col-span-4 rounded-xl border border-rose-600/60 bg-rose-950/50 p-4 text-rose-100 shadow-lg shadow-rose-950/50">
          <div className="flex items-center gap-2 font-semibold">
            <AlertTriangle className="h-5 w-5" /> Run halted
          </div>
          <p className="mt-1 text-sm text-rose-100/80">
            The research crew encountered an error. Retry with a different ticker or kick off again.
          </p>
        </div>
      )}
    </div>
  );
}
