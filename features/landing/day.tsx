"use client";

import * as React from "react";
import { useNotch } from "@/components/base/notch";

export interface DayBooking {
  id: string;
  room: string;
  /** Minutes from midnight. */
  start: number;
  end: number;
}

export interface DayDeal {
  id: string;
  company: string;
  contact: string;
  seats: number;
  location: string;
}

export interface DayContract {
  customer: string;
  seats: number;
  plan: string;
  /** Value over the term, once the builder has worked it out. */
  total: number | null;
  sent: boolean;
}

export interface DayInvoice {
  number: string;
  customer: string;
  total: number;
  paid: boolean;
}

/** What the visitor did today. Kept in memory only: a reload starts the day again. */
export interface DayState {
  workspace: string;
  booking: DayBooking | null;
  deal: DayDeal | null;
  contract: DayContract | null;
  invoice: DayInvoice | null;
  /** Titles of the tasks closed. */
  closed: string[];
  notes: number;
  /** Companies answered. */
  replied: string[];
  /** Titles of the agent proposals approved. */
  approved: string[];
  /** Module ids switched off on the switchboard. */
  hidden: string[];
}

export const DEFAULT_WORKSPACE = "Meridian Works";

const START: DayState = { approved: [], booking: null, closed: [], contract: null, deal: null, hidden: [], invoice: null, notes: 0, replied: [], workspace: DEFAULT_WORKSPACE };

interface DayValue {
  day: DayState;
  update: (change: (day: DayState) => Partial<DayState>) => void;
  /** Says what just happened in the Notch. */
  announce: (title: string, detail?: string) => void;
}

const DayContext = React.createContext<DayValue | null>(null);

export function DayProvider({ children }: { children: React.ReactNode }) {
  const [day, setDay] = React.useState(START);
  const notch = useNotch();
  const update = React.useCallback((change: (day: DayState) => Partial<DayState>) => setDay((d) => ({ ...d, ...change(d) })), []);
  const announce = React.useCallback((title: string, detail?: string) => void notch.show({ detail, duration: 3200, id: "day", kind: "message", title }), [notch]);
  const value = React.useMemo(() => ({ announce, day, update }), [announce, day, update]);
  return <DayContext value={value}>{children}</DayContext>;
}

export function useDay() {
  const value = React.use(DayContext);
  if (!value) throw new Error("useDay needs a DayProvider above it");
  return value;
}

/** The name to show while the field is empty or half typed. */
export const workspaceName = (day: DayState) => day.workspace.trim() || DEFAULT_WORKSPACE;
