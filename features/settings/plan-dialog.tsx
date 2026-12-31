"use client";

import * as React from "react";
import { Button } from "@/components/base/button";
import { Dialog, DialogBody, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/base/dialog";
import { Field, FieldLabel } from "@/components/base/field";
import { NumberInput } from "@/components/base/number-input";
import { RadioCard, RadioCardAside, RadioCardContent, RadioCardDescription, RadioCardTitle } from "@/components/base/radio-card";
import { RadioGroup } from "@/components/base/radio-group";
import { Spinner } from "@/components/base/spinner";
import { cn } from "@/lib/utils";
import { useResource } from "@/lib/use-resource";
import { settingsService, type PlanChange, type PlanChoice, type PlanOption } from "./service";

const load = () => settingsService.plans();
const euros = (n: number) => `€${n.toLocaleString("en-US", { maximumFractionDigits: 2, minimumFractionDigits: Number.isInteger(n) ? 0 : 2 })}`;
const prorated = (monthly: number, daysLeft: number) => Math.round(((monthly * daysLeft) / 30) * 100) / 100;

/**
 * Picks a plan and a seat count for the workspace, with what it costs a
 * month and what is charged today for the days left. Seats can't go below
 * the people and invites already using them.
 */
export function PlanDialog({ open, onOpenChange, onChanged }: { open: boolean; onOpenChange: (open: boolean) => void; onChanged: (change: PlanChange) => void }) {
  return (
    <Dialog onOpenChange={onOpenChange} open={open}>
      <DialogContent className="w-[min(30rem,92vw)]">
        <DialogHeader>
          <DialogTitle>Plan and seats</DialogTitle>
        </DialogHeader>
        {/* Read again on every open: seats in use change as people are invited. */}
        {open && <Picker onChanged={onChanged} onClose={() => onOpenChange(false)} />}
      </DialogContent>
    </Dialog>
  );
}

function Picker({ onChanged, onClose }: { onChanged: (change: PlanChange) => void; onClose: () => void }) {
  const choice = useResource(load);
  if (choice.status === "loading")
    return (
      <DialogBody aria-busy className="grid h-56 place-items-center">
        <Spinner />
      </DialogBody>
    );
  if (choice.status === "error")
    return (
      <DialogBody className="grid h-56 place-items-center text-sm">
        <div className="flex flex-col items-center gap-3">
          <p className="text-muted-foreground">{choice.error.message}</p>
          <Button onClick={choice.reload} size="sm" variant="outline">
            Try again
          </Button>
        </div>
      </DialogBody>
    );
  return <Form choice={choice.data} onChanged={onChanged} onClose={onClose} />;
}

function Form({ choice, onChanged, onClose }: { choice: PlanChoice; onChanged: (change: PlanChange) => void; onClose: () => void }) {
  const [planId, setPlanId] = React.useState(choice.plan);
  const [seats, setSeats] = React.useState(choice.seats);
  const [state, setState] = React.useState<{ kind: "idle" } | { kind: "saving" } | { kind: "error"; message: string }>({ kind: "idle" });
  const plan = choice.plans.find((p) => p.id === planId) ?? choice.plans[0];
  const was = choice.plans.find((p) => p.id === choice.plan);
  if (!plan) return null;

  const fitsPlan = (p: PlanOption) => !p.maxSeats || p.maxSeats >= choice.seatsUsed;
  const tooFew = seats < choice.seatsUsed;
  const tooMany = plan.maxSeats !== undefined && seats > plan.maxSeats;
  const unchanged = plan.id === choice.plan && seats === choice.seats;
  const monthly = plan.price * seats;
  const before = (was?.price ?? 0) * choice.seats;
  const today = prorated(monthly - before, choice.daysLeft);

  const pick = (id: string) => {
    const next = choice.plans.find((p) => p.id === id);
    if (!next) return;
    setPlanId(id);
    // A smaller plan brings the seat count down to what it takes, never below what is in use.
    if (next.maxSeats && seats > next.maxSeats) setSeats(Math.max(next.maxSeats, choice.seatsUsed));
    setState({ kind: "idle" });
  };
  const confirm = async () => {
    setState({ kind: "saving" });
    try {
      onChanged(await settingsService.changePlan(plan.id, seats));
      onClose();
    } catch (error) {
      setState({ kind: "error", message: error instanceof Error ? error.message : "The plan didn't change." });
    }
  };

  const problem = tooFew ? (choice.seatsUsed === 1 ? "1 seat is in use." : `${choice.seatsUsed} seats are in use.`) : tooMany ? `${plan.name} takes up to ${plan.maxSeats} seats.` : state.kind === "error" ? state.message : null;

  return (
    <>
      <DialogBody className="flex flex-col gap-4">
        <RadioGroup aria-label="Plan" className="flex flex-col gap-2" onValueChange={(v) => pick(String(v))} value={planId}>
          {choice.plans.map((p) => (
            <RadioCard disabled={!fitsPlan(p)} key={p.id} value={p.id}>
              <RadioCardContent>
                <RadioCardTitle>{p.name}</RadioCardTitle>
                <RadioCardDescription>{p.maxSeats ? `Up to ${p.maxSeats} seats` : "Any number of seats"}</RadioCardDescription>
              </RadioCardContent>
              <RadioCardAside>
                <span className="tabular-nums">{euros(p.price)}</span>
                <span className="text-muted-foreground text-xs">seat / month</span>
              </RadioCardAside>
            </RadioCard>
          ))}
        </RadioGroup>
        <Field className="flex items-center gap-3">
          <FieldLabel className="flex-1 text-sm">Seats</FieldLabel>
          <span className="text-muted-foreground text-xs tabular-nums">{choice.seatsUsed} in use</span>
          <NumberInput
            aria-invalid={tooFew || tooMany || undefined}
            className="w-28"
            max={plan.maxSeats}
            min={choice.seatsUsed}
            onValueChange={(v) => {
              setSeats(Math.max(1, Math.round(v ?? choice.seatsUsed)));
              setState({ kind: "idle" });
            }}
            value={seats}
          />
        </Field>
        <dl className="grid grid-cols-[1fr_auto] gap-y-1 rounded-lg bg-muted/50 px-3 py-2.5 text-sm">
          <dt className="text-muted-foreground">Each month</dt>
          <dd className="text-right tabular-nums">{euros(monthly)}</dd>
          {!unchanged && (
            <>
              <dt className="text-muted-foreground">{today > 0 ? "Charged today" : "From renewal"}</dt>
              <dd className={cn("text-right tabular-nums", today > 0 && "font-medium")}>{today > 0 ? euros(today) : `${monthly < before ? "−" : "+"}${euros(Math.abs(monthly - before))} a month`}</dd>
            </>
          )}
        </dl>
        {problem && (
          <p className="text-destructive text-xs" role="alert">
            {problem}
          </p>
        )}
      </DialogBody>
      <DialogFooter>
        <Button onClick={onClose} variant="ghost">
          Cancel
        </Button>
        <Button disabled={unchanged || tooFew || tooMany || state.kind === "saving"} onClick={confirm}>
          {state.kind === "saving" && <Spinner className="size-3.5" />}
          {plan.id !== choice.plan ? `Switch to ${plan.name}` : "Update seats"}
        </Button>
      </DialogFooter>
    </>
  );
}
