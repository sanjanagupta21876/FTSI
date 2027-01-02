"use client";

import * as React from "react";
import * as Primitive from "@radix-ui/react-tabs";

export type TabItem = { value: string; label: string; count?: number; content: React.ReactNode };

export function Tabs({ items, label, initial }: { items: TabItem[]; label: string; /** The tab to open first. */ initial?: string }) {
  return (
    <Primitive.Root defaultValue={items.find((i) => i.value === initial)?.value ?? items[0]?.value}>
      <Primitive.List aria-label={label} className="mb-5 flex gap-0.5 sm:gap-1 overflow-x-auto border-b border-border">
        {items.map((t) => (
          <Primitive.Trigger
            key={t.value}
            value={t.value}
            className="-mb-px flex min-h-11 shrink-0 items-center gap-1.5 border-b-2 border-transparent px-2 sm:px-3 text-sm font-medium text-ink-muted hover:text-ink data-[state=active]:border-primary data-[state=active]:text-primary sm:min-h-10"
          >
            {t.label}
            {t.count !== undefined && (
              <span className="rounded bg-surface-muted px-1.5 text-xs tabular-nums text-ink-muted">{t.count}</span>
            )}
          </Primitive.Trigger>
        ))}
      </Primitive.List>
      {items.map((t) => (
        <Primitive.Content key={t.value} value={t.value} className="focus-visible:outline-none">
          {t.content}
        </Primitive.Content>
      ))}
    </Primitive.Root>
  );
}
