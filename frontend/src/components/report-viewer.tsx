import { useMemo, useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge, type BadgeProps } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { FileText } from "lucide-react";
import { cn } from "@/lib/utils";
import type { ReportPayload, SipReportPayload, SipScorecard } from "@/lib/api/types";

interface ReportViewerProps {
  analysis?: ReportPayload;
  sip?: SipReportPayload;
  /** @deprecated Use sip instead. */
  stock?: ReportPayload;
  disabledActions?: boolean;
}

type TabKey = "analysis" | "sip";

const tabMeta: Record<TabKey, { label: string; description: string }> = {
  analysis: {
    label: "Market Outlook",
    description: "Narrative + fundamentals",
  },
  sip: {
    label: "SIP Viability",
    description: "Viability evaluation & scorecard",
  },
};

function hasScorecardData(report?: SipReportPayload) {
  const scorecard = report?.scorecard;
  return Boolean(
    report?.verdict ||
      report?.weighted_score != null ||
      report?.confidence_score != null ||
      scorecard?.verdict ||
      scorecard?.weighted_score != null ||
      scorecard?.confidence_score != null ||
      scorecard?.categories?.length ||
      scorecard?.risks?.length
  );
}

function formatValue(value: number | string | null | undefined) {
  if (value == null || value === "") return "N/A";
  if (typeof value === "number") return Number.isInteger(value) ? String(value) : value.toFixed(1);
  return value;
}

function verdictVariant(verdict?: string | null): BadgeProps["variant"] {
  if (verdict === "SIP") return "default";
  if (verdict === "Watchlist") return "warning";
  if (verdict === "Avoid") return "danger";
  return "slate";
}

function SipSummaryPanel({ report }: { report: SipReportPayload }) {
  const scorecard: SipScorecard | undefined = report.scorecard ?? undefined;
  const verdict = report.verdict ?? scorecard?.verdict ?? null;
  const weightedScore = report.weighted_score ?? scorecard?.weighted_score ?? null;
  const confidenceScore = report.confidence_score ?? scorecard?.confidence_score ?? null;
  const categories = scorecard?.categories ?? [];
  const risks = scorecard?.risks ?? [];

  if (!hasScorecardData(report)) return null;

  return (
    <section className="rounded-xl border border-emerald-400/20 bg-slate-900/55 p-4">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant={verdictVariant(verdict)}>{verdict ?? "Pending"}</Badge>
            <span className="text-xs uppercase tracking-[0.14em] text-slate-500">
              SIP Viability Scorecard
            </span>
          </div>
          <div className="flex flex-wrap gap-3">
            <div>
              <p className="text-[10px] uppercase tracking-widest text-slate-500">
                Weighted Score
              </p>
              <p className="mt-1 text-xl font-semibold text-emerald-50">
                {formatValue(weightedScore)}
              </p>
            </div>
            <div className="h-12 w-px bg-slate-800" />
            <div>
              <p className="text-[10px] uppercase tracking-widest text-slate-500">
                Confidence
              </p>
              <p className="mt-1 text-xl font-semibold text-emerald-50">
                {formatValue(confidenceScore)}
              </p>
            </div>
          </div>
        </div>

        {risks.length ? (
          <div className="min-w-0 max-w-xl">
            <p className="text-[10px] uppercase tracking-widest text-slate-500">Top Risks</p>
            <div className="mt-2 flex flex-wrap gap-2">
              {risks.slice(0, 3).map((risk) => (
                <span
                  key={risk}
                  className="rounded-full border border-amber-400/25 bg-amber-400/10 px-3 py-1 text-xs text-amber-100"
                >
                  {risk}
                </span>
              ))}
            </div>
          </div>
        ) : null}
      </div>

      {categories.length ? (
        <div className="mt-4 grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
          {categories.map((category) => (
            <div
              key={category.name}
              className="rounded-lg border border-slate-800/80 bg-slate-950/55 p-3"
            >
              <div className="flex items-start justify-between gap-3">
                <p className="text-sm font-medium text-slate-100">{category.name}</p>
                <span className="shrink-0 rounded-full bg-emerald-500/10 px-2 py-0.5 text-xs font-semibold text-emerald-100">
                  {formatValue(category.score)}
                </span>
              </div>
              <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-slate-400">
                <span>Weight {formatValue(category.weight)}</span>
                <span>Weighted {formatValue(category.weighted_score)}</span>
              </div>
              {category.rationale ? (
                <p className="mt-2 line-clamp-2 text-xs leading-5 text-slate-400">
                  {category.rationale}
                </p>
              ) : null}
            </div>
          ))}
        </div>
      ) : null}
    </section>
  );
}

export function ReportViewer({
  analysis,
  sip,
  stock,
  disabledActions,
}: ReportViewerProps) {
  const sipReport = sip ?? stock;
  const tabs = useMemo(
    () => [
      { key: "analysis" as const, data: analysis },
      { key: "sip" as const, data: sipReport },
    ],
    [analysis, sipReport]
  );

  const firstAvailable = tabs.find((tab) => tab.data?.content) ?? tabs[0];
  const [activeTab, setActiveTab] = useState<TabKey>(firstAvailable.key);

  const activeData = tabs.find((tab) => tab.key === activeTab)?.data;

  const handleDownload = (tab: TabKey, data?: ReportPayload) => {
    if (!data?.content) return;
    const blob = new Blob([data.content], { type: "text/markdown" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${tab}.md`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const hasAnyContent = Boolean(analysis?.content || sipReport?.content);
  const showSipSummary = activeTab === "sip" && sipReport && hasScorecardData(sipReport);

  return (
    <Card className="border-emerald-500/20 bg-slate-950/60 shadow-[0_28px_80px_rgba(0,0,0,0.25)]">
      <CardHeader className="sticky top-4 z-10 flex flex-col gap-3 rounded-t-2xl border-b border-slate-800/70 bg-slate-950/85 backdrop-blur sm:flex-row sm:items-center sm:justify-between">
        <div>
          <CardTitle className="text-2xl text-emerald-50">
            AI Research Reports
          </CardTitle>
          <CardDescription className="mt-1">
            Market outlook and SIP viability rendered from CrewAI markdown.
          </CardDescription>
        </div>
        <div className="flex flex-wrap gap-3">
          {activeData && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => handleDownload(activeTab, activeData)}
              className="gap-2"
              disabled={disabledActions}
            >
              <FileText className="h-4 w-4" />
              Download MD
            </Button>
          )}
        </div>
      </CardHeader>
      <CardContent className="space-y-8 px-6 py-8 lg:px-10">
        <div className="flex flex-wrap gap-2">
          {tabs.map(({ key, data }) => {
            const meta = tabMeta[key];
            const isActive = activeTab === key;
            const isAvailable = Boolean(data?.content || data?.download_url);
            return (
              <button
                key={key}
                onClick={() => setActiveTab(key)}
                disabled={disabledActions}
                className={cn(
                  "rounded-2xl border px-5 py-3 text-left transition",
                  "border-slate-800/80 bg-slate-950/60 hover:border-emerald-400/40 hover:text-emerald-100",
                  isActive &&
                    "border-emerald-400/60 text-emerald-50 shadow-md shadow-emerald-900/40"
                )}
              >
                <p className="text-sm font-semibold">{meta.label}</p>
                <p className="text-xs text-slate-400">{meta.description}</p>
                {!isAvailable && (
                  <p className="mt-1 text-[11px] text-amber-200">
                    Pending content
                  </p>
                )}
              </button>
            );
          })}
        </div>

        {showSipSummary ? <SipSummaryPanel report={sipReport} /> : null}

        {activeData?.content ? (
          <>
            <article
              className={cn(
                "prose prose-invert prose-headings:text-emerald-50 prose-a:text-emerald-300 max-w-none",
                "prose-code:rounded prose-code:bg-slate-900 prose-code:px-2 prose-code:py-1 prose-code:text-emerald-100",
                "prose-strong:text-emerald-100 prose-li:marker:text-emerald-300",
                "prose-p:leading-8 prose-headings:scroll-mt-28 prose-h2:mt-12 prose-h2:border-t prose-h2:border-slate-800/60 prose-h2:pt-8"
              )}
            >
              <ReactMarkdown remarkPlugins={[remarkGfm]}>
                {activeData.content}
              </ReactMarkdown>
            </article>
          </>
        ) : (
          <p className="text-sm text-slate-400">
            {hasAnyContent
              ? "Select a tab to view the report."
              : "Reports will appear here once the crew finishes."}
          </p>
        )}

        <div className="flex flex-wrap gap-3"></div>
      </CardContent>
    </Card>
  );
}
