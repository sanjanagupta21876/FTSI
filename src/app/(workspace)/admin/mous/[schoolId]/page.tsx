import { AdminMou } from "@/components/workspace/mou";
import { isDemoMode } from "@/lib/env";
import { LiveOffice } from "@/lib/workspace/live/pages";

export default async function Page({ params }: { params: Promise<{ schoolId: string }> }) {
  const { schoolId } = await params;
  return isDemoMode() ? <AdminMou schoolId={schoolId} /> : <LiveOffice section="mous"><AdminMou schoolId={schoolId} /></LiveOffice>;
}
