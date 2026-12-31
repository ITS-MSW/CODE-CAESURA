import type { DayState } from "./day";
import type { HourId } from "./hours";
import { clock } from "./windows/clock-format";

const euros = new Intl.NumberFormat("en-IE", { currency: "EUR", maximumFractionDigits: 0, style: "currency" });
const some = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/** What the visitor did at each hour, or null when they scrolled past. */
export function outcomes(day: DayState): { id: HourId; done: string | null }[] {
  const { approved, booking, closed, contract, deal, invoice, notes, replied } = day;
  const team = [closed.length && `${some(closed.length, "task")} closed`, notes && some(notes, "note"), replied.length && some(replied.length, "reply", "replies")].filter(Boolean);
  return [
    { done: booking && `${booking.room}, ${clock(booking.start)} to ${clock(booking.end)}`, id: "rooms" },
    { done: deal && `${deal.company} signed on`, id: "sales" },
    { done: contract && `${contract.seats} seats${contract.total ? `, ${euros.format(contract.total)}` : ""}${contract.sent ? ", sent" : ""}`, id: "contracts" },
    { done: invoice && `${euros.format(invoice.total)} ${invoice.paid ? "paid" : "on its way"}`, id: "finance" },
    { done: team.length ? team.join(", ") : null, id: "team" },
    { done: approved.length ? `${some(approved.length, "request")} approved` : null, id: "automations" },
  ];
}
