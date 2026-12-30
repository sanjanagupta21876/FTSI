"use client";

import { useRouter } from "next/navigation";
import { PageHeader } from "@/components/shared/page-header";
import { Button } from "@/components/ui/button";
import { useDemo } from "@/lib/demo/store";
import type { ActingAs } from "@/lib/workspace/types";

const admin: ActingAs = { userId: "u-admin", role: "admin", schoolId: null };
const mentor: ActingAs = { userId: "u-mentor-1", role: "mentor", schoolId: null };
const principal: ActingAs = { userId: "u-h-principal", role: "principal", schoolId: "sch-horizon" };
const base = "/school/sch-horizon";
const STEPS: Array<[title: string, who: string, session: ActingAs, href: string]> = [
  ["Programme dashboard", "Admin", admin, "/admin"],
  ["School management", "Admin", admin, "/admin/schools"],
  ["School profile", "Admin", admin, "/admin/schools/sch-horizon"],
  ["Six pillars", "Principal", principal, base],
  ["Readiness audit", "Principal", principal, `${base}/audit`],
  ["Year plan", "Principal", principal, `${base}/plan`],
  ["Activities", "Principal", principal, `${base}/activities`],
  ["Evidence", "Principal", principal, `${base}/evidence`],
  ["Mentor workspace", "Mentor", mentor, "/mentor"],
  ["Review pending reports", "Mentor", mentor, "/mentor/reviews"],
  ["School dashboard", "Principal", principal, base],
  ["Scorecards", "Principal", principal, `${base}/scorecards`],
  ["Improvement recommendations", "Mentor", mentor, "/mentor/schools/sch-northstar"],
];

export function DemoGuide() {
  const { enter } = useDemo();
  const router = useRouter();
  return (
    <main className="mx-auto max-w-3xl px-4 py-8">
      <PageHeader title="Demo guide" description="Each step signs you in to the right demo account and opens the page. Use Guide in the top bar to return." />
      <ol className="divide-y divide-border rounded-lg border border-border bg-surface">
        {STEPS.map(([title, who, session, href], i) => (
          <li key={title} className="flex items-center justify-between gap-3 px-4 py-3">
            <div><p className="text-sm font-medium text-ink">{i + 1}. {title}</p><p className="text-xs text-ink-muted">{who}</p></div>
            <Button size="sm" variant="secondary" onClick={() => { if (enter(session)) router.push(href); }}>Open</Button>
          </li>
        ))}
      </ol>
    </main>
  );
}
