"use client";

import { Settings } from "@/components/screens/settings";
import { ScreenState } from "@/features/shell/screen-state";
import { useResource } from "@/lib/use-resource";
import { settingsService } from "./service";

const load = () => settingsService.load();

export function SettingsScreen() {
  const settings = useResource(load);
  return <ScreenState resource={settings}>{(data) => <Settings {...data} className="h-full rounded-none border-0" />}</ScreenState>;
}
