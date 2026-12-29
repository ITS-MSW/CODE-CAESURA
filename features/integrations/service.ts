import { type Integration, type IntegrationCategory, type IntegrationConnection, type IntegrationView, INTEGRATION_CATEGORIES, integrationFieldProblem } from "@/components/screens/integrations";
import { inboxService } from "@/features/shell/inbox-service";
import { createMockStore, latency } from "@/lib/mock/store";
import { seedApps } from "./mock-seed";

/** An app as the mock keeps it: a masked hint of what connected it, never the secret itself. */
export type StoredApp = Integration & { hint?: string };

export interface IntegrationsData {
  apps: StoredApp[];
  now: string;
  view: IntegrationView;
  category: IntegrationCategory | null;
}

/** One app as ⌘K finds it. */
export interface IntegrationRecord {
  key: string;
  kind: "integration";
  title: string;
  detail: string;
  href: string;
  keywords: string[];
}

/** What Integrations needs from a backend. Swap `integrationsService` for a real one. */
export interface IntegrationsService {
  load(): Promise<IntegrationsData>;
  /** Checks what the connect flow asked for and connects the app; keeps only a masked hint of any secret. */
  connect(appId: string, connection: IntegrationConnection): Promise<void>;
  disconnect(appId: string): Promise<void>;
  settings(appId: string, syncs: Record<string, boolean>): Promise<void>;
  /** Runs a sync. An app in error fails until it's retried once, which clears it. */
  sync(appId: string): Promise<void>;
  /** Keeps the view and category for the next visit. */
  remember(view: IntegrationView, category: IntegrationCategory | null): Promise<void>;
  index(): Promise<IntegrationRecord[]>;
}

const pad = (n: number) => String(n).padStart(2, "0");
/** Local "YYYY-MM-DDTHH:MM" of a real moment. */
const localAt = (ms: number) => {
  const d = new Date(ms);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

export const INTEGRATIONS_HREF = "/settings/integrations";
const minutesAgo = (n: number) => localAt(Date.now() - n * 60_000);
const apps = createMockStore<StoredApp[]>("integrations-apps", () => seedApps(minutesAgo));
const view = createMockStore<{ view: IntegrationView; category: IntegrationCategory | null }>("integrations-view", () => ({ category: null, view: "all" }));
// Retries asked for this visit: the first attempt on a failing app still fails, the retry after it clears it.
const tried = new Set<string>();
const VIEWS = new Set<IntegrationView>(["all", "installed", "available"]);

function find(id: string) {
  const app = apps.read().find((a) => a.id === id);
  if (!app) throw new Error("That app isn't available any more.");
  return app;
}
const put = (id: string, edit: (a: StoredApp) => StoredApp) => apps.update((all) => all.map((a) => (a.id === id ? edit(a) : a)));
const mask = (value: string) => `••••${value.slice(-4)}`;

export const integrationsService: IntegrationsService = {
  connect: async (appId, { syncs, values }) => {
    await latency();
    const app = find(appId);
    for (const field of app.setup ?? []) {
      const problem = integrationFieldProblem(field, values[field.id]);
      if (problem) throw new Error(`${field.label}: ${problem.toLowerCase()}`);
    }
    const secret = app.setup?.find((f) => f.kind === "secret");
    const named = app.setup?.find((f) => f.kind !== "secret");
    const place = named?.kind === "choice" ? named.options?.find((o) => o.value === values[named.id])?.label : named && values[named.id];
    put(appId, (a) => {
      const { error: _e, hint: _h, ...rest } = a;
      return { ...rest, account: place || "Meridian Works", connected: true, lastSync: minutesAgo(0), syncs: a.syncs.map((s) => ({ ...s, on: syncs[s.id] ?? s.on })), ...(secret && values[secret.id] && { hint: mask(values[secret.id] ?? "") }) };
    });
    await inboxService.post({ href: INTEGRATIONS_HREF, icon: "joined", key: `integrations:connected:${appId}`, module: "settings", read: true, text: `You connected ${app.name}` });
  },
  disconnect: async (appId) => {
    await latency();
    const app = find(appId);
    put(appId, (a) => {
      const { account: _a, error: _e, hint: _h, lastSync: _l, ...rest } = a;
      return { ...rest, connected: false };
    });
    tried.delete(appId);
    await inboxService.post({ href: INTEGRATIONS_HREF, icon: "left", key: `integrations:connected:${appId}`, module: "settings", read: true, text: `You disconnected ${app.name}` });
  },
  index: async () =>
    apps.read().map((a) => ({
      detail: [INTEGRATION_CATEGORIES[a.category], a.error ? "Needs attention" : a.connected ? "Connected" : null].filter(Boolean).join(" · "),
      href: `${INTEGRATIONS_HREF}?app=${encodeURIComponent(a.id)}`,
      key: `integration:${a.id}`,
      keywords: [a.tagline, INTEGRATION_CATEGORIES[a.category], "integration", "app", "connect"],
      kind: "integration" as const,
      title: a.name,
    })),
  load: async () => {
    await latency();
    return { ...view.read(), apps: apps.read(), now: minutesAgo(0) };
  },
  remember: async (next, category) => {
    if (!VIEWS.has(next) || (category && !(category in INTEGRATION_CATEGORIES))) return;
    view.write({ category, view: next });
  },
  settings: async (appId, syncs) => {
    await latency();
    if (!find(appId).connected) throw new Error("Connect the app first.");
    put(appId, (a) => ({ ...a, syncs: a.syncs.map((s) => ({ ...s, on: syncs[s.id] ?? s.on })) }));
  },
  sync: async (appId) => {
    // A real sync takes a moment.
    await latency();
    await latency();
    const app = find(appId);
    if (!app.connected) throw new Error("Connect the app first.");
    if (app.error && !tried.has(appId)) {
      tried.add(appId);
      throw new Error(`${app.name} didn't answer. Try again.`);
    }
    tried.delete(appId);
    put(appId, (a) => {
      const { error: _e, ...rest } = a;
      return { ...rest, lastSync: minutesAgo(0) };
    });
  },
};
