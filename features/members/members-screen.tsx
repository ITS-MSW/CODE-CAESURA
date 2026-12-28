"use client";

import { useRouter, useSearchParams } from "next/navigation";
import * as React from "react";
import { Button } from "@/components/base/button";
import { UserPlusIcon } from "@/components/base/icons";
import { Tooltip, TooltipContent, TooltipShortcut, TooltipTrigger } from "@/components/base/tooltip";
import { MemberDirectory } from "@/components/screens/member-directory";
import { ScreenState } from "@/features/shell/screen-state";
import { useKeys } from "@/lib/use-keys";
import { useResource } from "@/lib/use-resource";
import { setParam, useSave } from "@/lib/use-saver";
import { InviteDialog } from "./invite-dialog";
import { membersService } from "./service";
import type { InviteOptions, MemberList } from "./types";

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
  const router = useRouter();
  const params = useSearchParams();
  const save = useSave(reload);
  const [inviting, setInviting] = React.useState(false);
  useKeys({ i: () => setInviting(true) }, inviting);

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex h-11 shrink-0 items-center justify-end gap-1.5 border-b px-4">
        <Tooltip>
          <TooltipTrigger render={<Button aria-keyshortcuts="I" onClick={() => setInviting(true)} size="sm" />}>
            <UserPlusIcon className="size-3.5" /> Invite
          </TooltipTrigger>
          <TooltipContent>
            Invite a company <TooltipShortcut>I</TooltipShortcut>
          </TooltipContent>
        </Tooltip>
      </div>
      <MemberDirectory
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
      <InviteDialog onInvited={(m) => router.push(`/members/${encodeURIComponent(m.id)}`)} onOpenChange={setInviting} open={inviting} options={options} />
    </div>
  );
}
