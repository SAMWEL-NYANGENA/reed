import { type HTMLAttributes } from "react";
import { cn } from "@/lib/utils";

type BadgeTone = "emerald" | "amber" | "red" | "slate";

interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  tone?: BadgeTone;
}

const toneClasses: Record<BadgeTone, string> = {
  emerald: "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-500/20",
  amber: "bg-amber-50 text-amber-700 ring-1 ring-amber-500/20",
  red: "bg-red-50 text-red-700 ring-1 ring-red-500/20",
  slate: "bg-slate-100 text-slate-600 ring-1 ring-slate-300/40",
};

export function Badge({ className, tone = "slate", ...props }: BadgeProps) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium",
        toneClasses[tone],
        className
      )}
      {...props}
    />
  );
}
