import type { AuthProps } from "@/components/screens/auth";
import { auth as demo } from "@/demo/screens/auth";
import { createMockStore, latency } from "@/lib/mock/store";
import type { Session } from "./types";

/** What the app needs from an auth backend. Swap `authService` for a real one. */
export interface AuthService {
  /** The sign-in screen's setup: product name, the demo account, an invite and workspaces. */
  screen(): Promise<Omit<AuthProps, "className" | "onEnter">>;
  current(): Session | null;
  start(workspace: { id: string; name: string }): Promise<Session>;
  /** Changes the signed-in person's name or email, after Settings saved them. */
  updateUser(user: Partial<Session["user"]>): Promise<Session | null>;
  signOut(): Promise<void>;
}

const sessions = createMockStore<Session | null>("session", () => null);

export const authService: AuthService = {
  current: () => sessions.read(),
  screen: async () => {
    await latency();
    return demo;
  },
  signOut: async () => {
    await latency();
    sessions.write(null);
  },
  updateUser: async (user) => {
    await latency();
    const current = sessions.read();
    if (!current) return null;
    const next = { ...current, user: { ...current.user, ...user } };
    sessions.write(next);
    return next;
  },
  start: async (workspace) => {
    await latency();
    const session: Session = { startedAt: new Date().toISOString(), user: { email: demo.account.email, name: demo.account.name }, workspace };
    sessions.write(session);
    return session;
  },
};
