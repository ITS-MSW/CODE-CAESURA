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

`features/modules.ts` lists the modules in navigation order. The shell builds the sidebar, the ⌘K list and the G-then-letter jumps from it, so a module needs nothing else to appear.

## Adding one

1. Pull the library screen it needs: `bun run ui add <name>-screen <name>-demo`.
2. Write the service: an interface first, then the mock with `createMockStore` and `latency()`. Throw `Error` with a plain message for anything a person can get wrong.
3. Write the screen, the route and `module.ts`, then add the module to `features/modules.ts`.

## Removing one

Delete `features/<module>/`, `app/(app)/<module>/` and its line in `features/modules.ts`. Run `bun run typecheck` to catch anything that still imported it.

## Saving

Pass screen callbacks through `useSave` from `lib/use-saver.ts`; see [mocks.md](mocks.md).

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

A document opens in the library's Doc Editor at `/work/docs/<id>` (J and K step through them). N adds a task, note or meeting in the view on screen, and `?new=1` does it once, from ⌘K or another module. A link that names a task or a note but no view opens the view it lives in.

- **Linked records.** Tasks, notes and meetings link to clients, leads (not lost ones), contracts (not ended) and bookings from today on, read live in `records.ts`, the one place work reads other modules' services. A linked record keeps its current name on every read; its chip opens the record's page, a booking its month.
- **Data.** `mock-seed.ts` holds 28 tasks, 16 notes, 18 meetings over three weeks, away days, six written documents and the media library's base files, all on records the other modules really have. On first read the files gain a signed PDF for each contract running now. Everything lives under `caesura:work-*`.
- **Saving.** The Task Board and Notes Hub send every callback through `useSave`, undo included; the board's layout, grouping and scope and the hub's view, tab and filters are kept for the next visit. The documents list changes status (bulk or by board move) and deletes with undo through `changeDocs`, `deleteDocs` and `restoreDocs`, and keeps its view.
- **Meetings.** New meeting (N, or the week's own New) first asks what it's about (a record, or the team only), then opens the Meeting Wizard with the team, that record's contacts and the rooms from bookings, busy with stored meetings, away days and today's room board. The service refuses a room that is taken. The week reads stored meetings from its Monday; [ and ] step, T comes back.
- **Inbox.** A task given to someone else, a teammate mentioned in a note, and a meeting booked post read; an invitee accepts the meeting a minute later, unread. Deleting the task or the note takes its post back.
- **Known gaps.** The Team Week screen reports no changes: moving, resizing, renaming or deleting a meeting, and dragging out a new one on empty space, stay on screen until the week is left. The Doc Editor reports nothing either, so edits, comments, status and versions made in it aren't kept. The Media Library reports nothing and has no open callback: uploads, moves, renames, stars and trash stay on screen, and a file can't open a document.
