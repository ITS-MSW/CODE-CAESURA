"use client";

import { useRouter, useSearchParams } from "next/navigation";
import * as React from "react";
import { BreathingMark } from "@/components/base/breathing-mark";
import { ContentSwap } from "@/components/base/content-swap";
import { SegmentedControl, SegmentedControlItem } from "@/components/base/segmented-control";
import type { AgentRefToken } from "@/components/blocks/agent-message";
import { AgentChat } from "@/components/screens/agent-chat";
import { AgentChats } from "@/components/screens/agent-chats";
import { AgentHome, type AgentHomeStart } from "@/components/screens/agent-home";
import { AgentSettings, type SettingsAgent } from "@/components/screens/agent-settings";
import { PageBar } from "@/features/shell/page-actions";
import { useKeys } from "@/lib/use-keys";
import { type AgentData, agentService, recordHref } from "./service";

const VIEWS = [
  { id: "home", key: "1", label: "Home" },
  { id: "chats", key: "2", label: "Chats" },
  { id: "settings", key: "3", label: "Settings" },
] as const;
type View = (typeof VIEWS)[number]["id"] | "chat";
const isView = (value: string | null): value is View => value === "chat" || VIEWS.some((v) => v.id === value);
const unlessPicking = (run: () => void) => () => {
  if (!document.activeElement?.closest("[role=menu], [role=listbox], [role=dialog]")) run();
};
/** What the open chat starts from: an earlier chat, or a question asked on Home. */
type Opening = { chat?: string; ask?: { agent?: string; text: string }; round: number };

/**
 * The agent: Home to ask and see what waits on you, Chats for every
 * conversation, Settings for what each agent may do, and a chat view that
 * opens from either. `?view=` and `?chat=` keep the place; 1 to 3 switch.
 * Everything goes through `agentService`, the one place a real model plugs in.
 */
export function AgentScreen() {
  const router = useRouter();
  const params = useSearchParams();
  const asked = params.get("view");
  const chatParam = params.get("chat");
  const [view, setView] = React.useState<View>(chatParam ? "chat" : isView(asked) ? asked : "home");
  const [opening, setOpening] = React.useState<Opening>({ chat: chatParam ?? undefined, round: 0 });
  const [data, setData] = React.useState<AgentData | null>(null);
  const [settings, setSettings] = React.useState<SettingsAgent[] | null>(null);

  const reload = React.useCallback(() => agentService.load().then(setData), []);
  React.useEffect(() => {
    let live = true;
    agentService.load().then((d) => live && setData(d));
    agentService.settings().then((s) => live && setSettings(s));
    return () => {
      live = false;
    };
  }, []);

  const show = React.useCallback((next: View, chat?: string) => {
    setView(next);
    const url = new URL(window.location.href);
    url.searchParams.delete("chat");
    if (next === "home") url.searchParams.delete("view");
    else url.searchParams.set("view", next);
    if (chat) url.searchParams.set("chat", chat);
    window.history.replaceState(null, "", url);
  }, []);
  useKeys(Object.fromEntries(VIEWS.map((v) => [v.key, unlessPicking(() => v.id !== view && show(v.id))])));

  const openChat = (chat: string) => {
    setOpening((o) => ({ chat, round: o.round + 1 }));
    show("chat", chat);
  };
  const start = (message: AgentHomeStart) => {
    void agentService.rememberAsk(message.agent, message.text).then(reload);
    setOpening((o) => ({ ask: { agent: message.agent, text: message.text }, round: o.round + 1 }));
    show("chat");
  };
  const open = React.useCallback(
    (ref: AgentRefToken) => {
      const href = recordHref(ref);
      if (href) router.push(href);
    },
    [router],
  );

  const homeAgents = data?.agents.map((a) => ({ id: a.id, name: a.name, role: a.role, skills: a.prompts.map((p) => ({ id: p.label, name: p.label })), suggestions: a.prompts.map((p) => ({ id: p.label, label: p.label })) })) ?? [];

  return (
    <div className="flex h-full flex-col">
      <PageBar
        nav={
          <SegmentedControl aria-label="Agent view" onValueChange={(v) => isView(v) && show(v)} value={view === "chat" ? "chats" : view}>
            {VIEWS.map((v) => (
              <SegmentedControlItem aria-keyshortcuts={v.key} key={v.id} size="sm" value={v.id}>
                {v.label}
              </SegmentedControlItem>
            ))}
          </SegmentedControl>
        }
      />
      <ContentSwap className="flex min-h-0 flex-1 flex-col" id={view === "chat" ? `chat-${opening.round}` : view}>
        {!data ? (
          <Loading />
        ) : view === "home" ? (
          <AgentHome
            agents={homeAgents}
            approvals={data.approvals}
            chats={data.chats.slice(0, 5).map((c) => ({ agent: c.agent, id: c.id, status: c.status, title: c.title, when: data.history.find((h) => h.id === c.id)?.when ?? "" }))}
            className="h-full min-h-0 flex-1"
            defaultModel={data.model}
            efforts={data.efforts}
            models={data.models}
            onOpenApproval={openChat}
            onOpenChat={openChat}
            onShowAll={() => show("chats")}
            onStart={start}
            records={data.records}
            you={data.you}
          />
        ) : view === "chats" ? (
          <AgentChats
            agents={data.agents.map((a) => ({ id: a.id, name: a.name }))}
            chats={data.chats}
            className="h-full min-h-0 flex-1 rounded-none border-0"
            onDelete={(id) => void agentService.deleteChat(id).then(reload)}
            onNew={() => {
              setOpening((o) => ({ round: o.round + 1 }));
              show("chat");
            }}
            onOpen={openChat}
            onPin={(id, pinned) => void agentService.pinChat(id, pinned)}
            onRename={(id, title) => void agentService.renameChat(id, title)}
          />
        ) : view === "chat" ? (
          <AgentChat
            agents={data.agents}
            className="h-full min-h-0 flex-1 rounded-none border-0"
            defaultModel={data.model}
            efforts={data.efforts}
            history={data.history}
            initialChat={opening.chat}
            initialMessage={opening.ask}
            onApproval={(chat, approved) => void agentService.answer(chat, approved).then(reload)}
            models={data.models}
            onModelChange={(id) => void agentService.setModel(id)}
            onOpenRecord={open}
            records={data.records}
            you={data.you}
          />
        ) : settings ? (
          <AgentSettings agents={settings} className="h-full min-h-0 flex-1 rounded-none border-0" efforts={data.efforts} models={data.models} onSave={(agent) => void agentService.saveSettings(agent).then(reload)} />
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
