import Link from "next/link";
import { BrandPanel } from "@/components/public/brand-panel";
import { MESSAGES } from "@/lib/messages";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen grid lg:grid-cols-2 bg-surface-subtle">
      <BrandPanel
        title="Plan the year, run the activities and show what improved."
        text="One place for a school, its mentor and the FTSI team to work on the six pillars together."
        className="sticky top-[var(--banner-height,0px)] h-[calc(100dvh-var(--banner-height,0px))] self-start"
        top={<Brand dark />}
      />

      {/* Form column */}
      <div className="flex flex-col items-center justify-center p-6 sm:p-10">
        <div className="w-full max-w-md">
          <div className="mb-6 lg:hidden"><Brand /></div>
          {children}
        </div>
      </div>
    </div>
  );
}

function Brand({ dark }: { dark?: boolean }) {
  return (
    <Link href="/" className="inline-flex min-h-11 items-center gap-2.5">
      <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-md font-display text-sm font-bold ${dark ? "bg-accent text-night" : "bg-primary text-white"}`} aria-hidden>FT</span>
      <span className="leading-tight">
        <span className="block font-display text-base font-bold">FTSI</span>
        <span className={`block text-xs ${dark ? "text-night-muted" : "text-ink-muted"}`}>{MESSAGES.brand.fullName}</span>
      </span>
    </Link>
  );
}
