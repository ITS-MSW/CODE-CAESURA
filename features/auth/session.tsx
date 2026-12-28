"use client";

import * as React from "react";
import { authService } from "./service";
import type { Session, Workspace } from "./types";

type SessionState = { status: "checking" } | { status: "out" } | { status: "in"; session: Session };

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

interface SessionValue {
  state: SessionState;
  start: (workspace: Workspace) => Promise<void>;
  switchWorkspace: (id: string) => Promise<void>;
  signOut: () => Promise<void>;
  updateUser: (user: Partial<Session["user"]>) => Promise<void>;
}

const SessionContext = React.createContext<SessionValue | null>(null);

/** Holds who is signed in, read on the client from the auth service. */
export function SessionProvider({ children }: { children: React.ReactNode }) {
  const session = React.useSyncExternalStore(subscribe, authService.current, serverSnapshot);
  const state = React.useMemo<SessionState>(() => (session === undefined ? { status: "checking" } : session ? { session, status: "in" } : { status: "out" }), [session]);
  const value = React.useMemo(
    () => ({
      signOut: async () => {
        await authService.signOut();
        notify();
      },
      start: async (workspace: Workspace) => {
        await authService.start(workspace);
        notify();
      },
      switchWorkspace: async (id: string) => {
        await authService.switchWorkspace(id);
        notify();
      },
      state,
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
