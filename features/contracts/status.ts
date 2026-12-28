import type { StatusTone } from "@/components/base/status-pill";
import { CONTRACT_STATUSES, type ContractStatus, QUOTE_STATUSES, type QuoteStatus } from "./types";

export const QUOTE_STATUS: Record<QuoteStatus, { label: string; tone: StatusTone }> = {
  accepted: { label: "Accepted", tone: "green" },
  declined: { label: "Declined", tone: "red" },
  draft: { label: "Draft", tone: "gray" },
  expired: { label: "Expired", tone: "amber" },
  sent: { label: "Sent", tone: "blue" },
  viewed: { label: "Viewed", tone: "violet" },
};
export const QUOTE_LABELS = QUOTE_STATUSES.map((s) => QUOTE_STATUS[s].label);
/** The status a filter chip or board lane names. */
export const quoteStatusFrom = (label: string) => QUOTE_STATUSES.find((s) => QUOTE_STATUS[s].label === label);

export const CONTRACT_STATUS: Record<ContractStatus, { label: string; tone: StatusTone }> = {
  active: { label: "Active", tone: "green" },
  awaiting: { label: "Awaiting signature", tone: "blue" },
  draft: { label: "Draft", tone: "gray" },
  ended: { label: "Ended", tone: "gray" },
  expiring: { label: "Expiring", tone: "amber" },
};
export const CONTRACT_LABELS = CONTRACT_STATUSES.map((s) => CONTRACT_STATUS[s].label);
export const contractStatusFrom = (label: string) => CONTRACT_STATUSES.find((s) => CONTRACT_STATUS[s].label === label);

/** Quotes still waiting on the client's answer. */
export const isOpen = (s: QuoteStatus) => s === "sent" || s === "viewed";
/** Contracts the client works under now. */
export const isLive = (s: ContractStatus) => s === "active" || s === "expiring";
