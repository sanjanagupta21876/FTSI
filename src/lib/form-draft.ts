/**
 * Unsent form entries, kept in this browser tab only. They are removed after sending and at sign-out.
 */
const PREFIX = "ftsi_draft:";
export type Draft = Array<[name: string, value: string]>;

export function readDraft(key: string): Draft | null {
  try {
    const parsed: unknown = JSON.parse(window.sessionStorage.getItem(PREFIX + key) ?? "null");
    const isEntry = (e: unknown): e is [string, string] => Array.isArray(e) && typeof e[0] === "string" && typeof e[1] === "string";
    return Array.isArray(parsed) ? parsed.filter(isEntry) : null;
  } catch {
    return null;
  }
}

export const draftValue = (key: string, name: string): string | undefined => readDraft(key)?.find(([n]) => n === name)?.[1];

export function saveDraft(key: string, data: FormData): void {
  const entries = [...data.entries()].filter((e): e is [string, string] => typeof e[1] === "string");
  try {
    window.sessionStorage.setItem(PREFIX + key, JSON.stringify(entries));
  } catch {
    // Storage is blocked or full. The form still works, but a refresh will clear it.
  }
}

export function clearDraft(key: string): void {
  try {
    window.sessionStorage.removeItem(PREFIX + key);
  } catch {
    // Nothing was stored.
  }
}

export function clearAllDrafts(): void {
  try {
    for (const key of Object.keys(window.sessionStorage)) if (key.startsWith(PREFIX)) window.sessionStorage.removeItem(key);
  } catch {
    // Nothing was stored.
  }
}

/** Put saved entries back into uncontrolled fields. Repeated names are matched in order. */
export function fillForm(form: HTMLFormElement, draft: Draft): void {
  const values = new Map<string, string[]>();
  for (const [name, value] of draft) values.set(name, [...(values.get(name) ?? []), value]);
  for (const el of Array.from(form.elements)) {
    if (el instanceof HTMLInputElement && (el.type === "checkbox" || el.type === "radio")) {
      if (el.name) el.checked = values.get(el.name)?.includes(el.value) ?? false;
    } else if (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement || el instanceof HTMLSelectElement) {
      const next = values.get(el.name)?.shift();
      if (next !== undefined) el.value = next;
    }
  }
  // Tells anything that watches the form, such as a running total.
  form.dispatchEvent(new Event("input"));
}
