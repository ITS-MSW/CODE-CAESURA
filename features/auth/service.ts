import type { AuthProps } from "@/components/screens/auth";
import { auth as demo } from "@/demo/screens/auth";
import { createMockStore, latency } from "@/lib/mock/store";
import type { Session, Workspace } from "./types";

/** What the app needs from an auth backend. Swap `authService` for a real one. */
export interface AuthService {
  /** The sign-in screen's setup: product name, the demo account, an invite and workspaces. */
  screen(): Promise<Omit<AuthProps, "className" | "onEnter">>;
  current(): Session | null;
  /** The password filled in ahead on sign-in and the idle lock, so the demo opens with one press. A real service returns null. */
  prefill(): string | null;
  start(workspace: Workspace): Promise<Session>;
  /** Moves the session to another of its workspaces. */
  switchWorkspace(id: string): Promise<Session>;
  /** Keeps the session but asks for the password before anything else, after sitting idle. */
  lock(): Promise<Session | null>;
  /** Opens a locked session again. Too many wrong passwords end it. */
  unlock(password: string): Promise<Session>;
  /** Changes the signed-in person's name or email, after Settings saved them. */
  updateUser(user: Partial<Session["user"]>): Promise<Session | null>;
  signOut(): Promise<void>;
}

const sessions = createMockStore<Session | null>("session", () => null);
/** The workspace last open, so signing in again lands there. */
const lastWorkspace = createMockStore<string | null>("last-workspace", () => null);
const UNLOCK_TRIES = 5;
const workspaces = (): Workspace[] => demo.workspaces.map(({ id, name }) => ({ id, name }));

export const authService: AuthService = {
  current: () => {
    const session = sessions.read();
    // Sessions kept before workspaces were stored get them once, then read as stored.
    if (session && !session.workspaces) {
      const next = { ...session, workspaces: workspaces() };
      sessions.write(next);
      return next;
    }
    return session;
  },
  lock: async () => {
    const current = sessions.read();
    if (!current || current.lockedAt) return current;
    const next = { ...current, lockedAt: new Date().toISOString(), unlockTries: 0 };
    sessions.write(next);
    return next;
  },
  prefill: () => demo.account.password,
  screen: async () => {
    await latency();
    return { ...demo, prefill: authService.prefill() !== null, workspaceId: lastWorkspace.read() ?? undefined };
  },
  signOut: async () => {
    await latency();
    sessions.write(null);
  },
  switchWorkspace: async (id) => {
    await latency();
    const current = sessions.read();
    if (!current) throw new Error("Sign in again to switch workspaces.");
    const workspace = current.workspaces?.find((w) => w.id === id);
    if (!workspace) throw new Error("That workspace isn't one of yours.");
    const next = { ...current, workspace };
    sessions.write(next);
    lastWorkspace.write(workspace.id);
    return next;
  },
  unlock: async (password) => {
    await latency();
    const current = sessions.read();
    if (!current) throw new Error("Your session ended. Sign in again.");
    if (password !== demo.account.password) {
      const tries = (current.unlockTries ?? 0) + 1;
      if (tries >= UNLOCK_TRIES) {
        sessions.write(null);
        throw new Error("Too many tries. Sign in again.");
      }
      sessions.write({ ...current, unlockTries: tries });
      throw new Error(UNLOCK_TRIES - tries === 1 ? "That password isn't right. One more try." : "That password isn't right.");
    }
    const { lockedAt: _, unlockTries: __, ...open } = current;
    sessions.write(open);
    return open;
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
    const session: Session = { startedAt: new Date().toISOString(), user: { email: demo.account.email, name: demo.account.name }, workspace, workspaces: workspaces() };
    sessions.write(session);
    lastWorkspace.write(workspace.id);
    return session;
  },
};
