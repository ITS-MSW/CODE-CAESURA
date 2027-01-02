import type { AgentRefToken } from "@/components/blocks/agent-message";
import type { ChatAgent } from "@/components/screens/agent-chat";
import type { SettingsAgent } from "@/components/screens/agent-settings";
import { agentEfforts, agentModels, agentRecords } from "@/demo/agent-composer";
import { authService } from "@/features/auth/service";
import { createMockStore, latency } from "@/lib/mock/store";
import { AGENTS, HISTORY, LIMITS } from "./mock-seed";

export interface AgentData {
  agents: ChatAgent[];
  history: { id: string; agent: string; prompt: string; when: string }[];
  you: string;
  models: typeof agentModels;
  efforts: typeof agentEfforts;
  model: string;
  records: typeof agentRecords;
}

/**
 * What the agent page needs from a backend: one adapter. The mock plays
 * scripted replies through the library's Agent Chat; a real one streams
 * `AgentEvent`s from a model and keeps settings on the server.
 */
export interface AgentService {
  load(): Promise<AgentData>;
  setModel(id: string): Promise<void>;
  settings(): Promise<SettingsAgent[]>;
  saveSettings(agent: SettingsAgent): Promise<void>;
}

const firstModel = agentModels.find((m) => !m.disabled)?.id ?? "";

/** Settings start from the agents themselves, so Chat and Settings always name the same ones. */
const seedSettings = (): SettingsAgent[] =>
  AGENTS.map((a) => ({ access: a.access, effort: agentEfforts[1]?.id ?? "", id: a.id, model: firstModel, name: a.name, on: true, role: a.role, ...(LIMITS[a.id] ?? { dailyRuns: 10, instructions: "", sendLimit: 10 }) }));

const store = createMockStore("agent", () => ({ model: firstModel, settings: seedSettings() }));

/** The chat's agents as Settings left them: switched-off agents drop out, access follows what was saved. */
function liveAgents(): ChatAgent[] {
  const saved = store.read().settings;
  return AGENTS.flatMap((a) => {
    const s = saved.find((x) => x.id === a.id);
    if (s && !s.on) return [];
    return [{ ...a, access: s?.access ?? a.access }];
  });
}

export const agentService: AgentService = {
  async load() {
    await latency();
    const session = authService.current();
    return { agents: liveAgents(), efforts: agentEfforts, history: HISTORY, model: store.read().model, models: agentModels, records: agentRecords, you: session?.user.name ?? "You" };
  },
  async saveSettings(agent) {
    await latency();
    store.update((s) => ({ ...s, settings: s.settings.map((a) => (a.id === agent.id ? agent : a)) }));
  },
  async setModel(id) {
    store.update((s) => ({ ...s, model: id }));
  },
  async settings() {
    await latency();
    return store.read().settings;
  },
};

/** Where a record chip leads in the app. */
export function recordHref(ref: AgentRefToken): string | null {
  switch (ref.kind) {
    case "invoice":
      return "/finance?view=invoices";
    case "member":
      return "/clients";
    case "lead":
      return "/leads";
    case "booking":
      return "/bookings";
    case "room":
      return "/spaces";
    case "contract":
      return "/contracts";
    default:
      return null;
  }
}

export { liveAgents };
