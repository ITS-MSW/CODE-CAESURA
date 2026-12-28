import type { DataViewSavedView, DataViewState } from "@/components/blocks/data-view";
import type { ContractBuilderProps, ContractDraft } from "@/components/screens/contract-builder";
import type { ContractBilling, ContractRecordProps, ContractRecordTab, ContractStatus } from "@/components/screens/contract-record";
import type { QuoteComposerProps } from "@/components/screens/quote-composer";

export type { ContractBilling, ContractDraft, ContractRecordTab, ContractStatus };

export const QUOTE_STATUSES = ["draft", "sent", "viewed", "accepted", "declined", "expired"] as const;
/** Where a quote stands. Expired is worked out: sent or viewed, and past its last day. */
export type QuoteStatus = (typeof QUOTE_STATUSES)[number];

export const CONTRACT_STATUSES: readonly ContractStatus[] = ["draft", "awaiting", "active", "expiring", "ended"];

/** A client a quote or contract can be for, as the pickers show it. */
export interface ClientOption {
  id: string;
  name: string;
  /** Seed for the gradient logo. */
  logo: string;
  location: string;
  plan: string;
  seats: number;
  /** What it pays a month now. */
  mrr: number;
  contact?: { name: string; email: string };
}

/** One quote as the list shows it. */
export interface QuoteRow {
  id: string;
  /** Q-1042. */
  number: string;
  /** Who it is for: the client's name, a lead's company, or empty before one is picked. */
  customer: string;
  logo: string;
  clientId: string | null;
  leadId?: string;
  contact: string;
  owner: string;
  location: string;
  status: QuoteStatus;
  /** A month, after the quote's discount. */
  monthly: number;
  seats: number;
  /** The first plan on it. */
  plan: string;
  lineCount: number;
  version: number;
  /** YYYY-MM-DD. */
  created: string;
  sent: string | null;
  /** The last day it holds: from when it was sent, or would be if sent today. */
  expires: string;
  /** The day it was accepted or declined. */
  decided: string | null;
  /** The contract made from it. */
  contractId?: string;
}

/** One contract as the list shows it. */
export interface ContractRow {
  id: string;
  /** CT-2041. */
  number: string;
  name: string;
  client: string;
  clientId: string;
  logo: string;
  location: string;
  status: ContractStatus;
  plan: string;
  seats: number;
  /** Every line a month. */
  monthly: number;
  billing: ContractBilling;
  /** YYYY-MM-DD. */
  start: string;
  renews: string;
  endsOn: string | null;
  autoRenew: boolean;
  owner: string;
  signer: string;
  /** Signatures in and asked for. */
  signed: { done: number; total: number };
  termMonths: number;
  quoteId?: string;
  leadId?: string;
}

/** Where a list was left: the open view and its state, restored on the next visit. */
export interface ListMemory {
  viewId: string;
  state: DataViewState;
}

/** What both lists are drawn from. */
export interface ListData<Row> {
  rows: Row[];
  staff: string[];
  /** YYYY-MM-DD. */
  today: string;
  currency: string;
  locations: string[];
  views: DataViewSavedView[];
  memory: ListMemory | null;
}

export type QuoteList = ListData<QuoteRow>;
export type ContractList = ListData<ContractRow>;

/** The composer's data, without its styling. */
export type QuoteComposerData = Omit<QuoteComposerProps, "className">;

/** One quote with what the composer and its bar need. */
export interface QuoteDetail {
  /** Absent for a quote not saved yet. */
  quote: QuoteRow | null;
  composer: QuoteComposerData;
  clients: ClientOption[];
  /** The lead it was started from, when Leads knows it. */
  lead?: { id: string; name: string };
  /** Contracts can be made only from accepted quotes; the one made from it, when there is one. */
  contract?: { id: string; number: string };
  prev?: { id: string; number: string };
  next?: { id: string; number: string };
}

/** Where a new quote starts from: a client, a lead, or neither. */
export interface QuoteStart {
  clientId?: string | null;
  leadId?: string | null;
}

/** The record's data, without its callbacks and view state. */
export type ContractRecordData = Omit<ContractRecordProps, "className" | "initialTab" | `on${string}`>;

/** One contract with its record and its neighbours in the list. */
export interface ContractDetail {
  contract: ContractRow;
  record: ContractRecordData;
  /** Invoice ids finance keeps, so they open there. */
  billed: string[];
  prev?: { id: string; number: string };
  next?: { id: string; number: string };
}

/** The builder's data, without its styling. */
export type ContractBuilderData = Omit<ContractBuilderProps, "className">;

/** What the new-contract page starts from, filled in from a quote or a client when given. */
export interface ContractStart {
  clients: ClientOption[];
  client: ClientOption | null;
  quote?: { id: string; number: string; status: QuoteStatus; contractId?: string };
  /** The quote names its client, so it can't change. */
  clientFixed: boolean;
  /** Null until a client is picked. */
  builder: ContractBuilderData | null;
  /** First day, YYYY-MM-DD. */
  start: string;
  today: string;
}

/** What creating a contract stores: the builder's draft when there is one, else the quote's lines or the client's plan. */
export interface NewContract {
  clientId: string;
  quoteId?: string;
  /** YYYY-MM-DD, from today on. */
  start: string;
  /** Plan, seats, term, extras, growth steps and clauses as the builder left them. */
  draft?: ContractDraft;
}

/** Whose draft the builder is: the accepted quote's, or the client's when there is no quote. */
export interface ContractDraftKey {
  quoteId?: string | null;
  clientId?: string | null;
}

/** What a bulk change or a board move can set on many quotes. */
export interface QuotePatch {
  owner?: string;
  status?: QuoteStatus;
}

/** What a bulk change or a board move can set on many contracts. */
export interface ContractPatch {
  owner?: string;
  autoRenew?: boolean;
  /** Only draft and awaiting: sending for signature, and its undo. */
  status?: ContractStatus;
}

/** A quote as a lead's record lists it. */
export interface LeadQuoteSummary {
  id: string;
  number: string;
  status: QuoteStatus;
  monthly: number;
  plan?: string;
  seats?: number;
  sent?: string;
  expires?: string;
}
