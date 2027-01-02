import { AdminMous } from "@/components/workspace/mou";
import { isDemoMode } from "@/lib/env";
import { LiveOffice } from "@/lib/workspace/live/pages";

export default function Page() {
  return isDemoMode() ? <AdminMous /> : <LiveOffice section="mous"><AdminMous /></LiveOffice>;
}
