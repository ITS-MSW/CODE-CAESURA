"use client";

import { MailClient } from "@/components/screens/mail-client";
import { mailService } from "@/features/mail/service";
import type { MailData } from "@/features/mail/types";
import { ScreenState } from "@/features/shell/screen-state";
import { useResource } from "@/lib/use-resource";

/* The shared mailbox with a conversation open. What is done here isn't kept. */
const load = () => mailService.mailbox();
/** As many conversations as the window shows without its list running on. */
const SHOWN = 8;

/** A conversation about a contract that somebody owns, and the newest ones around it. */
function fit({ threads }: MailData) {
  const inbox = threads.filter((t) => t.folder === "inbox" && t.messages.length);
  const open = inbox.find((t) => t.assignee && t.record?.kind === "contract") ?? inbox.find((t) => t.assignee) ?? inbox[0];
  const shown = new Set(inbox.slice(0, SHOWN));
  if (open && !shown.has(open)) {
    shown.delete(inbox[SHOWN - 1] as (typeof inbox)[number]);
    shown.add(open);
  }
  return { open: open?.id, threads: threads.filter((t) => t.folder !== "inbox" || shown.has(t)) };
}

export default function MailWindow() {
  const mail = useResource(load);
  return (
    <ScreenState resource={mail}>
      {(data) => {
        const { open, threads } = fit(data);
        return (
          <MailClient
            className="min-h-0 flex-1 rounded-none border-0"
            initialThreadId={open}
            labels={data.labels}
            mailbox={data.mailbox}
            me={data.me}
            now={data.now}
            snippets={data.snippets}
            team={data.team}
            threads={threads}
          />
        );
      }}
    </ScreenState>
  );
}
