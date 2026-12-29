"use client";

import * as React from "react";
import { type Board, Whiteboard } from "@/components/screens/whiteboard";
import { ScreenState } from "@/features/shell/screen-state";
import { useResource } from "@/lib/use-resource";
import { useSaver } from "@/lib/use-saver";
import { focusScreen } from "./focus-screen";
import { workService } from "./service";

const load = () => workService.boards();

interface BoardsViewProps {
  /** The board named in `?board=`. */
  boardId: string | null;
  onOpen: (id: string) => void;
}

/**
 * The team's boards on the library's Whiteboard. Notes, shapes and arrows
 * are stored once edits settle; new, renamed and deleted boards (and
 * their undo) as they happen. The open board lives in `?board=`.
 */
export function BoardsView(props: BoardsViewProps) {
  const resource = useResource(load);
  return <ScreenState resource={resource}>{(data) => <Boards {...props} data={data} reload={resource.reload} />}</ScreenState>;
}

function Boards({ data, boardId, onOpen, reload }: BoardsViewProps & { data: Awaited<ReturnType<typeof load>>; reload: () => void }) {
  const save = useSaver(reload);
  const box = React.useRef<HTMLDivElement>(null);
  const [first] = React.useState(() => (boardId && data.boards.some((b) => b.id === boardId) ? boardId : (data.open ?? undefined)));
  React.useEffect(() => {
    if (document.activeElement === document.body) focusScreen(box.current);
  }, []);
  const open = (id: string) => {
    onOpen(id);
    void workService.openBoard(id);
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col" ref={box}>
      <Whiteboard
        boards={data.boards}
        className="min-h-0 flex-1 rounded-none border-0"
        initialBoardId={first}
        onBoardChange={(board: Board) => save(() => workService.changeBoard(board))}
        onBoardCreate={(board: Board) => save(() => workService.createBoard(board))}
        onBoardDelete={(id: string) => save(() => workService.deleteBoard(id))}
        onBoardOpen={open}
        onBoardRename={(id: string, name: string) => save(() => workService.renameBoard(id, name))}
      />
    </div>
  );
}
