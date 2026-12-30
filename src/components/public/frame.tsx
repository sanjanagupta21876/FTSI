import Link from "next/link";
import { Button } from "@/components/ui/button";
import { MESSAGES } from "@/lib/messages";

/** Header and footer of the pages anyone can open without signing in. */
export function PublicFrame({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col bg-surface">
      <header className="border-b border-border">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <Link href="/" className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-md bg-primary text-xs font-semibold text-white" aria-hidden>FT</span>
            <span className="leading-tight">
              <span className="block text-sm font-semibold text-ink">{MESSAGES.brand.name}</span>
              <span className="block text-xs text-ink-muted">{MESSAGES.brand.organisation}</span>
            </span>
          </Link>
          <Button asChild variant="ghost" size="sm"><Link href="/sign-in">Sign in</Link></Button>
        </div>
      </header>
      <main className="flex-1">{children}</main>
      <footer className="border-t border-border">
        <p className="mx-auto max-w-5xl px-4 py-5 text-xs text-ink-muted sm:px-6">We keep student numbers only, never student names, photos or contact details.</p>
      </footer>
    </div>
  );
}
