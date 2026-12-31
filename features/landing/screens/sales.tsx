"use client";

import * as React from "react";
import { Button } from "@/components/base/button";
import { CheckIcon } from "@/components/base/icons";
import { type Deal, SalesPipeline } from "@/components/screens/sales-pipeline";
import { type DayDeal, useDay } from "../day";
import { pipeline } from "../service";

const euros = new Intl.NumberFormat("en-IE", { currency: "EUR", maximumFractionDigits: 0, style: "currency" });
const dayDeal = (d: Deal): DayDeal => ({ company: d.company, contact: d.contact, id: d.id, location: d.location, seats: d.seats });
/** The deals closest to signing, for a phone. */
const close = pipeline.deals.filter((d) => d.stage === "negotiating");

function Focus({ onWin }: { onWin: (deal: Deal) => void }) {
  const { day } = useDay();
  return (
    <ul className="flex flex-col gap-2">
      {close.map((d) => {
        const won = day.deal?.id === d.id;
        return (
          <li className="flex items-center gap-3 rounded-xl border p-3" key={d.id}>
            <div className="min-w-0 flex-1">
              <p className="truncate font-medium text-sm">{d.company}</p>
              <p className="text-muted-foreground text-xs tabular-nums">
                {euros.format(d.monthly)}/mo · {d.seats} seats
              </p>
            </div>
            <Button onClick={() => onWin(d)} variant={won ? "secondary" : "outline"}>
              {won && <CheckIcon variant="stroke" />}
              {won ? "Won" : "Mark won"}
            </Button>
          </li>
        );
      })}
    </ul>
  );
}

/** The pipeline, or the deals closest to signing on a phone. The deal won here is the one invoiced. */
export function Sales({ phone }: { phone: boolean }) {
  const { update, announce } = useDay();
  // Deals as the board has them now, quick adds included.
  const deals = React.useRef(new Map(pipeline.deals.map((d) => [d.id, d])));
  const win = (deal: Deal) => {
    update(() => ({ deal: dayDeal(deal), invoice: null }));
    announce(`${deal.company} signed on`, `${deal.seats} seats at ${deal.location}`);
  };
  const lose = (id: string) => update((d) => (d.deal?.id === id ? { deal: null, invoice: null } : {}));
  if (phone) return <Focus onWin={win} />;
  return (
    <SalesPipeline
      {...pipeline}
      className="min-h-0 flex-1 rounded-none border-0"
      initialColumn="proposal"
      onDealAdd={(deal) => deals.current.set(deal.id, deal)}
      onDealChange={(id, fields) => {
        const before = deals.current.get(id);
        if (!before) return;
        const after = { ...before, ...fields };
        deals.current.set(id, after);
        if (fields.stage === "won" && before.stage !== "won") win(after);
        else if (fields.stage && fields.stage !== "won") lose(id);
      }}
      onDealRemove={lose}
    />
  );
}
