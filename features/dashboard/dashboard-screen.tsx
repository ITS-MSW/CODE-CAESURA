"use client";

import * as React from "react";
import { ContentSwap } from "@/components/base/content-swap";
import { OpsDashboard, type OpsMetric, type OpsRange } from "@/components/screens/ops-dashboard";
import { useSession } from "@/features/auth/session";
import { ScreenState } from "@/features/shell/screen-state";
import { useResource } from "@/lib/use-resource";
import { setParam, useSave } from "@/lib/use-saver";
import { DEFAULT_VIEW, type DashboardView, dashboardService, METRICS, RANGES } from "./service";

/** The address names only what differs from the default, so a plain /dashboard stays plain. */
const WRITE: { [K in keyof DashboardView]: (v: DashboardView[K]) => string } = {
  compare: (v) => (v ? "1" : "0"),
  metric: String,
  place: String,
  range: String,
};
const KEYS = Object.keys(WRITE) as (keyof DashboardView)[];
const putParam = <K extends keyof DashboardView>(key: K, value: DashboardView[K]) => setParam(key, value === DEFAULT_VIEW[key] ? null : WRITE[key](value));

/** What the address asks for, field by field; anything it can't read is left to the stored view. */
function viewFromAddress(places: string[]): Partial<DashboardView> {
  const params = new URL(window.location.href).searchParams;
  const asked: Partial<DashboardView> = {};
  const place = params.get("place");
  if (place && (place === "all" || places.includes(place))) asked.place = place;
  const range = Number(params.get("range")) as OpsRange;
  if (RANGES.includes(range)) asked.range = range;
  const metric = params.get("metric") as OpsMetric | null;
  if (metric && METRICS.includes(metric)) asked.metric = metric;
  const compare = params.get("compare");
  if (compare === "1" || compare === "0") asked.compare = compare === "1";
  return asked;
}

async function loadToday(options: { workspace: string; me: string; person: string }) {
  const [data, stored] = await Promise.all([dashboardService.overview(options), dashboardService.view(options.person)]);
  // The address wins over what was stored, so a shared link opens what it names.
  return { data, view: { ...stored, ...viewFromAddress(data.locations.map((l) => l.id)) } };
}

function Today({ workspace, me, person }: { workspace: string; me: string; person: string }) {
  const load = React.useCallback(() => loadToday({ me, person, workspace }), [me, person, workspace]);
  const today = useResource(load);
  const save = useSave(today.reload);

  // The address then says what shows, a stored view included, so a copied link opens the same.
  const shown = today.status === "ready" ? today.data.view : undefined;
  React.useEffect(() => {
    if (!shown) return;
    for (const key of KEYS) putParam(key, shown[key]);
  }, [shown]);

  const keepView = save((change: Partial<DashboardView>) => dashboardService.saveView(person, change));
  const change =
    <K extends keyof DashboardView>(key: K) =>
    (value: DashboardView[K]) => {
      putParam(key, value);
      keepView({ [key]: value });
    };

  return (
    <ScreenState resource={today}>
      {({ data, view }) => (
        <OpsDashboard
          {...data}
          className="h-full rounded-none border-0"
          initialCompare={view.compare}
          initialMetric={view.metric}
          initialPlace={view.place}
          initialRange={view.range}
          onCompareChange={change("compare")}
          onIssueReopen={save((id: string) => dashboardService.reopen(id))}
          onIssueResolve={save((id: string) => dashboardService.resolve(id))}
          onIssueTake={save((id: string, who: string | undefined) => dashboardService.take(id, who))}
          onMetricChange={change("metric")}
          onPlaceChange={change("place")}
          onRangeChange={change("range")}
        />
      )}
    </ScreenState>
  );
}

/**
 * Today at the signed-in workspace; switching workspaces opens theirs fresh.
 * Taken and resolved issues are stored. The place, range, chart metric and
 * Compare are kept per person and in the address (?place=&range=&metric=&compare=),
 * so a reload or a link opens the same view.
 */
export function DashboardScreen() {
  const { state } = useSession();
  if (state.status !== "in") return null;
  const { workspace, user } = state.session;
  return (
    <ContentSwap className="h-full" id={workspace.id}>
      <Today me={user.name} person={user.email} workspace={workspace.id} />
    </ContentSwap>
  );
}
