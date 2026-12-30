import * as React from "react";
import { cn } from "@/lib/utils";

type Column = string | { label: string; right?: boolean; hidden?: boolean };

/**
 * A table on laptops and a stack of cards on phones, from the same rows. On phones the first cell is
 * the card's title and each other cell shows its column name. Rows must be `<tr>` elements holding `<Td>`.
 */
export function Table({ head, children, caption, empty }: { head: Column[]; children: React.ReactNode; caption: string; empty?: string }) {
  const columns = head.map((h) => (typeof h === "string" ? { label: h, right: false, hidden: false } : { right: false, hidden: false, ...h }));
  const rows = React.Children.toArray(children);
  if (!rows.length) return <p className="px-4 py-8 text-center text-sm text-ink-muted">{empty ?? "Nothing to show yet."}</p>;
  return (
    <table role="table" className="block w-full text-sm md:table">
      <caption className="sr-only">{caption}</caption>
      <thead role="rowgroup" className="sr-only border-b border-border text-left text-xs font-medium text-ink-muted md:not-sr-only md:table-header-group">
        <tr role="row">
          {columns.map((c) => (
            <th key={c.label} role="columnheader" scope="col" className={cn("whitespace-nowrap px-4 py-2.5 font-medium sm:px-5", c.right && "text-right")}>
              {c.hidden ? <span className="sr-only">{c.label}</span> : c.label}
            </th>
          ))}
        </tr>
      </thead>
      <tbody role="rowgroup" className="block divide-y divide-border md:table-row-group">
        {rows.map((row) => {
          if (!React.isValidElement<React.HTMLAttributes<HTMLTableRowElement>>(row)) return row;
          const cells = React.Children.toArray(row.props.children).map((cell, i) =>
            React.isValidElement<TdProps>(cell) ? React.cloneElement(cell, { column: columns[i]?.hidden ? "" : columns[i]?.label, lead: i === 0 }) : cell,
          );
          return React.cloneElement(row, { role: "row", className: cn("block py-3 md:table-row md:py-0", row.props.className) }, cells);
        })}
      </tbody>
    </table>
  );
}

type TdProps = React.TdHTMLAttributes<HTMLTableCellElement> & {
  right?: boolean;
  /** Set by Table. */
  column?: string;
  /** Set by Table. */
  lead?: boolean;
};

export function Td({ right, column, lead, className, children, ...props }: TdProps) {
  const isEmpty = React.Children.toArray(children).every((c) => c === "");
  return (
    <td
      role="cell"
      className={cn(
        "px-4 text-ink-muted sm:px-5 md:table-cell md:py-3 md:align-top",
        lead ? "block pb-1" : "flex items-baseline justify-between gap-4 py-1",
        isEmpty && "hidden",
        right && "tabular-nums md:text-right",
        className,
      )}
      {...props}
    >
      {!lead && column && <span aria-hidden className="shrink-0 text-xs text-ink-muted md:hidden">{column}</span>}
      {lead ? children : <div className={cn("min-w-0 text-right", !right && "md:text-left", !column && "ml-auto")}>{children}</div>}
    </td>
  );
}
