import { MentorHome } from "@/components/workspace/home/mentor";
import { isDemoMode } from "@/lib/env";
import { LiveMentor } from "@/lib/workspace/live/pages";

export default function Page() {
  return isDemoMode() ? <MentorHome /> : <LiveMentor><MentorHome /></LiveMentor>;
}
