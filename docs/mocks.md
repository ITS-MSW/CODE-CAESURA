# Mocks

There is no backend. Each module's `service.ts` exports an interface and a mock that implements it.

- `lib/mock/store.ts`: `createMockStore(key, seed)` keeps one typed value in localStorage under `caesura:<key>`, seeded from demo data on first read. `latency()` waits 140 to 420 ms so loading states show. `resetAllMocks()` clears every store (also in the account menu as Reset demo data).
- `lib/use-resource.ts`: loads a service call on the client and tracks loading, ready and error; `ScreenState` in `features/shell/` draws the first and last.

## Sign-in

`features/auth/` holds the session. The library's sign-in card checks the demo account itself (password `atlas-house-7`, any 6-digit code but 000000) and calls `onEnter` with the picked workspace. `authService.prefill()` returns that password, so the card opens filled in and one press opens the last workspace (kept in `caesura:last-workspace`), with no code step or workspace pick and the idle lock opens filled in too; a real service returns null; the auth service stores the session. `AuthGate` sends anyone without one to `/sign-in?next=…`. The session also holds the person's workspaces (switch them from the account menu or ⌘K). After 15 idle minutes, or Lock the app in ⌘K, the page stays behind a lock that asks for the password again; five wrong tries end the session. Signing out on purpose goes to `/sign-in` with no `next`.

## Swapping in a real backend

Write a new implementation of the module's service interface (fetch calls, a server action, an SDK) and export it as the module's service instead of the mock. Screens keep calling the same functions. Keep the mock beside it for demos and tests.

## Saving what a screen changes

Library screens apply a change on screen first, then call their `on…` callback. Each module passes those callbacks through `useSave` (or `useSaver`) from `lib/use-saver.ts`, which sends them to the service one after another, so an undo never lands before the change it undoes. When the service refuses one, its message shows as a toast, the screen reloads what is stored, and changes queued behind it are dropped. Open records, tabs, months and views live in the address (`setParam` in the same file), so a reload lands where the person was.

## Posting to the inbox

A module tells the inbox about an event from its own service: `inboxService.post({ module, text, href, … })` in `features/shell/inbox-service.ts`, after the change it tells about is stored. The inbox stamps the id and time and files it under the signed-in workspace (`workspaceAt(location)` picks another by its location's name, `null` shows it in every one). The bell and the list update while the app is open through `inboxService.subscribe`, and an unread arrival rings the bell. The top bar shows it with the library's Notification Center in controlled mode (`features/shell/inbox.tsx`): every read, archive and restore goes to the service, and archived items stay under Archived, the newest 50, until they are restored or age out.

- Post only what is worth finding later, in a few plain words, never on every keystroke.
- What the signed-in person did comes in `read`, written "You …", so it waits in the list without ringing; what others or the app did comes in unread, with `who` when a person did it. A scheduled workspace deletion is the one exception: it comes in unread, since everyone should notice it.
- A `key` names the event. Posting under a key already in the inbox replaces that item; `withdraw(key)` takes it back when the change is undone.
- An `at` later than now holds the item until then, kept across reloads, the way a member accepting an invite a little later would arrive.
- `icon` picks one of `INBOX_ICONS` when the module's own icon says too little.

What posts today: clients (a client added, a reminder sent, a card requested, an invited contact accepting), leads (a lead added, a tour booked or moved and withdrawn when cancelled, a quote sent, and the contact opening it two minutes later), members (an invite accepted, a member removed), bookings (one made for a member, one moved to the next free day after a clash), finance (a scheduled invoice sent or turned back to a draft, an invoice opened, paid in full or voided, a refund, a retried charge, a dispute accepted, a price change scheduled and again when it takes over), dashboard (an issue taken or resolved), settings (people invited or removed, workspace deletion scheduled or cancelled), contracts (a sent quote opened by its contact, a quote marked accepted, a contract signed by its last signer, a contract ended, and one ending within 14 days, told once), work (a task, or a timeline task, given to someone else, a teammate mentioned in a note, a meeting booked, and an invitee accepting it a minute later), support (a new request, an urgent issue from the sensors and a mention of you arrive unread; a request given to someone else, an issue marked urgent, a teammate mentioned and an article published post read; a scheduled article going live, unread), automations (a workflow made, a retried run, an approved email and approved proposals, read, taken back when the decision is undone), spaces (an office let and every desk of an ask placed, read; a desk asked for from the member portal, unread, withdrawn by its undo), network (a contact added, read).

A real backend posts from the server instead, and `subscribe` becomes its push (a socket or server-sent events).

## Finance's first invoices

On fresh data the Invoices view already holds what Receivables is owed for: each open receivable's invoice as sent, under its number and member, issued 30 days before it fell due, with lines that add up to the amount owed (`features/finance/seed-invoices.ts`). A late or chased one shows as opened. The four numbers the editor counts as issued but nothing owes (MW-2432 to MW-2435) are the invoices behind payments already taken, shown as paid. A January draft (MW-2436) and one scheduled for the next morning (MW-2437) follow on from the editor's run, so a new invoice starts at MW-2438. A seeded invoice keeps the id of its receivable, so a correction, a credit note or an undo changes that row rather than adding one. Members the receivables bill but the editor demo lacks are added to finance's member list, and so is every other company in the member directory, so any member can be invoiced.

## The demo clock

Finance keeps a demo clock (`features/finance/clock.ts`) that starts on the editor demo's day the first time it is used, then runs in real time. Every read sends the scheduled invoices whose time has come and posts it to the inbox at the time it was due; one that can no longer go out returns to a draft and says so there. A scheduled price takes over on its day the same way, its location prices and volume steps moving by the same share.

## Known gaps

- A dispute arrives already open in the payments demo, so opening one is never posted; only accepting it (losing it) is.
- Undoing a product copy in the Price list only hides it on screen: the library's Price List has no callback for that undo, so the stored copy stays until it is archived.
- Revenue's months and the headline trends are demo shapes: the mock keeps no history, so each trend is scaled to end on today's figure.
