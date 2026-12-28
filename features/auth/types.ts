export interface SessionUser {
  name: string;
  email: string;
}

export interface Workspace {
  id: string;
  name: string;
}

export interface Session {
  user: SessionUser;
  workspace: Workspace;
  /** Every workspace this person can open; the switcher lists them. */
  workspaces?: Workspace[];
  startedAt: string;
  /** Set when the app sat idle too long; the page stays, behind a password. */
  lockedAt?: string;
  /** Wrong passwords since it locked. */
  unlockTries?: number;
}
