/**
 * Everything contracts reads from leads, in one file: the lead a quote
 * starts from, and the quotes leads already lists. Leads isn't part of
 * this template yet, so every lead reads as unknown (its quote starts with
 * no client) and none of its quotes come in. Point both functions at the
 * leads service once it exists.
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

/** The lead behind `?lead=`, or null when there is no such lead. */
export async function leadForQuote(_id: string): Promise<QuoteLead | null> {
  return null;
}

/** Every quote the leads list, so the links from a lead's record open here. */
export async function leadQuotes(): Promise<LeadQuoteImport[]> {
  return [];
}
