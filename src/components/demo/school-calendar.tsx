"use client";

import * as React from "react";
import Link from "next/link";
import { ChevronLeft, ChevronRight, Plus } from "lucide-react";
import { ConfirmButton, Muted, Section } from "@/components/shared/kit";
import { PageHeader } from "@/components/shared/page-header";
import { PillarMark } from "@/components/shared/pillar-mark";
import { StatusLabel } from "@/components/shared/status-label";
import { Button } from "@/components/ui/button";
import { can } from "@/lib/auth/permissions";
import { formatDisplayDate, parsePlainDate } from "@/lib/dates";
import { DEMO_TODAY } from "@/lib/demo/clock";
import { blockedDateFor } from "@/lib/demo/engine";
import { approvedPlan } from "@/lib/demo/selectors";
import type { DemoActivity } from "@/lib/demo/types";
import { monthDays, shiftMonth } from "@/lib/month";
import { cn } from "@/lib/utils";
import { BlockDatesButton } from "./school-forms";
import { useDemoSession } from "./shell";

const WEEK = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const format = (date: string, options: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("en-IN", { ...options, timeZone: "UTC" }).format(parsePlainDate(date));

function DayItems({ items }: { items: DemoActivity[] }) {
  return (
    <ul className="divide-y divide-border">
      {items.map((a) => (
        <li key={a.id} className="relative py-2.5 first:pt-0 last:pb-0">
          <Link href={`/school/${a.schoolId}/activities/${a.id}`} className="text-sm font-medium text-ink after:absolute after:inset-0 hover:text-primary">{a.title}</Link>
          <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-ink-muted"><PillarMark number={a.pillarNumber} short className="text-xs text-ink-muted" /><span>{a.startTime}, {a.venue}</span><StatusLabel status={a.status} /></div>
        </li>
      ))}
    </ul>
  );
}

export function SchoolCalendar({ schoolId }: { schoolId: string }) {
  const { state, session, run } = useDemoSession();
  const school = state.schools.find((s) => s.id === schoolId)!;
  const [month, setMonth] = React.useState(DEMO_TODAY.slice(0, 7));
  const [day, setDay] = React.useState(DEMO_TODAY);
  const canBlock = school.status === "active" && can(session.role, "calendar.block");
  const canAdd = school.status === "active" && can(session.role, "activity.create") && !!approvedPlan(state, schoolId);
  const activities = state.activities.filter((a) => a.schoolId === schoolId && a.status !== "cancelled").sort((a, b) => a.startTime.localeCompare(b.startTime));
  const on = (date: string) => activities.filter((a) => a.plannedOn === date);
  const blocked = state.blockedDates.filter((b) => b.schoolId === schoolId).sort((a, b) => a.startsOn.localeCompare(b.startsOn));
  const days = monthDays(month);
  const busy = days.filter((d) => d && (on(d).length || blocked.some((b) => b.startsOn === d))) as string[];
  const addHref = (date: string) => `/school/${schoolId}/activities/new?date=${date}`;
  const move = (by: number) => {
    const next = shiftMonth(month, by);
    setMonth(next);
    setDay(DEMO_TODAY.startsWith(next) ? DEMO_TODAY : `${next}-01`);
  };
  const clash = blockedDateFor(state, schoolId, day);
  const addable = (date: string) => canAdd && date >= DEMO_TODAY && date <= school.sessionEndsOn;

  return (
    <div className="space-y-5">
      <PageHeader title="Calendar" actions={canAdd && <Button asChild><Link href={addHref(day >= DEMO_TODAY ? day : DEMO_TODAY)}><Plus className="h-4 w-4" aria-hidden />Add activity</Link></Button>} />
      <div className="flex items-center gap-1">
        <Button variant="ghost" size="icon" aria-label="Previous month" disabled={month <= school.sessionStartsOn.slice(0, 7)} onClick={() => move(-1)}><ChevronLeft className="h-5 w-5" aria-hidden /></Button>
        <h2 aria-live="polite" className="min-w-40 text-center text-base font-semibold text-ink">{format(`${month}-01`, { month: "long", year: "numeric" })}</h2>
        <Button variant="ghost" size="icon" aria-label="Next month" disabled={month >= school.sessionEndsOn.slice(0, 7)} onClick={() => move(1)}><ChevronRight className="h-5 w-5" aria-hidden /></Button>
      </div>
      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_19rem]">
        <div className="hidden overflow-hidden rounded-lg border border-border bg-border md:block">
          <div className="grid grid-cols-7 gap-px">{WEEK.map((w) => <p key={w} className="bg-surface px-2 py-1.5 text-xs font-medium text-ink-muted">{w}</p>)}</div>
          <div className="mt-px grid grid-cols-7 gap-px">
            {days.map((d, i) => {
              if (!d) return <div key={`blank-${i}`} className="bg-surface-subtle" />;
              const items = on(d);
              const block = blockedDateFor(state, schoolId, d);
              return (
                <button
                  key={d}
                  type="button"
                  aria-pressed={d === day}
                  aria-label={`${format(d, { weekday: "long", day: "numeric", month: "long" })}. ${items.length ? items.map((a) => a.title).join(", ") : "No activities"}${block ? `. Blocked: ${block.label}` : ""}`}
                  onClick={() => setDay(d)}
                  className={cn("flex min-h-24 min-w-0 flex-col gap-1 p-1.5 text-left align-top text-xs hover:bg-primary-soft focus-visible:-outline-offset-2", block ? "bg-surface-muted" : "bg-surface", d === day && "ring-2 ring-inset ring-primary")}
                >
                  <span className={cn("inline-flex h-6 w-6 items-center justify-center rounded-full tabular-nums", d === DEMO_TODAY ? "bg-primary font-semibold text-white" : "text-ink")}>{Number(d.slice(8))}</span>
                  {block && (block.startsOn === d || d.endsWith("-01") || parsePlainDate(d).getUTCDay() === 1) && <span className="w-full truncate text-ink-muted">{block.label}</span>}
                  {items.slice(0, 2).map((a) => <span key={a.id} className="flex w-full items-center gap-1 text-ink"><PillarMark number={a.pillarNumber} iconOnly /><span className="truncate">{a.title}</span></span>)}
                  {items.length > 2 && <span className="text-ink-muted">+{items.length - 2} more</span>}
                </button>
              );
            })}
          </div>
        </div>

        <ol className="space-y-3 md:hidden">
          {!busy.length && <li><Muted>Nothing is planned this month.</Muted></li>}
          {busy.map((d) => (
            <li key={d} className="rounded-lg border border-border bg-surface p-4">
              <h3 className="mb-2 text-sm font-semibold text-ink">{format(d, { weekday: "short", day: "numeric", month: "short" })}{d === DEMO_TODAY && ", today"}</h3>
              {blocked.filter((b) => b.startsOn === d).map((b) => <p key={b.id} className="mb-2 rounded-md bg-surface-muted px-3 py-2 text-sm text-ink">{b.label}, until {formatDisplayDate(b.endsOn)}</p>)}
              <DayItems items={on(d)} />
            </li>
          ))}
        </ol>

        <aside className="space-y-5">
          <div className="hidden md:block">
            <Section title={format(day, { weekday: "long", day: "numeric", month: "long" })}>
              {clash && <p className="mb-3 rounded-md bg-surface-muted px-3 py-2 text-sm text-ink">Blocked: {clash.label}</p>}
              {on(day).length ? <DayItems items={on(day)} /> : <Muted>No activities.</Muted>}
              {addable(day) && <Button asChild variant="secondary" className="mt-4 w-full"><Link href={addHref(day)}>Add activity on this day</Link></Button>}
            </Section>
          </div>
          <Section title="Blocked dates" action={canBlock && <BlockDatesButton school={school} />}>
            {blocked.length ? (
              <ul className="divide-y divide-border">
                {blocked.map((b) => (
                  <li key={b.id} className="flex items-center justify-between gap-2 py-2 first:pt-0 last:pb-0">
                    <div className="min-w-0"><p className="text-sm text-ink">{b.label}</p><p className="text-xs text-ink-muted">{formatDisplayDate(b.startsOn)} to {formatDisplayDate(b.endsOn)}</p></div>
                    {canBlock && <ConfirmButton label="Remove" title={`Remove ${b.label}?`} description="Teachers can then plan activities on these dates without giving a reason." onConfirm={() => run("removeBlockedDate", { id: b.id })} />}
                  </li>
                ))}
              </ul>
            ) : <Muted>No dates are blocked.</Muted>}
          </Section>
        </aside>
      </div>
    </div>
  );
}
