import type { EmailMessage, EmailSendResult } from "@/lib/email";

export type Digest = { email: string; ids: string[]; items: Array<{ title: string; path: string }> };

/** The daily summary. It carries the name of each item and a link, and nothing else. */
export function digestEmail(digest: Digest, appUrl: string): EmailMessage {
  const base = appUrl.replace(/\/$/, "");
  const lines = digest.items.map((i) => `${i.title}\n${base}${i.path.startsWith("/") ? i.path : "/notifications"}`);
  return { to: digest.email, subject: "Your FTSI items for today", text: `${lines.join("\n\n")}\n\nChange this email: ${base}/profile` };
}

export type DigestSteps = {
  claim: () => Promise<Digest[]>;
  release: (ids: string[]) => Promise<void>;
  send: (message: EmailMessage) => Promise<EmailSendResult>;
  /** False when the job is running out of time. The rest waits for the next run. */
  mayContinue: () => boolean;
};

/** Sends the claimed summaries one after another. One that fails goes back, so the next run tries it again. */
export async function sendDigests(steps: DigestSteps, appUrl: string): Promise<{ sent: number; failed: number }> {
  const result = { sent: 0, failed: 0 };
  while (steps.mayContinue()) {
    const batch = await steps.claim();
    if (!batch.length) break;
    const failedBefore = result.failed;
    for (const digest of batch) {
      const { ok } = steps.mayContinue() ? await steps.send(digestEmail(digest, appUrl)) : { ok: false };
      if (ok) result.sent += 1;
      else {
        result.failed += 1;
        await steps.release(digest.ids);
      }
    }
    // Released items would be claimed again at once.
    if (result.failed > failedBefore) break;
  }
  return result;
}
