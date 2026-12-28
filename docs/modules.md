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
