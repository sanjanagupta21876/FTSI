import { AdminOrientation } from "@/components/workspace/induction";
import { isDemoMode } from "@/lib/env";
import { LiveOffice } from "@/lib/workspace/live/pages";

export default function Page() {
  return isDemoMode() ? <AdminOrientation /> : <LiveOffice section="orientation"><AdminOrientation /></LiveOffice>;
}
