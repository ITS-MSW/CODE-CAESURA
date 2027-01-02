"use client";

import { usePathname, useRouter } from "next/navigation";
import * as React from "react";
import { AgentQuickChat } from "@/components/blocks/agent-quick-chat";
import { type AgentRun, emptyRun, playAgentScript, reduceAgentRun } from "@/lib/agent";
import { agentService } from "./service";
import { pickReply, toQuickScript } from "./script";

/**
 * Ask the agent from any page: ⌘J opens a small panel (a sheet on phones)
 * with one streamed reply. Anything that needs an answer, or more room,
 * opens the Agent page. Hidden on the Agent page itself.
 */
export function AgentQuickAsk() {
  const pathname = usePathname();
  const router = useRouter();
  const [run, setRun] = React.useState<AgentRun | undefined>();
  const [suggestions, setSuggestions] = React.useState<string[]>([]);
  const cancel = React.useRef<(() => void) | null>(null);

  React.useEffect(() => {
    let live = true;
    agentService.load().then((d) => live && setSuggestions(d.agents.flatMap((a) => a.prompts.map((p) => p.label)).slice(0, 3)));
    return () => {
      live = false;
      cancel.current?.();
    };
  }, []);

  if (pathname?.startsWith("/agent")) return null;

  const send = async (text: string) => {
    cancel.current?.();
    const data = await agentService.load();
    const { steps } = pickReply(data.agents, text);
    setRun(emptyRun);
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    cancel.current = playAgentScript(toQuickScript(steps, data.model), (event) => setRun((r) => reduceAgentRun(r ?? emptyRun, event)), { wordMs: reduce ? 0 : 28 });
  };

  const stop = () => {
    cancel.current?.();
    cancel.current = null;
    setRun((r) => (r && !r.stop ? reduceAgentRun(r, { at: Date.now(), stop: "stopped", type: "run.end" }) : r));
  };

  return (
    <div className="pointer-events-none fixed right-4 bottom-4 z-40 [&>*]:pointer-events-auto">
      <AgentQuickChat onExpand={() => router.push("/agent")} onSend={(text) => void send(text)} onStop={stop} run={run} suggestions={suggestions} />
    </div>
  );
}
