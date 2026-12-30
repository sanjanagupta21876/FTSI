import { PeoplePage } from "@/components/workspace/people";
import { isDemoMode } from "@/lib/env";
import { LiveOffice } from "@/lib/workspace/live/pages";

export default function AdminUsersPage() {
  if (isDemoMode()) return <PeoplePage />;
  return <LiveOffice section="users"><PeoplePage /></LiveOffice>;
}
