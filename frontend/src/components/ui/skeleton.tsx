import { cn } from "@/lib/utils";

export function Skeleton({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        "animate-pulse rounded-md bg-gradient-to-r from-slate-900 via-slate-800 to-slate-900 bg-[length:200%_100%]",
        className
      )}
      {...props}
    />
  );
}
