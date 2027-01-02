import Link from "next/link";
import { PILLARS } from "@/lib/constants/pillars";
import { MESSAGES } from "@/lib/messages";
import { SiteMenu } from "./site-menu";

const footerLink = "inline-flex min-h-11 items-center text-sm text-night-muted hover:text-white hover:underline sm:min-h-9";

/** Header and footer of the pages anyone can open without signing in. */
export function PublicFrame({ children }: { children: React.ReactNode }) {
  return (
    <div className="public-site flex min-h-screen flex-col bg-surface">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[70] focus:rounded-md focus:bg-surface focus:px-4 focus:py-2.5 focus:text-sm focus:font-medium focus:text-primary focus:shadow-lg">Skip to content</a>
      <header className="no-print sticky top-[var(--banner-height,0px)] z-40 border-b border-border bg-surface">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
          <Link href="/" className="flex min-h-11 items-center gap-2.5">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-primary font-display text-sm font-bold text-white" aria-hidden>FT</span>
            <span className="leading-tight">
              <span className="block font-display text-base font-bold text-ink">FTSI</span>
              <span className="block text-xs text-ink-muted">{MESSAGES.brand.fullName}</span>
            </span>
          </Link>
          <SiteMenu />
        </div>
      </header>
      <main id="main" className="flex-1">{children}</main>
      <footer className="on-dark no-print bg-night text-white">
        <div className="mx-auto grid max-w-6xl gap-8 px-4 py-12 sm:px-6 md:grid-cols-[1.3fr_2fr_1fr]">
          <div className="space-y-2">
            <p className="font-display text-lg font-bold">FTSI</p>
            <p className="max-w-xs text-sm leading-relaxed text-night-muted">{MESSAGES.brand.fullName}, a programme of {MESSAGES.brand.organisation}.</p>
          </div>
          <nav aria-label="Pillars">
            <h2 className="mb-1 text-sm font-semibold">Six pillars</h2>
            <ul className="grid gap-x-6 sm:grid-cols-2">{PILLARS.map((p) => <li key={p.number}><Link href={`/pillars/${p.slug}`} className={footerLink}>{p.name}</Link></li>)}</ul>
          </nav>
          <nav aria-label="For schools">
            <h2 className="mb-1 text-sm font-semibold">For schools</h2>
            <ul>
              <li><Link href="/register" className={footerLink}>Register your school</Link></li>
              <li><Link href="/sign-in" className={footerLink}>Sign in</Link></li>
              <li><Link href="/#questions" className={footerLink}>Common questions</Link></li>
            </ul>
          </nav>
        </div>
        <p className="mx-auto max-w-6xl border-t border-night-soft px-4 py-5 text-xs text-night-muted sm:px-6">We keep student numbers only, never student names, photos or contact details.</p>
      </footer>
    </div>
  );
}
