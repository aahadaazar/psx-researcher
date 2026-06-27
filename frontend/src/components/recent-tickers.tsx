import { History } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface RecentTickersProps {
  items: string[];
  onSelect: (ticker: string) => void;
  disabled?: boolean;
}

export function RecentTickers({ items, onSelect, disabled }: RecentTickersProps) {
  if (!items.length) return null;

  return (
    <div className="flex items-center gap-2 text-xs text-slate-300">
      <History className="h-4 w-4 text-emerald-300" />
      <span className="uppercase tracking-[0.12em]">Recent</span>
      <div className="flex flex-wrap gap-2">
        {items.map((item) => (
          <Button
            key={item}
            variant="muted"
            size="sm"
            className={cn("h-8 px-3 text-xs uppercase tracking-wide")}
            onClick={() => onSelect(item)}
            disabled={disabled}
          >
            {item}
          </Button>
        ))}
      </div>
    </div>
  );
}
