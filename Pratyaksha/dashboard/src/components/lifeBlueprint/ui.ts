import { cn } from "../../lib/utils";

/** Phones get 44px targets; the desktop gets 36px (its floor is 32px). */
export function controls(phone: boolean) {
  const height = phone ? "min-h-11" : "min-h-9";
  const base = cn(
    "inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded px-4 text-sm font-medium transition-colors disabled:opacity-50",
    height,
  );
  return {
    height,
    primary: cn(base, "bg-primary text-primary-foreground hover:bg-primary/90"),
    hairline: cn(
      base,
      "border border-border bg-transparent text-foreground hover:text-primary",
    ),
    quiet: cn(
      base,
      "min-w-11 bg-transparent px-2 text-muted-foreground hover:text-foreground",
    ),
  };
}

export const label = "text-xs text-muted-foreground";
