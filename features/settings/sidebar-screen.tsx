"use client";

import * as React from "react";
import { toast } from "@/components/base/toast";
import { SidebarEditor, type SidebarLayout } from "@/components/blocks/sidebar-editor";
import { useSession } from "@/features/auth/session";
import { ScreenState } from "@/features/shell/screen-state";
import { sidebarGroups, sidebarItems, sidebarService } from "@/features/shell/sidebar-service";
import { useResource } from "@/lib/use-resource";
import { SettingsFrame } from "./settings-bar";

/**
 * The sidebar, arranged per workspace on the library's Sidebar Editor:
 * order, hidden areas and renamed headings. Save keeps it through the
 * sidebar service and the app's sidebar follows at once; hidden areas
 * still open by address, ⌘K and their G key.
 */
export function SidebarScreen() {
  const { state } = useSession();
  const workspace = state.status === "in" ? state.session.workspace : null;
  return <SettingsFrame page="sidebar">{workspace && <Arrange id={workspace.id} key={workspace.id} name={workspace.name} />}</SettingsFrame>;
}

function Arrange({ id, name }: { id: string; name: string }) {
  const load = React.useCallback(() => sidebarService.layout(id), [id]);
  const layout = useResource(load);
  const { reload } = layout;
  const save = async (next: SidebarLayout) => {
    try {
      await sidebarService.save(id, next);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "The sidebar didn't save.");
      reload();
    }
  };
  return (
    <ScreenState resource={layout}>
      {(saved) => (
        <div className="h-full overflow-y-auto">
          <SidebarEditor className="rounded-none border-0 md:min-h-full md:grid-rows-[auto_1fr]" groups={sidebarGroups} initialLayout={saved ?? undefined} items={sidebarItems} onSave={save} workspace={name} />
        </div>
      )}
    </ScreenState>
  );
}
