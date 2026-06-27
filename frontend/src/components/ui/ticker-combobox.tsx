"use client";

import * as React from "react";
import { ChevronDown, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { searchTickers } from "@/lib/api/client";
import type { TickerResult } from "@/lib/api/types";

interface TickerComboboxProps {
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
  className?: string;
}

function useDebounce<T>(value: T, delay: number): T {
  const [debounced, setDebounced] = React.useState(value);
  React.useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(timer);
  }, [value, delay]);
  return debounced;
}

export function TickerCombobox({ value, onChange, disabled, className }: TickerComboboxProps) {
  const [inputValue, setInputValue] = React.useState(value);
  const [results, setResults] = React.useState<TickerResult[]>([]);
  const [isLoading, setIsLoading] = React.useState(false);
  const [isOpen, setIsOpen] = React.useState(false);
  const [activeIndex, setActiveIndex] = React.useState(-1);

  const containerRef = React.useRef<HTMLDivElement>(null);
  const inputRef = React.useRef<HTMLInputElement>(null);
  const listRef = React.useRef<HTMLUListElement>(null);

  const debouncedInput = useDebounce(inputValue, 300);

  // Sync external value changes (e.g. when parent resets the ticker)
  React.useEffect(() => {
    setInputValue(value);
  }, [value]);

  // Fire search after debounce
  React.useEffect(() => {
    if (debouncedInput.trim().length < 1) {
      setResults([]);
      setIsOpen(false);
      return;
    }
    let cancelled = false;
    setIsLoading(true);
    searchTickers(debouncedInput)
      .then((res) => {
        if (!cancelled) {
          setResults(res.results);
          setIsOpen(res.results.length > 0);
          setActiveIndex(-1);
        }
      })
      .catch(() => {
        if (!cancelled) setResults([]);
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [debouncedInput]);

  // Close on outside click
  React.useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, []);

  const selectResult = (result: TickerResult) => {
    const upper = result.symbol.toUpperCase();
    setInputValue(upper);
    onChange(upper);
    setIsOpen(false);
    setResults([]);
    setActiveIndex(-1);
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const raw = e.target.value.toUpperCase();
    setInputValue(raw);
    onChange(raw);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!isOpen || results.length === 0) return;

    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActiveIndex((i) => Math.min(i + 1, results.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveIndex((i) => Math.max(i - 1, 0));
    } else if (e.key === "Enter" && activeIndex >= 0) {
      e.preventDefault();
      selectResult(results[activeIndex]);
    } else if (e.key === "Escape") {
      setIsOpen(false);
    }
  };

  // Scroll active item into view
  React.useEffect(() => {
    if (activeIndex < 0 || !listRef.current) return;
    const item = listRef.current.children[activeIndex] as HTMLElement | undefined;
    item?.scrollIntoView({ block: "nearest" });
  }, [activeIndex]);

  return (
    <div ref={containerRef} className={cn("relative", className)}>
      <div className="relative">
        <input
          ref={inputRef}
          type="text"
          role="combobox"
          aria-expanded={isOpen}
          aria-autocomplete="list"
          aria-activedescendant={activeIndex >= 0 ? `ticker-option-${activeIndex}` : undefined}
          value={inputValue}
          onChange={handleInputChange}
          onKeyDown={handleKeyDown}
          onFocus={() => {
            if (results.length > 0) setIsOpen(true);
          }}
          disabled={disabled}
          placeholder="Search ticker or company name"
          className={cn(
            "flex h-14 w-full rounded-2xl border border-slate-700/80 bg-slate-900/70 pl-4 pr-10 text-base text-emerald-50 shadow-inner shadow-black/40 transition",
            "placeholder:text-slate-500",
            "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400/70 focus-visible:ring-offset-0",
            "disabled:cursor-not-allowed disabled:opacity-50",
          )}
        />
        <div className="pointer-events-none absolute inset-y-0 right-3 flex items-center">
          {isLoading ? (
            <Loader2 className="h-4 w-4 animate-spin text-emerald-400" />
          ) : (
            <ChevronDown className={cn("h-4 w-4 text-slate-500 transition-transform", isOpen && "rotate-180")} />
          )}
        </div>
      </div>

      {isOpen && results.length > 0 && (
        <ul
          ref={listRef}
          role="listbox"
          className="absolute z-50 mt-2 max-h-64 w-full overflow-y-auto rounded-2xl border border-slate-700/80 bg-slate-900 shadow-xl shadow-black/50"
        >
          {results.map((result, index) => (
            <li
              key={result.symbol}
              id={`ticker-option-${index}`}
              role="option"
              aria-selected={index === activeIndex}
              onMouseDown={(e) => {
                e.preventDefault(); // prevent blur before click registers
                selectResult(result);
              }}
              onMouseEnter={() => setActiveIndex(index)}
              className={cn(
                "flex cursor-pointer items-center justify-between gap-3 px-4 py-3 text-sm transition",
                index === activeIndex
                  ? "bg-emerald-500/10 text-emerald-50"
                  : "text-slate-200 hover:bg-slate-800/60",
                index < results.length - 1 && "border-b border-slate-800/60",
              )}
            >
              <div className="min-w-0">
                <span className="font-semibold text-emerald-300">{result.symbol}</span>
                {result.name && (
                  <span className="ml-2 truncate text-slate-400">{result.name}</span>
                )}
              </div>
              <div className="flex shrink-0 items-center gap-2">
                {result.sector_name && (
                  <span className="rounded-full bg-slate-800 px-2 py-0.5 text-xs text-slate-400">
                    {result.sector_name}
                  </span>
                )}
                {result.is_gem && (
                  <span className="rounded-full bg-amber-500/15 px-2 py-0.5 text-xs font-medium text-amber-300">
                    GEM
                  </span>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
