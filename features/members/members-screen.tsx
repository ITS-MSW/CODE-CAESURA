"use client";

import { useRouter } from "next/navigation";
import * as React from "react";
import { Button } from "@/components/base/button";
import { PanelRightIcon, UserPlusIcon } from "@/components/base/icons";
import { Tooltip, TooltipContent, TooltipShortcut, TooltipTrigger } from "@/components/base/tooltip";
import { MemberDirectory } from "@/components/screens/member-directory";
import { ScreenState } from "@/features/shell/screen-state";
import { useResource } from "@/lib/use-resource";
import { InviteDialog } from "./invite-dialog";
import { MemberFinder } from "./member-finder";
import { membersService } from "./service";
import type { InviteOptions, MemberList } from "./types";
import { useKeys } from "@/lib/use-keys";

const load = () => Promise.all([membersService.list(), membersService.inviteOptions()]);

export function MembersScreen() {
  const data = useResource(load);
  return <ScreenState resource={data}>{([list, options]) => <Members list={list} options={options} />}</ScreenState>;
}

/** The directory, with a bar to open a member's profile (O) and invite a company (I). */
function Members({ list, options }: { list: MemberList; options: InviteOptions }) {
  const router = useRouter();
  const [finding, setFinding] = React.useState(false);
  const [inviting, setInviting] = React.useState(false);
  useKeys({ i: () => setInviting(true), o: () => setFinding(true) }, finding || inviting);

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex h-11 shrink-0 items-center justify-end gap-1.5 border-b px-4">
        <Tooltip>
          <TooltipTrigger render={<Button aria-keyshortcuts="O" onClick={() => setFinding(true)} size="sm" variant="ghost" />}>
            <PanelRightIcon className="size-3.5" /> Open
          </TooltipTrigger>
          <TooltipContent>
            Open a member <TooltipShortcut>O</TooltipShortcut>
          </TooltipContent>
        </Tooltip>
        <Tooltip>
          <TooltipTrigger render={<Button aria-keyshortcuts="I" onClick={() => setInviting(true)} size="sm" />}>
            <UserPlusIcon className="size-3.5" /> Invite
          </TooltipTrigger>
          <TooltipContent>
            Invite a company <TooltipShortcut>I</TooltipShortcut>
          </TooltipContent>
        </Tooltip>
      </div>
      <MemberDirectory {...list} className="min-h-0 flex-1 rounded-none border-0" />
      <MemberFinder members={list.members} onOpenChange={setFinding} open={finding} />
      <InviteDialog onInvited={(m) => router.push(`/members/${m.id}`)} onOpenChange={setInviting} open={inviting} options={options} />
    </div>
  );
}
