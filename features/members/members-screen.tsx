"use client";

import { MemberDirectory } from "@/components/screens/member-directory";
import { ScreenState } from "@/features/shell/screen-state";
import { useResource } from "@/lib/use-resource";
import { membersService } from "./service";

const load = () => membersService.list();

export function MembersScreen() {
  const list = useResource(load);
  return <ScreenState resource={list}>{(data) => <MemberDirectory {...data} className="h-full rounded-none border-0" />}</ScreenState>;
}
