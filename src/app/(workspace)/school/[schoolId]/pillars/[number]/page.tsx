import { SchoolPillar } from "@/components/workspace/school";
import { isDemoMode } from "@/lib/env";
import { LiveSchool } from "@/lib/workspace/live/pages";

export default async function Page({ params }: { params: Promise<{ schoolId: string; number: string }> }) {
  const p = await params;
  const screen = <SchoolPillar schoolId={p.schoolId} number={Number(p.number)} />;
  return isDemoMode() ? screen : <LiveSchool schoolId={p.schoolId} page="pillars">{screen}</LiveSchool>;
}
