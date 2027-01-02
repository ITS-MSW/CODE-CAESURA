import type { AgentRefToken } from "@/components/blocks/agent-message";
import { type AgentStep, type ChatAgent, unscriptedReply } from "@/components/screens/agent-chat";
import type { SettingsAgent } from "@/components/screens/agent-settings";
import { agentEfforts, agentModels, agentRecords } from "@/demo/agent-composer";
import { authService } from "@/features/auth/service";
import { createMockStore, latency } from "@/lib/mock/store";
import type { AgentChatSummary } from "@/components/screens/agent-chats";
import type { AgentHomeApproval } from "@/components/screens/agent-home";
import { AGENTS, HISTORY, LIMITS } from "./mock-seed";

export interface AgentData {
  agents: ChatAgent[];
  history: { id: string; agent: string; prompt: string; when: string; steps?: AgentStep[]; waiting?: boolean }[];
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
  /** An approval in a waiting chat was answered: it leaves Waiting on you. */
  answer(id: string, approved: boolean): Promise<void>;
  /** Keeps a question asked from Home or the quick chat, with the reply it got, so Chats lists it. */
  rememberAsk(agent: string, text: string, reply?: AgentStep[]): Promise<void>;
  pinChat(id: string, pinned: boolean): Promise<void>;
  deleteChat(id: string): Promise<void>;
  settings(): Promise<SettingsAgent[]>;
  saveSettings(agent: SettingsAgent): Promise<void>;
}

const firstModel = agentModels.find((m) => !m.disabled)?.id ?? "";

/** Settings start from the agents themselves, so Chat and Settings always name the same ones. */
const seedSettings = (): SettingsAgent[] =>
  AGENTS.map((a) => ({ access: a.access, effort: agentEfforts[1]?.id ?? "", id: a.id, model: firstModel, name: a.name, on: true, role: a.role, ...(LIMITS[a.id] ?? { dailyRuns: 10, instructions: "", sendLimit: 10 }) }));

const store = createMockStore("agent-v2", () => ({ answered: [] as string[], asked: [] as { id: string; agent: string; prompt: string; at: string; steps?: AgentStep[] }[], deleted: [] as string[], model: firstModel, pinned: [] as string[], renamed: {} as Record<string, string>, settings: seedSettings() }));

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

/** A reply's last line as plain text, record chips reduced to their names. */
const lastLine = (steps?: AgentStep[]) =>
  (steps?.findLast((s) => s.kind === "text") as { text: string } | undefined)?.text.replace(/\[\[[^:\]]+:([^|\]]+)\|?([^\]]*)\]\]/g, (_, id: string, label: string) => label || id) ?? "";

const stepsOf = (agent: string, prompt: string) => AGENTS.find((x) => x.id === agent)?.prompts.find((p) => p.label === prompt)?.steps;

/** Every chat, newest first: the ones asked here, then the seeded ones. */
function allChats() {
  const { answered = [], asked = [], deleted } = store.read();
  const seeded = HISTORY.map((h) => {
    // A chat that waited on you is done once you answer it.
    const waiting = "waiting" in h && h.waiting && !answered.includes(h.id);
    const done = "waiting" in h && h.waiting && !waiting;
    return { agent: h.agent, ago: h.ago, at: atOf(h.ago), id: h.id, preview: done ? lastLine(stepsOf(h.agent, h.prompt)) : h.preview, prompt: h.prompt, status: waiting ? ("waiting" as const) : ("done" as const), steps: undefined as AgentStep[] | undefined, waiting };
  });
  const mine = asked.map((a) => ({ agent: a.agent, at: new Date(a.at), id: a.id, preview: lastLine(a.steps ?? AGENTS.find((x) => x.id === a.agent)?.prompts.find((p) => p.label === a.prompt)?.steps), prompt: a.prompt, status: "done" as const, steps: a.steps, waiting: false }));
  return [...mine, ...seeded].filter((c) => !deleted.includes(c.id)).toSorted((x, y) => y.at.getTime() - x.at.getTime());
}

const chatHistory = () => allChats().map((c) => ({ agent: c.agent, id: c.id, prompt: c.prompt, steps: c.steps, waiting: c.waiting, when: whenOf(c.at) }));

/** What the agents wait on you for: each waiting chat's approval, opened by the chat's id. */
function waitingOn(agents: ChatAgent[]): AgentHomeApproval[] {
  return allChats()
    .filter((c) => c.waiting && agents.some((a) => a.id === c.agent))
    .map((c) => {
      const step = stepsOf(c.agent, c.prompt)?.find((s) => s.kind === "approve");
      const mins = Math.max(1, Math.round((Date.now() - c.at.getTime()) / 60_000));
      return { agent: c.agent, id: c.id, targets: step?.kind === "approve" ? step.targets : undefined, title: step?.kind === "approve" ? step.action : c.prompt, when: mins < 60 ? `${mins} min` : `${Math.round(mins / 60)} h` };
    });
}

function chatList(): AgentChatSummary[] {
  const { pinned, renamed } = store.read();
  return allChats().map((c) => ({ agent: c.agent, id: c.id, pinned: pinned.includes(c.id), preview: c.preview, status: c.status, title: renamed[c.id] ?? c.prompt, updatedAt: c.at.toISOString() }));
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
    return { agents: live, approvals: waitingOn(live), chats: chatList(), history: chatHistory(), efforts: agentEfforts, model: store.read().model, models: agentModels, records: agentRecords, you: session?.user.name ?? "You" };
  },
  async saveSettings(agent) {
    await latency();
    store.update((s) => ({ ...s, settings: s.settings.map((a) => (a.id === agent.id ? agent : a)) }));
  },
  async answer(id) {
    store.update((s) => ({ ...s, answered: [...(s.answered ?? []), id] }));
  },
  async deleteChat(id) {
    store.update((s) => ({ ...s, deleted: [...s.deleted, id] }));
  },
  async pinChat(id, pinned) {
    store.update((s) => ({ ...s, pinned: pinned ? [...s.pinned, id] : s.pinned.filter((x) => x !== id) }));
  },
  async rememberAsk(agent, text, reply) {
    const clean = text.trim();
    const who = AGENTS.find((a) => a.id === agent);
    if (!clean || !who) return;
    const prompt = who.prompts.find((p) => p.label.toLowerCase() === clean.toLowerCase());
    // A question with no script keeps the reply it got, so it replays the same.
    const asked = prompt ? { prompt: prompt.label } : { prompt: clean, steps: reply ?? unscriptedReply(who) };
    store.update((s) => ({ ...s, asked: [{ agent, at: new Date().toISOString(), id: `a${Date.now()}`, ...asked }, ...(s.asked ?? [])] }));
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
