import { createBrowserSupabaseClient } from "@/lib/database/client";
import type { Outcome } from "@/lib/outcome";
import { MOU_FILE_LIMIT } from "./mou";
import type { MouFileRecord, MouRecord } from "./types";

/** Empty when the file is a PDF of an allowed size. The name can lie, so the first bytes are read too. */
export async function pdfProblem(file: File | null): Promise<string> {
  if (!file?.size) return "Choose the signed PDF.";
  if (file.size > MOU_FILE_LIMIT) return "The file is larger than 10 MB. Scan it again at a lower quality.";
  return (await file.slice(0, 5).text()) === "%PDF-" ? "" : "This is not a PDF. Scan or save the signed MOU as a PDF.";
}

/**
 * Puts a signed PDF in the private `mou` bucket. The bucket's own rules decide who may do so. The caller
 * then names the path in `fileMou`, which checks the file again.
 */
export async function storeMouFile(mou: MouRecord, file: File): Promise<{ path: string } | { problem: string }> {
  const path = `${mou.schoolId}/${mou.id}/${crypto.randomUUID()}.pdf`;
  const { error } = await createBrowserSupabaseClient().storage.from("mou").upload(path, file, { contentType: "application/pdf" });
  return error ? { problem: "The file could not be uploaded. Check your connection and try again." } : { path };
}

/** Opens a download link that works for one minute. */
export async function downloadMouFile(file: MouFileRecord): Promise<Outcome> {
  const { data, error } = await createBrowserSupabaseClient().storage.from("mou").createSignedUrl(file.path, 60, { download: file.name });
  if (error || !data) return { ok: false, message: "The file could not be opened. Try again." };
  window.location.assign(data.signedUrl);
  return { ok: true, message: "Download started." };
}
