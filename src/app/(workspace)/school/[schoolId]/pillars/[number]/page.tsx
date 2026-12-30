import { notFound } from "next/navigation";
import { SchoolPillar } from "@/components/workspace/school";
import { isDemoMode } from "@/lib/env";

/** Available in Demo Mode. The live version is not connected to the database yet. */
export default async function Page({ params }: { params: Promise<{ schoolId: string; number: string }> }) {
  const p = await params;
  if (!isDemoMode()) notFound();
  return <SchoolPillar schoolId={p.schoolId} number={Number(p.number)} />;
}
