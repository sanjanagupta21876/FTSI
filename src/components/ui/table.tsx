import * as React from "react";
import { cn } from "@/lib/utils";

/** Consistent table with its own horizontal scroll, so pages never scroll sideways. */
export function Table({
  head,
  children,
  caption,
  empty,
}: {
  head: Array<string | { label: string; right?: boolean; hidden?: boolean }>;
  children: React.ReactNode;
  caption: string;
  empty?: string;
}) {
  const isEmpty = React.Children.count(children) === 0;
  return (
    <div className="overflow-x-auto" tabIndex={0} role="region" aria-label={caption}>
      <table className="w-full text-sm">
        <caption className="sr-only">{caption}</caption>
        <thead className="border-b border-border bg-surface-subtle text-left text-xs font-medium text-ink-muted">
          <tr>
            {head.map((h) => {
              const col = typeof h === "string" ? { label: h } : h;
              return (
                <th key={col.label} scope="col" className={cn("whitespace-nowrap px-4 py-2.5 font-medium", "right" in col && col.right && "text-right")}>
                  {"hidden" in col && col.hidden ? <span className="sr-only">{col.label}</span> : col.label}
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody className="divide-y divide-border">
          {isEmpty ? (
            <tr>
              <td colSpan={head.length} className="px-4 py-8 text-center text-sm text-ink-muted">
                {empty ?? "Nothing to show yet."}
              </td>
            </tr>
          ) : (
            children
          )}
        </tbody>
      </table>
    </div>
  );
}

export function Td({ right, className, ...props }: React.TdHTMLAttributes<HTMLTableCellElement> & { right?: boolean }) {
  return <td className={cn("px-4 py-3 align-top text-ink-muted", right && "text-right tabular-nums", className)} {...props} />;
}
