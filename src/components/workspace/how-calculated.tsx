"use client";

import Link from "next/link";
import { Check, Minus } from "lucide-react";
import { Muted } from "@/components/shared/kit";
import { Modal } from "@/components/ui/modal";
import { AREA_RULES } from "@/features/scorecards/scorecard";
import type { CalculatedMetric, RecordSource } from "@/features/scorecards/calculations";
import type { PillarProgress, ProgressWeights } from "@/features/scorecards/pillar-progress";

const Trigger = ({ about }: { about: string }) => <button type="button" aria-label={`How is ${about} calculated?`} className="no-print inline-flex min-h-6 items-center text-left text-xs font-medium text-primary underline-offset-2 hover:underline">How is this calculated?</button>;

function Sources({ schoolId, rows, frozen, isZero }: { schoolId: string; rows: RecordSource[] | undefined; frozen?: boolean; isZero?: boolean }) {
  if (!rows?.length) return <Muted>{isZero ? "Other reports were accepted, and none of them counts towards this." : "There is no accepted record for this yet, so there is no number."}</Muted>;
  return (
    <div>
      <p className="mb-1 text-sm font-medium text-ink">Records used{frozen && ", as they were when the scorecard was prepared"}</p>
      <ul className="divide-y divide-border">
        {rows.map((r, i) => (
          <li key={i} className="flex items-start gap-2.5 py-2.5 text-sm">
            {r.counted ? <Check className="mt-0.5 h-4 w-4 shrink-0 text-success" aria-label="Counted" /> : <Minus className="mt-0.5 h-4 w-4 shrink-0 text-ink-subtle" aria-label="Not counted" />}
            <div className="min-w-0">
              {r.page ? <Link href={`/school/${schoolId}/${r.page}`} className="font-medium text-ink hover:text-primary hover:underline">{r.label}</Link> : <p className="font-medium text-ink">{r.label}</p>}
              <p className="text-xs text-ink-muted">{r.detail}</p>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

const tidy = (n: number) => String(Number(n.toFixed(1)));

/** The rule for one performance area, the sum, and every record in it. */
export function HowArea({ schoolId, metric, frozen }: { schoolId: string; metric: CalculatedMetric; frozen?: boolean }) {
  const sum = metric.value === null ? "Not enough data" : metric.areaKey === "student_learning" ? `${metric.displayValue} from ${metric.denominator} replies` : metric.denominator ? `${tidy(metric.numerator)} of ${tidy(metric.denominator)} = ${metric.displayValue}` : metric.displayValue;
  return (
    <Modal title={metric.label} description={AREA_RULES[metric.areaKey]} trigger={<span><Trigger about={metric.label} /></span>}>
      {() => <div className="space-y-4"><p className="text-lg font-semibold tabular-nums text-ink">{sum}</p><Sources schoolId={schoolId} rows={metric.sources} frozen={frozen} isZero={metric.value === 0} /></div>}
    </Modal>
  );
}

/** The three parts of a pillar's progress, their weights, and every record in it. */
export function HowPillar({ schoolId, name, progress: p, weights, frozen }: { schoolId: string; name: string; progress: PillarProgress; weights: ProgressWeights; frozen?: boolean }) {
  const part = (value: number | null) => (value === null ? "Not enough data" : `${Math.round(value)}%`);
  const rows: Array<[string, string, number, number | null]> = [
    ["Activities", `${p.acceptedActivities} accepted of ${p.plannedActivities} due`, weights.delivery, p.components.delivery],
    ["Evidence", `${p.acceptedEvidence} accepted of ${p.expectedEvidence} expected by now`, weights.evidence, p.components.evidence],
    ["Targets", p.targets.map((t) => `${t.label} ${t.value === null ? "not known" : tidy(t.value)}${t.value !== null && t.unit === "%" ? "%" : ""} against ${tidy(t.target)}${t.unit === "%" ? "%" : ""}`).join(". ") || "No target can be compared yet", weights.targets, p.components.targets],
  ];
  return (
    <Modal title={`${name}: progress`} description="Each part has a weight. A part without data is left out, and the others share its weight." trigger={<span><Trigger about={name} /></span>}>
      {() => (
        <div className="space-y-4">
          <p className="text-lg font-semibold tabular-nums text-ink">{part(p.score)}</p>
          <ul className="divide-y divide-border border-y border-border">
            {rows.map(([label, detail, weight, value]) => <li key={label} className="flex items-start justify-between gap-4 py-2.5 text-sm"><div><p className="font-medium text-ink">{label}, weight {weight}</p><p className="text-xs text-ink-muted">{detail}</p></div><span className="shrink-0 tabular-nums text-ink">{part(value)}</span></li>)}
          </ul>
          <WeightNote weights={weights} />
          <Sources schoolId={schoolId} rows={p.sources} frozen={frozen} />
        </div>
      )}
    </Modal>
  );
}

export function WeightNote({ weights: w }: { weights: ProgressWeights }) {
  return <p className="text-xs text-ink-muted">{w.confirmed ? "Weighting" : "Proposed weighting"}: activities {w.delivery}, evidence {w.evidence}, targets {w.targets}.{!w.confirmed && " FTSI has not confirmed it yet."}</p>;
}
