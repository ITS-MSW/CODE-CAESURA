# Glossary

## Language

**Module**:
One area of the app (Dashboard, Clients, Members, Bookings, Finance, Settings): a folder under `features/`, its routes under `app/(app)/`, and an entry in `features/modules.ts`.
_Avoid_: page, section, plugin

**Service**:
The typed interface a module's screens call for data and changes, with one implementation today: the mock.
_Avoid_: API, client, repository

**Mock**:
A service implementation that keeps its data in the browser (`lib/mock/store.ts`), with network-like delays.
_Avoid_: fake, stub

**Library**:
CODE-STILL, the design system and component repo this template pulls from.
_Avoid_: UI kit, package

**Pulled file**:
A file copied from the library by `bun run ui`, tracked in `ui.json`, never edited here.
_Avoid_: vendored, generated

**Client**:
A member company seen from the account side: health, MRR, what it owes, renewal, its people and notes. Same company and name as in Members, kept by the clients module.
_Avoid_: customer, account

**Health**:
How a **Client** is doing, one of Healthy, Watch or At risk, set by the team.
_Avoid_: score, status

**View**:
Filters, sort, columns, grouping and layout of a list kept under a name, like the clients' Needs attention.
_Avoid_: filter, preset

**Session**:
Who is signed in and to which workspace, held by the mock auth service.

**Meridian Works**:
The fictional flexible workspace company the demo data describes.

**Inbox**:
The top bar's list of things that happened in the workspace, each linking to a record, shown with the library's Notification Center (titled Notifications on screen).
_Avoid_: notifications, alerts

**Post**:
One item a module sends to the **Inbox** from its service, named by a key so undo can withdraw it.
_Avoid_: notify, push, emit

**Pinned**, **Recent**:
Sidebar lists kept on the device: pages the person pinned, and records they opened lately.

**Lock**:
The idle screen that keeps the page and asks for the password again.
_Avoid_: timeout, logout

**Invoice**:
A document Finance keeps from its first draft on: draft, scheduled, sent, then paid or void. A credit note is an invoice that takes money off another.
_Avoid_: bill

**Receivable**:
What a sent **Invoice** leaves owed, tracked in Receivables until it is paid in full or written off.
_Avoid_: debt, open item

**Void**:
An **Invoice** cancelled after it went out: owed nothing, kept under its number, never changed again.
_Avoid_: delete, cancel

**Product**:
One line of the price list (a plan, an add-on, a room or a one-off charge) with its price, VAT and where it is sold. The invoice editor's catalog offers the ones on sale.
_Avoid_: item, SKU, catalog entry

**Demo clock**:
Finance's clock, moved so a fresh demo starts on the demo data's day and then runs in real time; scheduled invoices and prices go out by it.

## Relationships

- A **Module** owns one **Service** and renders **Pulled files** fed by it.
- A real backend replaces a **Service**'s **Mock**, never the screens that call it.
- A **Module**'s **Service** sends **Posts** to the **Inbox**; screens never post.
- A sent **Invoice** opens one **Receivable**; paying it in full shows the invoice as paid, writing it off or voiding the invoice closes it.
