import type { SettingsProps, SettingsSession, SettingsValues } from "@/components/screens/settings";
import { settings as demo } from "@/demo/screens/settings";
import { createMockStore, latency } from "@/lib/mock/store";

export type SettingsData = Omit<SettingsProps, "className">;

/** What settings need from a backend. Swap `settingsService` for a real one. */
export interface SettingsService {
  /** Everything the settings screen shows. */
  load(): Promise<SettingsData>;
  /** Checks and stores the form; throws with a plain message when a value is wrong. */
  save(values: SettingsValues): Promise<SettingsValues>;
  sessions(): Promise<SettingsSession[]>;
  /** Ends every session but this one. */
  signOutOthers(): Promise<SettingsSession[]>;
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const BIO_LIMIT = 160;

const store = createMockStore<SettingsData>("settings", () => demo);

/** The first problem with a form, in words, or null when it can be saved. */
function problemWith(values: SettingsValues, takenSlugs: string[]): string | null {
  if (!values.name.trim()) return "Add your name";
  if (!EMAIL.test(values.email)) return "That email looks incomplete";
  if (values.bio.length > BIO_LIMIT) return `About is ${values.bio.length - BIO_LIMIT} characters over`;
  if (!values.workspace.trim()) return "Give the workspace a name";
  if (values.slug.length < 3) return "The workspace address needs at least 3 characters";
  if (!SLUG.test(values.slug)) return "Use lowercase letters, numbers and dashes in the address";
  if (takenSlugs.includes(values.slug)) return `${values.slug} is already in use`;
  if (!values.locations.length) return "Keep at least one location";
  if (values.locations.some((l) => !l.trim())) return "Name every location";
  if (values.quietHours && values.quietFrom === values.quietTo) return "Quiet hours need different start and end times";
  return null;
}

export const settingsService: SettingsService = {
  load: async () => {
    await latency();
    return store.read();
  },
  save: async (values) => {
    await latency();
    const problem = problemWith(values, store.read().takenSlugs);
    if (problem) throw new Error(problem);
    const clean = { ...values, bio: values.bio.trim(), locations: values.locations.map((l) => l.trim()), name: values.name.trim(), workspace: values.workspace.trim() };
    store.update((data) => ({ ...data, values: clean }));
    return clean;
  },
  sessions: async () => {
    await latency();
    return store.read().sessions;
  },
  signOutOthers: async () => {
    await latency();
    return store.update((data) => ({ ...data, sessions: data.sessions.filter((s) => s.current) })).sessions;
  },
};
