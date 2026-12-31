"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import * as React from "react";
import { Button } from "@/components/base/button";
import { Empty, EmptyContent, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/base/empty";
import { ArrowLeftIcon, CalendarDaysIcon, ChevronLeftIcon, ChevronRightIcon, CircleAlertIcon, Trash2Icon, UndoIcon } from "@/components/base/icons";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/base/select";
import { Spinner } from "@/components/base/spinner";
import { toast } from "@/components/base/toast";
import { Tooltip, TooltipContent, TooltipShortcut, TooltipTrigger } from "@/components/base/tooltip";
import { NotFound } from "@/components/blocks/not-found";
import { MemberProfile, type MemberProfileTab } from "@/components/screens/member-profile";
import { ScreenState } from "@/features/shell/screen-state";
import { useKeys } from "@/lib/use-keys";
import { useResource } from "@/lib/use-resource";
import { setParam, useSave } from "@/lib/use-saver";
import { membersService } from "./service";
import type { Member, MemberDetail, Plan, ResizeOffer } from "./types";

const TABS = new Set<string>(["overview", "people", "activity", "billing"] satisfies MemberProfileTab[]);
const isTab = (value: string | null): value is MemberProfileTab => value !== null && TABS.has(value);

/** Keeps the open tab in `?tab=`. */
const showTab = (tab: MemberProfileTab) => setParam("tab", tab === "overview" ? null : tab);

export function MemberDetailScreen({ id }: { id: string }) {
  const load = React.useCallback(() => membersService.get(id), [id]);
  const detail = useResource(load);
  return (
    <ScreenState resource={detail}>{(found) => (found ? <MemberDetailView initial={found} key={found.member.id} reload={detail.reload} /> : <MemberNotFound id={id} onBroughtBack={detail.reload} />)}</ScreenState>
  );
}

/**
 * One member's profile under a bar that steps to the previous or next
 * member (K, J), books for them (B), changes the plan and removes the
 * member, both with undo. A new plan reprices the seats, so the profile
 * reloads with the new numbers; it opens as it was left, since every
 * change inside it is saved and handed back. The open tab lives in
 * `?tab=`, so a reload or the next member keeps it.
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
  const { member, prev, next, plans } = detail;
  const id = member.id;
  const go = (to: { id: string }) => router.push(`/members/${encodeURIComponent(to.id)}${tab === "overview" ? "" : `?tab=${tab}`}`);
  const book = `/bookings?new=1&member=${encodeURIComponent(member.name)}`;

  useKeys({ b: () => router.push(book), j: () => next && go(next), k: () => prev && go(prev) }, saving);

  /** Moves to another plan and reloads the repriced profile. Only the first move offers an undo, back to `from`. */
  const movePlan = async (plan: Plan, from?: Plan) => {
    setSaving(true);
    setError(null);
    try {
      await membersService.update(id, { plan });
      const fresh = await membersService.get(id);
      if (!fresh) return router.replace("/members");
      setDetail(fresh);
      setVersion((v) => v + 1);
      if (from) toast(`Now on ${plan.toLowerCase()}`, { action: { label: "Undo", onAction: () => movePlan(from) } });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't change the plan.");
    } finally {
      setSaving(false);
    }
  };

  // Removing is quick to take back, so it asks nothing first: the toast's Undo brings the member and its profile back.
  const remove = async () => {
    setSaving(true);
    setError(null);
    try {
      await membersService.remove(id);
    } catch (err) {
      setError(err instanceof Error ? err.message : `${member.name} wasn't removed.`);
      setSaving(false);
      return;
    }
    router.push("/members");
    toast(`Removed ${member.name}`, {
      action: {
        label: "Undo",
        onAction: () =>
          membersService.restore(id).then(
            () => router.push(`/members/${encodeURIComponent(id)}`),
            (err: unknown) => {
              toast.error(err instanceof Error ? err.message : `${member.name} didn't come back.`);
              throw err;
            },
          ),
      },
    });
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
          <Select disabled={saving} items={[...plans]} onValueChange={(v) => v && v !== member.plan && void movePlan(v as Plan, member.plan as Plan)} value={member.plan}>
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
            <TooltipTrigger render={<Button aria-keyshortcuts="B" aria-label={`Book for ${member.name}`} render={<Link href={book} />} size="icon-sm" variant="ghost" />}>
              <CalendarDaysIcon className="size-3.5" />
            </TooltipTrigger>
            <TooltipContent>
              Book for them <TooltipShortcut>B</TooltipShortcut>
            </TooltipContent>
          </Tooltip>
          <Tooltip>
            <TooltipTrigger render={<Button aria-label={`Remove ${member.name}`} disabled={saving} onClick={() => void remove()} size="icon-sm" variant="ghost" />}>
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

const loadMissing = (id: string) => Promise.all([membersService.findRemoved(id), membersService.list()]);

/** A member that was removed can be brought back from its own address; any other unknown id gets the not-found page. */
function MemberNotFound({ id, onBroughtBack }: { id: string; onBroughtBack: () => void }) {
  const load = React.useCallback(() => loadMissing(id), [id]);
  const missing = useResource(load);
  return <ScreenState resource={missing}>{([gone, list]) => (gone ? <Removed member={gone} onBroughtBack={onBroughtBack} /> : <NoSuchMember id={id} members={list.members} />)}</ScreenState>;
}

function Removed({ member, onBroughtBack }: { member: Member; onBroughtBack: () => void }) {
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const bringBack = async () => {
    setBusy(true);
    setError(null);
    try {
      await membersService.restore(member.id);
      onBroughtBack();
    } catch (err) {
      setError(err instanceof Error ? err.message : `${member.name} didn't come back.`);
      setBusy(false);
    }
  };
  return (
    <Empty className="h-full">
      <EmptyHeader>
        <EmptyMedia variant="icon">
          <Trash2Icon />
        </EmptyMedia>
        <EmptyTitle className="text-balance">{member.name} was removed</EmptyTitle>
      </EmptyHeader>
      <EmptyContent>
        <div className="flex gap-2">
          <Button render={<Link href="/members" />} size="sm" variant="ghost">
            Members
          </Button>
          <Button disabled={busy} onClick={() => void bringBack()} size="sm">
            {busy ? <Spinner className="size-3.5" label="Bringing back" /> : <UndoIcon className="size-3.5" />}
            Bring back
          </Button>
        </div>
        {error && (
          <p className="flex items-center gap-1.5 text-destructive-foreground text-sm" role="alert">
            <CircleAlertIcon className="size-4 shrink-0" />
            {error}
          </p>
        )}
      </EmptyContent>
    </Empty>
  );
}

function NoSuchMember({ id, members }: { id: string; members: Member[] }) {
  return (
    <div className="grid min-h-full place-items-center p-6">
      <NotFound
        className="w-full max-w-lg"
        homeHref="/dashboard"
        pages={[{ path: "/members", title: "Members" }, ...members.map((m) => ({ path: `/members/${m.id}`, title: m.name }))]}
        path={`/members/${id}`}
      />
    </div>
  );
}
