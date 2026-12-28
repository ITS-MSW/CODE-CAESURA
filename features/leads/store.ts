import { createMockStore } from "@/lib/mock/store";
import { type StoredLead, seedLeads } from "./mock-seed";

/**
 * The leads as the mock keeps them, in `caesura:leads`. One store, shared
 * by the service and the directory other modules read, so both see every
 * change. Only the mock uses this file.
 */
export const leadStore = createMockStore<StoredLead[]>("leads", seedLeads);
