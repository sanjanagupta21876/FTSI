import { notFound } from "next/navigation";
import { ActivityFormPage } from "@/components/workspace/school-forms";
import { isDemoMode } from "@/lib/env";

/** Available in Demo Mode. The live version is not connected to the database yet. */
export default async function Page({ params }: { params: Promise<{ schoolId: string; activityId: string }> }) {
  const p = await params;
  if (!isDemoMode()) notFound();
  return <ActivityFormPage schoolId={p.schoolId} activityId={p.activityId} />;
}
