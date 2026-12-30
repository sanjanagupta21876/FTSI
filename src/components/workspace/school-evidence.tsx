"use client";

import * as React from "react";
import { ChevronDown } from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import { PillarMark } from "@/components/shared/pillar-mark";
import { StatusLabel } from "@/components/shared/status-label";
import { can } from "@/lib/auth/permissions";
import { PILLARS } from "@/lib/constants/pillars";
import { evidenceStatus, evidenceSummary, type EvidenceState } from "@/lib/workspace/selectors";
import { EvidenceDecision, EvidenceSource } from "./reviews";
import { EvidenceButton } from "./school-forms";
import { useWorkspace } from "@/components/workspace/context";

const ORDER: EvidenceState[] = ["returned", "missing", "added", "accepted"];

export function SchoolEvidence({ schoolId }: { schoolId: string }) {
  const { state, session, user } = useWorkspace();
  const school = state.schools.find((s) => s.id === schoolId)!;
  const canAdd = (pillar: number | null) => school.status === "active" && can(session.role, "evidence.add") && (session.role !== "pillar_lead" || school.pillarLeads.some((l) => l.userId === user.id && l.pillarNumber === pillar));
  const summary = evidenceSummary(state, schoolId);
  const groups = [...PILLARS.map((p) => p.number as number | null), null].map((pillar) => {
    const items = state.evidenceRequirements
      .filter((r) => r.pillarNumber === pillar)
      .map((requirement) => {
        const status = evidenceStatus(state, schoolId, requirement.id);
        return { requirement, status, item: state.evidenceItems.find((e) => e.schoolId === schoolId && e.requirementId === requirement.id && e.status === status) };
      })
      .sort((a, b) => ORDER.indexOf(a.status) - ORDER.indexOf(b.status));
    return { pillar, items, ready: items.filter((i) => i.status === "accepted").length, open: items.some((i) => i.status === "missing" || i.status === "returned" || i.item?.linkBrokenAt) };
  });

  return (
    <div className="space-y-5">
      <PageHeader title="Evidence" description={`${summary.accepted} of ${summary.total} ready. ${summary.added} with the mentor, ${summary.returned} returned, ${summary.missing} missing. Keep photos and records in the school's own storage and add only the link.`} />
      <div className="space-y-3">
        {groups.map((g) => (
          <details key={g.pillar ?? "school"} open={g.open} className="group rounded-lg border border-border bg-surface">
            <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-3 px-4 py-3 sm:px-5 [&::-webkit-details-marker]:hidden">
              <h2><PillarMark number={g.pillar} className="text-base font-semibold" /></h2>
              <span className="flex shrink-0 items-center gap-2 text-sm text-ink-muted">{g.ready} of {g.items.length} ready<ChevronDown className="h-4 w-4 transition-transform group-open:rotate-180" aria-hidden /></span>
            </summary>
            <ul className="divide-y divide-border border-t border-border px-4 sm:px-5">
              {g.items.map(({ requirement: r, status, item }) => (
                <li key={r.id} id={r.id} className="flex scroll-mt-32 flex-wrap items-center justify-between gap-x-4 gap-y-2 py-3">
                  <div className="min-w-0 flex-1 basis-60">
                    <p className="text-sm font-medium text-ink">{r.label}</p>
                    {item && <EvidenceSource item={item} />}
                    {status === "returned" && item?.reviewNote && <p className="mt-1 text-sm text-ink">Mentor: {item.reviewNote}</p>}
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <StatusLabel status={status} />
                    {status === "added" && item && can(session.role, "evidence.review") && <EvidenceDecision item={item} />}
                    {canAdd(r.pillarNumber) && (status === "missing" || status === "returned" || item?.linkBrokenAt) && <EvidenceButton schoolId={schoolId} requirementId={r.id} existing={item} />}
                  </div>
                </li>
              ))}
            </ul>
          </details>
        ))}
      </div>
    </div>
  );
}
