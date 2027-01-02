"use client";

import { useRouter, useSearchParams } from "next/navigation";
import * as React from "react";
import { BreathingMark } from "@/components/base/breathing-mark";
import { ContentSwap } from "@/components/base/content-swap";
import { SegmentedControl, SegmentedControlItem } from "@/components/base/segmented-control";
import type { AgentRefToken } from "@/components/blocks/agent-message";
import { AgentChat } from "@/components/screens/agent-chat";
import { AgentSettings, type SettingsAgent } from "@/components/screens/agent-settings";
import { PageBar } from "@/features/shell/page-actions";
import { useKeys } from "@/lib/use-keys";
import { type AgentData, agentService, recordHref } from "./service";

const VIEWS = [
  { id: "chat", key: "1", label: "Chat" },
  { id: "settings", key: "2", label: "Settings" },
] as const;
type View = (typeof VIEWS)[number]["id"];
const isView = (value: string | null): value is View => VIEWS.some((v) => v.id === value);
const unlessPicking = (run: () => void) => () => {
  if (!document.activeElement?.closest("[role=menu], [role=listbox], [role=dialog]")) run();
};

/**
 * The agent: talk to Meridian's agents in Chat, or set what each may do in
 * Settings. `?view=` keeps the view; 1 and 2 switch. Everything goes
 * through `agentService`, the one place a real model would plug in.
 */
export function AgentScreen() {
  const router = useRouter();
  const params = useSearchParams();
  const asked = params.get("view");
  const [view, setView] = React.useState<View>(isView(asked) ? asked : "chat");
  const [data, setData] = React.useState<AgentData | null>(null);
  const [settings, setSettings] = React.useState<SettingsAgent[] | null>(null);

  React.useEffect(() => {
    let live = true;
    agentService.load().then((d) => live && setData(d));
    agentService.settings().then((s) => live && setSettings(s));
    return () => {
      live = false;
    };
  }, []);

  const show = React.useCallback((next: View) => {
    setView(next);
    const url = new URL(window.location.href);
    if (next === "chat") url.searchParams.delete("view");
    else url.searchParams.set("view", next);
    window.history.replaceState(null, "", url);
  }, []);
  useKeys(Object.fromEntries(VIEWS.map((v) => [v.key, unlessPicking(() => v.id !== view && show(v.id))])));

  const open = React.useCallback(
    (ref: AgentRefToken) => {
      const href = recordHref(ref);
      if (href) router.push(href);
    },
    [router],
  );

  return (
    <div className="flex h-full flex-col">
      <PageBar
        nav={
          <SegmentedControl aria-label="Agent view" onValueChange={(v) => isView(v) && show(v)} value={view}>
            {VIEWS.map((v) => (
              <SegmentedControlItem aria-keyshortcuts={v.key} key={v.id} size="sm" value={v.id}>
                {v.label}
              </SegmentedControlItem>
            ))}
          </SegmentedControl>
        }
      />
      <ContentSwap className="flex min-h-0 flex-1 flex-col" id={view}>
        {view === "chat" ? (
          data ? (
            <AgentChat
              agents={data.agents}
              className="h-full min-h-0 flex-1 rounded-none border-0"
              defaultModel={data.model}
              efforts={data.efforts}
              history={data.history}
              models={data.models}
              onModelChange={(id) => void agentService.setModel(id)}
              onOpenRecord={open}
              records={data.records}
              you={data.you}
            />
          ) : (
            <Loading />
          )
        ) : settings && data ? (
          <AgentSettings agents={settings} className="h-full min-h-0 flex-1 rounded-none border-0" efforts={data.efforts} models={data.models} onSave={(agent) => void agentService.saveSettings(agent).then(() => agentService.load().then(setData))} />
        ) : (
          <Loading />
        )}
      </ContentSwap>
    </div>
  );
}

function Loading() {
  return (
    <div className="flex flex-1 items-center justify-center text-muted-foreground">
      <BreathingMark label="Loading" />
    </div>
  );
}
