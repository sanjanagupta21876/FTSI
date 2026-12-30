import { AdminMentors } from "@/components/demo/admin-schools";
import { decideMentorAction, proposeMentorAction } from "@/features/mentors/actions";
import { MentorsPage } from "@/features/mentors/components/mentors-page";
import { getMentorBoard } from "@/features/mentors/queries";
import { requireInternalRole, sessionCan } from "@/lib/auth/guards";
import { todayInIndia } from "@/lib/dates";
import { isDemoMode } from "@/lib/env";

export default async function AdminMentorsPage() {
  if (isDemoMode()) return <AdminMentors />;
  const { session, permitted } = await requireInternalRole(["admin", "programme", "ops"]);
  if (!session || !permitted) return null;
  return (
    <MentorsPage
      board={await getMentorBoard()}
      may={{ propose: sessionCan(session, "mentor.propose"), decide: sessionCan(session, "mentor.decide") }}
      today={todayInIndia()}
      actions={{ proposeMentor: proposeMentorAction, decideMentor: decideMentorAction }}
    />
  );
}
