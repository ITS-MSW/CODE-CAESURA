import type { AgentRefToken } from "@/components/blocks/agent-message";
import type { ChatAgent } from "@/components/screens/agent-chat";
import type { SettingsAgent } from "@/components/screens/agent-settings";
import { agentEfforts, agentModels, agentRecords } from "@/demo/agent-composer";
import { settingsAgents } from "@/demo/screens/agent-settings";
import { authService } from "@/features/auth/service";
import { createMockStore, latency } from "@/lib/mock/store";
import { AGENTS, HISTORY } from "./mock-seed";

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

const store = createMockStore("caesura:agent", () => ({ model: agentModels[0]?.id ?? "", settings: settingsAgents }));

export const agentService: AgentService = {
  async load() {
    await latency();
    const session = authService.current();
    return { agents: AGENTS, efforts: agentEfforts, history: HISTORY, model: store.read().model, models: agentModels, records: agentRecords, you: session?.user.name ?? "You" };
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
