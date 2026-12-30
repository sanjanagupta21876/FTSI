import { SchoolCalendar } from "@/components/workspace/school-calendar";
import { isDemoMode } from "@/lib/env";
import { PhaseModulePage } from "@/components/shared/phase-module-page";

export default async function SchoolCalendarPage({ params }: { params: Promise<{ schoolId: string }> }) {
  const { schoolId } = await params;
  if (isDemoMode()) return <SchoolCalendar schoolId={schoolId} />;
  return (
    <PhaseModulePage
      title="Calendar & activities"
      description="Academic calendar, exam/holiday blocks, activity creation, readiness checks and mobile reporting."
      screenId="C05 / C06 / C07"
      phase="Phase 3 — Programme implementation"
      breadcrumbs={[{ label: "School", href: `/school/${schoolId}` }, { label: "Calendar" }]}
      backHref={`/school/${schoolId}`}
      details={[
        "BR-06 flags clashes with exam or holiday blocks and requires a written override.",
        "BR-07 enforces the four readiness checks before approval.",
        "Mobile-first activity report targets <= 5 min median completion with offline drafts.",
      ]}
    />
  );
}
