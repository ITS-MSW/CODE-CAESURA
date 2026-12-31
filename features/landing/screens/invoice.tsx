"use client";

import * as React from "react";
import { Button } from "@/components/base/button";
import { CheckIcon } from "@/components/base/icons";
import { NumberTicker } from "@/components/base/number-ticker";
import { StatusPill } from "@/components/base/status-pill";
import { MonthBars } from "@/components/charts/month-bars";
import { InvoiceEditor } from "@/components/screens/invoice-editor";
import { useDay } from "../day";
import { CLIENT, type Customer, invoiceFor, REVENUE } from "../service";
import { clock } from "./clock-format";

const CURRENCY = { currency: "EUR", maximumFractionDigits: 0, style: "currency" } as const;
const euros = new Intl.NumberFormat("en-IE", CURRENCY);
/** How long the bank takes, in the demo. */
const SETTLES_MS = 2600;

/** January as it stands, with today's invoice once it is paid. */
function Takings() {
  const { day } = useDay();
  const paid = day.invoice?.paid ? day.invoice.total : 0;
  const data = REVENUE.map((m) => (m.month === "Jan" ? { ...m, amount: m.amount + paid } : m));
  const january = data.at(-1)?.amount ?? 0;
  return (
    <div className="flex items-center gap-6 border-t px-4 py-3 max-md:flex-col max-md:items-stretch max-md:gap-3">
      <div className="shrink-0">
        <p className="text-muted-foreground text-xs">January</p>
        <NumberTicker className="font-semibold text-xl tracking-tight" options={CURRENCY} value={january} />
      </div>
      <MonthBars aria-label="Money in per month" className="h-12 min-w-0 flex-1" data={data} format={(n) => euros.format(n)} />
      <div className="flex w-32 shrink-0 justify-end max-md:hidden">
        {day.invoice && (
          <StatusPill live={!day.invoice.paid} tone={day.invoice.paid ? "green" : "amber"}>
            {day.invoice.paid ? "Paid" : "On its way"}
          </StatusPill>
        )}
      </div>
    </div>
  );
}

/** The invoice for the deal and the room. Sending it brings the money in. */
export function Invoice({ phone }: { phone: boolean }) {
  const { day, update, announce } = useDay();
  const timer = React.useRef<ReturnType<typeof setTimeout>>(undefined);
  React.useEffect(() => () => clearTimeout(timer.current), []);

  const { booking, deal } = day;
  const customer: Customer = deal ? { company: deal.company, contact: deal.contact, location: deal.location, seats: deal.seats } : CLIENT;
  const room = booking ? { hours: (booking.end - booking.start) / 60, room: booking.room, time: clock(booking.start) } : null;
  const editor = invoiceFor(customer, room);
  const due = editor.lines.reduce((sum, l) => sum + l.price * l.quantity * (1 + l.vat / 100), 0);

  const send = (number: string, total: number) => {
    clearTimeout(timer.current);
    update(() => ({ invoice: { customer: customer.company, number, paid: false, total } }));
    announce("Invoice sent", customer.company);
    timer.current = setTimeout(() => {
      update((d) => (d.invoice?.number === number ? { invoice: { ...d.invoice, paid: true } } : {}));
      announce(`${euros.format(total)} landed`, customer.company);
    }, SETTLES_MS);
  };
  const unsend = () => {
    clearTimeout(timer.current);
    update(() => ({ invoice: null }));
  };
  const sent = day.invoice?.customer === customer.company;

  if (phone)
    return (
      <div className="flex flex-col gap-4">
        <p className="truncate font-medium">{customer.company}</p>
        <ul className="flex flex-col divide-y text-sm">
          {editor.lines.map((l) => (
            <li className="flex items-baseline gap-3 py-2" key={l.description}>
              <span className="min-w-0 flex-1 truncate">{l.description}</span>
              <span className="tabular-nums">{euros.format(l.price * l.quantity)}</span>
            </li>
          ))}
        </ul>
        <Button onClick={() => send("MW-2436", due)} size="xl" variant={sent ? "secondary" : "default"}>
          {sent && <CheckIcon variant="stroke" />}
          {sent ? "Sent" : `Send ${euros.format(due)}`}
        </Button>
        <Takings />
      </div>
    );

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <InvoiceEditor
        {...editor}
        className="min-h-0 flex-1 rounded-none border-0"
        key={`${customer.company}:${room?.time ?? ""}:${room?.room ?? ""}:${room?.hours ?? 0}`}
        onSend={(doc) => send(doc.number, doc.totals.total)}
        onSendUndo={unsend}
      />
      <Takings />
    </div>
  );
}
