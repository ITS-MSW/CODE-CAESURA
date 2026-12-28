"use client";

import * as React from "react";
import { type AgentApprovalsView, type AgentDecision, AgentApprovals, type AgentRule } from "@/components/screens/agent-approvals";
import { ScreenState } from "@/features/shell/screen-state";
import { useResource } from "@/lib/use-resource";
import { useSave } from "@/lib/use-saver";
import { focusIn } from "./screen-keys";
import { automationsService } from "./service";
import type { ApprovalsData } from "./types";

const load = () => automationsService.approvals();

/**
 * What agents wait on a person for, on the library's Agent Approvals.
 * Decisions (yours and a rule's), edits, snoozes and rules are stored,
 * undo included; the tab is kept for the next visit, or taken from
 * `?tab=`.
 */
export function ApprovalsView({ tab, onTab }: { tab: AgentApprovalsView | null; onTab: (tab: AgentApprovalsView) => void }) {
  const resource = useResource(load);
  return <ScreenState resource={resource}>{(data) => <Approvals data={data} onTab={onTab} reload={resource.reload} tab={tab} />}</ScreenState>;
}

function Approvals({ data, tab, onTab, reload }: { data: ApprovalsData; tab: AgentApprovalsView | null; onTab: (tab: AgentApprovalsView) => void; reload: () => void }) {
  const save = useSave(reload);
  const box = React.useRef<HTMLDivElement>(null);
  const [view] = React.useState(() => tab ?? data.initialView);
  React.useEffect(() => focusIn(box.current), []);

  return (
    <div className="flex min-h-0 flex-1 flex-col" ref={box}>
      <AgentApprovals
        className="h-auto min-h-0 flex-1 rounded-none border-0"
        decided={data.decided}
        incoming={data.incoming}
        initialView={view}
        onDecide={save((decisions: AgentDecision[]) => automationsService.decide(decisions))}
        onReopen={save((id: string) => automationsService.reopen(id))}
        onRuleAdd={save((rule: AgentRule) => automationsService.addRule(rule))}
        onRuleRemove={save((id: string) => automationsService.removeRule(id))}
        onSnooze={save((ids: string[]) => automationsService.snooze(ids))}
        onUndo={save((state: { decided: AgentDecision[]; snoozed: string[]; rules: AgentRule[] }) => automationsService.restoreApprovals(state))}
        onViewChange={(v: AgentApprovalsView) => {
          onTab(v);
          void automationsService.setApprovalsView(v);
        }}
        proposals={data.proposals}
        rules={data.rules}
        snoozed={data.snoozed}
      />
    </div>
  );
}
