import { MentorCheckIn } from "@/components/workspace/mentor";
import { isDemoMode } from "@/lib/env";
import { LiveMentor } from "@/lib/workspace/live/pages";

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return isDemoMode() ? <MentorCheckIn schoolId={id} /> : <LiveMentor schoolId={id}><MentorCheckIn schoolId={id} /></LiveMentor>;
}
