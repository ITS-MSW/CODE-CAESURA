"use client";

import * as React from "react";
import { Button } from "@/components/base/button";
import { Dialog, DialogBody, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/base/dialog";
import { Field, FieldLabel } from "@/components/base/field";
import { CreditCardIcon } from "@/components/base/icons";
import { Input, InputGroup } from "@/components/base/input";
import { Spinner } from "@/components/base/spinner";
import { settingsService, type SettingsBilling } from "./service";

/** Groups digits in fours as they are typed, the way they read on a card. */
const groupDigits = (raw: string) =>
  raw
    .replace(/\D/g, "")
    .slice(0, 19)
    .replace(/(\d{4})(?=\d)/g, "$1 ");
/** MM/YY, with the slash put in once the month is typed. */
const shapeExpiry = (raw: string, before: string) => {
  const digits = raw.replace(/\D/g, "").slice(0, 4);
  // Deleting the slash takes the month's last digit with it, rather than putting the slash straight back.
  if (raw.length < before.length && before.endsWith("/")) return digits.slice(0, 1);
  return digits.length >= 2 ? `${digits.slice(0, 2)}/${digits.slice(2)}` : digits;
};

/**
 * Puts a new card on file for the workspace's plan. This mock checks the
 * number and expiry and keeps only the brand and last four digits; a real
 * app hands the card to its payment provider's own fields instead.
 */
export function CardDialog({ open, onOpenChange, onSaved }: { open: boolean; onOpenChange: (open: boolean) => void; onSaved: (billing: SettingsBilling) => void }) {
  return (
    <Dialog onOpenChange={onOpenChange} open={open}>
      <DialogContent className="w-[min(26rem,92vw)]">
        <DialogHeader>
          <DialogTitle>Update card</DialogTitle>
        </DialogHeader>
        {open && <CardForm onClose={() => onOpenChange(false)} onSaved={onSaved} />}
      </DialogContent>
    </Dialog>
  );
}

function CardForm({ onClose, onSaved }: { onClose: () => void; onSaved: (billing: SettingsBilling) => void }) {
  const [number, setNumber] = React.useState("");
  const [expiry, setExpiry] = React.useState("");
  const [saving, setSaving] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const digits = number.replace(/\D/g, "").length;
  const ready = digits >= 13 && /^\d{2}\/\d{2}$/.test(expiry);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ready || saving) return;
    setSaving(true);
    try {
      onSaved(await settingsService.updateCard(number, expiry));
      onClose();
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "That card didn't save");
      setSaving(false);
    }
  };

  return (
    <form onSubmit={save}>
      <DialogBody className="flex flex-col gap-3">
        <Field className="flex flex-col gap-1.5">
          <FieldLabel className="text-sm">Card number</FieldLabel>
          <InputGroup>
            <CreditCardIcon />
            <Input
              aria-invalid={error !== null || undefined}
              autoComplete="cc-number"
              // oxlint-disable-next-line jsx-a11y/no-autofocus -- the dialog opens for this one field
              autoFocus
              className="font-mono tabular-nums"
              inputMode="numeric"
              onChange={(e) => {
                setNumber(groupDigits(e.target.value));
                setError(null);
              }}
              placeholder="1234 1234 1234 1234"
              value={number}
            />
          </InputGroup>
        </Field>
        <Field className="flex w-32 flex-col gap-1.5">
          <FieldLabel className="text-sm">Expiry</FieldLabel>
          <Input
            autoComplete="cc-exp"
            className="font-mono tabular-nums"
            inputMode="numeric"
            onChange={(e) => {
              setExpiry(shapeExpiry(e.target.value, expiry));
              setError(null);
            }}
            placeholder="MM/YY"
            value={expiry}
          />
        </Field>
        {error && (
          <p className="text-destructive text-xs" role="alert">
            {error}
          </p>
        )}
      </DialogBody>
      <DialogFooter>
        <Button onClick={onClose} type="button" variant="ghost">
          Cancel
        </Button>
        <Button disabled={!ready || saving} type="submit">
          {saving && <Spinner className="size-3.5" />}
          Save card
        </Button>
      </DialogFooter>
    </form>
  );
}
