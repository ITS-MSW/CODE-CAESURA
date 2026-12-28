import { leadRecord } from "@/demo/screens/lead-record";

/**
 * The quotes the first leads were sent, kept by contracts like every
 * quote: Halcyon Bio's as the lead record demo has them, and one or two
 * for the leads further along. Leads' seed reads this table too, so its
 * timelines name the same numbers. Only the mocks use this file.
 */

/** A quote written for a lead, before contracts joins it to the lead it's for. */
export interface LeadQuoteSeed {
  leadId: string;
  id: string;
  number: string;
  status: "draft" | "sent" | "viewed" | "accepted" | "declined" | "expired";
  monthly: number;
  plan?: string;
  seats?: number;
  /** YYYY-MM-DD. */
  sent?: string;
  expires?: string;
}

const HALCYON: LeadQuoteSeed[] = (leadRecord.quotes ?? []).map((q) => ({ ...q, id: `qt-${q.number.slice(-4)}`, leadId: leadRecord.lead.id }));

export const LEAD_QUOTE_SEED: LeadQuoteSeed[] = [
  ...HALCYON,
  { expires: "2026-12-31", id: "qt-0429", leadId: "ld-1019", monthly: 4400, number: "Q-2026-0429", plan: "Private office", seats: 11, sent: "2026-12-01", status: "viewed" },
  { expires: "2027-01-20", id: "qt-0438", leadId: "ld-1034", monthly: 2100, number: "Q-2026-0438", plan: "Dedicated desks", seats: 7, sent: "2026-12-21", status: "sent" },
  { expires: "2027-01-18", id: "qt-0445", leadId: "ld-1035", monthly: 480, number: "Q-2026-0445", plan: "Hot desks", seats: 2, sent: "2026-12-19", status: "sent" },
  { expires: "2027-01-09", id: "qt-0456", leadId: "ld-1025", monthly: 5900, number: "Q-2026-0456", plan: "Private office", seats: 14, sent: "2026-12-10", status: "viewed" },
  { expires: "2027-01-27", id: "qt-0467", leadId: "ld-1025", monthly: 5600, number: "Q-2026-0467", plan: "Private office", seats: 14, status: "draft" },
  { expires: "2027-01-22", id: "qt-0476", leadId: "ld-1037", monthly: 1380, number: "Q-2026-0476", plan: "Dedicated desks", seats: 4, sent: "2026-12-23", status: "accepted" },
  { expires: "2027-01-07", id: "qt-0486", leadId: "ld-1017", monthly: 1920, number: "Q-2026-0486", plan: "Dedicated desks", seats: 6, sent: "2026-12-08", status: "accepted" },
  { expires: "2027-01-11", id: "qt-0494", leadId: "ld-1021", monthly: 2700, number: "Q-2026-0494", plan: "Private office", seats: 8, sent: "2026-12-12", status: "accepted" },
  { expires: "2027-01-13", id: "qt-0501", leadId: "ld-1028", monthly: 1860, number: "Q-2026-0501", plan: "Dedicated desks", seats: 6, sent: "2026-12-14", status: "viewed" },
  { expires: "2027-01-08", id: "qt-0508", leadId: "ld-1022", monthly: 1500, number: "Q-2026-0508", plan: "Event hire", seats: 5, sent: "2026-12-09", status: "declined" },
];
