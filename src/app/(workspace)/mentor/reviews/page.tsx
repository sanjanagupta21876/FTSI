import { MentorReviews } from "@/components/workspace/mentor";
import { isDemoMode } from "@/lib/env";
import { LiveMentor } from "@/lib/workspace/live/pages";

export default function Page() {
  return isDemoMode() ? <MentorReviews /> : <LiveMentor><MentorReviews /></LiveMentor>;
}
