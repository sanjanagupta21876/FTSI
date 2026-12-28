/**
 * Counts-and-links privacy guard. Free text and links must never carry personal contact details.
 * This catches the obvious cases; people still see the written hint beside each free-text field.
 */
const EMAIL = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i;
const INDIAN_MOBILE = /(?:\+?91[\s-]?)?[6-9]\d{4}[\s-]?\d{5}(?!\d)/;

export function findPersonalContact(text: string): "email" | "phone" | null {
  if (EMAIL.test(text)) return "email";
  if (INDIAN_MOBILE.test(text)) return "phone";
  return null;
}

/** Accept only well-formed https links to a public host, with no embedded credentials. */
export function isSafeEvidenceUrl(value: string): boolean {
  try {
    const url = new URL(value.trim());
    return (
      url.protocol === "https:" &&
      !url.username &&
      !url.password &&
      /^[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}$/i.test(url.hostname)
    );
  } catch {
    return false;
  }
}
