import type { AgentRefToken } from "@/components/blocks/agent-message";
import type { ChatAgent } from "@/components/screens/agent-chat";
import type { SettingsAgent } from "@/components/screens/agent-settings";
import { agentEfforts, agentModels, agentRecords } from "@/demo/agent-composer";
import { authService } from "@/features/auth/service";
import { createMockStore, latency } from "@/lib/mock/store";
import type { AgentChatSummary } from "@/components/screens/agent-chats";
import type { AgentHomeApproval } from "@/components/screens/agent-home";
import { AGENTS, HISTORY, LIMITS, WAITING } from "./mock-seed";

export interface AgentData {
  agents: ChatAgent[];
  history: { id: string; agent: string; prompt: string; when: string }[];
  /** Every chat for the list, pins and renames as left. */
  chats: AgentChatSummary[];
  approvals: AgentHomeApproval[];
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
  renameChat(id: string, title: string): Promise<void>;
  pinChat(id: string, pinned: boolean): Promise<void>;
  deleteChat(id: string): Promise<void>;
  settings(): Promise<SettingsAgent[]>;
  saveSettings(agent: SettingsAgent): Promise<void>;
}

const firstModel = agentModels.find((m) => !m.disabled)?.id ?? "";

/** Settings start from the agents themselves, so Chat and Settings always name the same ones. */
const seedSettings = (): SettingsAgent[] =>
  AGENTS.map((a) => ({ access: a.access, effort: agentEfforts[1]?.id ?? "", id: a.id, model: firstModel, name: a.name, on: true, role: a.role, ...(LIMITS[a.id] ?? { dailyRuns: 10, instructions: "", sendLimit: 10 }) }));

const store = createMockStore("agent-v2", () => ({ deleted: [] as string[], model: firstModel, pinned: [] as string[], renamed: {} as Record<string, string>, settings: seedSettings() }));

const atOf = (ago: number) => new Date(Date.now() - ago * 60_000);

const dayOf = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();

/** "14:05" today, "Yesterday", then the date. */
function whenOf(at: Date) {
  const today = new Date();
  const days = Math.round((dayOf(today) - dayOf(at)) / 86_400_000);
  if (days === 0) return at.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
  if (days === 1) return "Yesterday";
  return at.toLocaleDateString("en-GB", { day: "numeric", month: "short" });
}

const chatHistory = () => HISTORY.filter((h) => !store.read().deleted.includes(h.id)).map((h) => ({ agent: h.agent, id: h.id, prompt: h.prompt, when: whenOf(atOf(h.ago)) }));

function chatList(): AgentChatSummary[] {
  const { deleted, pinned, renamed } = store.read();
  return HISTORY.filter((h) => !deleted.includes(h.id)).map((h) => ({ agent: h.agent, id: h.id, pinned: pinned.includes(h.id), preview: h.preview, status: h.status, title: renamed[h.id] ?? h.prompt, updatedAt: atOf(h.ago).toISOString() }));
}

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
    const live = liveAgents();
    return { agents: live, approvals: WAITING.filter((w) => live.some((a) => a.id === w.agent)), chats: chatList(), history: chatHistory(), efforts: agentEfforts, model: store.read().model, models: agentModels, records: agentRecords, you: session?.user.name ?? "You" };
  },
  async saveSettings(agent) {
    await latency();
    store.update((s) => ({ ...s, settings: s.settings.map((a) => (a.id === agent.id ? agent : a)) }));
  },
  async deleteChat(id) {
    store.update((s) => ({ ...s, deleted: [...s.deleted, id] }));
  },
  async pinChat(id, pinned) {
    store.update((s) => ({ ...s, pinned: pinned ? [...s.pinned, id] : s.pinned.filter((x) => x !== id) }));
  },
  async renameChat(id, title) {
    store.update((s) => ({ ...s, renamed: { ...s.renamed, [id]: title } }));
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
