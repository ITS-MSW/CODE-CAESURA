/**
 * Where automations sends people. Only addresses cross modules here.
 */

export const AUTOMATIONS_HREF = "/automations";
export const workflowHref = (id: string, run?: string) => `/automations/${encodeURIComponent(id)}${run ? `?run=${encodeURIComponent(run)}` : ""}`;
export const runHref = (agent?: string, run?: string) => {
  const q = new URLSearchParams({ view: "runs" });
  if (agent) q.set("agent", agent);
  if (run) q.set("run", run);
  return `/automations?${q}`;
};
export const approvalsHref = (tab?: "open" | "snoozed" | "decided") => `/automations?view=approvals${tab && tab !== "open" ? `&tab=${tab}` : ""}`;
