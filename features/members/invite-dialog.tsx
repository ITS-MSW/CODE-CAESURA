"use client";

import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import * as React from "react";
import { Button } from "@/components/base/button";
import { Dialog, DialogBody, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/base/dialog";
import { Field, FieldError, FieldLabel } from "@/components/base/field";
import { CircleAlertIcon } from "@/components/base/icons";
import { Input } from "@/components/base/input";
import { NumberInput } from "@/components/base/number-input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/base/select";
import { Spinner } from "@/components/base/spinner";
import { GradientAvatar } from "@/components/base/gradient-avatar";
import { duration, ease } from "@/lib/motion";
import type { InviteOptions, Member, Plan } from "./types";
import { membersService } from "./service";

interface InviteDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  options: InviteOptions;
  onInvited: (member: Member) => void;
}

/**
 * Adds a member company on a trial. The monthly price follows the plan
 * and seats as they change; the service's own checks (a name already in
 * use, a bad address) show above the buttons and keep what was typed.
 */
export function InviteDialog({ open, onOpenChange, options, onInvited }: InviteDialogProps) {
  return (
    <Dialog onOpenChange={onOpenChange} open={open}>
      <DialogContent>{open && <InviteForm onDone={() => onOpenChange(false)} onInvited={onInvited} options={options} />}</DialogContent>
    </Dialog>
  );
}

function InviteForm({ options, onInvited, onDone }: { options: InviteOptions; onInvited: (member: Member) => void; onDone: () => void }) {
  const reduce = useReducedMotion();
  const [location, setLocation] = React.useState(options.locations[0] ?? "");
  const [plan, setPlan] = React.useState<Plan>(options.plans[1] ?? options.plans[0]);
  const [seats, setSeats] = React.useState(4);
  const [owner, setOwner] = React.useState(options.you);
  const [error, setError] = React.useState<string | null>(null);
  const [busy, setBusy] = React.useState(false);
  const money = new Intl.NumberFormat("en-IE", { currency: options.currency, maximumFractionDigits: 0, style: "currency" });
  const monthly = options.prices[plan] * seats;

  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    setBusy(true);
    setError(null);
    try {
      const member = await membersService.invite({
        contact: { email: String(form.get("email") ?? ""), name: String(form.get("contact") ?? "") },
        location,
        name: String(form.get("company") ?? ""),
        owner,
        plan,
        seats,
      });
      onDone();
      onInvited(member);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't invite them. Try again.");
      setBusy(false);
    }
  };

  return (
    <form className="flex min-h-0 flex-col" onSubmit={submit}>
      <DialogHeader>
        <DialogTitle>Invite a member</DialogTitle>
      </DialogHeader>
      <DialogBody className="flex flex-col gap-4">
        <Field>
          <FieldLabel>Company</FieldLabel>
          <Input autoComplete="organization" maxLength={80} name="company" placeholder="Company name" required />
          <FieldError match="valueMissing">Enter the company's name.</FieldError>
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field>
            <FieldLabel>Location</FieldLabel>
            <Select items={options.locations} onValueChange={(v) => v && setLocation(v)} value={location}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {options.locations.map((l) => (
                  <SelectItem key={l} value={l}>
                    {l}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
          <Field>
            <FieldLabel>Owner</FieldLabel>
            <Select items={options.staff} onValueChange={(v) => v && setOwner(v)} value={owner}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {options.staff.map((s) => (
                  <SelectItem key={s} value={s}>
                    <GradientAvatar name={s} size="xs" />
                    {s}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
          <Field>
            <FieldLabel>Plan</FieldLabel>
            <Select items={[...options.plans]} onValueChange={(v) => v && setPlan(v as Plan)} value={plan}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {options.plans.map((p) => (
                  <SelectItem key={p} value={p}>
                    <span className="flex-1">{p}</span>
                    <span className="text-muted-foreground text-xs tabular-nums">{money.format(options.prices[p])}</span>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
          <Field>
            <FieldLabel>Seats</FieldLabel>
            <NumberInput max={200} min={1} onValueChange={(v) => setSeats(Math.max(1, Math.min(200, Math.round(v ?? 1))))} value={seats} />
          </Field>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field>
            <FieldLabel>Contact</FieldLabel>
            <Input autoComplete="name" maxLength={80} name="contact" placeholder="Full name" required />
            <FieldError match="valueMissing">Enter who we should write to.</FieldError>
          </Field>
          <Field>
            <FieldLabel>Email</FieldLabel>
            <Input autoComplete="email" maxLength={120} name="email" placeholder="name@company.com" required type="email" />
            <FieldError match="valueMissing">Enter their email.</FieldError>
            <FieldError match="typeMismatch">Enter a valid email address.</FieldError>
          </Field>
        </div>
        <AnimatePresence initial={false}>
          {error && (
            <motion.p
              animate={{ opacity: 1, y: 0 }}
              className="flex items-start gap-2 rounded-lg bg-destructive/8 px-3 py-2 text-destructive-foreground text-sm"
              exit={{ opacity: 0, transition: { duration: duration.fast } }}
              initial={reduce ? false : { opacity: 0, y: -4 }}
              role="alert"
              transition={{ duration: duration.fast, ease: ease.out }}
            >
              <CircleAlertIcon className="mt-0.5 size-4 shrink-0" />
              {error}
            </motion.p>
          )}
        </AnimatePresence>
      </DialogBody>
      <DialogFooter className="items-center">
        <p aria-live="polite" className="text-center text-muted-foreground text-sm tabular-nums sm:me-auto sm:text-start">
          <span className="font-medium text-foreground">{money.format(monthly)}</span> a month
        </p>
        <Button onClick={onDone} type="button" variant="ghost">
          Cancel
        </Button>
        <Button disabled={busy} type="submit">
          {busy ? <Spinner className="size-3.5" label="Inviting" /> : null}
          Invite
        </Button>
      </DialogFooter>
    </form>
  );
}
