"use client";

import * as React from "react";
import { type ChatMessage, type ChatReply, TeamChat } from "@/components/screens/team-chat";
import { ScreenState } from "@/features/shell/screen-state";
import { useResource } from "@/lib/use-resource";
import { useSave } from "@/lib/use-saver";
import { supportService } from "./service";
import type { ChatData } from "./types";

const load = () => supportService.chat();

/**
 * The team's chat on the library's Team Chat. Messages, edits, deletes,
 * reactions, pins and thread replies are stored, undo included; leaving a
 * conversation clears its "New" line. The conversation and open thread
 * live in `?channel=` and `?thread=`.
 */
export function ChatView({ channelId, threadId, onChannel, onThread }: { channelId: string | null; threadId: string | null; onChannel: (id: string) => void; onThread: (id: string | null) => void }) {
  const resource = useResource(load);
  return <ScreenState resource={resource}>{(data) => <Chat channelId={channelId} data={data} onChannel={onChannel} onThread={onThread} reload={resource.reload} threadId={threadId} />}</ScreenState>;
}

function Chat({ data, channelId, threadId, onChannel, onThread, reload }: { data: ChatData; channelId: string | null; threadId: string | null; onChannel: (id: string) => void; onThread: (id: string | null) => void; reload: () => void }) {
  const save = useSave(reload);
  // Read once: the chat owns what is open from here on, and says so through its callbacks.
  const [start] = React.useState(() => {
    const channel = data.channels.find((c) => c.id === channelId) ?? data.channels[0];
    const thread = channel?.messages.some((m) => m.id === threadId && m.replies?.length) ? (threadId as string) : undefined;
    return { channel: channel?.id, thread };
  });

  return (
    <TeamChat
      channels={data.channels}
      className="h-auto min-h-0 flex-1 rounded-none border-0"
      initialChannelId={start.channel}
      initialThreadId={start.thread}
      me={data.me}
      onChannelChange={onChannel}
      onDelete={save((channel: string, id: string) => supportService.deleteMessage(channel, id))}
      onDeleteUndo={save((channel: string, message: ChatMessage, index: number) => supportService.restoreMessage(channel, message, index))}
      onEdit={save((channel: string, id: string, text: string) => supportService.edit(channel, id, text))}
      onPin={save((channel: string, id: string, pinned: boolean) => supportService.pin(channel, id, pinned))}
      onReact={save((channel: string, id: string, emoji: string, reacted: boolean) => supportService.react(channel, id, emoji, reacted))}
      onRead={save((channel: string) => supportService.readChannel(channel))}
      onSend={save((channel: string, message: ChatMessage) => supportService.send(channel, message))}
      onThreadChange={onThread}
      onThreadReply={save((channel: string, id: string, reply: ChatReply, alsoSent?: ChatMessage) => supportService.replyInThread(channel, id, reply, alsoSent))}
      online={data.online}
      team={data.team}
    />
  );
}
