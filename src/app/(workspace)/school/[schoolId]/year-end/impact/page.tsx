import { ImpactSummary } from "@/components/workspace/school-year-end";
import { isDemoMode } from "@/lib/env";
import { LiveSchool } from "@/lib/workspace/live/pages";

export default async function Page({ params }: { params: Promise<{ schoolId: string }> }) {
  const p = await params;
  const screen = <ImpactSummary schoolId={p.schoolId} />;
  return isDemoMode() ? screen : <LiveSchool schoolId={p.schoolId} page="year-end">{screen}</LiveSchool>;
}
