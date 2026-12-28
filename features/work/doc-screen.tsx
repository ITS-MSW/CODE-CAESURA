"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import * as React from "react";
import { Button } from "@/components/base/button";
import { ArrowLeftIcon, ChevronLeftIcon, ChevronRightIcon } from "@/components/base/icons";
import { Tooltip, TooltipContent, TooltipShortcut, TooltipTrigger } from "@/components/base/tooltip";
import { NotFound } from "@/components/blocks/not-found";
import { DocEditor } from "@/components/screens/doc-editor";
import { ScreenState } from "@/features/shell/screen-state";
import { useKeys } from "@/lib/use-keys";
import { useResource } from "@/lib/use-resource";
import { docHref, docsHref } from "./links";
import { workService } from "./service";
import type { DocDetail, DocsData } from "./types";

export function DocScreen({ id }: { id: string }) {
  const load = React.useCallback(() => workService.doc(id), [id]);
  const detail = useResource(load);
  return <ScreenState resource={detail}>{(found) => (found ? <DocView detail={found} key={found.doc.id} /> : <NoSuchDoc id={id} />)}</ScreenState>;
}

/**
 * One document in the library's Doc Editor, under a bar that goes back
 * to the documents and steps to the previous or next one (K, J). The
 * editor keeps its edits on screen only: it reports none yet.
 */
function DocView({ detail }: { detail: DocDetail }) {
  const router = useRouter();
  const { doc, prev, next } = detail;
  const go = (to: { id: string }) => router.push(docHref(to.id));
  useKeys({ j: () => next && go(next), k: () => prev && go(prev) });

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
      </div>
      <DocEditor
        access={doc.access}
        className="h-auto min-h-0 flex-1 rounded-none border-0"
        comments={doc.comments}
        content={doc.content}
        editedAt={detail.editedAt}
        me={detail.me}
        path={[doc.location, doc.folder]}
        status={doc.status}
        title={doc.title}
        versions={doc.versions}
        viewers={detail.viewers}
      />
    </div>
  );
}

function Step({ label, onClick, shortcut, children }: { label?: string; onClick: () => void; shortcut: string; children: React.ReactNode }) {
  if (!label) {
    return (
      <Button aria-hidden disabled size="icon-sm" tabIndex={-1} variant="ghost">
        {children}
      </Button>
    );
  }
  return (
    <Tooltip>
      <TooltipTrigger render={<Button aria-keyshortcuts={shortcut} aria-label={label} onClick={onClick} size="icon-sm" variant="ghost" />}>{children}</TooltipTrigger>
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
