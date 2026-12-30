/**
 * Single transactional email interface (Blueprint Section 2.1).
 * Provider implementation is selected via EMAIL_PROVIDER env var.
 * Rule: Emails carry item name and link ONLY — never student data or school performance values.
 */
export type EmailMessage = {
  to: string;
  subject: string;
  text: string;
  html?: string;
};

export type EmailSendResult = {
  ok: boolean;
  providerMessageId?: string;
  error?: string;
};

export interface EmailProvider {
  send(message: EmailMessage): Promise<EmailSendResult>;
}

class ConsoleEmailProvider implements EmailProvider {
  async send(message: EmailMessage): Promise<EmailSendResult> {
    console.info("[email:console]", {
      to: message.to.replace(/(.{2}).+(@.+)/, "$1***$2"),
      subject: message.subject,
    });
    return { ok: true, providerMessageId: `console-${Date.now()}` };
  }
}

/** https://resend.com/docs/api-reference/emails/send-email */
class ResendEmailProvider implements EmailProvider {
  constructor(private readonly key: string, private readonly from: string) {}
  async send(message: EmailMessage): Promise<EmailSendResult> {
    try {
      const response = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: { Authorization: `Bearer ${this.key}`, "Content-Type": "application/json" },
        body: JSON.stringify({ from: this.from, to: [message.to], subject: message.subject, text: message.text, ...(message.html ? { html: message.html } : {}) }),
        signal: AbortSignal.timeout(10_000),
      });
      const body = (await response.json().catch(() => ({}))) as { id?: string; name?: string };
      return response.ok ? { ok: true, providerMessageId: body.id } : { ok: false, error: `${response.status} ${body.name ?? ""}`.trim() };
    } catch (error) {
      return { ok: false, error: error instanceof Error ? error.name : "unknown" };
    }
  }
}

const settings = () => ({
  provider: process.env.EMAIL_PROVIDER?.trim().toLowerCase() || "console",
  key: process.env.EMAIL_API_KEY?.trim() ?? "",
  from: process.env.EMAIL_FROM?.trim() ?? "",
});

/** False when no real provider is set up. Screens then offer a link to copy and never say an email was sent. */
export function isEmailReady(): boolean {
  const { provider, key, from } = settings();
  return provider === "resend" && !!key && !!from;
}

export function getEmailProvider(): EmailProvider {
  const { key, from } = settings();
  return isEmailReady() ? new ResendEmailProvider(key, from) : new ConsoleEmailProvider();
}
