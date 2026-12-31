"use client";

import { useSearchParams } from "next/navigation";
import * as React from "react";
import { toast } from "@/components/base/toast";
import { Integrations } from "@/components/screens/integrations";
import { SettingsFrame } from "@/features/settings/settings-bar";
import { ScreenState } from "@/features/shell/screen-state";
import { useResource } from "@/lib/use-resource";
import { setParam, useSave } from "@/lib/use-saver";
import { type IntegrationsData, integrationsService } from "./service";

const load = () => integrationsService.load();

/**
 * Connected apps, under Settings. Connect, disconnect, sync switches and
 * Sync now all go through the integrations service; `?app=` opens one app's
 * sheet, the view and category are kept for the next visit.
 */
export function IntegrationsScreen() {
  const data = useResource(load);
  return (
    <SettingsFrame page="integrations">
      <ScreenState resource={data}>{(d) => <Loaded data={d} reload={data.reload} />}</ScreenState>
    </SettingsFrame>
  );
}

function Loaded({ data, reload }: { data: IntegrationsData; reload: () => void }) {
  const params = useSearchParams();
  const save = useSave(reload);
  const asked = params.get("app");
  // The open sheet is the page's: `?app=` (⌘K) opens one on arrival or while the list is here; the sheet isn't kept in the address.
  const [openApp, setOpenApp] = React.useState<string | null>(null);
  const [seenAsked, setSeenAsked] = React.useState<string | null>(null);
  if (asked !== seenAsked) {
    setSeenAsked(asked);
    if (asked) setOpenApp(asked);
  }
  React.useEffect(() => {
    if (asked) setParam("app", null);
  }, [asked]);
  const name = (id: string) => data.apps.find((a) => a.id === id)?.name ?? "The app";

  return (
    <Integrations
      apps={data.apps}
      className="h-full rounded-none border-0"
      initialCategory={data.category}
      initialView={data.view}
      now={data.now}
      openAppId={openApp}
      // The screen keeps the button busy and the app unconnected until this settles.
      onConnect={async (id, connection) => {
        try {
          await integrationsService.connect(id, connection);
        } catch (error) {
          toast.error(error instanceof Error ? error.message : `${name(id)} didn't connect.`);
          throw error;
        }
      }}
      onDisconnect={save((id: string) => integrationsService.disconnect(id))}
      onOpenAppChange={setOpenApp}
      onSettingsChange={save((id: string, syncs: Record<string, boolean>) => integrationsService.settings(id, syncs))}
      // A failed sync shows on the app itself; the screen marks it and offers Retry.
      onSync={(id) => integrationsService.sync(id)}
      onViewChange={(view, category) => void integrationsService.remember(view, category)}
    />
  );
}
