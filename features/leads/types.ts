import type { DataViewSavedView, DataViewState } from "@/components/blocks/data-view";
import type { LeadWizardProps, NewLead } from "@/components/blocks/lead-wizard";
import type { Deal, DealActivity, PipelineFilters, PipelineView, SalesPipelineProps } from "@/components/screens/sales-pipeline";
import type {
  Lead,
  LeadActivity,
  LeadContact,
  LeadQuote,
  LeadRecordProps,
  LeadRecordTab,
  LeadSource,
  LeadSpaceKind,
  LeadStage,
  LeadTask,
  LeadTour,
  LeadUpdate,
} from "@/components/screens/lead-record";

export type { Deal, DealActivity, PipelineFilters, PipelineView };
export type { Lead, LeadActivity, LeadContact, LeadQuote, LeadRecordTab, LeadSource, LeadSpaceKind, LeadStage, LeadTask, LeadTour, LeadUpdate, NewLead };

/** Every stage in order, lost last. */
export const LEAD_STAGES = ["new", "contacted", "tour", "proposal", "won", "lost"] as const satisfies readonly LeadStage[];
/** The stages a lead is still being worked in. */
export const OPEN_STAGES: readonly LeadStage[] = ["new", "contacted", "tour", "proposal"];

export const LEAD_TEMPERATURES = ["Hot", "Warm", "Cold"] as const;
export type LeadTemperature = (typeof LEAD_TEMPERATURES)[number];

/** One lead as the list shows it. */
export interface LeadRow {
  id: string;
  name: string;
  kind: Lead["kind"];
  /** Seed for the gradient logo. */
  logo: string;
  stage: LeadStage;
  lostReason: string | null;
  /** For a lost lead, the stage reopening goes back to. */
  lostFrom: LeadStage | null;
  source: LeadSource;
  owner: string;
  /** Estimated value a month. */
  value: number;
  teamSize: number;
  kinds: LeadSpaceKind[];
  /** YYYY-MM-DD, or null when unknown. */
  moveIn: string | null;
  /** Location names, in order of preference. */
  locations: string[];
  next: Lead["next"];
  tour: LeadTour | null;
  contact: { name: string; email: string };
  /** Out of 100, the way the record works it out. */
  score: number;
  temperature: LeadTemperature;
  /** YYYY-MM-DD it came in. */
  created: string;
  /** YYYY-MM-DD it entered its stage. */
  since: string;
  /** YYYY-MM-DD of the last email, call or tour, or null. */
  touched: string | null;
  tags: string[];
  /** The quote furthest along, for the list. */
  quote: { number: string; status: LeadQuote["status"] } | null;
  /** The client a won lead became. */
  clientId?: string;
}

/** Where the list was left: the open view and its state, restored on the next visit. */
export interface LeadViewMemory {
  viewId: string;
  state: DataViewState;
}

/** Everything the list needs. */
export interface LeadList {
  rows: LeadRow[];
  staff: string[];
  you: string;
  /** YYYY-MM-DD. */
  today: string;
  currency: string;
  locations: string[];
  /** Reasons offered when a lead is marked lost. */
  lostReasons: string[];
  views: DataViewSavedView[];
  memory: LeadViewMemory | null;
}

/** What the new-lead wizard offers, duplicates to check against included. */
export type LeadWizardOptions = Pick<LeadWizardProps, "existing" | "locations" | "owners" | "me" | "mustHaveOptions" | "rates" | "currency" | "today" | "defaultCountry">;

/** The record's data, without its callbacks. */
export type LeadRecordData = Omit<LeadRecordProps, "className" | "initialTab" | `on${string}`>;

/** One lead with its record and its neighbours in the list. */
export interface LeadDetail {
  row: LeadRow;
  record: LeadRecordData;
  prev?: { id: string; name: string };
  next?: { id: string; name: string };
}

/** The pipeline screen's data, without its class name. */
export type LeadPipeline = Omit<SalesPipelineProps, "className">;

/** A deal changed on the pipeline, in the deal's terms. */
export interface DealChange {
  /** What changed on the card; won converts the lead. */
  fields: Partial<Omit<Deal, "id" | "activity">>;
  /** Timeline entries the pipeline added, under the ids to keep them by. */
  log?: LeadActivity[];
  /** Timeline entries taken back, by id. */
  unlog?: string[];
}

/** How the pipeline was left: board or table, and its filters. */
export interface PipelineMemory {
  view: PipelineView;
  filters: PipelineFilters;
}

/** What a bulk change or a board move can set on many leads. */
export interface LeadPatch {
  owner?: string;
  stage?: LeadStage;
  /** With stage "lost". */
  lostReason?: string | null;
  tags?: string[];
}

/** What converting a lead made. */
export interface LeadConversion {
  clientId: string;
  clientName: string;
}
