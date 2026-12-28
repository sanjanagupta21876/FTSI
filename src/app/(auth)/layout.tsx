import { ShieldCheck } from "lucide-react";
import { MESSAGES } from "@/lib/messages";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen grid lg:grid-cols-2 bg-surface-subtle">
      {/* Institutional left panel */}
      <div className="hidden lg:flex flex-col justify-between bg-[#14253B] text-white p-12">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary text-white font-semibold text-sm border border-white/20">
            FT
          </div>
          <div className="leading-tight">
            <p className="text-base font-semibold tracking-tight">{MESSAGES.brand.name}</p>
            <p className="text-xs text-white/70">{MESSAGES.brand.organisation}</p>
          </div>
        </div>

        <div className="max-w-md space-y-5">
          <p className="text-xs font-medium uppercase tracking-widest text-white/60">
            {MESSAGES.brand.fullName}
          </p>
          <h1 className="text-3xl font-semibold tracking-tight leading-snug">
            One operating system for multi-school programme implementation.
          </h1>
          <p className="text-sm text-white/75 leading-relaxed">
            Manage school onboarding, six-pillar readiness audits, annual planning, activity reporting, evidence verification, mentor reviews and signed quarterly scorecards — with strict school-level data isolation.
          </p>
          <div className="pt-4 grid grid-cols-3 gap-4 border-t border-white/15">
            <div>
              <p className="text-xl font-semibold">6</p>
              <p className="text-xs text-white/65">Connected pillars</p>
            </div>
            <div>
              <p className="text-xl font-semibold">8</p>
              <p className="text-xs text-white/65">Role workspaces</p>
            </div>
            <div>
              <p className="text-xl font-semibold">0</p>
              <p className="text-xs text-white/65">Student PII stored</p>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 text-xs text-white/65">
          <ShieldCheck className="h-4 w-4 text-white/80" />
          <span>Release 1 follows counts-and-links student privacy standards.</span>
        </div>
      </div>

      {/* Form column */}
      <div className="flex flex-col items-center justify-center p-6 sm:p-10">
        <div className="w-full max-w-md">
          <div className="mb-6 flex items-center gap-2.5 lg:hidden">
            <div className="flex h-9 w-9 items-center justify-center rounded-md bg-primary text-white font-semibold text-xs">
              FT
            </div>
            <div className="leading-tight">
              <p className="text-sm font-semibold text-ink">{MESSAGES.brand.name}</p>
              <p className="text-xs text-ink-muted">{MESSAGES.brand.organisation}</p>
            </div>
          </div>
          {children}
        </div>
      </div>
    </div>
  );
}
