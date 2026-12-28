import * as React from "react";
import { cn } from "@/lib/utils";

/** Native select: reliable on phones and with assistive technology. */
export const Select = React.forwardRef<HTMLSelectElement, React.SelectHTMLAttributes<HTMLSelectElement>>(
  ({ className, ...props }, ref) => (
    <select
      ref={ref}
      className={cn(
        "min-h-11 w-full rounded-md border border-border bg-surface px-3 py-2 text-sm text-ink focus-visible:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:cursor-not-allowed disabled:bg-surface-muted disabled:opacity-60 sm:min-h-10",
        className,
      )}
      {...props}
    />
  ),
);
Select.displayName = "Select";
