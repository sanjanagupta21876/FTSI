import { SchoolScorecard } from "@/components/workspace/school";
import { isDemoMode } from "@/lib/env";
import { PhaseModulePage } from "@/components/shared/phase-module-page";

export default async function SchoolScorecardPage({
  params,
}: {
  params: Promise<{ schoolId: string; period: string }>;
}) {
  const { schoolId, period } = await params;
  if (isDemoMode()) return <SchoolScorecard schoolId={schoolId} period={period} />;
  return (
    <PhaseModulePage
      title={`Quarterly scorecard (${period.toUpperCase()})`}
      description="Seven performance areas with numerators, denominators, Principal's four questions and dual sign-off."
      screenId="C12"
      phase="Phase 5 — Performance"
      breadcrumbs={[
        { label: "School", href: `/school/${schoolId}` },
        { label: `Scorecard ${period.toUpperCase()}` },
      ]}
      backHref={`/school/${schoolId}`}
      details={[
        "Uses pure calculation engine (src/features/scorecards/calculations.ts) verified against Section 12.3.",
        "Zero denominator displays 'Not enough data', never 0%.",
        "Dual Principal + Mentor sign-off required before Programme Director release.",
      ]}
    />
  );
}
