import { SchoolCalendar } from "@/components/workspace/school-calendar";
import { isDemoMode } from "@/lib/env";
import { LiveSchool } from "@/lib/workspace/live/pages";

export default async function SchoolCalendarPage({ params }: { params: Promise<{ schoolId: string }> }) {
  const { schoolId } = await params;
  if (isDemoMode()) return <SchoolCalendar schoolId={schoolId} />;
  return <LiveSchool schoolId={schoolId} page="calendar"><SchoolCalendar schoolId={schoolId} /></LiveSchool>;
}
