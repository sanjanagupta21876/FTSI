import { AdminAuditLog } from "@/components/demo/admin-people";
import { isDemoMode } from "@/lib/env";
import { LiveOffice } from "@/lib/workspace/live/pages";

export default function Page() {
  return isDemoMode() ? <AdminAuditLog /> : <LiveOffice section="audit-log"><AdminAuditLog /></LiveOffice>;
}
