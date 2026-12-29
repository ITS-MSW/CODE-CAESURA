import type { Board, BoardItem, BoardLink } from "@/components/screens/whiteboard";
import { inboxService } from "@/features/shell/inbox-service";
import { createMockStore, latency } from "@/lib/mock/store";
import { boardHref } from "./links";
import { seedBoards } from "./boards-seed";

/**
 * The work area's boards mock. Only `service.ts` reads this file; screens
 * go through `workService`.
 */
export interface BoardsService {
  /** Every board and the one left open. */
  boards(): Promise<{ boards: Board[]; open: string | null }>;
  /** Keeps a new board, or brings back one undo restores. */
  createBoard(board: Board): Promise<void>;
  /** Keeps a board's notes, shapes and arrows as they now stand. */
  changeBoard(board: Board): Promise<void>;
  renameBoard(id: string, name: string): Promise<void>;
  /** Takes a board away; `createBoard` with the same board brings it back where it was. */
  deleteBoard(id: string): Promise<void>;
  /** Remembers the board open, for the next visit. */
  openBoard(id: string): Promise<void>;
}

const store = createMockStore<Board[]>("work-boards", seedBoards);
const openStore = createMockStore<string | null>("work-boards-open", () => null);
/** Where a deleted board stood, so undo puts it back in its place. */
const removedAt = new Map<string, number>();

const MAX_NAME = 80;
const MAX_ITEMS = 500;
const MAX_TEXT = 2000;
const clean = (text: string) => text.trim().replace(/\s+/g, " ");

function checkedName(name: string): string {
  const n = clean(name);
  if (!n) throw new Error("Give the board a name.");
  if (n.length > MAX_NAME) throw new Error(`Keep the name under ${MAX_NAME} characters.`);
  return n;
}

function checked(board: Board): Board {
  if (board.items.length > MAX_ITEMS) throw new Error(`A board holds up to ${MAX_ITEMS} items.`);
  const items: BoardItem[] = board.items.map((i) => {
    if (![i.x, i.y, i.w, i.h].every(Number.isFinite)) throw new Error("An item lost its place on the board.");
    if (i.text.length > MAX_TEXT) throw new Error(`Keep each note under ${MAX_TEXT} characters.`);
    return { ...i };
  });
  const ids = new Set(items.map((i) => i.id));
  // An arrow whose end is gone goes with it.
  const links: BoardLink[] = board.links.filter((l) => ids.has(l.from) && ids.has(l.to));
  return { ...board, items, links, name: checkedName(board.name) };
}

export const boardsMock: BoardsService = {
  async boards() {
    await latency();
    const boards = store.read();
    const open = openStore.read();
    return { boards, open: boards.some((b) => b.id === open) ? open : null };
  },
  async createBoard(board) {
    await latency();
    const next = checked(board);
    const at = removedAt.get(next.id);
    removedAt.delete(next.id);
    store.update((all) => {
      const rest = all.filter((b) => b.id !== next.id);
      const index = at === undefined ? rest.length : Math.min(at, rest.length);
      return [...rest.slice(0, index), next, ...rest.slice(index)];
    });
    if (at === undefined) void inboxService.post({ href: boardHref(next.id), key: `work:board:${next.id}`, module: "work", read: true, text: `You started the board “${next.name}”` });
  },
  async changeBoard(board) {
    await latency();
    const next = checked(board);
    if (!store.read().some((b) => b.id === next.id)) throw new Error("That board was deleted.");
    store.update((all) => all.map((b) => (b.id === next.id ? next : b)));
  },
  async renameBoard(id, name) {
    await latency();
    const n = checkedName(name);
    store.update((all) => all.map((b) => (b.id === id ? { ...b, name: n } : b)));
  },
  async deleteBoard(id) {
    await latency();
    const all = store.read();
    const at = all.findIndex((b) => b.id === id);
    if (at < 0) return;
    if (all.length === 1) throw new Error("Keep at least one board.");
    removedAt.set(id, at);
    store.write(all.filter((b) => b.id !== id));
    void inboxService.withdraw(`work:board:${id}`);
    if (openStore.read() === id) openStore.write(null);
  },
  async openBoard(id) {
    openStore.write(id);
  },
};
