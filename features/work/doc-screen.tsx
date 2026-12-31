"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import * as React from "react";
import { Button } from "@/components/base/button";
import { ArrowLeftIcon, ChevronLeftIcon, ChevronRightIcon, PlusIcon } from "@/components/base/icons";
import { toast } from "@/components/base/toast";
import { Tooltip, TooltipContent, TooltipShortcut, TooltipTrigger } from "@/components/base/tooltip";
import { NotFound } from "@/components/blocks/not-found";
import { DocEditor } from "@/components/screens/doc-editor";
import { ScreenState } from "@/features/shell/screen-state";
import { useKeys } from "@/lib/use-keys";
import { useResource } from "@/lib/use-resource";
import { useSaver } from "@/lib/use-saver";
import { useKeptIds } from "./kept-ids";
import { docHref, docsHref } from "./links";
import { workService } from "./service";
import type { DocDetail, DocsData } from "./types";

export function DocScreen({ id }: { id: string }) {
  const load = React.useCallback(() => workService.doc(id), [id]);
  const detail = useResource(load);
  return <ScreenState resource={detail}>{(found) => (found ? <DocView detail={found} key={found.doc.id} reload={detail.reload} /> : <NoSuchDoc id={id} />)}</ScreenState>;
}

/**
 * One document in the library's Doc Editor, under a bar that goes back
 * to the documents, steps to the previous or next one (K, J) and starts
 * a new one (N). Everything the editor reports is stored as it happens:
 * the body and title once typing settles, status, comments, replies and
 * resolves, sharing, and restored versions. A refused save shows why and
 * opens the stored document again.
 */
function DocView({ detail, reload }: { detail: DocDetail; reload: () => void }) {
  const router = useRouter();
  const save = useSaver(reload);
  const { doc, prev, next } = detail;
  const id = doc.id;
  // New comments are kept under ids of their own; their anchors in the body follow.
  const threads = useKeptIds("cm");
  const restoring = React.useRef(false);
  const anchored = (html: string) => threads.entries().reduce((out, [local, kept]) => out.replaceAll(`data-comment="${local}"`, `data-comment="${kept}"`), html);
  const go = (to: { id: string }) => router.push(docHref(to.id));
  const [making, setMaking] = React.useState(false);
  const newDoc = () => {
    if (making) return;
    setMaking(true);
    workService.createDoc().then((created) => go({ id: created }), (error: unknown) => {
      toast.error(error instanceof Error ? error.message : "Couldn't start a document.");
      setMaking(false);
    });
  };
  useKeys({ j: () => next && go(next), k: () => prev && go(prev), n: newDoc });

  return (
    <div className="flex h-full flex-col">
      <div className="flex h-11 shrink-0 items-center gap-1 border-b bg-background/95 px-3 backdrop-blur">
        <Button render={<Link href={docsHref()} />} size="sm" variant="ghost">
          <ArrowLeftIcon className="size-3.5" variant="stroke" /> <span className="max-sm:sr-only">Documents</span>
        </Button>
        <div className="flex items-center">
          <Step label={prev ? `Previous: ${prev.title}` : undefined} onClick={() => prev && go(prev)} shortcut="K">
            <ChevronLeftIcon className="size-4" />
          </Step>
          <Step label={next ? `Next: ${next.title}` : undefined} onClick={() => next && go(next)} shortcut="J">
            <ChevronRightIcon className="size-4" />
          </Step>
        </div>
        <div className="ml-auto">
          <Step disabled={making} label="New document" onClick={newDoc} shortcut="N">
            <PlusIcon className="size-4" />
          </Step>
        </div>
      </div>
      <DocEditor
        access={doc.access}
        className="h-auto min-h-0 flex-1 rounded-none border-0"
        comments={doc.comments}
        content={doc.content}
        editedAt={detail.editedAt}
        initialLinkShared={doc.linkShared ?? true}
        me={detail.me}
        onAccessChange={(access, linkShared) => save(() => workService.changeDoc(id, { access, linkShared }))}
        onChange={(html) => {
          const restored = restoring.current;
          restoring.current = false;
          save(() => workService.changeDoc(id, { content: anchored(html), restored }));
        }}
        onComment={(comment) => {
          const kept = threads.keep(comment.id);
          save(() => workService.commentDoc(id, { ...comment, id: kept }));
        }}
        onReply={(thread, reply) => save(() => workService.replyDoc(id, threads.of(thread), reply))}
        onResolve={(thread, resolved) => save(() => workService.resolveDoc(id, threads.of(thread), resolved))}
        onRestoreVersion={() => {
          // The restored body arrives next, as its own version.
          restoring.current = true;
        }}
        onStatusChange={(status) => save(() => workService.changeDoc(id, { status }))}
        onTitleChange={(title) => save(() => workService.changeDoc(id, { title }))}
        path={[doc.location, doc.folder]}
        status={doc.status}
        title={doc.title}
        versions={doc.versions}
        viewers={detail.viewers}
      />
    </div>
  );
}

function Step({ label, onClick, shortcut, disabled, children }: { label?: string; onClick: () => void; shortcut: string; disabled?: boolean; children: React.ReactNode }) {
  if (!label) {
    return (
      <Button aria-hidden disabled size="icon-sm" tabIndex={-1} variant="ghost">
        {children}
      </Button>
    );
  }
  return (
    <Tooltip>
      <TooltipTrigger render={<Button aria-keyshortcuts={shortcut} aria-label={label} disabled={disabled} onClick={onClick} size="icon-sm" variant="ghost" />}>{children}</TooltipTrigger>
      <TooltipContent>
        <span className="max-w-52 truncate">{label}</span> <TooltipShortcut>{shortcut}</TooltipShortcut>
      </TooltipContent>
    </Tooltip>
  );
}

const loadAll = () => workService.docs();

/** An address with no document behind it, measured against the documents there are. */
function NoSuchDoc({ id }: { id: string }) {
  const list = useResource(loadAll);
  return <ScreenState resource={list}>{(data) => <Missing data={data} id={id} />}</ScreenState>;
}

function Missing({ id, data }: { id: string; data: DocsData }) {
  return (
    <div className="grid min-h-full place-items-center p-6">
      <NotFound className="w-full max-w-lg" homeHref="/dashboard" pages={[{ path: docsHref(), title: "Documents" }, ...data.rows.map((r) => ({ path: docHref(r.id), title: r.title }))]} path={docHref(id)} />
    </div>
  );
}
