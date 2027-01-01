"use client";

import { AgentApprovals } from "@/components/screens/agent-approvals";
import { INCOMING_PROPOSALS, SEED_DECIDED, SEED_RULES, seedProposals } from "@/features/automations/mock-seed";

/*
 * The queue as a fresh workspace holds it, from the seed: reading the service
 * would use up the proposal that arrives while you look. What is done here
 * isn't kept.
 */
const PROPOSALS = seedProposals();

/*
 * The screen pins Approve to its foot, so from a wide layout it takes only the
 * part of the window the panel shows, not the whole window: the panel less the
 * window's inset, and from `xl` less its rail too.
 */
export default function ApprovalsWindow() {
  return (
    <div className="flex min-h-0 flex-1 flex-col lg:h-[24.5rem] lg:w-[calc(100cqw-1rem)] lg:flex-none xl:w-[calc(100cqw-9.5rem)]">
      <AgentApprovals className="h-auto min-h-0 flex-1 rounded-none border-0" decided={SEED_DECIDED} incoming={INCOMING_PROPOSALS} proposals={PROPOSALS} rules={SEED_RULES} />
    </div>
  );
}
