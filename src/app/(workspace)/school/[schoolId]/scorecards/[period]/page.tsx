import { SchoolScorecard } from "@/components/workspace/school-scorecards";
import { isDemoMode } from "@/lib/env";
import { LiveSchool } from "@/lib/workspace/live/pages";

export default async function Page({ params }: { params: Promise<{ schoolId: string; period: string }> }) {
  const p = await params;
  const screen = <SchoolScorecard schoolId={p.schoolId} period={p.period} />;
  return isDemoMode() ? screen : <LiveSchool schoolId={p.schoolId} page="scorecards">{screen}</LiveSchool>;
}
