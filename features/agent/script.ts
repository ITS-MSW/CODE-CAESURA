import type { AgentStep, ChatAgent } from "@/components/screens/agent-chat";
import type { AgentScriptStep } from "@/lib/agent";

/** The agent and prompt a question matches, or the first agent with a line saying what it can run. */
export function pickReply(agents: ChatAgent[], text: string): { agent?: ChatAgent; prompt?: string; steps: AgentStep[] } {
  const asked = text.trim().toLowerCase();
  for (const agent of agents) {
    const prompt = agent.prompts.find((p) => p.label.toLowerCase() === asked) ?? agent.prompts.find((p) => asked.length > 3 && p.label.toLowerCase().includes(asked));
    if (prompt) return { agent, prompt: prompt.label, steps: prompt.steps };
  }
  const agent = agents[0];
  const labels = agents.flatMap((a) => a.prompts.map((p) => p.label));
  return { agent, steps: [{ kind: "text", text: agent ? `In this demo I can run: ${labels.join(", ")}.` : "No agent is switched on." }] };
}

/** Steps as a stream, stopping at the first approval: the full chat is where it gets answered. */
export function toQuickScript(steps: AgentStep[], model?: string): AgentScriptStep[] {
  const script: AgentScriptStep[] = [{ event: { model, type: "run.start" }, wait: 300 }];
  steps.forEach((step, i) => {
    const id = `q${i}`;
    if (step.kind === "tool") script.push({ event: { id, input: step.input, tool: step.name, type: "tool.start" }, wait: 220 }, { event: { id, result: step.result, type: "tool.end" }, wait: 700 });
    else if (step.kind === "think") script.push({ event: { id, text: step.text, type: "thinking.delta" }, wait: 300 }, { event: { id, type: "thinking.end" }, wait: 250 });
    else if (step.kind === "text") script.push({ event: { id, text: step.text, type: "text.delta" }, wait: 200 }, { event: { id, type: "text.end" }, wait: 80 });
  });
  const approval = steps.findIndex((s) => s.kind === "approve");
  if (approval >= 0) {
    const step = steps[approval];
    if (step.kind === "approve") {
      const before = script.filter((s) => !("id" in s.event) || Number(String(s.event.id).slice(1)) < approval);
      return [...before, { event: { action: step.action, id: `q${approval}`, preview: step.preview, type: "approval.request" }, wait: 250 }, { event: { stop: "waiting", type: "run.end" }, wait: 0 }];
    }
  }
  return [...script, { event: { stop: "done", type: "run.end" }, wait: 0 }];
}
