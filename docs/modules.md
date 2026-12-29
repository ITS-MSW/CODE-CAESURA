# Modules

A module is one area of the app. Dashboard is the smallest one to copy.

## Shape

```
features/<module>/
  service.ts        interface <X>Service + the mock implementation
  types.ts          only when the module adds types beyond the screen's props
  <x>-screen.tsx    client component: useResource + ScreenState + library screen
  module.ts         AppModule: id, label, href, icon, G key, keywords
app/(app)/<module>/page.tsx     metadata + the screen (sub-routes as needed)
```

`features/modules.ts` lists the modules in navigation order. The shell builds the sidebar, the ⌘K list and the G-then-letter jumps from it, so a module needs nothing else to appear. Its `group` is its default heading; each workspace can reorder, hide and rename headings under Settings, Sidebar (see below).

## Adding one

1. Pull the library screen it needs: `bun run ui add <name>-screen <name>-demo`.
2. Write the service: an interface first, then the mock with `createMockStore` and `latency()`. Throw `Error` with a plain message for anything a person can get wrong.
3. Write the screen, the route and `module.ts`, then add the module to `features/modules.ts`.

## Removing one

Delete `features/<module>/`, `app/(app)/<module>/` and its line in `features/modules.ts`. Run `bun run typecheck` to catch anything that still imported it.

## Saving

Pass screen callbacks through `useSave` from `lib/use-saver.ts`; see [mocks.md](mocks.md).

A list with a peek (Data View, Member Directory, Contact Network) takes `{...usePeekSize("<area>")}` from `features/shell/peek-size.ts`, so its sheet opens at the size it was left (side, half or full).

## Keys

`lib/use-keys.ts` gives a module single-letter shortcuts that skip while typing and right after G, so they never fight the shell's jumps. Letters in use by the shell: G, D (theme), ?, ⌘K, ⌘B. List a module's own keys in `shortcuts` on its `AppModule`, and the ? sheet shows them.

## Clients

`features/clients/` lists the member companies as clients: the same names as Members, with health, MRR, what they owe, renewal, people, notes and history. The list is the library's Data View (table, list, board) and the record is the library's Client Record; new clients come from the Client Wizard.

- **Data.** `mock-seed.ts` joins the Data View, Client Record and Client Wizard demos to the members directory by name, takes each company's open invoices from the receivables demo under the ids billing seeds them with (so they open in finance), and generates the rest: details in each location's country, contacts, paid months, bookings, emails and notes. Everything lives in `caesura:clients`; saved views in `caesura:client-views` (three to start), where the list was left in `caesura:client-view`, the record's panel in `caesura:client-prefs`.
- **Address.** The list keeps `?view=` and `?layout=`, `?archived=1` shows archived clients and `?new=1` opens the wizard once. A record keeps `?tab=`.
- **Saving.** The list sends bulk actions and board moves through `change`, all or none; undo sends the old values the same way. Filters, sort, columns and layout are remembered 600 ms after they settle. The record sends every callback through `useSave`, undo included.
- **Inbox.** A new client, a reminder for a late invoice and a card request post read; an invited contact accepts 90 seconds later, unread, and removing them before then withdraws it.
- **Other modules.** Only addresses cross over (`links.ts`): a new invoice opens `/finance/invoices/new?member=<name>`, an invoice billing keeps opens `/finance/invoices/<id>` and any other one the invoice list, a booking opens `/bookings?new=1&member=<name>`, and the bar links the member profile.

## Finance

`features/finance/` holds money in, behind one service (`financeService`) and six views of `/finance`, switched with 1 to 6 and kept in `?view=`.

| View | `?view=` | Library piece | In the address |
| --- | --- | --- | --- |
| Overview | (none) | Kpi Strip block, composed | |
| Invoices | `invoices` | Invoice List block | `show=drafts,sent` (tabs) |
| Payments | `payments` | Payments screen | `payment=<id>` |
| Receivables | `receivables` | Receivables screen | `invoice=<id>` |
| Revenue | `revenue` | Finance Dashboard screen | |
| Price list | `prices` | Price List screen | `product=<id>` or `new` |

A link that names a record but no view opens the view it lives in. The editor lives at `/finance/invoices/new` (`?member=<name>` starts it for that member, with no lines) and `/finance/invoices/<id>`. The old `/billing` addresses redirect there, query and all (`app/(app)/billing/`, through `features/finance/billing-redirect.ts`); removing Finance removes that folder too.

- `service.ts` is the interface and the mock for payments, receivables, revenue and invoices; `products.ts` holds the price list's mock, `clock.ts` the demo clock, `seed-invoices.ts` the first invoices.
- Invoices and receivables are one story: sending an invoice opens its receivable, paying or writing it off closes it, and the Invoices view shows that as Paid or Void. A void invoice is owed nothing and takes no more changes.
- The Invoice List and the Price List keep their filters, sort, columns and saved views on the device through the service; open records and tabs stay in the address.
- The editor's catalog is the price list's products on sale, at list price.

## Leads

`features/leads/` holds everyone interested in space (companies and people after desks, offices, meeting rooms or an event), from the first enquiry to won or lost. The list is the library's Data View, the second view is the library's Sales Pipeline fed from the same leads, the record is the library's Lead Record and new leads come from the Lead Wizard.

| View | `?view=` | Library piece | In the address |
| --- | --- | --- | --- |
| Leads | (none) or a saved view's id | Data View block | `show=won` or `lost`, `layout=` |
| Pipeline | `pipeline` | Sales Pipeline screen | |

1 and 2 switch views, N opens the wizard anywhere on `/leads` (`?new=1` opens it once). A record lives at `/leads/<id>` and keeps `?tab=`.

- **Data.** `mock-seed.ts` tells Halcyon Bio as the lead record demo has it, turns the pipeline demo's deals into leads with their own history, and adds a few of its own (people after a desk, an event, a broker's large office); contacts and tasks are generated from each, and the quotes they were sent are seeded by contracts (`features/contracts/lead-quote-seed.ts`), which the timelines name. Everything lives in `caesura:leads`; saved views in `caesura:lead-views` (three to start), where the list was left in `caesura:lead-view`, the record's panel in `caesura:lead-prefs`.
- **Heat.** The list shows the record's own score (`leadScore` from the Lead Record) as Hot, Warm or Cold, so both always agree.
- **Saving.** Bulk owner, stage and lost, and board moves, go through `change`, all or none; a stage move is logged on the lead's timeline under a batch id, and its undo takes that entry back. Dropping a card on Lost asks why first. Won is never a move: it goes through Convert in the record. The record sends every callback through one queue, Convert included.
- **Convert.** Makes the client through `clientsService.create` (the lead's name, site, first location, team as seats, the plan its space asks for, the accepted quote's price or the lead's value, a 12-month term from the agreed move-in) and keeps its id on the lead, so the record and the bar open `/clients/<id>`. Leads calls two other modules' services: clients here (removing Clients means removing Convert with it) and contracts for quotes.
- **Quotes.** Contracts owns every quote, a lead's included: the record reads a lead's through `contractsService.quotesForLead`, the list and the pipeline all of them through `quotesByLead`, and sending, taking back or answering one from the record goes through `sendQuotes`, `unsendQuote` and `decideQuotes`. Leads imports contracts, never the other way. New quote opens `/contracts/quotes/new?lead=<id>`, a quote `/contracts/quotes/<id>`.
- **Inbox.** A new lead (a quick add too, taken back with its undo), a tour booked or moved (taken back when it is cancelled) and a quote sent post read; the contact opening a quote arrives unread from Contracts. A converted lead is told by Clients, which posts the new client.
- **Pipeline.** Read fresh from the leads on every visit: New and Contacted are its New lead column, a proposal with a second quote or an accepted one is Negotiating until a card is moved between the two (the column picked is kept on the lead). Every change on the board lands on its lead in order through `updateDeal`: stage, value, seats, move-in, first location, owner, next step, timeline entries and a lost reason, undo included. A quick add becomes a lead (source Phone) and its undo takes it out again. Won waits out the move's undo (6.5 seconds) or the move-in answer, then makes the client the way Convert does; won from Lost reopens it first. A proposed tour books through `bookTour`, O opens the record, and board or table with its filters stays in `caesura:lead-pipeline`.

## Contracts

`features/contracts/` holds quotes and the contracts they become, behind one service (`contractsService`). `/contracts` shows one list at a time, switched with 1 and 2 and kept in `?view=`: Quotes (none) and Contracts (`contracts`). Both are the library's Data View under its Kpi Strip, with status chips, saved views, bulk actions with undo, a peek, CSV export and the month's total under the rows; their views and where each list was left stay on the device through the service.

| Page | Library piece | In the address |
| --- | --- | --- |
| `/contracts/quotes/new` | Quote Composer screen | `?client=<id>` or `?lead=<id>` starts it for them |
| `/contracts/quotes/<id>` | Quote Composer screen | |
| `/contracts/new` | Contract Builder screen | `?quote=<id>` (accepted) or `?client=<id>` |
| `/contracts/<id>` | Contract Record screen | `?tab=` |

- **Data.** On first read the mock joins the clients list (names, plans, seats, MRR, renewals, people) with finance's price list: one contract each client works under now, the term before it for some, and 24 quotes over the last weeks (`mock-seed.ts`). Quotes are numbered from Q-1018, so a new one is Q-1042; the first leads' quotes (`lead-quote-seed.ts`) keep their own numbers. Contracts from CT-2018. Everything lives under `caesura:contracts*` and `caesura:quotes*`.
- **Quotes.** A new quote is kept the first time it's saved, sent or sent for approval. Its catalog is the price list's monthly plans and add-ons at the client's location. The composer's whole draft (options, prices, discount, billing, validity, note) is kept on the quote as it settles, with its status and version, and it opens that way again; the lists, the lead's record and a contract read the recommended option. Edits made after a quote went out wait for its next version. Under the margin floor a draft can't be sent until the approver's yes, which posts read. Sending, an answer (accepted or declined) and a new version from the bar each undo once; the composer's own Undo takes a send back. Expired is worked out: sent and past its last day. An accepted quote offers Make contract, which opens `/contracts/new?quote=<id>`.
- **Contracts.** The builder opens on the quote's plan (at its quoted seat price), seats and extras, or the client's plan, and keeps every choice in `caesura:contract-draft:quote-<id>` (or `client-<id>`) as it settles, so a reload opens it again. Create makes the contract from that draft (the plan at the term's discount, seats, extras, notice, the free month, rise and break clauses, each growth step and yearly rise as an amendment from its month), clears the draft and opens its Signers tab. Sending from the builder makes the contract and sends it for signature at once; its undo throws that contract away. The record sends every callback through `useSave`: fields, seats, amendments, renewal, the end, signers and reminders. Expiring and ended follow from the dates; due amendments apply and auto-renewals roll forward when read. The mock's signers open and sign in order, 30 seconds apart.
- **Money.** The contract a client works under now shows that client's invoices since it started (from the client's account and finance) and its payments by month. An invoice finance keeps opens `/finance/invoices/<id>`, any other the invoice list.
- **Inbox.** A sent quote is opened by its contact 75 seconds later (unread; taken back with the send, an answer or a new version before then), an accepted quote and the approver's yes post read, the last signature posts unread when it lands, ending a contract posts read, and a contract that ends within 14 days is told once, unread.
- **Other modules.** Clients and finance are read through their services. Leads is read only through `lead-seam.ts`, which names leads through the leads directory (`features/leads/directory.ts`, which imports nothing back): `?lead=` starts the quote for the lead's company (a lead Leads doesn't know starts it with no client), and the first leads' quotes are seeded for the leads it knows. Leads reads its quotes with `quotesForLead` and `quotesByLead` and changes them through this service, so contracts never imports the leads service. Addresses into other modules are in `links.ts`.

## Work

`features/work/` holds the team's own work, behind one service (`workService`) and four views of `/work`, switched with 1 to 4 and kept in `?view=`.

| View | `?view=` | Library piece | In the address |
| --- | --- | --- | --- |
| Tasks | (none) | Task Board screen | `task=<id>` |
| Notes | `notes` | Notes Hub screen | `note=<id>` |
| Meetings | `meetings` | Team Week screen, Meeting Wizard block | `week=<Monday>`, `about=<kind>:<id>` |
| Documents | `docs` | Data View block; Media Library screen with `show=files` | `show=files` |

A document opens in the library's Doc Editor at `/work/docs/<id>` (J and K step through them, N starts another). N adds a task, note, meeting or document in the view on screen (a new document opens in the editor), and `?new=1` does it once, from ⌘K or another module. A link that names a task or a note but no view opens the view it lives in. The board's and the hub's own New goes through their `ref` handles (`newTask()`, `newNote()`).

- **Linked records.** Tasks, notes and meetings link to clients, leads (not lost ones), contracts (not ended) and bookings from today on, read live in `records.ts`, the one place work reads other modules' services. A linked record keeps its current name on every read; its chip opens the record's page, a booking its month.
- **Data.** `mock-seed.ts` holds 28 tasks, 16 notes, 18 meetings over three weeks, away days, six written documents and the media library's base files, all on records the other modules really have. On first read the files gain a signed PDF for each contract running now. Everything lives under `caesura:work-*`.
- **Saving.** Every library screen here sends its callbacks through `useSave` or `useSaver`, undo included, so a refused change shows why and the stored state comes back. The board's layout, grouping and scope, the hub's view, tab and filters, the documents list's view and the media library's folder, sort and layout are kept for the next visit.
- **Kept ids.** Screens name what they add from counters that start over on every mount (`new-0`, `up-1-0`). `kept-ids.ts` keeps each under an id of its own (`mt-…`, `cm-…`, `file-…`) and maps the screen's name to it while mounted, so a stored item never meets a fresh one. Comment anchors in a document's body are rewritten the same way before saving.
- **Meetings.** Everything done on the Team Week is stored: drawing out, copying or booking a free time (`addMeeting`, no room or guests yet), moving and resizing (`changeMeeting`, which refuses a room taken at the new time), title, kind and people, deleting and the undo of each (`deleteMeeting`, `restoreMeeting`; a deleted meeting is kept so undo can bring it back). New and N open the Meeting Wizard instead (`onNew`); its first step picks what the meeting is about from the records, and each pick reads that record's contacts in (`onRecordChange`), with the team and the rooms from bookings, busy with stored meetings, away days and today's room board. A form closed without booking stays for the next time. [ and ] step weeks, T comes back.
- **Documents.** The editor saves the body and title once typing settles, the status, comments, replies, resolves, sharing and restored versions. One person's edits within half an hour are one version; a restore starts its own, and undoing it drops that again. New document (N, the button, or ⌘K's `/work?view=docs&new=1`) makes a blank draft of yours at your workspace's location and opens it. The list publishes, moves and deletes in bulk with undo.
- **Files.** The Media Library shows the stored files and every written document as a `doc:<id>` file: moving, renaming, starring, tagging or trashing one does the same to the document, and opening it (Enter, double-click) opens the editor. Uploads keep their details; what was dropped can be opened in a new tab until the page closes.
- **Inbox.** A task given to someone else, a teammate mentioned in a note or a document's comment, and a meeting anyone else is in (with its current title and time) post read; an invitee accepts a wizard meeting a minute later, unread. Deleting the task, the note or the meeting takes its posts back.
- **Known gaps.** Opening a file that is neither a document nor uploaded this visit only points to Space, since the Media Library's `onOpen` can't fall back to its preview; files uploaded on an earlier visit keep their details but not their contents. Trash in the Media Library comes back on the next visit through a `trashed` flag on each file, which the library reads but doesn't declare on `MediaFile`.

## Support

`features/support/` holds what members ask for and what breaks, behind one service (`supportService`) and four views of `/support`, switched with 1 to 4 and kept in `?view=`.

| View | `?view=` | Library piece | In the address |
| --- | --- | --- | --- |
| Requests | (none) | Member Inbox screen | `request=<id>` |
| Issues | `issues` | Issue Tracker screen | `issue=<id>` |
| Chat | `chat` | Team Chat screen | `channel=<id>`, `thread=<id>` |
| Help center | `help` | Help Center screen | `article=<id>`, `mode=edit` or `insights` |

N adds an issue or an article in those views, and `?new=1` does it once. A link that names a record but no view opens the view it lives in; one the screen didn't open itself (⌘K, the inbox) opens it fresh. Inside the tracker 1 to 4 set priority, so the view keys work from outside it.

- **Data.** `mock-seed.ts` writes every request as one of the client's own contacts would (the names Clients has), the building issues behind them (OPS-n), the team's chat about both and the help articles; times are minutes before the first read, kept as stamps, so waits, ages and "Yesterday" stay true. Each request's company panel (plan, seats, what it owes, member since) is read from Clients and Members on every read. Everything lives under `caesura:support-*`.
- **Saving.** Every callback goes through `useSave`, undo included. A snooze ends on its own (in 3 hours, tomorrow at 8 or next Monday at 8). Scheduled articles go live on their day. The folder, the tracker's grouping and filters and the help center's collection and filter are kept for the next visit.
- **Late arrivals.** A first visit holds three things back a few minutes: a request from Bosphorus Systems (2 min), an urgent leak issue from the sensors (4 min, renumbered if its key was taken meanwhile) and a mention of you in #building-ops (3 min). Each arrives in the inbox at its time and in its view on the next read.
- **Inbox.** A new request, an urgent issue and a mention arrive unread; giving a request to someone else, marking an issue urgent (taken back when it no longer is), mentioning a teammate and publishing an article post read; a scheduled article going live posts unread.
- **Other modules.** Clients, Members and Leads are read through their services: a request's company opens its client, else its member, else its lead. Addresses are in `links.ts`.
- **Known gaps.** The Member Inbox and Issue Tracker take no new items while open, so late arrivals show after a reload or a view switch. Team Chat stamps a message it shows live with a demo clock; the stored message has the real time. Team Chat answers ⌘K itself (its channel switcher) while focus is inside it.

## Automations

`features/automations/` holds the workflows and the AI agents, behind one service (`automationsService`) and three views of `/automations`, switched with 1 to 3 and kept in `?view=`.

| View | `?view=` | Library piece | In the address |
| --- | --- | --- | --- |
| Workflows | (none) | Data View block | `new=1` opens New workflow once |
| Agent runs | `runs` | Agent Runs screen | `agent=<id>`, `run=<id>` |
| Approvals | `approvals` | Agent Approvals screen | `tab=snoozed` or `decided` |

A workflow opens in the library's Workflow Replay at `/automations/<id>` (`?run=<id>` replays that run); [ and ] step through workflows, Esc goes back. N opens the library's Workflow Wizard from the list or a workflow (⌘K has New workflow too); the workflow made, or a duplicate, opens on its own page.

- **Data.** `mock-seed.ts` holds six workflows (the badge one from the replay demo, and five of its own: late invoices, room no-shows, guests, cold offices, signed contracts) whose runs name the invoices Finance has open, the clients' contacts and the issues Support has. The agents are Ledger, Concierge, Keeper and Quill in both runs and approvals; Ledger's runs and reminders are built from the open receivables. Everything lives under `caesura:automations-*`.
- **Saving.** The list switches workflows on or off in bulk or by board move, deletes them in bulk (Delete too), undo included, and keeps its view. A new workflow is stored first in the list, under the dialog's id when it's free. The replay stores the switch, renamed, moved, added and removed steps, retries, test runs and the run filter; its Delete goes back to the list with an undo that puts the workflow back where it stood and opens it. Agent runs store each run started and moved on, paused agents and the email approved. Approvals store every decision (a rule's too), snooze, rule and undo. Live runs and the arriving proposal come once, then stay.
- **Count.** The Approvals tab and the sidebar badge show how many proposals wait (`automationsService.waiting()`), the tab read every few seconds.
- **Inbox.** A new workflow, a retried run, an approved email and approved proposals post read; undoing a decision takes its post back.
- **Known gaps.** Approving a proposal or an email changes nothing in another module: a reminder isn't logged on the client, a credit isn't applied in Finance.

## Spaces

`features/spaces/` holds the buildings, behind one service (`spacesService`) and two views of `/spaces`, switched with 1 and 2 and kept in `?view=`.

| View | `?view=` | Library piece | In the address |
| --- | --- | --- | --- |
| Floor plan | (none) | Space Planner screen | |
| Member portal | `portal` | Member Portal screen | `company=<client id>`, `section=` |

Inside the plan 1 to 3 colour it, and inside the portal 1 to 5 pick a section, so the view keys work from outside them.

- **Data.** The planner demo's floors, with every desk, office and ask moved onto the member companies Clients has (its two companies that aren't clients are freed or sat by Riviera Labs). The plan keeps companies by name and hands the screen each client's id. Everything lives under `caesura:spaces-*`.
- **Saving.** Desk changes, asks counted off and offices let or freed are stored as the planner reports them, undo included. The building, each building's floor and the colouring are kept.
- **Portal.** Shows one client as its main contact sees it, picked in the bar (kept for the next visit). Desks are the ones the plan gives the company; rooms are today's room board's; invoices and the card come from the client's record; events are Meridian's own events in Bookings. A room booked here is made through `bookingsService.create` under the client's name, so it shows in Bookings; the client's room bookings made in Bookings show here, a series as one booking a week (cancelling one skips that week). Busy times are everyone else's bookings, events and works, and today's room board. Guests, team changes, notices, going and the card are kept per company in the portal's own store.
- **Desks.** A desk added from the portal waits on the plan as a **Desk ask** for that client (one per company, counted up and down), and posts unread.
- **Inbox.** Letting an office and placing every desk of an ask post read; a desk asked for from the portal posts unread, and its undo takes it back. Bookings made in the portal are posted by Bookings.
- **Known gaps.** A portal booking keeps its room only here: Bookings has no rooms on its calendar, so a booking made there gets a room picked for it. The planner reports no "open member", so a desk's company can't open its client.


## Work: timeline

`?view=timeline` (key 5) shows the building work on the library's Project Timeline: fit-outs, openings and upkeep at the three locations, each **Project** a group of **Timeline tasks** owned by the team. Inside it 1 to 3 zoom, so the view keys work from outside it. The header shows no New button there: the timeline's own New task is the view's one primary action, and N or `?new=1` (⌘K's New timeline task) opens it from anywhere on `/work`. The selected task is kept in `?task=<id>`, so ⌘K, the inbox and a reload land on it (its project unfolds); a `tl-` id alone (`/work?task=tl-r4`) opens the timeline view too.

- **Data.** `timeline-seed.ts` plans five projects on the demo day: the Riverside 3rd floor the Vistula renewal needs, the Atlas House 5th floor Westbrook's broker asked for by April, the Canal Studio badge readers, Bosphorus Systems' move-out and the winter upkeep. `timeline.ts` holds the mock (`caesura:work-timeline`, `caesura:work-timeline-prefs`); `workService` spreads it in, so the timeline is part of the work service.
- **Saving.** Every move, resize, edit, new task, delete and undo goes through `useSaver`, one task at a time as the screen reports them (a move that pushes later tasks reports each). The screen is handed `createId`, so new tasks are made with a `tl-…` id. A deleted task keeps its place, so undo brings it back where it was; a dependency on a deleted task stops counting. The zoom and the folded projects are kept for the next visit (Winter upkeep starts folded).
- **Inbox.** A task given to someone else posts read, like the board's; deleting it, or giving it back to you, takes the post back. Milestones post nothing.
- **Search.** Timeline tasks are tasks in ⌘K, with their days, owner and project; they open the timeline on them.

## Work: boards

`?view=boards` (key 6) shows the team's boards on the library's Whiteboard: notes, shapes and arrows for layouts, openings and events. The screen's own New board is the view's one primary action, so the header shows no New there.

- **Data.** `boards-seed.ts` holds three boards (Canal Studio's 3rd floor, the Riverside opening, Q1 member events). `boards.ts` holds the mock (`caesura:work-boards`, and the board left open in `caesura:work-boards-open`); `workService` spreads it in.
- **Saving.** Edits are stored once they settle; new, renamed and deleted boards as they happen, through `useSaver`. A deleted board's undo puts it back in its place. The last board can't be deleted.
- **Address and search.** The open board is kept in `?board=<id>`. Boards are documents in ⌘K and go to Recent and Pinned.
- **New board.** `?new=1` (⌘K's New board) starts one through the Whiteboard's `newBoardRequest`; on the board itself N is the note tool.

## Network

`features/network/` holds everyone the business knows outside the team, behind one service (`networkService`) and the library's Contact Network at `/network` (G then N, in Sales after Leads): brokers, landlords, member companies' admins and suppliers, with a strength read from their touches.

- **Data.** `mock-seed.ts` holds 25 contacts on the demo day: four brokers (one brought Westbrook), the three landlords, eleven admins under the contact names Clients has, each linked to that client, and the suppliers on the timeline's fit-outs and the upkeep. Touches count back from today, so strength reads the same on every first visit. Everything lives in `caesura:network-contacts`; the list's filters, sort, columns and layout in `caesura:network-view`, 600 ms after they settle.
- **Saving.** New contacts, logged touches, deletes and every change and undo go through `useSaver`. The screen is handed `createId`, so what it adds is made with an `nw-…` or `tch-…` id. A delete keeps the contact aside while the app is open, so its undo brings back its client link too; others who knew them keep the link, hidden while they're gone.
- **Clients.** An admin's company is the client's current name. A contact added at a company that is a client is linked to it by name. The peek of a linked contact ends with the client (the screen's `contactAction`): the button, or O, opens `/clients/<id>`.
- **Address.** The open peek is the screen's `openId`, kept in `?contact=<id>`; a contact named from outside (⌘K, the inbox, a pinned place) opens even when the filters hide its row. `?new=1` (⌘K's New contact) opens the new contact form once; N does from anywhere on the page.
- **Inbox.** A new contact posts read.
- **Search.** Contacts are their own kind in ⌘K, with company, type and location, and they go to Recent and Pinned like other records.
- **Known gaps.** The Contact Network keeps its new contact form to itself, so N from outside it and `?new=1` press its N key.

## Mail

`features/mail/` is the team's shared mailbox (hello@meridian.works) behind `mailService`, on the library's Mail Client at `/mail` (G then E, in Work after Work). The sidebar badge counts unread conversations in the inbox.

- **Data.** `mock-seed.ts` holds thirteen conversations with clients, leads and contracts the other modules know, by their ids (`ml-…`), timed back from the first visit; everything lives in `caesura:mail-threads`. A contract conversation names its client in the seed; the service points it at that client's live contract (or the client when there is none).
- **Saving.** Sends, drafts, schedules, archive, delete and moves (undo included), stars, labels, owners and read state go through `useSaver`. Attachments keep their name and size, never the file.
- **Scheduled mail.** Goes out when its time passes: on the next read, or while the mailbox is open (it reads again and remounts on the same folder and conversation). Scheduling posts an inbox item that arrives at that time; unscheduling withdraws it. A send posts read.
- **Address.** `?folder=` (inbox left out) and `?thread=`. `?compose=1` (⌘K, Compose) opens a new message once.
- **Search.** Conversations are kind `mail` in ⌘K and go to Recent and Pinned.
- **Known gaps.** The Mail Client has no prop to open the composer, so `?compose=1` presses its own C; an `initialCompose` prop belongs in CODE-STILL.

## Integrations

`features/integrations/` holds the made-up apps a workspace operator plugs in (door access, accounting, calendar, payments, chat, Wi-Fi, CRM, sensors) behind `integrationsService`, on the library's Integrations screen at `/settings/integrations`. The library Settings screen has fixed sections, so a row over both settings pages (`features/settings/settings-bar.tsx`) switches between Account, Integrations and Sidebar; ⌘K has Integrations and each app.

- **Data.** `caesura:integrations-apps`; view and category in `caesura:integrations-view`. Connecting keeps a masked hint of a secret (`••••1a2b`), never the secret.
- **Sync.** Sync now waits like a real call. Daybook starts in error: its first sync fails, the retry clears it.
- **Address.** `?app=<id>` opens that app's sheet (⌘K), on arrival or while the list is open; the sheet itself isn't kept in the address.

## Settings: sidebar

`/settings/sidebar` arranges the sidebar per workspace on the library's Sidebar Editor: order, hidden areas and renamed headings. Its items come from `features/modules.ts` (`sidebarGroups`, `sidebarItems` in `features/shell/sidebar-service.ts`); Settings can't be hidden. ⌘K has Customise sidebar.

- **Data.** `caesura:sidebar-layout`, one layout per workspace id. Save keeps it and the shell's sidebar follows at once (`useSidebarLayout`, `arrange`).
- **New modules.** A module added after a save joins its default heading at the end; ids that are gone are skipped.
- **Hidden.** A hidden area still opens by address, ⌘K and its G key. The top group (Dashboard) shows a heading only once renamed.
