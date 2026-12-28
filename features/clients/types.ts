import type { DataViewSavedView, DataViewState } from "@/components/blocks/data-view";
import type { ClientWizardProps, NewClient } from "@/components/blocks/client-wizard";
import type { ClientHealth, ClientRecordContact, ClientRecordNote, ClientRecordProps, ClientRecordTab, ClientRecordUpdate } from "@/components/screens/client-record";

export type { ClientHealth, ClientRecordContact, ClientRecordNote, ClientRecordTab, ClientRecordUpdate, NewClient };

export const CLIENT_STATUSES = ["Onboarding", "Active", "Renewing", "Paused", "Ending"] as const;
export type ClientStatus = (typeof CLIENT_STATUSES)[number];

export const CLIENT_HEALTH: readonly ClientHealth[] = ["healthy", "watch", "at-risk"];

/** One client company as the list shows it. */
export interface ClientRow {
  id: string;
  name: string;
  /** Seed for the gradient logo. */
  logo: string;
  location: string;
  plan: string;
  owner: string;
  health: ClientHealth;
  status: ClientStatus;
  seats: { used: number; total: number };
  /** Monthly recurring revenue. */
  mrr: number;
  /** Left to pay on open and late invoices. */
  outstanding: number;
  /** Late invoices. */
  late: number;
  /** Renewal date, YYYY-MM-DD. */
  renews: string;
  autoRenew: boolean;
  tags: string[];
  archived: boolean;
  /** The main contact, for the peek and the CSV. */
  contact?: { name: string; email: string };
  /** The member company it is, in the members area. */
  memberId?: string;
}

/** Where the list was left: the open view and its state, restored on the next visit. */
export interface ClientViewMemory {
  viewId: string;
  state: DataViewState;
}

/** Everything the list needs. */
export interface ClientList {
  rows: ClientRow[];
  staff: string[];
  you: string;
  /** YYYY-MM-DD. */
  today: string;
  currency: string;
  locations: string[];
  plans: string[];
  /** Every tag in use, most used first. */
  tags: string[];
  views: DataViewSavedView[];
  memory: ClientViewMemory | null;
}

/** What the new-client wizard offers to choose from. */
export type ClientWizardOptions = Pick<ClientWizardProps, "locations" | "owners" | "tags" | "seatRanges" | "plans" | "currency" | "today">;

/** The record's data, without its callbacks. */
export type ClientRecordData = Omit<
  ClientRecordProps,
  | "className"
  | "initialTab"
  | `on${string}`
>;

/** One client with its record and its neighbours in the list. */
export interface ClientDetail {
  client: ClientRow;
  record: ClientRecordData;
  /** Invoices billing keeps under the same id, so they open there. */
  billed: string[];
  prev?: { id: string; name: string };
  next?: { id: string; name: string };
}

/** What a bulk change or a board move can set on many clients. */
export interface ClientPatch {
  owner?: string;
  health?: ClientHealth;
  status?: ClientStatus;
  location?: string;
  tags?: string[];
  archived?: boolean;
}
