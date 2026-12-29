"use client";

import { useRouter } from "next/navigation";
import * as React from "react";
import { toast } from "@/components/base/toast";
import { type InboxEntry, type InboxFolder, type InboxMessage, MemberInbox, type InboxSnooze, type InboxTopic } from "@/components/screens/member-inbox";
import { ScreenState } from "@/features/shell/screen-state";
import { useResource } from "@/lib/use-resource";
import { useSave } from "@/lib/use-saver";
import { focusIn } from "./screen-keys";
import { supportService } from "./service";
import type { RequestsData } from "./types";

const load = () => supportService.requests();

/**
 * Member requests on the library's Member Inbox: replies, notes, folders,
 * snoozes, stars, topics and who has each, undo included, are stored as
 * they happen; the folder is kept for the next visit and the open request
 * lives in `?request=`. The company opens its client, member or lead.
 */
export function RequestsView({ openId, onOpen }: { openId: string | null; onOpen: (id: string) => void }) {
  const resource = useResource(load);
  return <ScreenState resource={resource}>{(data) => <Inbox data={data} onOpen={onOpen} openId={openId} reload={resource.reload} />}</ScreenState>;
}

function Inbox({ data, openId, onOpen, reload }: { data: RequestsData; openId: string | null; onOpen: (id: string) => void; reload: () => void }) {
  const router = useRouter();
  const save = useSave(reload);
  const box = React.useRef<HTMLDivElement>(null);
  // Read once: the inbox owns what is open from here on, and says so through onSelect.
  const [start] = React.useState(() => {
    const asked = data.messages.find((m) => m.id === openId);
    return { folder: asked ? (asked.folder ?? "open") : data.folder, id: asked?.id };
  });
  React.useEffect(() => focusIn(box.current), []);

  const openCompany = (message: InboxMessage) => {
    supportService.companyHref(message.company).then((href) => (href ? router.push(href) : toast(`${message.company} isn't a client, member or lead yet`)));
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col" ref={box}>
      <MemberInbox
        className="h-auto min-h-0 flex-1 rounded-none border-0"
        initialFolder={start.folder}
        initialMessageId={start.id}
        me={data.me}
        messages={data.messages}
        notch={false}
        onAssign={save((id: string, assignee: string) => supportService.assign(id, assignee))}
        onFolderChange={(folder: InboxFolder) => supportService.setRequestFolder(folder)}
        onMove={save((id: string, folder: InboxFolder, until?: InboxSnooze) => supportService.moveRequest(id, folder, until))}
        onNote={save((id: string, entry: InboxEntry) => supportService.note(id, entry))}
        onOpenMember={openCompany}
        onReply={save((id: string, entry: InboxEntry) => supportService.reply(id, entry))}
        onSelect={onOpen}
        onStar={save((id: string, starred: boolean) => supportService.star(id, starred))}
        onTopicChange={save((id: string, topic: InboxTopic) => supportService.setTopic(id, topic))}
        onUndo={save((message: InboxMessage) => supportService.restoreRequest(message))}
        replies={data.replies}
        team={data.team}
      />
    </div>
  );
}
