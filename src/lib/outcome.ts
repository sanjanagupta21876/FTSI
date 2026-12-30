/** What a command or server action reports back to the screen. */
export type Outcome = {
  ok: boolean;
  message: string;
  /** The server did not answer, so nobody knows yet whether it was saved. */
  lost?: boolean;
  /** Private links to hand over by another way, when an email could not be sent. */
  links?: Array<{ name: string; url: string }>;
};

/** Demo commands answer at once. Server actions answer later. Screens accept both. */
export type Reply = Outcome | Promise<Outcome>;

const LOST: Outcome = { ok: false, lost: true, message: "We could not reach the server, so this may not be saved. Check your connection, refresh the page and try again." };

/** Hand the outcome to `done`: at once for demo commands, later for server actions. */
export function settle(reply: Reply, done: (outcome: Outcome) => void): void {
  if (reply instanceof Promise) void reply.catch(() => LOST).then(done);
  else done(reply);
}
