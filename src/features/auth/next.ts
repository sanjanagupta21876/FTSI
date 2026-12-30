/** Where to go after signing in. Only a few pages of this site are accepted, so a link cannot send people elsewhere. */
export function safeNext(next: string | undefined): string {
  return next && (next === "/new-password" || /^\/invite\/[A-Za-z0-9_-]{43}$/.test(next)) ? next : "/workspaces";
}
