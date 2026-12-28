# Mocks

There is no backend. Each module's `service.ts` exports an interface and a mock that implements it.

- `lib/mock/store.ts`: `createMockStore(key, seed)` keeps one typed value in localStorage under `caesura:<key>`, seeded from demo data on first read. `latency()` waits 140 to 420 ms so loading states show. `resetAllMocks()` clears every store (also in the account menu as Reset demo data).
- `lib/use-resource.ts`: loads a service call on the client and tracks loading, ready and error; `ScreenState` in `features/shell/` draws the first and last.

## Sign-in

`features/auth/` holds the session. The library's sign-in card checks the demo account itself (password `atlas-house-7`, any 6-digit code but 000000) and calls `onEnter` with the picked workspace; the auth service stores the session. `AuthGate` sends anyone without one to `/sign-in?next=…`.

## Swapping in a real backend

Write a new implementation of the module's service interface (fetch calls, a server action, an SDK) and export it as the module's service instead of the mock. Screens keep calling the same functions. Keep the mock beside it for demos and tests.

## Known gap

Library screens take initial data and manage their own state; most don't yet report changes back. Until CODE-STILL adds callbacks to them, a change made inside a screen stays in that screen, and modules route the changes that must persist through their own bars and dialogs.
