"use client";

import { useSyncExternalStore } from "react";
import type { LookupReply, RegistrationLookup, RegistrationSubmission } from "@/features/registrations/types";
import { createInitialDemoState } from "./seed";
import { answerRegistration, checkRegistration, execute, submitRegistration, type CommandInput, type CommandName, type Outcome } from "./engine";
import { isSessionValid, sessionUser } from "@/lib/workspace/selectors";
import type { ActingAs, WorkspaceState, UserRecord } from "@/lib/workspace/types";

/**
 * Demo Mode data lives only in this browser. Nothing here imports Supabase or calls a server, so
 * demonstration records cannot reach a real programme database.
 */
export const DEMO_STORAGE_KEY = "ftsi_os_demo_state_v7";

const INITIAL = createInitialDemoState();
let current: WorkspaceState = INITIAL;
let loaded = false;
const listeners = new Set<() => void>();

function isDemoState(value: unknown): value is WorkspaceState {
  if (typeof value !== "object" || value === null) return false;
  const v = value as Record<string, unknown>;
  return (
    typeof v.sequence === "number" &&
    Object.entries(INITIAL).every(([key, initial]) => !Array.isArray(initial) || Array.isArray(v[key]))
  );
}

function read(): WorkspaceState {
  try {
    const raw = window.localStorage.getItem(DEMO_STORAGE_KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : null;
    return isDemoState(parsed) ? parsed : INITIAL;
  } catch {
    return INITIAL; // Unreadable or blocked storage: start from the sample data.
  }
}

/** Returns false when the browser refused to store the change (private window or full storage). */
function commit(next: WorkspaceState): boolean {
  current = next;
  listeners.forEach((l) => l());
  try {
    window.localStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(next));
    return true;
  } catch {
    return false;
  }
}

function subscribe(listener: () => void): () => void {
  if (!loaded) {
    loaded = true;
    current = read();
    window.addEventListener("storage", (event) => {
      if (event.key !== DEMO_STORAGE_KEY && event.key !== null) return;
      current = read();
      listeners.forEach((l) => l());
    });
  }
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function run<K extends CommandName>(name: K, input: CommandInput<K>): Outcome {
  const { state, outcome } = execute(current, name, input);
  if (outcome.ok && !commit(state)) return { ok: true, message: `${outcome.message} This browser is blocking storage, so it will be lost on refresh.` };
  return outcome;
}

/** The public registration form. It needs no demo account. */
function register(input: RegistrationSubmission): Outcome {
  const { state, outcome } = submitRegistration(current, input);
  if (outcome.ok) commit(state);
  return outcome;
}

const check = (input: RegistrationLookup): LookupReply => checkRegistration(current, input);
function answer(input: RegistrationLookup & { answer: string }): Outcome {
  const { state, outcome } = answerRegistration(current, input);
  if (outcome.ok) commit(state);
  return outcome;
}

function enter(session: ActingAs): boolean {
  if (!isSessionValid(current, session)) return false;
  commit({ ...current, session });
  return true;
}

export type DemoStore = {
  state: WorkspaceState;
  /** False during server rendering and the first client paint. */
  isReady: boolean;
  session: ActingAs | null;
  user: UserRecord | undefined;
  run: typeof run;
  register: typeof register;
  checkRegistration: typeof check;
  answerRegistration: typeof answer;
  enter: typeof enter;
  signOut: () => void;
  reset: () => void;
};

const signOut = () => void commit({ ...current, session: null });
/** Restore the sample data but keep the presenter in the same demo account when it still exists. */
const reset = () => {
  const fresh = createInitialDemoState();
  void commit({ ...fresh, session: isSessionValid(fresh, current.session) ? current.session : null });
};

const noSubscribe = () => () => {};

export function useDemo(): DemoStore {
  const state = useSyncExternalStore(subscribe, () => current, () => INITIAL);
  const isReady = useSyncExternalStore(noSubscribe, () => true, () => false);
  const session = isReady && isSessionValid(state, state.session) ? state.session : null;
  return { state, isReady, session, user: sessionUser(state, session), run, register, checkRegistration: check, answerRegistration: answer, enter, signOut, reset };
}
