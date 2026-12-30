import { notFound } from "next/navigation";
import { SchoolActivity } from "@/components/workspace/school";
import { isDemoMode } from "@/lib/env";

/** Available in Demo Mode. The live version is not connected to the database yet. */
export default async function Page({ params }: { params: Promise<{ schoolId: string; activityId: string }> }) {
  const p = await params;
  if (!isDemoMode()) notFound();
  return <SchoolActivity schoolId={p.schoolId} id={p.activityId} />;
}
