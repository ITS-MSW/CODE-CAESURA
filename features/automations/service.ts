import type { DataViewState } from "@/components/blocks/data-view";
import type { AgentApprovalsView, AgentDecision, AgentProposal, AgentRule } from "@/components/screens/agent-approvals";
import type { AgentRun, Draft } from "@/components/screens/agent-runs";
import type { FlowRun, FlowRunFilter } from "@/components/screens/workflow-replay";
import { authService } from "@/features/auth/service";
import { inboxService } from "@/features/shell/inbox-service";
import { createMockStore, latency } from "@/lib/mock/store";
import { approvalsHref, runHref, workflowHref } from "./links";
import { AGENTS, ALL_LOCATIONS, INCOMING_PROPOSALS, INCOMING_RUNS, LOCATIONS, SEED_DECIDED, SEED_RULES, seedProposals, seedRuns, seedWorkflows, STAFF, YOU } from "./mock-seed";
import type { ApprovalsData, RunsData, StoredRun, Workflow, WorkflowDetail, WorkflowList, WorkflowRow } from "./types";

/** One workflow ⌘K can find. */
export interface AutomationRecord {
  key: string;
  kind: "workflow";
  title: string;
  detail: string;
  href: string;
  keywords: string[];
}

/** What automations need from a backend. Swap `automationsService` for a real one. */
export interface AutomationsService {
  // Workflows
  /** Every workflow with its run counts, and where the list was left. */
  workflows(): Promise<WorkflowList>;
  /** One workflow for the replay, or null when there is none. */
  workflow(id: string): Promise<WorkflowDetail | null>;
  /** Switches workflows on or off, all or none: the replay's switch, bulk actions and their undo. */
  setEnabled(ids: string[], enabled: boolean): Promise<void>;
  /** Keeps the list's filters, sort and columns. */
  rememberWorkflows(state: DataViewState): Promise<void>;
  setRunFilter(id: string, filter: FlowRunFilter): Promise<void>;
  renameStep(id: string, nodeId: string, title: string): Promise<void>;
  /** Keeps where a step was dragged, in canvas pixels. */
  moveStep(id: string, nodeId: string, at: { x: number; y: number }): Promise<void>;
  /** Keeps a failed run as the retry left it. A run that ends done or failed goes in the inbox. */
  retryRun(id: string, run: FlowRun): Promise<void>;
  /** Keeps a test run, first in the list. */
  addTestRun(id: string, run: FlowRun): Promise<void>;

  // Agent runs
  /** The agents, their runs and which are paused. Live runs arrive once. */
  runs(): Promise<RunsData>;
  /** Sends the email a run waited on, edits included. Says so in the inbox. */
  approveDraft(draft: Draft): Promise<void>;
  startRun(run: AgentRun): Promise<void>;
  updateRun(id: string, patch: Pick<AgentRun, "status"> & Partial<Pick<AgentRun, "reached">>): Promise<void>;
  pauseAgent(id: string, paused: boolean): Promise<void>;

  // Approvals
  /** What agents are waiting on a person for, what was decided, snoozes and rules. Arrivals come once, then stay. */
  approvals(): Promise<ApprovalsData>;
  /** How many proposals wait for a person now. */
  waiting(): Promise<number>;
  /** Keeps decisions, by a person or a rule. Says so in the inbox. */
  decide(decisions: AgentDecision[]): Promise<void>;
  snooze(ids: string[]): Promise<void>;
  reopen(id: string): Promise<void>;
  addRule(rule: AgentRule): Promise<void>;
  removeRule(id: string): Promise<void>;
  /** Puts decisions, snoozes and rules back as the screen's undo left them. */
  restoreApprovals(state: { decided: AgentDecision[]; snoozed: string[]; rules: AgentRule[] }): Promise<void>;
  setApprovalsView(view: AgentApprovalsView): Promise<void>;

  /** Workflows, for ⌘K. */
  index(): Promise<AutomationRecord[]>;
}

interface WorkflowsState {
  workflows: Workflow[];
  view: Partial<DataViewState> | null;
}
interface RunsState {
  runs: AgentRun[];
  paused: Record<string, boolean>;
  /** Live runs already streamed in once. */
  delivered: string[];
}
interface ApprovalsState {
  proposals: AgentProposal[];
  /** When each proposal came in, ISO, so "minutes ago" keeps counting. */
  cameAt: Record<string, string>;
  decided: AgentDecision[];
  snoozed: string[];
  rules: AgentRule[];
  /** Arrivals already handed to the screen once. */
  delivered: string[];
  view: AgentApprovalsView;
}

const MIN = 60_000;
const workflowsStore = createMockStore<WorkflowsState>("automations-workflows", () => ({ view: null, workflows: seedWorkflows(Date.now()) }));
const runsStore = createMockStore<RunsState>("automations-runs", () => ({ delivered: [], paused: {}, runs: seedRuns() }));
const approvalsStore = createMockStore<ApprovalsState>("automations-approvals", () => {
  const proposals = seedProposals();
  const t = Date.now();
  return {
    cameAt: Object.fromEntries(proposals.map((p) => [p.id, new Date(t - p.minutesAgo * MIN).toISOString()])),
    decided: SEED_DECIDED,
    delivered: [],
    proposals,
    rules: SEED_RULES,
    snoozed: [],
    view: "open",
  };
});

const you = () => authService.current()?.user.name ?? YOU;
const pad = (n: number) => String(n).padStart(2, "0");
const clock = (d = new Date()) => `${pad(d.getHours())}:${pad(d.getMinutes())}`;
const localDay = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const MAX_TITLE = 80;
const FILTERS = new Set<FlowRunFilter>(["all", "done", "failed", "waiting"]);
const VIEWS = new Set<AgentApprovalsView>(["open", "snoozed", "decided"]);
const isNow = (at: string) => /^(now|just now)$/i.test(at.trim());

/** "10:58", "Yesterday", "Dec 22", as the replay lists runs. */
function ranWords(iso: string) {
  const d = new Date(iso);
  const gap = Math.round((Date.parse(`${localDay(new Date())}T00:00:00`) - Date.parse(`${localDay(d)}T00:00:00`)) / 86_400_000);
  if (gap <= 0) return clock(d);
  if (gap === 1) return "Yesterday";
  return d.toLocaleDateString("en", { day: "numeric", month: "short" });
}
const toRun = ({ ranAt, ...r }: StoredRun): FlowRun => ({ ...r, at: ranWords(ranAt) });
/** A run from the screen as kept: steps stamped "Now" get the clock time they ran at. */
const stamp = (steps?: FlowRun["path"]) => steps?.map((s) => (s.at && isNow(s.at) ? { ...s, at: clock() } : s));
const fromRun = (r: FlowRun, ranAt = new Date().toISOString()): StoredRun => {
  const { at, ...rest } = r;
  void at;
  return { ...rest, path: stamp(rest.path) ?? [], ranAt, retry: stamp(rest.retry) };
};

function rowOf(w: Workflow): WorkflowRow {
  const last = w.runs.map((r) => r.ranAt).toSorted().at(-1);
  return {
    failed: w.runs.filter((r) => r.outcome === "failed").length,
    id: w.id,
    lastRun: last ? localDay(new Date(last)) : null,
    location: w.location,
    name: w.name,
    owner: w.owner,
    runs: w.runs.length,
    source: w.source,
    status: w.enabled ? "On" : "Off",
    steps: w.nodes.length,
    updated: localDay(new Date(w.updatedAt)),
    waiting: w.runs.filter((r) => r.outcome === "waiting").length,
  };
}

const near = (x: Workflow | undefined) => (x ? { id: x.id, name: x.name } : undefined);

function changeWorkflow(id: string, change: (w: Workflow) => Workflow) {
  if (!workflowsStore.read().workflows.some((w) => w.id === id)) throw new Error("That workflow was deleted.");
  workflowsStore.update((s) => ({ ...s, workflows: s.workflows.map((w) => (w.id === id ? change(w) : w)) }));
}
const touched = (w: Workflow): Workflow => ({ ...w, updatedAt: new Date().toISOString() });

/** A run that just ended tells the inbox how, so a failure can be found again. */
function postRunEnd(w: Workflow, run: FlowRun) {
  if (run.outcome === "waiting") return;
  void inboxService.post({
    href: workflowHref(w.id, run.id),
    icon: run.outcome === "failed" ? "failed" : "kept",
    key: `automations:run:${w.id}:${run.id}`,
    module: "automations",
    read: true,
    text: run.outcome === "failed" ? `You retried “${run.label}” in ${w.name}; it failed again` : `You retried “${run.label}” in ${w.name}`,
    workspace: null,
  });
}

// Approvals

const openCount = (s: ApprovalsState) => {
  const decided = new Set(s.decided.map((d) => d.id));
  const snoozed = new Set(s.snoozed);
  return s.proposals.filter((p) => !decided.has(p.id) && !snoozed.has(p.id)).length;
};
const ago = (iso: string | undefined, fallback: number) => (iso ? Math.max(0, Math.round((Date.now() - Date.parse(iso)) / MIN)) : fallback);

export const automationsService: AutomationsService = {
  // Workflows

  async workflows() {
    await latency();
    const s = workflowsStore.read();
    return {
      locations: [ALL_LOCATIONS, ...LOCATIONS],
      rows: s.workflows.map(rowOf),
      sources: [...new Set(s.workflows.map((w) => w.source))],
      staff: STAFF,
      state: s.view,
    };
  },
  async workflow(id) {
    await latency();
    const list = workflowsStore.read().workflows;
    const at = list.findIndex((w) => w.id === id);
    const w = list[at];
    if (!w) return null;
    return {
      next: near(list[at + 1]),
      prev: near(list[at - 1]),
      workflow: { ...w, runs: w.runs.toSorted((a, b) => b.ranAt.localeCompare(a.ranAt)).map(toRun) },
    };
  },
  async setEnabled(ids, enabled) {
    await latency();
    const known = new Set(workflowsStore.read().workflows.map((w) => w.id));
    if (ids.some((id) => !known.has(id))) throw new Error("One of those workflows was deleted.");
    workflowsStore.update((s) => ({ ...s, workflows: s.workflows.map((w) => (ids.includes(w.id) && w.enabled !== enabled ? touched({ ...w, enabled }) : w)) }));
  },
  async rememberWorkflows(state) {
    workflowsStore.update((s) => ({ ...s, view: state }));
  },
  async setRunFilter(id, filter) {
    if (!FILTERS.has(filter)) return;
    changeWorkflow(id, (w) => ({ ...w, filter }));
  },
  async renameStep(id, nodeId, title) {
    await latency();
    const t = title.trim();
    if (!t) throw new Error("Give the step a name.");
    if (t.length > MAX_TITLE) throw new Error(`Keep step names under ${MAX_TITLE} characters.`);
    changeWorkflow(id, (w) => {
      if (!w.nodes.some((n) => n.id === nodeId)) throw new Error("That step is gone.");
      return touched({ ...w, nodes: w.nodes.map((n) => (n.id === nodeId ? { ...n, title: t } : n)) });
    });
  },
  async moveStep(id, nodeId, at) {
    if (!Number.isFinite(at.x) || !Number.isFinite(at.y)) throw new Error("That spot is off the canvas.");
    changeWorkflow(id, (w) => ({ ...w, nodes: w.nodes.map((n) => (n.id === nodeId ? { ...n, x: Math.max(0, Math.round(at.x)), y: Math.max(0, Math.round(at.y)) } : n)) }));
  },
  async retryRun(id, run) {
    await latency();
    let workflow: Workflow | undefined;
    changeWorkflow(id, (w) => {
      const was = w.runs.find((r) => r.id === run.id);
      if (!was) throw new Error("That run is no longer kept.");
      workflow = { ...w, runs: w.runs.map((r) => (r.id === run.id ? fromRun(run, r.ranAt) : r)) };
      return workflow;
    });
    if (workflow) postRunEnd(workflow, run);
  },
  async addTestRun(id, run) {
    await latency();
    changeWorkflow(id, (w) => ({ ...w, runs: [fromRun({ ...run, test: true }), ...w.runs.filter((r) => r.id !== run.id)] }));
  },

  // Agent runs

  async runs() {
    await latency();
    const s = runsStore.read();
    const kept = new Set([...s.runs.map((r) => r.id), ...s.delivered]);
    const incoming = INCOMING_RUNS.filter((r) => !kept.has(r.id));
    if (incoming.length) runsStore.update((x) => ({ ...x, delivered: [...x.delivered, ...incoming.map((r) => r.id)] }));
    return { agents: AGENTS, incoming, paused: s.paused, runs: s.runs };
  },
  async approveDraft(draft) {
    await latency();
    if (!draft.to.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(draft.to.trim())) throw new Error("That address can't take email.");
    if (!draft.body.trim()) throw new Error("The email is empty.");
    const run = runsStore.read().runs.find((r) => r.status === "waiting" && r.draft && (r.draft.to === draft.to || r.draft.subject === draft.subject));
    runsStore.update((s) => ({ ...s, runs: s.runs.map((r) => (r.id === run?.id ? { ...r, draft } : r)) }));
    const agent = AGENTS.find((a) => a.id === run?.agent)?.name ?? "An agent";
    void inboxService.post({ href: runHref(run?.agent, run?.id), icon: "sent", key: `automations:approved:${run?.id ?? draft.subject}`, module: "automations", read: true, text: `You approved ${agent}'s email to ${draft.to}`, workspace: null });
  },
  async startRun(run) {
    runsStore.update((s) => ({ ...s, runs: [{ ...run, started: isNow(run.started) ? clock() : run.started }, ...s.runs.filter((r) => r.id !== run.id)] }));
  },
  async updateRun(id, patch) {
    runsStore.update((s) => ({ ...s, runs: s.runs.map((r) => (r.id === id ? { ...r, ...patch } : r)) }));
  },
  async pauseAgent(id, paused) {
    if (!AGENTS.some((a) => a.id === id)) throw new Error("That agent is gone.");
    runsStore.update((s) => ({ ...s, paused: { ...s.paused, [id]: paused } }));
  },

  // Approvals

  async approvals() {
    await latency();
    const s = approvalsStore.read();
    const kept = new Set([...s.proposals.map((p) => p.id), ...s.delivered]);
    const incoming = INCOMING_PROPOSALS.filter((p) => !kept.has(p.id));
    // An arrival comes once; from then on it waits with the rest.
    if (incoming.length) {
      const t = new Date().toISOString();
      approvalsStore.update((x) => ({ ...x, cameAt: { ...x.cameAt, ...Object.fromEntries(incoming.map((p) => [p.id, t])) }, delivered: [...x.delivered, ...incoming.map((p) => p.id)], proposals: [...x.proposals, ...incoming] }));
    }
    return {
      decided: s.decided,
      incoming,
      initialView: s.view,
      proposals: s.proposals.map((p) => ({ ...p, minutesAgo: ago(s.cameAt[p.id], p.minutesAgo) })),
      rules: s.rules,
      snoozed: s.snoozed,
    };
  },
  async waiting() {
    return openCount(approvalsStore.read());
  },
  async decide(decisions) {
    await latency();
    const known = new Set(approvalsStore.read().proposals.map((p) => p.id));
    const fresh = decisions.filter((d) => known.has(d.id));
    if (!fresh.length) return;
    approvalsStore.update((s) => {
      const ids = new Set(fresh.map((d) => d.id));
      return { ...s, decided: [...s.decided.filter((d) => !ids.has(d.id)), ...fresh], snoozed: s.snoozed.filter((id) => !ids.has(id)) };
    });
    const approved = fresh.filter((d) => d.verdict === "approved");
    const proposals = approvalsStore.read().proposals;
    const first = proposals.find((p) => p.id === approved[0]?.id);
    if (!first) return;
    const by = approved[0]?.by === you() || approved[0]?.by === "You" ? "You" : approved[0]?.by;
    void inboxService.post({
      href: approvalsHref("decided"),
      icon: "kept",
      key: `automations:decided:${approved.map((d) => d.id).join("-")}`.slice(0, 120),
      module: "automations",
      read: true,
      text: approved.length === 1 ? `${by} approved ${first.agent}: ${first.title.charAt(0).toLowerCase()}${first.title.slice(1)} for ${first.target}` : `${by} approved ${approved.length} proposals`,
      workspace: null,
    });
  },
  async snooze(ids) {
    approvalsStore.update((s) => ({ ...s, snoozed: [...new Set([...s.snoozed, ...ids])] }));
  },
  async reopen(id) {
    approvalsStore.update((s) => ({ ...s, snoozed: s.snoozed.filter((x) => x !== id) }));
  },
  async addRule(rule) {
    approvalsStore.update((s) => ({ ...s, rules: [...s.rules.filter((r) => r.id !== rule.id), rule] }));
  },
  async removeRule(id) {
    approvalsStore.update((s) => ({ ...s, rules: s.rules.filter((r) => r.id !== id) }));
  },
  async restoreApprovals(state) {
    const before = new Set(approvalsStore.read().decided.map((d) => d.id));
    approvalsStore.update((s) => ({ ...s, decided: state.decided, rules: state.rules, snoozed: state.snoozed }));
    // Decisions the undo took back take their inbox note with them.
    const after = new Set(state.decided.map((d) => d.id));
    const gone = [...before].filter((id) => !after.has(id));
    if (gone.length) for (const item of await inboxService.list()) if (item.key?.startsWith("automations:decided:") && gone.some((id) => item.key?.split(":")[2]?.split("-").includes(id))) void inboxService.withdraw(item.key);
  },
  async setApprovalsView(view) {
    if (!VIEWS.has(view)) return;
    approvalsStore.update((s) => ({ ...s, view }));
  },

  async index() {
    return workflowsStore.read().workflows.map((w) => ({
      detail: [w.enabled ? "On" : "Off", w.source, w.location].join(" · "),
      href: workflowHref(w.id),
      key: `workflow:${w.id}`,
      keywords: [w.source, w.location, w.owner, ...w.nodes.map((n) => n.title), "workflow", "automation"],
      kind: "workflow" as const,
      title: w.name,
    }));
  },
};
