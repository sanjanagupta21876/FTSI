import Link from "next/link";
import { ArrowRight, CheckCircle2, Compass, ShieldCheck } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { PageHeader } from "@/components/shared/page-header";
import { isDemoMode } from "@/lib/env";

const STEPS = [
  {
    n: 1,
    title: "FTSI OS Overview & Role Switcher",
    desc: "See all eight role-based workspaces (Merapath Admin, Director, Ops, Mentor, Principal, Coordinator, Pillar Lead, Teacher) with strict scope separation.",
    href: "/workspaces",
    roleHint: "All roles",
    highlight: "Workspace selector",
  },
  {
    n: 2,
    title: "Merapath Admin Dashboard",
    desc: "Programme-wide view of active schools, onboarding queues, mentor proposals, pending invitations and dual-signed scorecards ready for release.",
    href: "/admin",
    roleHint: "Admin / Director / Ops",
    highlight: "A01 Overview",
  },
  {
    n: 3,
    title: "School Management & BR-01 Activation",
    desc: "Search/filter schools, create a new school, and inspect Deccan Valley Academy where missing mandatory onboarding blocks activation (BR-01).",
    href: "/admin/schools/sch-deccan",
    roleHint: "Programme Operations",
    highlight: "A02 / A03 Onboarding",
  },
  {
    n: 4,
    title: "School Six-Pillar Progress",
    desc: "Open Horizon Public School to view the eight-stage implementation journey, connected six pillars, pending approvals and live activity counts.",
    href: "/school/sch-horizon",
    roleHint: "Principal / Coordinator",
    highlight: "C01 School Home",
  },
  {
    n: 5,
    title: "Readiness Audit & Baseline Locking",
    desc: "Review Horizon's locked baseline (16/24 Growing) or open Northstar's draft audit to answer questions (noting required Partly/No notes) and test BR-03.",
    href: "/school/sch-northstar/audit",
    roleHint: "Coordinator & Mentor",
    highlight: "C03 Readiness Audit",
  },
  {
    n: 6,
    title: "Annual Planning & Targets",
    desc: "Inspect suggested vs agreed targets for all 18 indicators across 6 pillars, or switch to Saraswati Vidya Mandir to approve or return its submitted plan.",
    href: "/school/sch-saraswati/plan",
    roleHint: "Coordinator & Principal",
    highlight: "C04 Year Plan",
  },
  {
    n: 7,
    title: "Activity Management & Mobile Reporting",
    desc: "Create an activity with the 4 readiness checks (BR-07) and submit a mobile-first report with auto-calculated total attendance (BR-09).",
    href: "/school/sch-horizon/calendar",
    roleHint: "Teacher / Pillar Lead",
    highlight: "C05 / C06 / C07",
  },
  {
    n: 8,
    title: "28-Item Evidence Pack (Counts & Links Only)",
    desc: "Browse all 28 evidence checklist items, add school-held https:// links enforcing student-media consent (BR-10), and see accepted vs returned items.",
    href: "/school/sch-horizon/evidence",
    roleHint: "Coordinator & Mentor",
    highlight: "C09 Evidence Pack",
  },
  {
    n: 9,
    title: "Mentor Monitoring, Reviews & Check-ins",
    desc: "Triage assigned schools sorted by support need, accept or return submitted reports/evidence with a reason, and log weekly check-ins with follow-up actions.",
    href: "/mentor",
    roleHint: "FTSI Mentor",
    highlight: "M01–M04 Workspace",
  },
  {
    n: 10,
    title: "Quarterly Scorecard & Immutable Release",
    desc: "Verify all 7 live-calculated performance areas (weighted quiz averages, zero-denominator guard), Principal's 4 questions, dual sign-off and Director release (BR-13).",
    href: "/school/sch-horizon/scorecards/q1",
    roleHint: "Principal, Mentor & Director",
    highlight: "C12 & A06 Scorecard",
  },
];

export default function DemoGuidePage() {
  const demo = isDemoMode();

  return (
    <div className="min-h-screen bg-surface-subtle">
      <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6">
        <PageHeader
          title="Executive demonstration guide"
          description="A guided 10-step walkthrough covering FTSI OS from Merapath oversight through school delivery, mentor reviews and signed quarterly scorecards."
          breadcrumbs={[
            { label: "Workspaces", href: "/workspaces" },
            { label: "Demo guide" },
          ]}
          actions={
            <Button asChild size="sm">
              <Link href="/admin">
                Start at Admin overview
                <ArrowRight className="h-4 w-4" />
              </Link>
            </Button>
          }
        />

        <div className="mb-6 flex items-start gap-3 rounded-lg border border-primary/20 bg-primary-soft/60 px-4 py-3 text-sm">
          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
          <div className="space-y-0.5">
            <p className="font-medium text-ink">
              {demo ? "Running in isolated Demo Mode" : "Demo Mode is currently disabled"}
            </p>
            <p className="text-xs text-ink-muted leading-relaxed">
              All schools, people, activities and evidence shown in Demo Mode are fictional and contain zero student personal information. Every interactive mutation updates your browser session immediately — use the <strong>Reset</strong> button in the top bar anytime before a new presentation.
            </p>
          </div>
        </div>

        <div className="space-y-3">
          {STEPS.map((step) => (
            <Card key={step.n} className="transition-colors hover:border-primary/40">
              <CardContent className="p-4 sm:p-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-start gap-3.5 min-w-0">
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-primary text-white text-xs font-semibold">
                    {step.n}
                  </div>
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-sm sm:text-base font-semibold text-ink">{step.title}</h2>
                      <Badge variant="neutral">{step.highlight}</Badge>
                      <Badge variant="primary">{step.roleHint}</Badge>
                    </div>
                    <p className="text-xs sm:text-sm text-ink-muted leading-relaxed">{step.desc}</p>
                  </div>
                </div>
                <Button asChild variant="secondary" size="sm" className="shrink-0">
                  <Link href={step.href}>
                    Open
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </Button>
              </CardContent>
            </Card>
          ))}
        </div>

        <div className="mt-8 grid gap-4 sm:grid-cols-2">
          <Card>
            <CardContent className="p-4 space-y-1.5">
              <p className="flex items-center gap-1.5 text-sm font-semibold text-ink">
                <Compass className="h-4 w-4 text-primary" />
                Live rules you can trigger during the demo
              </p>
              <ul className="space-y-1 text-xs text-ink-muted">
                <li>• <strong>BR-01</strong>: Try activating Deccan Valley Academy before approving its mentor.</li>
                <li>• <strong>BR-03</strong>: Try locking Northstar&apos;s audit before all 18 answers exist.</li>
                <li>• <strong>BR-07</strong>: Submit a new activity without checking all 4 readiness checks.</li>
                <li>• <strong>BR-10</strong>: Try adding student media evidence without consent or https:// link.</li>
                <li>• <strong>BR-13</strong>: Release Horizon&apos;s Q1 scorecard from Director score release screen.</li>
              </ul>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4 space-y-1.5">
              <p className="flex items-center gap-1.5 text-sm font-semibold text-ink">
                <CheckCircle2 className="h-4 w-4 text-success" />
                Zero student PII enforced
              </p>
              <p className="text-xs text-ink-muted leading-relaxed">
                Throughout the demo you will see only aggregate student counts (boys, girls, teachers, guests) and school-held <code className="font-mono">https://</code> links. No student names, photos, phone numbers or login accounts exist anywhere in Release 1.
              </p>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
