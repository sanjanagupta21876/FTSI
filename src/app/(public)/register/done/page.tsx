import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { CheckCircle2 } from "lucide-react";
import { isReference } from "@/features/registrations/types";

export const metadata: Metadata = { title: "Registration sent" };

export default async function RegistrationSentPage({ searchParams }: { searchParams: Promise<{ ref?: string | string[] }> }) {
  const { ref } = await searchParams;
  if (!isReference(ref)) redirect("/register");
  return (
    <div className="mx-auto max-w-2xl space-y-6 px-4 py-10 sm:px-6 sm:py-14">
      <CheckCircle2 className="h-10 w-10 text-success" aria-hidden />
      <div className="space-y-2">
        <h1 className="text-2xl font-semibold text-ink">Thank you. Your registration is sent.</h1>
        <p className="text-sm text-ink-muted">Keep this reference number. Quote it when you speak to FTSI.</p>
        <p className="text-2xl font-semibold tabular-nums text-ink">{ref}</p>
      </div>
      <section className="space-y-2 border-t border-border pt-5">
        <h2 className="text-base font-semibold text-ink">What happens next</h2>
        <p className="text-sm text-ink">FTSI will contact your school&apos;s Coordinator to book the readiness audit.</p>
        <p className="text-sm text-ink-muted">You do not need to prepare anything now.</p>
      </section>
      <Link href="/" className="inline-flex min-h-11 items-center text-sm font-medium text-primary hover:underline">Back to the home page</Link>
    </div>
  );
}
