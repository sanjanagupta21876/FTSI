"use client";

import * as React from "react";
import type { Reply } from "@/lib/outcome";
import type { CommandInput, CommandName } from "@/lib/workspace/commands";
import type { ActingAs, UserRecord, WorkspaceState } from "@/lib/workspace/types";

export type Workspace = {
  state: WorkspaceState;
  session: ActingAs;
  user: UserRecord;
  /** Sample data in this browser. Live screens leave out the parts that only pretend. */
  isDemo?: boolean;
  /** Runs one command. Demo Mode answers at once. Live mode answers after the database has saved. */
  run: <K extends CommandName>(name: K, input: CommandInput<K>) => Reply;
};

const Context = React.createContext<Workspace | null>(null);

export const WorkspaceProvider = Context.Provider;

/** The records a screen shows and the person using it, in Demo Mode and in live mode. */
export function useWorkspace(): Workspace {
  const value = React.useContext(Context);
  if (!value) throw new Error("This screen must be rendered inside a WorkspaceProvider.");
  return value;
}

export const useToday = () => useWorkspace().state.today;
