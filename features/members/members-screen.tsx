"use client";

import { useRouter, useSearchParams } from "next/navigation";
import * as React from "react";
import { Button } from "@/components/base/button";
import { Empty, EmptyContent, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/base/empty";
import { UserPlusIcon, UsersIcon } from "@/components/base/icons";
import { Kbd } from "@/components/base/kbd";
import { Tooltip, TooltipContent, TooltipShortcut, TooltipTrigger } from "@/components/base/tooltip";
import { MemberDirectory } from "@/components/screens/member-directory";
import { ScreenState } from "@/features/shell/screen-state";
import { useKeys } from "@/lib/use-keys";
import { useResource } from "@/lib/use-resource";
import { setParam, useSave } from "@/lib/use-saver";
import { InviteDialog } from "./invite-dialog";
import { membersService } from "./service";
import type { InviteOptions, MemberList } from "./types";
import { PageActions } from "@/features/shell/page-actions";
import { usePeekSize } from "@/features/shell/peek-size";

const load = () => Promise.all([membersService.list(), membersService.inviteOptions()]);

export function MembersScreen() {
  const data = useResource(load);
  return <ScreenState resource={data}>{([list, options]) => <Members list={list} options={options} reload={data.reload} />}</ScreenState>;
}

/**
 * The directory, saving owners, tags and views as they change. The open
 * view lives in `?view=`, so a reload or a pinned link opens it again.
 * Finding a member by name is ⌘K's job, and `/` searches the table.
 */
function Members({ list, options, reload }: { list: MemberList; options: InviteOptions; reload: () => void }) {
  const sheetSize = usePeekSize("members");
  const router = useRouter();
  const params = useSearchParams();
  const save = useSave(reload);
  const [inviting, setInviting] = React.useState(false);
  useKeys({ i: () => setInviting(true) }, inviting);

  const invite = <InviteDialog onInvited={(m) => router.push(`/members/${encodeURIComponent(m.id)}`)} onOpenChange={setInviting} open={inviting} options={options} />;

  // The directory's own empty state is about filters; with no members at all, the next step is an invite.
  if (!list.members.length) {
    return (
      <Empty className="h-full">
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <UsersIcon />
          </EmptyMedia>
          <EmptyTitle>No members yet</EmptyTitle>
        </EmptyHeader>
        <EmptyContent>
          <Button onClick={() => setInviting(true)} size="sm">
            <UserPlusIcon className="size-3.5" />
            Invite a company
            <Kbd className="bg-primary-foreground/15 text-primary-foreground max-sm:hidden">I</Kbd>
          </Button>
        </EmptyContent>
        {invite}
      </Empty>
    );
  }

  return (
    <div className="flex h-full min-h-0 flex-col">
      <PageActions>
        <Tooltip>
          <TooltipTrigger render={<Button aria-keyshortcuts="I" aria-label="Invite" onClick={() => setInviting(true)} size="sm" />}>
            <UserPlusIcon className="size-3.5" /> <span className="max-sm:sr-only">Invite</span>
          </TooltipTrigger>
          <TooltipContent>
            Invite a company <TooltipShortcut>I</TooltipShortcut>
          </TooltipContent>
        </Tooltip>
      </PageActions>
      <MemberDirectory
        {...sheetSize}
        {...list}
        className="min-h-0 flex-1 rounded-none border-0"
        initialViewId={params.get("view") ?? undefined}
        onOpen={(id) => router.push(`/members/${encodeURIComponent(id)}`)}
        onOwnerChange={save(membersService.reassign)}
        onRemoveView={save(membersService.removeView)}
        onSaveView={save(membersService.saveView)}
        onTagsChange={save(membersService.retag)}
        onViewChange={(id) => setParam("view", id === "all" ? null : id)}
      />
      {invite}
    </div>
  );
}
