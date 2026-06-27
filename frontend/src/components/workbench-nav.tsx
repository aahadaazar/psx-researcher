import { PanelTop, History, FileText } from "lucide-react";
import { cn } from "@/lib/utils";

export type WorkbenchView = "research" | "history" | "report";

const items: Array<{
  key: WorkbenchView;
  label: string;
  icon: typeof PanelTop;
}> = [
  { key: "research", label: "Research", icon: PanelTop },
  { key: "history", label: "History", icon: History },
  { key: "report", label: "Report", icon: FileText },
];

interface WorkbenchNavProps {
  activeView: WorkbenchView;
  onChange: (view: WorkbenchView) => void;
}

export function WorkbenchNav({ activeView, onChange }: WorkbenchNavProps) {
  return (
    <nav className="flex items-center gap-1 rounded-lg border border-slate-800/70 bg-slate-900/60 p-1">
      {items.map((item) => {
        const Icon = item.icon;
        const isActive = item.key === activeView;
        return (
          <button
            key={item.key}
            type="button"
            onClick={() => onChange(item.key)}
            className={cn(
              "flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-all",
              isActive
                ? "bg-emerald-500/15 text-emerald-200 shadow-sm"
                : "text-slate-400 hover:bg-slate-800/60 hover:text-slate-200"
            )}
          >
            <Icon className="h-3.5 w-3.5" />
            {item.label}
          </button>
        );
      })}
    </nav>
  );
}
