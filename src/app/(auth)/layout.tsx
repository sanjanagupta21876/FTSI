import { ShieldCheck } from "lucide-react";
import { MESSAGES } from "@/lib/messages";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen grid lg:grid-cols-2 bg-surface-subtle">
      {/* Institutional left panel */}
      <div className="hidden lg:flex flex-col justify-between bg-primary-hover text-white p-12">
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
          <p className="text-xs font-medium uppercase tracking-widest text-white/75">
            {MESSAGES.brand.fullName}
          </p>
          <p className="font-display text-3xl font-semibold tracking-tight leading-snug">
            Plan the year, run the activities and show what improved.
          </p>
          <p className="text-sm text-white/75 leading-relaxed">
            One place for a school, its mentor and the FTSI team to work on the six pillars together.
          </p>
        </div>

        <div className="flex items-center gap-2 text-xs text-white/75">
          <ShieldCheck className="h-4 w-4 shrink-0 text-white/80" aria-hidden />
          <span>We keep student numbers only, never student names, photos or contact details.</span>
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
