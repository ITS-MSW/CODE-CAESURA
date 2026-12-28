export interface SessionUser {
  name: string;
  email: string;
}

export interface Session {
  user: SessionUser;
  workspace: { id: string; name: string };
  startedAt: string;
}
