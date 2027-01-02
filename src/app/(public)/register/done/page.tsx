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
        <ol className="list-decimal space-y-1 pl-5 text-sm text-ink">
          <li>FTSI reads your registration and may ask you a question.</li>
          <li>When it is approved, your Principal and Coordinator are invited to open their accounts.</li>
          <li>The school and Merapath sign an MOU, and your team does a short online induction.</li>
          <li>The readiness audit follows.</li>
        </ol>
        <p className="text-sm"><Link href={`/register/status?ref=${ref}`} className="inline-flex min-h-11 items-center font-medium text-primary hover:underline">Check your registration at any time</Link></p>
      </section>
      <Link href="/" className="inline-flex min-h-11 items-center text-sm font-medium text-primary hover:underline">Back to the home page</Link>
    </div>
  );
}
