"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Compass, RotateCcw, Sparkles } from "lucide-react";
import { useDemo } from "@/lib/demo/store";
import type { AppRole } from "@/lib/constants/roles";

const DEMO_ROLES: Array<{ role: AppRole; label: string; href: string; schoolId?: string }> = [
  { role: "admin", label: "Admin (Merapath)", href: "/admin" },
  { role: "programme", label: "Programme Director", href: "/admin/scorecards" },
  { role: "ops", label: "Programme Operations", href: "/admin/schools" },
  { role: "mentor", label: "FTSI Mentor (Dr. Meera)", href: "/mentor" },
  { role: "principal", label: "Principal — Horizon", href: "/school/sch-horizon", schoolId: "sch-horizon" },
  { role: "coordinator", label: "Coordinator — Horizon", href: "/school/sch-horizon", schoolId: "sch-horizon" },
  { role: "pillar_lead", label: "Pillar Lead — Horizon", href: "/school/sch-horizon/plan", schoolId: "sch-horizon" },
  { role: "teacher", label: "Teacher — Horizon", href: "/school/sch-horizon/calendar", schoolId: "sch-horizon" },
];

export function DemoBanner() {
  const { isDemoEnabled, state, setActiveRole, resetDemo } = useDemo();
  const router = useRouter();
  const [confirmReset, setConfirmReset] = React.useState(false);

  if (!isDemoEnabled) return null;

  const handleRoleChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const selected = DEMO_ROLES.find((r) => r.role === e.target.value);
    if (!selected) return;
    setActiveRole(selected.role, selected.schoolId);
    router.push(selected.href);
  };

  const handleReset = () => {
    if (!confirmReset) {
      setConfirmReset(true);
      setTimeout(() => setConfirmReset(false), 3500);
      return;
    }
    resetDemo();
    setConfirmReset(false);
    router.refresh();
  };

  return (
    <div
      role="region"
      aria-label="Demonstration mode controls"
      className="no-print sticky top-0 z-50 border-b border-attention/30 bg-[#FFF8EB] text-ink"
    >
      <div className="mx-auto flex flex-wrap items-center justify-between gap-2 px-3 py-1.5 sm:px-5 text-xs">
        <div className="flex items-center gap-2 min-w-0">
          <span className="inline-flex items-center gap-1 rounded bg-attention px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-white shrink-0">
            <Sparkles className="h-3 w-3" aria-hidden />
            Demo mode
          </span>
          <span className="hidden md:inline text-ink-muted truncate">
            Fictional sample data — changes persist only in this browser session.
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <label className="flex items-center gap-1.5">
            <span className="hidden sm:inline text-ink-muted font-medium">View as:</span>
            <select
              aria-label="Switch demo role"
              value={state.activeRole}
              onChange={handleRoleChange}
              className="h-7 rounded border border-attention/35 bg-surface px-2 text-xs font-medium text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
              {DEMO_ROLES.map((opt) => (
                <option key={opt.role} value={opt.role}>
                  {opt.label}
                </option>
              ))}
            </select>
          </label>

          <Link
            href="/demo"
            className="inline-flex h-7 items-center gap-1 rounded border border-primary/25 bg-primary-soft px-2.5 text-xs font-medium text-primary hover:bg-[#e1eaf6] transition-colors"
          >
            <Compass className="h-3.5 w-3.5" aria-hidden />
            <span>Demo guide</span>
          </Link>

          <button
            type="button"
            onClick={handleReset}
            className="inline-flex h-7 items-center gap-1 rounded border border-border bg-surface px-2 text-xs font-medium text-ink-muted hover:text-ink hover:bg-surface-subtle transition-colors"
            title="Reset sample data back to initial state"
          >
            <RotateCcw className="h-3 w-3" aria-hidden />
            <span>{confirmReset ? "Click to confirm" : "Reset"}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
