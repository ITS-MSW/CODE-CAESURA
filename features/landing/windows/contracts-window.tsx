"use client";

import * as React from "react";
import { Button } from "@/components/base/button";
import { CheckIcon, MinusIcon, PlusIcon } from "@/components/base/icons";
import { NumberTicker } from "@/components/base/number-ticker";
import { SegmentedControl, SegmentedControlItem } from "@/components/base/segmented-control";
import { ContractBuilder } from "@/components/screens/contract-builder";
import { useDay } from "../day";
import { type Customer, contractFor, DEFAULT_CUSTOMER, PLAN } from "../service";
import { Window } from "../window";

const PLANS = contractFor(DEFAULT_CUSTOMER).plans;
const CURRENCY = { currency: "EUR", maximumFractionDigits: 0, style: "currency" } as const;

function Focus({ customer }: { customer: Customer }) {
  const { day, update, announce } = useDay();
  const current = day.contract?.customer === customer.company ? day.contract : null;
  const seats = current?.seats ?? customer.seats;
  const plan = current?.plan ?? PLAN.id;
  const sent = current?.sent ?? false;
  const price = PLANS.find((p) => p.id === plan)?.perSeat ?? PLAN.perSeat;
  const change = (next: { seats?: number; plan?: string; sent?: boolean }) =>
    update(() => ({ contract: { customer: customer.company, plan, seats, sent: false, total: null, ...next } }));
  return (
    <div className="flex flex-col gap-4">
      <p className="truncate font-medium">{customer.company}</p>
      <SegmentedControl aria-label="Plan" className="w-full" onValueChange={(v) => v && change({ plan: v })} value={plan}>
        {PLANS.map((p) => (
          <SegmentedControlItem key={p.id} value={p.id}>
            {p.name}
          </SegmentedControlItem>
        ))}
      </SegmentedControl>
      <div className="flex items-center gap-3">
        <span className="flex-1 text-sm">Seats</span>
        <Button aria-label="Fewer seats" disabled={seats <= 1} onClick={() => change({ seats: seats - 1 })} size="icon-lg" variant="outline">
          <MinusIcon variant="stroke" />
        </Button>
        <span aria-live="polite" className="w-8 text-center tabular-nums">
          {seats}
        </span>
        <Button aria-label="More seats" onClick={() => change({ seats: seats + 1 })} size="icon-lg" variant="outline">
          <PlusIcon variant="stroke" />
        </Button>
      </div>
      <p className="flex items-baseline gap-2">
        <NumberTicker className="font-semibold text-3xl tracking-tight" duration={0.4} options={CURRENCY} value={seats * price} />
        <span className="text-muted-foreground text-sm">a month</span>
      </p>
      <Button
        onClick={() => {
          change({ sent: true });
          announce("Sent for signature", customer.company);
        }}
        size="xl"
        variant={sent ? "secondary" : "default"}
      >
        {sent && <CheckIcon variant="stroke" />}
        {sent ? "Sent" : "Send for signature"}
      </Button>
    </div>
  );
}

/** 11:00: the contract for whoever signed on at 09:30. */
export function ContractsWindow() {
  const { day, update, announce } = useDay();
  const customer: Customer = React.useMemo(
    () => (day.deal ? { company: day.deal.company, contact: day.deal.contact, location: day.deal.location, seats: day.deal.seats } : DEFAULT_CUSTOMER),
    [day.deal],
  );
  const props = React.useMemo(() => contractFor(customer), [customer]);
  /** The last draft the builder reported, for a send without any change. */
  const last = React.useRef<{ customer: string; seats: number; plan: string; total: number | null } | null>(null);
  return (
    <Window focus={<Focus customer={customer} />} module="contracts" time="11:00" title="Contract">
      <div className="scrollbar-thin min-h-0 flex-1 overflow-y-auto">
        <ContractBuilder
          {...props}
          className="p-4"
          key={customer.company}
          onChange={(draft, figures) => {
            last.current = { customer: customer.company, plan: draft.plan, seats: draft.seats, total: figures.total };
            update((d) => ({ contract: { customer: customer.company, plan: draft.plan, seats: draft.seats, sent: d.contract?.customer === customer.company && d.contract.sent, total: figures.total } }));
          }}
          onSend={(draft) => {
            const total = last.current?.customer === customer.company ? last.current.total : null;
            update(() => ({ contract: { customer: customer.company, plan: draft.plan, seats: draft.seats, sent: true, total } }));
            announce("Sent for signature", customer.company);
          }}
          onUnsend={() => update((d) => (d.contract ? { contract: { ...d.contract, sent: false } } : {}))}
        />
      </div>
    </Window>
  );
}
