import type { Registration } from "./types";

type Known = { id: string; name: string; city: string; code: string };
export type Duplicate = { name: string; city: string; reason: "code" | "name"; href: string };

const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

/** Schools and other open requests that may be the same school. The database checks again on approval. */
export function findDuplicates(request: Registration, schools: Known[], requests: Registration[]): { schools: Duplicate[]; requests: Duplicate[] } {
  const match = (k: Known, href: string): Duplicate[] => {
    if (request.udiseCode && request.udiseCode === k.code) return [{ name: k.name, city: k.city, reason: "code", href }];
    return same(request.schoolName, k.name) && same(request.city, k.city) ? [{ name: k.name, city: k.city, reason: "name", href }] : [];
  };
  return {
    schools: schools.filter((s) => s.id !== request.schoolId).flatMap((s) => match(s, `/admin/schools/${s.id}`)),
    requests: requests
      .filter((r) => r.id !== request.id && (r.status !== "approved" && r.status !== "declined"))
      .flatMap((r) => match({ id: r.id, name: r.schoolName, city: r.city, code: r.udiseCode }, `/admin/registrations/${r.id}`)),
  };
}
