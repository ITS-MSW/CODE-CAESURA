import { leadsService } from "@/features/leads/service";

/**
 * Everything contracts reads from leads, in one file: the lead a quote
 * starts from, and the quotes leads already lists. Contracts only reads
 * leads; removing Leads means pointing both functions at nothing (null
 * and an empty list).
 */

/** A lead as a quote starts from it. */
export interface QuoteLead {
  id: string;
  /** The lead's name, for the record's lead link. */
  name: string;
  /** Who the quote is for. */
  company: string;
  contact?: string;
  /** The client it already is, when it was won. */
  clientId?: string | null;
  location?: string;
  seats?: number;
  owner?: string;
}

/** A quote a lead lists, to be kept by contracts under the same id and number. */
export interface LeadQuoteImport {
  lead: QuoteLead;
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

type LeadRowLike = { id: string; name: string; contact: { name: string }; locations: string[]; owner: string; teamSize: number; clientId?: string };
const leadOf = (r: LeadRowLike): QuoteLead => ({ clientId: r.clientId ?? null, company: r.name, contact: r.contact.name, id: r.id, location: r.locations[0], name: r.name, owner: r.owner, seats: r.teamSize });

/** The lead behind `?lead=`, or null when Leads doesn't know it. */
export async function leadForQuote(id: string): Promise<QuoteLead | null> {
  const found = await leadsService.get(id);
  return found ? leadOf(found.row) : null;
}

/** Every quote the leads list, so the links from a lead's record open here. */
export async function leadQuotes(): Promise<LeadQuoteImport[]> {
  const { rows } = await leadsService.list();
  const details = await Promise.all(rows.filter((r) => r.quote).map((r) => leadsService.get(r.id)));
  return details.flatMap((d) => {
    if (!d) return [];
    const lead = leadOf(d.row);
    return (d.record.quotes ?? []).map((q) => ({ id: q.id, lead, monthly: q.monthly, number: q.number, status: q.status, ...(q.plan && { plan: q.plan }), ...(q.seats && { seats: q.seats }), ...(q.sent && { sent: q.sent }), ...(q.expires && { expires: q.expires }) }));
  });
}
