import { notFound } from "next/navigation";
import { SchoolActivities } from "@/components/workspace/school-activities";
import { isDemoMode } from "@/lib/env";

/** Available in Demo Mode. The live version is not connected to the database yet. */
export default async function Page({ params }: { params: Promise<{ schoolId: string }> }) {
  const p = await params;
  if (!isDemoMode()) notFound();
  return <SchoolActivities schoolId={p.schoolId} />;
}
