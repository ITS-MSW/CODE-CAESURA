"use client";

import * as React from "react";
import { type HelpArticle, HelpCenter, type HelpFilter, type HelpMode } from "@/components/screens/help-center";
import { ScreenState } from "@/features/shell/screen-state";
import { useResource } from "@/lib/use-resource";
import { useSave } from "@/lib/use-saver";
import { focusIn } from "./screen-keys";
import { supportService } from "./service";
import type { HelpData } from "./types";

const load = () => supportService.help();
export const HELP_MODES: HelpMode[] = ["read", "edit", "insights"];

/**
 * The help articles members read, on the library's Help Center. Edits
 * save as they settle, publishing, scheduling, drafts from failed
 * searches and resolved comments are stored, undo included. The
 * collection and status filter are kept for the next visit; the open
 * article and its mode live in `?article=` and `?mode=`.
 */
export function HelpView(props: { articleId: string | null; mode: HelpMode; onArticle: (id: string) => void; onMode: (mode: HelpMode) => void; newAsked: boolean; onNewTaken: () => void }) {
  const resource = useResource(load);
  return <ScreenState resource={resource}>{(data) => <Help data={data} reload={resource.reload} {...props} />}</ScreenState>;
}

function Help({ data, articleId, mode, onArticle, onMode, newAsked, onNewTaken, reload }: { data: HelpData; articleId: string | null; mode: HelpMode; onArticle: (id: string) => void; onMode: (mode: HelpMode) => void; newAsked: boolean; onNewTaken: () => void; reload: () => void }) {
  const save = useSave(reload);
  const box = React.useRef<HTMLDivElement>(null);
  const [start] = React.useState(() => ({ article: data.articles.some((a) => a.id === articleId) ? (articleId as string) : undefined, mode }));

  // Each step starts one new draft. The Help Center ignores the value it
  // mounts with, so the step comes in an effect, after it has mounted.
  const [draftAsk, setDraftAsk] = React.useState(0);
  // One draft per ask, even when development runs the effect twice.
  const took = React.useRef(false);

  React.useEffect(() => focusIn(box.current), []);
  React.useEffect(() => {
    if (!newAsked) {
      took.current = false;
      return;
    }
    if (took.current) return;
    took.current = true;
    onNewTaken();
    setDraftAsk((n) => n + 1);
  }, [newAsked, onNewTaken]);

  return (
    <div className="flex min-h-0 flex-1 flex-col" ref={box}>
      <HelpCenter
        articles={data.articles}
        className="min-h-0 flex-1 rounded-none border-0"
        collections={data.collections}
        gaps={data.gaps}
        initialArticleId={start.article}
        initialCollection={data.prefs.collection}
        initialFilter={data.prefs.filter}
        initialMode={start.mode}
        newArticleRequest={draftAsk}
        onCollectionChange={(collection: string | null) => supportService.setHelpPrefs({ collection })}
        onCreate={save((article: HelpArticle, fromSearch?: string) => supportService.createArticle(article, fromSearch))}
        onFilterChange={(filter: HelpFilter | null) => supportService.setHelpPrefs({ filter })}
        onModeChange={onMode}
        onPublish={save((article: HelpArticle) => supportService.publishArticle(article))}
        onResolveComment={save((id: string, index: number) => supportService.resolveComment(id, index))}
        onSave={save((article: HelpArticle) => supportService.saveArticle(article))}
        onSchedule={save((id: string, publishAt: string) => supportService.scheduleArticle(id, publishAt))}
        onSelect={onArticle}
        onUndo={save((article: HelpArticle) => supportService.restoreArticle(article))}
        onUnpublish={save((id: string) => supportService.unpublishArticle(id))}
        today={data.today}
        you={data.you}
      />
    </div>
  );
}
