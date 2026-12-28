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

export function getEmailProvider(): EmailProvider {
  const provider = process.env.EMAIL_PROVIDER?.trim().toLowerCase() || "console";
  switch (provider) {
    case "console":
    default:
      return new ConsoleEmailProvider();
  }
}
