"use client";

import { useSearchParams } from "next/navigation";
import * as React from "react";
import { Button } from "@/components/base/button";
import { ContentSwap } from "@/components/base/content-swap";
import { PlusIcon } from "@/components/base/icons";
import { Kbd } from "@/components/base/kbd";
import { SegmentedControl, SegmentedControlItem } from "@/components/base/segmented-control";
import type { HelpMode } from "@/components/screens/help-center";
import { useKeys } from "@/lib/use-keys";
import { setParam } from "@/lib/use-saver";
import { ChatView } from "./chat-view";
import { HELP_MODES, HelpView } from "./help-view";
import { IssuesView } from "./issues-view";
import { RequestsView } from "./requests-view";

const VIEWS = [
  { id: "requests", key: "1", label: "Requests", noun: null },
  { id: "issues", key: "2", label: "Issues", noun: "issue" },
  { id: "chat", key: "3", label: "Chat", noun: null },
  { id: "help", key: "4", label: "Help center", noun: "article" },
] as const;
type View = (typeof VIEWS)[number]["id"];

const DEFAULT_VIEW: View = "requests";
const isView = (value: string | null): value is View => VIEWS.some((v) => v.id === value);
/** What each view keeps in the address so a reload lands on it. */
const OPEN = { chat: "channel", help: "article", issues: "issue", requests: "request" } as const;
/** Kept beside a view's record, dropped with it. */
const ALSO = ["thread", "mode"];
/** A link that names a record but no view opens the view it lives in. */
const viewOf = (params: URLSearchParams): View => {
  const asked = params.get("view");
  if (isView(asked)) return asked;
  return (Object.entries(OPEN) as [View, string][]).find(([, name]) => params.has(name))?.[0] ?? DEFAULT_VIEW;
};
const isMode = (value: string | null): value is HelpMode => HELP_MODES.includes(value as HelpMode);

/** A letter typed inside an open menu or list picks from it, not from support. */
const unlessPicking = (run: () => void) => () => {
  if (!document.activeElement?.closest("[role=menu], [role=listbox]")) run();
};

/**
 * Support, one view at a time: member requests, building issues, the
 * team's chat and the help center. The view lives in `?view=`; 1 to 4
 * switch (inside the issue tracker they set priority instead), N adds an
 * issue or an article, and `?new=1` does the same once. A link naming a
 * record the screen didn't open itself, as from ⌘K or the inbox, opens
 * that record fresh.
 */
export function SupportScreen() {
  const params = useSearchParams();
  const view = viewOf(params);
  const asked = params.get(OPEN[view]);
  // What the screen on show reported as open; anything else in the address came from outside.
  const [reported, setReported] = React.useState<string | null>(asked);
  const [seen, setSeen] = React.useState(asked);
  const [round, setRound] = React.useState(0);
  if (asked !== seen) {
    setSeen(asked);
    if (asked !== reported) {
      setReported(asked);
      setRound((r) => r + 1);
    }
  }
  const report = React.useCallback((name: string, value: string | null) => {
    setReported(value);
    setParam(name, value);
  }, []);

  const [newAsked, setNewAsked] = React.useState(false);
  const takeNew = React.useCallback(() => setNewAsked(false), []);
  const wantsNew = params.get("new") === "1";
  const [followed, setFollowed] = React.useState(false);
  if (wantsNew !== followed) {
    setFollowed(wantsNew);
    if (wantsNew && (view === "issues" || view === "help")) setNewAsked(true);
  }
  React.useEffect(() => {
    if (wantsNew) setParam("new", null);
  }, [wantsNew]);

  // The native history API keeps useSearchParams in sync without a round trip.
  // A record open in one view means nothing in another, so switching drops it.
  const show = React.useCallback((next: View) => {
    const url = new URL(window.location.href);
    if (next === DEFAULT_VIEW) url.searchParams.delete("view");
    else url.searchParams.set("view", next);
    for (const name of [...Object.values(OPEN), ...ALSO]) url.searchParams.delete(name);
    setReported(null);
    window.history.replaceState(null, "", url);
  }, []);
  const current = VIEWS.find((v) => v.id === view);
  const create = () => current?.noun && setNewAsked(true);

  useKeys({
    ...Object.fromEntries(VIEWS.map((v) => [v.key, unlessPicking(() => v.id !== view && show(v.id))])),
    n: unlessPicking(create),
  });

  const onRequest = React.useCallback((id: string) => report("request", id), [report]);
  const onIssue = React.useCallback((id: string | null) => report("issue", id), [report]);
  const onChannel = React.useCallback(
    (id: string) => {
      setParam("thread", null);
      report("channel", id);
    },
    [report],
  );
  const onThread = React.useCallback((id: string | null) => setParam("thread", id), []);
  const onArticle = React.useCallback((id: string) => report("article", id), [report]);
  const onMode = React.useCallback((mode: HelpMode) => setParam("mode", mode === "read" ? null : mode), []);
  const mode = params.get("mode");

  return (
    <div className="flex h-full flex-col">
      <div className="flex shrink-0 items-center gap-2 border-b px-3 py-2">
        <div className="scrollbar-none -my-1 flex min-w-0 items-center gap-2 overflow-x-auto overflow-y-hidden py-1">
          <SegmentedControl aria-label="Support view" onValueChange={(v) => isView(v) && show(v)} value={view}>
            {VIEWS.map((v) => (
              <SegmentedControlItem aria-keyshortcuts={v.key} key={v.id} size="sm" value={v.id}>
                {v.label}
              </SegmentedControlItem>
            ))}
          </SegmentedControl>
        </div>
        {current?.noun && view !== "issues" && (
          <Button aria-keyshortcuts="N" aria-label={`New ${current.noun}`} className="ml-auto shrink-0" onClick={create} size="sm" variant={view === "help" && mode === "edit" ? "outline" : "default"}>
            <PlusIcon className="size-3.5" />
            <span className="max-md:hidden">{`New ${current.noun}`}</span>
            <Kbd className="max-md:hidden">N</Kbd>
          </Button>
        )}
      </div>
      <ContentSwap className="flex min-h-0 flex-1 flex-col" id={view}>
        {view === "issues" ? (
          <IssuesView key={round} newAsked={newAsked} onNewTaken={takeNew} onOpen={onIssue} openId={asked} />
        ) : view === "chat" ? (
          <ChatView channelId={asked} key={round} onChannel={onChannel} onThread={onThread} threadId={params.get("thread")} />
        ) : view === "help" ? (
          <HelpView articleId={asked} key={round} mode={isMode(mode) ? mode : "read"} newAsked={newAsked} onArticle={onArticle} onMode={onMode} onNewTaken={takeNew} />
        ) : (
          <RequestsView key={round} onOpen={onRequest} openId={asked} />
        )}
      </ContentSwap>
    </div>
  );
}
