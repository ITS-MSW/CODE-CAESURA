"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import * as React from "react";
import { AlertDialog, AlertDialogClose, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/base/alert-dialog";
import { Button } from "@/components/base/button";
import { ArrowLeftIcon, ChevronLeftIcon, ChevronRightIcon, CircleAlertIcon, Trash2Icon } from "@/components/base/icons";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/base/select";
import { Spinner } from "@/components/base/spinner";
import { Tooltip, TooltipContent, TooltipShortcut, TooltipTrigger } from "@/components/base/tooltip";
import { NotFound } from "@/components/blocks/not-found";
import { MemberProfile, type MemberProfileTab } from "@/components/screens/member-profile";
import { ScreenState } from "@/features/shell/screen-state";
import { useResource } from "@/lib/use-resource";
import { membersService } from "./service";
import type { MemberDetail, Plan, ResizeOffer } from "./types";
import { useKeys } from "@/lib/use-keys";
import { useSave } from "@/lib/use-saver";

const TABS = new Set<string>(["overview", "people", "activity", "billing"] satisfies MemberProfileTab[]);
const isTab = (value: string | null): value is MemberProfileTab => value !== null && TABS.has(value);

/** Keeps the open tab in `?tab=`. The native history API keeps useSearchParams in sync without a round trip. */
function showTab(tab: MemberProfileTab) {
  const url = new URL(window.location.href);
  if (tab === "overview") url.searchParams.delete("tab");
  else url.searchParams.set("tab", tab);
  window.history.replaceState(null, "", url);
}

export function MemberDetailScreen({ id }: { id: string }) {
  const load = React.useCallback(() => membersService.get(id), [id]);
  const detail = useResource(load);
  return (
    <ScreenState resource={detail}>{(found) => (found ? <MemberDetailView initial={found} key={found.member.id} reload={detail.reload} /> : <MemberNotFound id={id} />)}</ScreenState>
  );
}

/**
 * One member's profile under a bar that steps to the previous or next
 * member (K, J), changes the plan and removes the member. A new plan
 * reprices the seats, so the profile reloads with the new numbers. What
 * changes inside the profile is saved as it happens, and the open tab
 * lives in `?tab=`, so a reload or the next member keeps it.
 */
function MemberDetailView({ initial, reload }: { initial: MemberDetail; reload: () => void }) {
  const router = useRouter();
  const params = useSearchParams();
  const asked = params.get("tab");
  const tab = isTab(asked) ? asked : "overview";
  const save = useSave(reload);
  const [detail, setDetail] = React.useState(initial);
  const [version, setVersion] = React.useState(0);
  const [saving, setSaving] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [confirming, setConfirming] = React.useState(false);
  const { member, prev, next, plans } = detail;
  const id = member.id;
  const go = (to: { id: string }) => router.push(`/members/${encodeURIComponent(to.id)}${tab === "overview" ? "" : `?tab=${tab}`}`);

  useKeys({ j: () => next && go(next), k: () => prev && go(prev) }, confirming);

  const changePlan = async (plan: Plan) => {
    if (plan === member.plan) return;
    setSaving(true);
    setError(null);
    try {
      await membersService.update(member.id, { plan });
      const fresh = await membersService.get(member.id);
      if (!fresh) return router.replace("/members");
      setDetail(fresh);
      setVersion((v) => v + 1);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't change the plan.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="flex min-h-full flex-col">
      <div className="sticky top-0 z-10 flex h-11 shrink-0 items-center gap-1 border-b bg-background/95 px-3 backdrop-blur">
        <Button render={<Link href="/members" />} size="sm" variant="ghost">
          <ArrowLeftIcon className="size-3.5" variant="stroke" /> <span className="max-sm:sr-only">Members</span>
        </Button>
        <div className="flex items-center">
          <Step label={prev ? `Previous: ${prev.name}` : undefined} onClick={() => prev && go(prev)} shortcut="K">
            <ChevronLeftIcon className="size-4" />
          </Step>
          <Step label={next ? `Next: ${next.name}` : undefined} onClick={() => next && go(next)} shortcut="J">
            <ChevronRightIcon className="size-4" />
          </Step>
        </div>
        <div className="ms-auto flex min-w-0 items-center gap-1.5">
          {error && (
            <p className="flex min-w-0 items-center gap-1 text-destructive-foreground text-xs" role="alert" title={error}>
              <CircleAlertIcon className="size-3.5 shrink-0" />
              <span className="truncate">{error}</span>
            </p>
          )}
          {saving && <Spinner className="size-3.5 shrink-0" label="Saving" />}
          <Select disabled={saving} items={[...plans]} onValueChange={(v) => v && void changePlan(v as Plan)} value={member.plan}>
            <SelectTrigger aria-label="Plan" className="w-32 min-w-0 sm:w-40" size="sm">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {plans.map((p) => (
                <SelectItem key={p} value={p}>
                  {p}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Tooltip>
            <TooltipTrigger render={<Button aria-label={`Remove ${member.name}`} onClick={() => setConfirming(true)} size="icon-sm" variant="ghost" />}>
              <Trash2Icon className="size-3.5" />
            </TooltipTrigger>
            <TooltipContent>Remove member</TooltipContent>
          </Tooltip>
        </div>
      </div>
      <MemberProfile
        {...detail.profile}
        className="flex-1 rounded-none border-0"
        initialTab={tab}
        key={version}
        onAddNote={save((note: { id: string; text: string }) => membersService.addNote(id, note))}
        onBadgeChange={save((person: string, active: boolean) => membersService.setBadge(id, person, active))}
        onMainContactChange={save((person: string) => membersService.setMainContact(id, person))}
        onOwnerChange={save((owner: string) => membersService.update(id, { owner }))}
        onPinNote={save((entryId: string, pinned: boolean) => membersService.pinNote(id, entryId, pinned))}
        onResizeOffer={save((offer: ResizeOffer | null) => membersService.setResizeOffer(id, offer))}
        onSendCardLink={save((email: string) => membersService.sendCardLink(id, email))}
        onSendCardLinkUndo={save(() => membersService.undoCardLink(id))}
        onSendReminder={save((invoiceId: string, email: string) => membersService.sendReminder(id, invoiceId, email))}
        // The profile counts signals by position; the service keeps them by label, which outlasts a change of tags.
        onSignalToggle={save((index: number, done: boolean) => membersService.setSignalDone(id, detail.profile.signals[index]?.label ?? "", done))}
        onTabChange={showTab}
        onTagsChange={save((tags: string[]) => membersService.update(id, { tags }))}
      />
      <RemoveDialog name={member.name} onOpenChange={setConfirming} onRemove={() => membersService.remove(member.id).then(() => router.push("/members"))} open={confirming} />
    </div>
  );
}

function Step({ label, onClick, shortcut, children }: { label?: string; onClick: () => void; shortcut: string; children: React.ReactNode }) {
  if (!label) {
    return (
      <Button aria-hidden disabled size="icon-sm" tabIndex={-1} variant="ghost">
        {children}
      </Button>
    );
  }
  return (
    <Tooltip>
      <TooltipTrigger render={<Button aria-keyshortcuts={shortcut} aria-label={label} onClick={onClick} size="icon-sm" variant="ghost" />}>{children}</TooltipTrigger>
      <TooltipContent>
        <span className="max-w-52 truncate">{label}</span> <TooltipShortcut>{shortcut}</TooltipShortcut>
      </TooltipContent>
    </Tooltip>
  );
}

function RemoveDialog({ name, open, onOpenChange, onRemove }: { name: string; open: boolean; onOpenChange: (open: boolean) => void; onRemove: () => Promise<void> }) {
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const remove = async () => {
    setBusy(true);
    setError(null);
    try {
      await onRemove();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't remove them.");
      setBusy(false);
    }
  };
  return (
    <AlertDialog onOpenChange={(o) => !busy && onOpenChange(o)} open={open}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle className="text-balance">Remove {name}?</AlertDialogTitle>
          <AlertDialogDescription>Their profile leaves the directory. This can't be undone.</AlertDialogDescription>
          {error && (
            <p className="flex items-center gap-1.5 text-destructive-foreground text-sm" role="alert">
              <CircleAlertIcon className="size-4 shrink-0" />
              {error}
            </p>
          )}
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogClose disabled={busy} render={<Button variant="ghost" />}>
            Cancel
          </AlertDialogClose>
          <Button disabled={busy} onClick={() => void remove()} variant="destructive">
            {busy && <Spinner className="size-3.5" label="Removing" />}
            Remove
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

function MemberNotFound({ id }: { id: string }) {
  const load = React.useCallback(() => membersService.list(), []);
  const list = useResource(load);
  return (
    <ScreenState resource={list}>
      {({ members }) => (
        <div className="grid min-h-full place-items-center p-6">
          <NotFound
            className="w-full max-w-lg"
            homeHref="/dashboard"
            pages={[{ path: "/members", title: "Members" }, ...members.map((m) => ({ path: `/members/${m.id}`, title: m.name }))]}
            path={`/members/${id}`}
          />
        </div>
      )}
    </ScreenState>
  );
}
