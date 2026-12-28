"use client";

import * as React from "react";
import { type AgentRun, AgentRuns, type Draft } from "@/components/screens/agent-runs";
import { ScreenState } from "@/features/shell/screen-state";
import { useResource } from "@/lib/use-resource";
import { useSave } from "@/lib/use-saver";
import { automationsService } from "./service";
import type { RunsData } from "./types";

const load = () => automationsService.runs();

/**
 * The agents and their runs on the library's Agent Runs. Runs started,
 * moved on, approved and paused agents are stored; the agent and run on
 * show live in `?agent=` and `?run=`.
 */
export function RunsView({ agentId, runId, onAgent, onRun }: { agentId: string | null; runId: string | null; onAgent: (id: string) => void; onRun: (id: string) => void }) {
  const resource = useResource(load);
  return <ScreenState resource={resource}>{(data) => <Runs agentId={agentId} data={data} onAgent={onAgent} onRun={onRun} reload={resource.reload} runId={runId} />}</ScreenState>;
}

function Runs({ data, agentId, runId, onAgent, onRun, reload }: { data: RunsData; agentId: string | null; runId: string | null; onAgent: (id: string) => void; onRun: (id: string) => void; reload: () => void }) {
  const save = useSave(reload);
  const [start] = React.useState(() => {
    const run = data.runs.find((r) => r.id === runId);
    const agent = run?.agent ?? (data.agents.some((a) => a.id === agentId) ? (agentId as string) : undefined);
    return { agent, run: run?.id };
  });
  // The screen waits on the send; a refusal shows as a toast and the run stays waiting.
  const approve = React.useCallback(
    (draft: Draft) =>
      automationsService.approveDraft(draft).catch((error: unknown) => {
        reload();
        throw error;
      }),
    [reload],
  );

  return (
    <AgentRuns
      agents={data.agents}
      className="h-auto min-h-0 flex-1 rounded-none border-0"
      incoming={data.incoming}
      initialAgentId={start.agent}
      initialPaused={data.paused}
      initialRunId={start.run}
      onApprove={approve}
      onPause={save((id: string, paused: boolean) => automationsService.pauseAgent(id, paused))}
      onRunStart={save((run: AgentRun) => automationsService.startRun(run))}
      onRunUpdate={save((id: string, patch: Pick<AgentRun, "status"> & Partial<Pick<AgentRun, "reached">>) => automationsService.updateRun(id, patch))}
      onSelectAgent={onAgent}
      onSelectRun={onRun}
      runs={data.runs}
    />
  );
}
