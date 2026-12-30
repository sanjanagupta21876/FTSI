"use client";

import * as React from "react";
import type { ActingAs, UserRecord, WorkspaceState } from "@/lib/workspace/types";
import { runCommand } from "@/lib/workspace/live/actions";
import { WorkspaceProvider, type Workspace } from "./context";

/** Gives the shared screens real records and saves through the server. */
export function LiveWorkspace({ state, session, user, children }: { state: WorkspaceState; session: ActingAs; user: UserRecord; children: React.ReactNode }) {
  const value = React.useMemo<Workspace>(() => ({ state, session, user, run: (name, input) => runCommand(name, input, session.role) }), [state, session, user]);
  return <WorkspaceProvider value={value}>{children}</WorkspaceProvider>;
}
