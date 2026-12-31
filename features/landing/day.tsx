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

export interface DayInvoice {
  number: string;
  customer: string;
  total: number;
  paid: boolean;
}

/** What the visitor did in the window. Kept in memory only: a reload starts again. */
export interface DayState {
  booking: DayBooking | null;
  deal: DayDeal | null;
  invoice: DayInvoice | null;
}

const START: DayState = { booking: null, deal: null, invoice: null };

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
