"use client";

import { Button } from "@/components/base/button";
import { CheckIcon } from "@/components/base/icons";
import { AgentApprovals, type AgentDecision } from "@/components/screens/agent-approvals";
import { useDay } from "../day";
import { approvals } from "../service";
import { Window } from "../window";

const title = (id: string) => approvals.proposals.find((p) => p.id === id)?.title ?? "A proposal";

/** 18:00: what the agents wait on a person for. */
export function AutomationsWindow() {
  const { day, update, announce } = useDay();
  const decide = (decisions: AgentDecision[]) => {
    const yes = decisions.filter((d) => d.verdict === "approved").map((d) => title(d.id));
    const touched = new Set(decisions.map((d) => title(d.id)));
    update((d) => ({ approved: [...d.approved.filter((t) => !touched.has(t)), ...yes] }));
    if (yes.length) announce(yes.length === 1 ? "Approved" : `${yes.length} approved`, yes[0]);
  };
  const first = approvals.proposals[0];
  const done = first ? day.approved.includes(first.title) : false;
  return (
    <Window
      focus={
        first && (
          <div className="flex flex-col gap-3">
            <p className="text-muted-foreground text-xs">
              {first.agent} wants to
            </p>
            <p className="font-semibold text-lg">{first.title}</p>
            <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
              {first.fields.map(([k, v]) => (
                <div className="contents" key={k}>
                  <dt className="text-muted-foreground">{k}</dt>
                  <dd>{v}</dd>
                </div>
              ))}
            </dl>
            <Button onClick={() => decide([{ by: "You", id: first.id, verdict: "approved", when: "Now" }])} size="xl" variant={done ? "secondary" : "default"}>
              {done && <CheckIcon variant="stroke" />}
              {done ? "Approved" : "Approve"}
            </Button>
          </div>
        )
      }
      module="automations"
      time="18:00"
      title="Approvals"
    >
      <AgentApprovals
        {...approvals}
        className="h-full min-h-0 flex-1 rounded-none border-0"
        onDecide={decide}
        onReopen={(id) => update((d) => ({ approved: d.approved.filter((t) => t !== title(id)) }))}
        onUndo={(state) => update(() => ({ approved: state.decided.filter((d) => d.verdict === "approved" && !approvals.decided?.some((s) => s.id === d.id)).map((d) => title(d.id)) }))}
      />
    </Window>
  );
}
