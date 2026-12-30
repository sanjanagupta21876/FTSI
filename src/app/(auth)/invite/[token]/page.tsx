import type { Metadata } from "next";
import Link from "next/link";
import { ConfigBanner } from "@/components/shared/banners";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { AddRoleForm, AnotherAccountForm, JoinForm } from "@/features/auth/components/join-forms";
import { invitationProblem, readInvitation } from "@/features/auth/invitation";
import { ROLE_META } from "@/lib/constants/roles";
import { createServerSupabaseClient } from "@/lib/database/server";
import { isSupabaseConfigured } from "@/lib/env";

// The link is private, so other sites must not receive it.
export const metadata: Metadata = { title: "Join FTSI OS", referrer: "no-referrer", robots: { index: false } };

function Panel({ title, message, children }: { title: string; message: string; children?: React.ReactNode }) {
  return (
    <Card>
      <CardContent className="space-y-5 p-6 sm:p-7">
        <div className="space-y-1.5">
          <h1 className="text-lg font-semibold text-ink">{title}</h1>
          <p className="text-sm leading-relaxed text-ink-muted">{message}</p>
        </div>
        {children}
      </CardContent>
    </Card>
  );
}

export default async function AcceptInvitePage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  if (!isSupabaseConfigured()) return <ConfigBanner />;
  const invitation = await readInvitation(token);
  if (invitation.state !== "open") {
    const { title, message } = invitationProblem(invitation.state);
    return <Panel title={title} message={message}><Button asChild className="w-full"><Link href="/sign-in">Go to sign in</Link></Button></Panel>;
  }

  const as = `${ROLE_META[invitation.role].label}${invitation.schoolName ? ` at ${invitation.schoolName}` : ""}`;
  const { data } = await (await createServerSupabaseClient())!.auth.getUser();
  const signedInAs = data.user?.email?.toLowerCase();
  if (signedInAs === invitation.email.toLowerCase()) return <Panel title="Add a role to your account" message={`You are invited as ${as}.`}><AddRoleForm token={token} /></Panel>;
  if (signedInAs) return <Panel title="You are signed in with a different address" message={`This invitation is for ${invitation.email}. You are signed in as ${signedInAs}.`}><AnotherAccountForm /></Panel>;
  if (invitation.hasAccount)
    return (
      <Panel title="You already have an account" message={`You are invited as ${as}. Sign in as ${invitation.email} to add this role.`}>
        <Button asChild className="w-full"><Link href={`/sign-in?next=${encodeURIComponent(`/invite/${token}`)}`}>Sign in</Link></Button>
      </Panel>
    );
  return <Panel title="Welcome to FTSI OS" message={`You are invited as ${as}. Choose a password to join.`}><JoinForm token={token} email={invitation.email} fullName={invitation.fullName ?? ""} /></Panel>;
}
