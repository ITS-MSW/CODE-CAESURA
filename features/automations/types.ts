import type { DataViewState } from "@/components/blocks/data-view";
import type { AgentApprovalsProps, AgentApprovalsView, AgentDecision, AgentProposal, AgentRule } from "@/components/screens/agent-approvals";
import type { Agent, AgentRun, AgentRunsProps } from "@/components/screens/agent-runs";
import type { FlowNode, FlowRun, FlowRunFilter, WorkflowCreateOptions } from "@/components/screens/workflow-replay";

export type { AgentApprovalsView, AgentDecision, AgentProposal, AgentRule, Agent, AgentRun, FlowNode, FlowRun, FlowRunFilter };

/** A run as kept: when it ran, so "Yesterday" stays true. */
export type StoredRun = Omit<FlowRun, "at"> & { ranAt: string };

/** A workflow as kept: its steps, where they were dragged, its runs and how its replay was left. */
export interface Workflow {
  id: string;
  name: string;
  enabled: boolean;
  /** Where its trigger comes from, like "Door system" or "Finance". */
  source: string;
  /** The location it runs for, or "All locations". */
  location: string;
  owner: string;
  nodes: FlowNode[];
  runs: StoredRun[];
  filter: FlowRunFilter;
  /** Last change to its steps or switch, ISO. */
  updatedAt: string;
}

/** One workflow as the list shows it. */
export interface WorkflowRow {
  id: string;
  name: string;
  status: "On" | "Off";
  source: string;
  location: string;
  owner: string;
  steps: number;
  runs: number;
  failed: number;
  waiting: number;
  /** YYYY-MM-DD, or null when it never ran. */
  lastRun: string | null;
  updated: string;
}

export interface WorkflowList {
  rows: WorkflowRow[];
  /** What the New workflow dialog offers. */
  options: WorkflowCreateOptions;
  staff: string[];
  locations: string[];
  sources: string[];
  state: Partial<DataViewState> | null;
}

/** One workflow for the replay, with its neighbours in the list. */
export interface WorkflowDetail {
  workflow: Omit<Workflow, "runs"> & { runs: FlowRun[] };
  prev?: { id: string; name: string };
  next?: { id: string; name: string };
  /** What the New workflow dialog offers. */
  options: WorkflowCreateOptions;
}

/** A workflow to make, from the New workflow dialog or a duplicate. Left out, it's off, for all locations, owned by you. */
export interface NewWorkflowInput {
  /** Kept when it's free. */
  id?: string;
  name: string;
  nodes: FlowNode[];
  enabled?: boolean;
  source?: string;
  location?: string;
  owner?: string;
}

/** A deleted workflow and where it stood in the list, for undo. */
export interface RemovedWorkflow {
  at: number;
  workflow: Workflow;
}

export interface RunsPrefs {
  paused: Record<string, boolean>;
}

export type RunsData = Omit<AgentRunsProps, "className" | "onApprove" | "initialAgentId" | "initialRunId" | "initialPaused" | `on${Capitalize<string>}`> & { paused: Record<string, boolean> };

export type ApprovalsData = Omit<AgentApprovalsProps, "className" | `on${Capitalize<string>}`>;
