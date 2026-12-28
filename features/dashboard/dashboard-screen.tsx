"use client";

import * as React from "react";
import { ContentSwap } from "@/components/base/content-swap";
import { OpsDashboard } from "@/components/screens/ops-dashboard";
import { useSession } from "@/features/auth/session";
import { ScreenState } from "@/features/shell/screen-state";
import { useResource } from "@/lib/use-resource";
import { dashboardService } from "./service";

function Today({ workspace, me }: { workspace: string; me: string }) {
  const load = React.useCallback(() => dashboardService.overview({ me, workspace }), [me, workspace]);
  const overview = useResource(load);
  return <ScreenState resource={overview}>{(data) => <OpsDashboard {...data} className="h-full rounded-none border-0" />}</ScreenState>;
}

/** Today at the signed-in workspace; switching workspaces opens theirs fresh. */
export function DashboardScreen() {
  const { state } = useSession();
  if (state.status !== "in") return null;
  const { workspace, user } = state.session;
  return (
    <ContentSwap className="h-full" id={workspace.id}>
      <Today me={user.name} workspace={workspace.id} />
    </ContentSwap>
  );
}
