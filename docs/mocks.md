# Mocks

There is no backend. Each module's `service.ts` exports an interface and a mock that implements it.

- `lib/mock/store.ts`: `createMockStore(key, seed)` keeps one typed value in localStorage under `caesura:<key>`, seeded from demo data on first read. `latency()` waits 140 to 420 ms so loading states show. `resetAllMocks()` clears every store (also in the account menu as Reset demo data).
- `lib/use-resource.ts`: loads a service call on the client and tracks loading, ready and error; `ScreenState` in `features/shell/` draws the first and last.

## Sign-in

`features/auth/` holds the session. The library's sign-in card checks the demo account itself (password `atlas-house-7`, any 6-digit code but 000000) and calls `onEnter` with the picked workspace; the auth service stores the session. `AuthGate` sends anyone without one to `/sign-in?next=…`. The session also holds the person's workspaces (switch them from the account menu or ⌘K). After 15 idle minutes, or Lock the app in ⌘K, the page stays behind a lock that asks for the password again; five wrong tries end the session. Signing out on purpose goes to `/sign-in` with no `next`.

## Swapping in a real backend

Write a new implementation of the module's service interface (fetch calls, a server action, an SDK) and export it as the module's service instead of the mock. Screens keep calling the same functions. Keep the mock beside it for demos and tests.

## Saving what a screen changes

Library screens apply a change on screen first, then call their `on…` callback. Each module passes those callbacks through `useSave` (or `useSaver`) from `lib/use-saver.ts`, which sends them to the service one after another, so an undo never lands before the change it undoes. When the service refuses one, its message shows as a toast, the screen reloads what is stored, and changes queued behind it are dropped. Open records, tabs, months and views live in the address (`setParam` in the same file), so a reload lands where the person was.

## The demo clock

Billing keeps a demo clock that starts on the editor demo's day the first time it is used, then runs in real time. Every read sends the scheduled invoices whose time has come; one that can no longer go out returns to a draft.

## Known gaps

- The dashboard's taken or resolved issues and its picked location, range and metric reset on reload: the ops screen has no callbacks for them yet.
- Sent receipts on a payment are stored but the Payments screen can't show them again.
- The inbox has no way for a module to post an item yet.
