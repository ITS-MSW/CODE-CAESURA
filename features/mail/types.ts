import type { MailLabel, MailPerson, MailSnippet, MailThread } from "@/components/screens/mail-client";

/** A conversation as the mock keeps it: attachments keep their name and size, never the file. */
export type StoredThread = MailThread;

/** Everything the mailbox screen opens with. */
export interface MailData {
  threads: MailThread[];
  labels: MailLabel[];
  snippets: MailSnippet[];
  team: string[];
  me: string;
  mailbox: MailPerson;
  /** Local "YYYY-MM-DDTHH:MM" when it was read. */
  now: string;
  /** The soonest scheduled send still to go, so the screen can read again when it passes. */
  nextScheduled: string | null;
}
