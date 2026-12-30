"use client";

import * as React from "react";
import { Button } from "@/components/ui/button";
import type { ActingAs, UserRecord, WorkspaceState } from "@/lib/workspace/types";
import { runCommand } from "@/lib/workspace/live/actions";
import { openYear } from "@/lib/workspace/live/year";
import { WorkspaceProvider, type Workspace } from "./context";

/** Gives the shared screens real records and saves through the server. */
export function LiveWorkspace({ state, session, user, children }: { state: WorkspaceState; session: ActingAs; user: UserRecord; children: React.ReactNode }) {
  const value = React.useMemo<Workspace>(() => {
    const closed = state.schools.some((s) => s.viewingYear);
    return { state, session, user, run: (name, input) => (closed ? { ok: false, message: "This year is closed. Its records are read-only." } : runCommand(name, input, session.role)) };
  }, [state, session, user]);
  const old = state.schools.find((s) => s.viewingYear);
  return (
    <WorkspaceProvider value={value}>
      {old && (
        <form action={openYear.bind(null, old.id, null)} className="no-print mb-5 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-attention/30 bg-attention-soft px-4 py-3">
          <p className="text-sm text-ink">You are reading {old.viewingYear}. This year is closed and cannot be changed.</p>
          <Button type="submit" size="sm" variant="secondary">Back to this year</Button>
        </form>
      )}
      {children}
    </WorkspaceProvider>
  );
}
