"use client";

import * as React from "react";
import Link from "next/link";
import { Section } from "@/components/shared/kit";
import { PageHeader } from "@/components/shared/page-header";
import { PillarMark } from "@/components/shared/pillar-mark";
import { StatusLabel } from "@/components/shared/status-label";
import { Select } from "@/components/ui/select";
import { Table, Td } from "@/components/ui/table";
import { Tabs } from "@/components/ui/tabs";
import { PILLARS } from "@/lib/constants/pillars";
import { formatDisplayDate } from "@/lib/dates";
import { activityGroup, activityReportDue, schoolStaff, type ActivityGroup } from "@/lib/workspace/selectors";
import type { ActivityRecord } from "@/lib/workspace/types";
import { CreateActivity } from "./home/parts";
import { useWorkspace } from "@/components/workspace/context";

export function ActivityList({ rows, empty = "No activities here.", hidePillar }: { rows: ActivityRecord[]; empty?: string; hidePillar?: boolean }) {
  const { state } = useWorkspace();
  return (
    <Table caption="Activities" empty={empty} head={["Activity", ...(hidePillar ? [] : ["Pillar"]), "Teacher", "Date", "Status"]}>
      {rows.map((a) => (
        <tr key={a.id}>
          <Td><Link href={`/school/${a.schoolId}/activities/${a.id}`} className="font-medium text-ink hover:text-primary hover:underline">{a.title}</Link></Td>
          {!hidePillar && <Td><PillarMark number={a.pillarNumber} short /></Td>}
          <Td>{state.users.find((u) => u.id === a.teacherId)?.fullName}</Td>
          <Td className="whitespace-nowrap">{formatDisplayDate(a.plannedOn)}</Td>
          <Td><StatusLabel status={a.status} />{a.status === "report_due" && <span className="mt-1 block text-xs">Due {formatDisplayDate(activityReportDue(state, a))}</span>}</Td>
        </tr>
      ))}
    </Table>
  );
}

const EMPTY: Record<string, string> = {
  todo: "Nothing here needs you. Look at Upcoming to see what is next.",
  upcoming: "Nothing is planned yet.",
  done: "No activity is finished yet.",
};

export function SchoolActivities({ schoolId }: { schoolId: string }) {
  const { state, session } = useWorkspace();
  const [pillar, setPillar] = React.useState("all");
  const [owner, setOwner] = React.useState("all");
  const rows = state.activities.filter((a) => a.schoolId === schoolId && (pillar === "all" || a.pillarNumber === Number(pillar)) && (owner === "all" || a.teacherId === owner));
  const oldest = (a: ActivityRecord, b: ActivityRecord) => a.plannedOn.localeCompare(b.plannedOn);
  const newest = (a: ActivityRecord, b: ActivityRecord) => oldest(b, a);
  const group = (g: ActivityGroup) => rows.filter((a) => activityGroup(a, session, state.today) === g);
  const tab = (value: string, label: string, items: ActivityRecord[]) => ({ value, label, count: items.length, content: <Section title={`${label}: ${items.length}`} flush><ActivityList rows={items} empty={EMPTY[value]} /></Section> });
  return (
    <div className="space-y-5">
      <PageHeader title="Activities" actions={<CreateActivity schoolId={schoolId} />} />
      <div className="grid grid-cols-2 gap-3 sm:max-w-xl">
        <Select aria-label="Filter by pillar" value={pillar} onChange={(e) => setPillar(e.target.value)}><option value="all">All pillars</option>{PILLARS.map((p) => <option key={p.number} value={p.number}>{p.name}</option>)}</Select>
        <Select aria-label="Filter by teacher" value={owner} onChange={(e) => setOwner(e.target.value)}><option value="all">All teachers</option>{schoolStaff(state, schoolId).map((u) => <option key={u.id} value={u.id}>{u.fullName}</option>)}</Select>
      </div>
      <Tabs label="Activities" items={[
        tab("todo", "To do", group("todo").sort(oldest)),
        tab("upcoming", "Upcoming", group("upcoming").sort(oldest)),
        tab("done", "Done", group("done").sort(newest)),
        tab("all", "All", [...rows].sort(newest)),
      ]} />
    </div>
  );
}
