# CODE-CAESURA

A frontend-only starter for client back-office apps. Every screen comes from the CODE-STILL library; every feature talks to a typed service whose mock lives in the browser, so a real backend can replace it later without touching screens. Read this file first, then only the doc your task needs.

## Stack

Next.js 16 (App Router), React 19, Tailwind CSS 4, UI SDK, Motion, Keyline Icons, all through CODE-STILL. bun runs everything; oxlint lints. English only.

## Hard rules

- **No backend, no real auth.** Data and sign-in are mocks behind a service per feature. See [docs/mocks.md](docs/mocks.md).
- **Pulled library files are never edited here.** `components/`, `hooks/`, `demo/`, `app/global.css` and the library files in `lib/` (listed in `ui.json`) come from CODE-STILL. Wrap or compose them under `features/`; fix the original in CODE-STILL, then `bun run ui sync`. `bun run ui check` must pass. See [docs/library.md](docs/library.md).
- **One folder per module** under `features/`, plus its routes under `app/(app)/` and one line in `features/modules.ts`. See [docs/modules.md](docs/modules.md).
- **Screens never import a mock store or demo data.** They call their feature's service.
- **No native form controls.** No `<input>`, `<select>` or `<textarea>` in `features/` or `app/`: use the library's Input, Select, Textarea, Date Picker, Time Picker, Date Range Picker, Number Input, File Trigger, Checkbox and Radio Group. When the library lacks one, build it in CODE-STILL, then `bun run ui add` it. `bun run lint` refuses them.
- **One primary action per view.** Each view's main action (New, Create, Save, Send, a wizard's last step) uses the Button's default (primary) variant; everything else is outline, secondary or ghost.
- **No row for a lone action.** A page whose only top-of-page item is a button (Invite, say) puts it in the top bar with `PageActions` from `features/shell/page-actions.tsx`; a full-width bar is for view switches and the actions beside them.
- **bun only, oxlint only.** Tokens only from `app/global.css`. Icons only through `components/base/icons.tsx`. Never Base UI.
- **Commits:** one per coherent change, authored as the repo owner, no co-author lines. Push in batches.

## Commands

| Task | Command |
| --- | --- |
| Dev server | `bun run dev` |
| Lint | `bun run lint` |
| Types | `bun run typecheck` |
| Build | `bun run build` |
| Pull library items | `bun run ui add <name...>` |
| Update every pulled item | `bun run ui sync` |
| Check nothing pulled was edited | `bun run ui check` |

## Done means

1. Lint, typecheck, `bun run ui check` and build pass.
2. The page works signed in (sign-in opens filled in: press Sign in), in light and dark (press D), with no console errors.
3. Keyboard works: ⌘K, G then a module letter, and the module's own keys.
4. Docs touched by the change are current: [GLOSSARY.md](GLOSSARY.md), an ADR for any new decision.

## Where to read more

[docs/README.md](docs/README.md) maps every doc to the task it serves.
