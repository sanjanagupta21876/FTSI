import { MentorSchool } from "@/components/workspace/mentor";
import { isDemoMode } from "@/lib/env";
import { LiveMentor } from "@/lib/workspace/live/pages";

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return isDemoMode() ? <MentorSchool schoolId={id} /> : <LiveMentor schoolId={id}><MentorSchool schoolId={id} /></LiveMentor>;
}
