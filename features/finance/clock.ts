import { invoiceEditor } from "@/demo/screens/invoice-editor";
import { createMockStore } from "@/lib/mock/store";

/**
 * The demo's clock: the real one, moved so the first visit lands on the
 * editor demo's day. Kept once, so time then runs on and a scheduled
 * invoice or price goes out when its day comes round. Only the finance
 * mock reads it; a real backend has a real clock.
 */
const clockStore = createMockStore<number>("finance:clock", () => {
  const start = new Date();
  start.setHours(0, 0, 0, 0);
  return Date.parse(`${invoiceEditor.today}T00:00:00`) - start.getTime();
});

/** Now, in the demo's time, as epoch milliseconds. */
export const demoNow = () => Date.now() + clockStore.read();

/** A moment in the demo's time as the real moment it happens, for the inbox. */
export const realAt = (demoMs: number) => demoMs - clockStore.read();

const pad = (n: number) => String(n).padStart(2, "0");

/** YYYY-MM-DD of a moment, in local time. */
export const localDay = (ms: number) => {
  const d = new Date(ms);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};

/**
 * A moment as its local wall time written in UTC form, like
 * "2026-12-27T09:00:00Z". Lists that read times in UTC then show the
 * hour as it was on the clock here.
 */
export const wallTime = (ms: number) => {
  const d = new Date(ms);
  return `${localDay(ms)}T${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}Z`;
};

/** The demo's now as wall time. */
export const demoWallNow = () => wallTime(demoNow());
