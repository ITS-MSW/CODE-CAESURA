"use client";

import * as React from "react";
import { markActive } from "./idle";
import { authService } from "./service";
import type { Session, Workspace } from "./types";

/** `signed-out` means the person chose to leave, so sign-in opens plain, with no page to return to. */
type SessionState = { status: "checking" } | { status: "out"; reason?: "signed-out" } | { status: "in"; session: Session };

const listeners = new Set<() => void>();
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};
const notify = () => {
  for (const listener of listeners) listener();
};
// The server can't see the stored session, so it renders "checking".
const serverSnapshot = () => undefined;
// Set by a deliberate sign-out, cleared by the next sign-in.
let leftOnPurpose = false;

interface SessionValue {
  state: SessionState;
  start: (workspace: Workspace) => Promise<void>;
  signOut: () => Promise<void>;
  switchWorkspace: (id: string) => Promise<void>;
  updateUser: (user: Partial<Session["user"]>) => Promise<void>;
  lock: () => Promise<void>;
  /** Rejects with the reason when the password is wrong. */
  unlock: (password: string) => Promise<void>;
}

const SessionContext = React.createContext<SessionValue | null>(null);

/** Holds who is signed in, read on the client from the auth service. */
export function SessionProvider({ children }: { children: React.ReactNode }) {
  const session = React.useSyncExternalStore(subscribe, authService.current, serverSnapshot);
  const state = React.useMemo<SessionState>(
    () => (session === undefined ? { status: "checking" } : session ? { session, status: "in" } : leftOnPurpose ? { reason: "signed-out", status: "out" } : { status: "out" }),
    [session],
  );
  const value = React.useMemo(
    () => ({
      lock: async () => {
        await authService.lock();
        notify();
      },
      signOut: async () => {
        leftOnPurpose = true;
        await authService.signOut();
        notify();
      },
      start: async (workspace: Workspace) => {
        leftOnPurpose = false;
        await authService.start(workspace);
        markActive();
        notify();
      },
      state,
      switchWorkspace: async (id: string) => {
        await authService.switchWorkspace(id);
        notify();
      },
      unlock: async (password: string) => {
        try {
          await authService.unlock(password);
          markActive();
        } finally {
          // A wrong password may have ended the session; either way the store changed.
          notify();
        }
      },
      updateUser: async (user: Partial<Session["user"]>) => {
        await authService.updateUser(user);
        notify();
      },
    }),
    [state],
  );
  return <SessionContext value={value}>{children}</SessionContext>;
}

export function useSession() {
  const value = React.use(SessionContext);
  if (!value) throw new Error("useSession needs a SessionProvider above it");
  return value;
}
