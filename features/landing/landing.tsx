"use client";

import * as React from "react";
import { NotchProvider } from "@/components/base/notch";
import { Clock } from "./clock";
import { Close } from "./close";
import { Daylight } from "./daylight";
import { DayProvider, useDay } from "./day";
import { Footer } from "./footer";
import { Header } from "./header";
import { Hero } from "./hero";
import { Palette } from "./palette";
import { Price } from "./price";
import { Questions } from "./questions";
import { Hour } from "./section";
import { Switchboard } from "./switchboard";
import { UnderHood } from "./under-hood";
import { useCurrentHour } from "./use-current-hour";
import { useNight } from "./use-night";
import { AutomationsWindow } from "./windows/automations-window";
import { clock } from "./windows/clock-format";
import { ContractsWindow } from "./windows/contracts-window";
import { FinanceWindow } from "./windows/finance-window";
import { RoomsWindow } from "./windows/rooms-window";
import { SalesWindow } from "./windows/sales-window";
import { TeamWindow } from "./windows/team-window";

/** The hours between breakfast and supper, each told what the earlier ones did. */
function Hours() {
  const { day } = useDay();
  const { booking, contract, deal } = day;
  return (
    <>
      <Hour id="rooms">
        <RoomsWindow />
      </Hour>
      <Hour id="sales">
        <SalesWindow />
      </Hour>
      <Hour carried={deal && `${deal.company}, won at 09:30`} id="contracts">
        <ContractsWindow />
      </Hour>
      <Hour carried={[contract && `${contract.seats} seats from 11:00`, booking && `${booking.room} at ${clock(booking.start)}`].filter(Boolean).join(" and ") || null} id="finance">
        <FinanceWindow />
      </Hour>
      <Hour id="team">
        <TeamWindow />
      </Hour>
      <Hour id="automations">
        <AutomationsWindow />
      </Hour>
    </>
  );
}

function Page() {
  const hour = useCurrentHour();
  const night = useNight();
  const [search, setSearch] = React.useState(false);
  React.useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      // A screen that has its own ⌘K keeps it.
      if (e.key.toLowerCase() !== "k" || !(e.metaKey || e.ctrlKey) || e.defaultPrevented) return;
      e.preventDefault();
      setSearch((o) => !o);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <div className="relative isolate overflow-x-clip">
      <Daylight hour={hour} />
      <Header night={night} onSearch={() => setSearch(true)} />
      <Clock hour={hour} night={night} />
      <main>
        <Hero />
        <Hours />
        <Close />
        <Switchboard />
        <UnderHood onSearch={() => setSearch(true)} />
        <Price />
        <Questions />
      </main>
      <Footer />
      <Palette onOpenChange={setSearch} open={search} />
    </div>
  );
}

/** The public page: one working day at Meridian Works, then what's in the template. */
export function Landing() {
  return (
    <NotchProvider>
      <DayProvider>
        <Page />
      </DayProvider>
    </NotchProvider>
  );
}
