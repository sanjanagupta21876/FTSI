import { AuditResult } from "@/components/workspace/school-audit";
import { isDemoMode } from "@/lib/env";
import { LiveSchool } from "@/lib/workspace/live/pages";

export default async function AuditResultPage({ params, searchParams }: { params: Promise<{ schoolId: string }>; searchParams: Promise<{ set?: string }> }) {
  const [{ schoolId }, { set }] = await Promise.all([params, searchParams]);
  const result = <AuditResult schoolId={schoolId} kind={set === "march" ? "endline" : "baseline"} />;
  return isDemoMode() ? result : <LiveSchool schoolId={schoolId} page="audit">{result}</LiveSchool>;
}
