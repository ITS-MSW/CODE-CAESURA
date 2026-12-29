import type { DataViewState } from "@/components/blocks/data-view";
import type { ContactTouch, NetworkContact } from "@/components/screens/contact-network";

export type { ContactTouch, NetworkContact };

/** A contact as the mock keeps it: an admin at a member company names that client. */
export interface StoredContact extends NetworkContact {
  /** The client the contact works at, by its id in Clients. Its name is read from there. */
  client?: string;
}

/** Everything the network screen opens with. */
export interface NetworkData {
  contacts: NetworkContact[];
  /** Contact id to the id of the client they work at, for the ones who do. */
  clients: Record<string, string>;
  /** Clients a new contact can work at, to link it by its company's name. */
  companies: { id: string; name: string }[];
  team: string[];
  locations: string[];
  today: string;
  you: string;
  /** Filters, sort, columns and layout as last left, on this device. */
  state?: Partial<DataViewState>;
}
