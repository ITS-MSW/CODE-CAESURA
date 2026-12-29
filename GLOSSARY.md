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

**Lead**:
A company or a person interested in space at Meridian Works, from the first enquiry until it is won (and becomes a **Client**) or lost.
_Avoid_: prospect, deal, opportunity

**Stage**:
Where a **Lead** stands: New, Contacted, Tour booked, Proposal, Won or Lost. A lost lead keeps the stage it was lost from, so reopening goes back there.
_Avoid_: status, phase

**Heat**:
How likely a **Lead** is to sign, Hot, Warm or Cold, from the Lead Record's score out of 100 (budget, move-in, recent contact, tour, source, team size).
_Avoid_: rating, priority

**Convert**:
Winning a **Lead**: the client it becomes is made in Clients, and the lead keeps a link to it.
_Avoid_: close, sign

**Tour**:
A visit a **Lead** books at one location, in a slot that steers around the tours already booked there.
_Avoid_: viewing, visit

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

**Quote**:
What a client or a **Lead** is offered before a **Contract**: up to three options of lines from the price list at a monthly price, one recommended, numbered like Q-1042, from draft to sent, viewed, then accepted, declined or expired. Contracts keeps every quote. A new version reopens one that went out (and wasn't accepted) as a draft, with the edits made since.
_Avoid_: proposal, offer, estimate

**Margin floor**:
The lowest margin a **Quote** goes out at without the approver's yes.
_Avoid_: minimum, threshold

**Growth step**:
Seats a **Contract** adds from a month of its term, kept as an **Amendment** from that month.
_Avoid_: ramp, expansion

**Contract**:
The agreement a client works under, numbered like CT-2041: its lines, term, renewal and signers. Draft, awaiting signature, active, expiring (ending, or renewing soon without auto-renew), then ended.
_Avoid_: agreement, membership, deal

**Signer**:
Someone who signs a **Contract**, for the client or for Meridian Works, in signing order.
_Avoid_: signatory

**Amendment**:
A change to a **Contract**'s lines from a later day; it waits until then, or applies at once from today.
_Avoid_: change order, addendum

**Task**:
Something a person on the team has to do, with an owner, a due day, a priority and often a **Linked record**; steps and comments go with it. Late, today, this week, later or done.
_Avoid_: to-do, ticket, action item

**Note**:
What the team wrote down about a client, lead, contract or booking: meeting notes, a call, discovery or internal. Pinned notes stay on top; @Name mentions a teammate.
_Avoid_: memo, comment, log

**Meeting**:
Time booked for staff, and maybe a record's contacts, in a room or on video, about a **Linked record** or the team only. Shown in the team's week.
_Avoid_: event, appointment, call

**Linked record**:
The client, lead, contract or booking a **Task**, **Note** or **Meeting** is about. Its name is always the one its own module has now.
_Avoid_: related item, reference

**Document**:
A page the team writes for a location, like house rules or the onboarding guide: draft, in review, then published. Files (plans, photos, PDFs) live beside documents, not in them; each document also shows among the files, so moving, starring or trashing it there does the same to the document.
_Avoid_: doc page, article, wiki

**Project**:
Building work at a location, or across them, like a fit-out, an opening or the winter upkeep, planned as **Timeline tasks** on one timeline.
_Avoid_: job, programme, initiative

**Timeline task**:
One step of a **Project**, with an owner, a first and last day, a status, progress and the steps it waits on. A **Milestone** is one with a single day. It lives on the timeline, not on the board of **Tasks**.
_Avoid_: work item, phase, gantt bar

**Milestone**:
A **Timeline task** that marks a day, like a handover or doors opening; it has no length and no progress of its own.
_Avoid_: deadline, checkpoint

**Contact**:
Someone outside the team the business knows: a broker, a landlord, a member company's admin or a supplier, with who on the team knows them and every **Touch**.
_Avoid_: lead, person, connection

**Touch**:
A meeting, call, email or note with a **Contact**, logged by whoever on the team was in touch, on its day.
_Avoid_: interaction, activity, log entry

**Strength**:
How warm a relationship with a **Contact** is (strong, warm or cold), read from how recent and how many its **Touches** are; it is never set by hand.
_Avoid_: score, rating, temperature

**Version**:
What a **Document** said at one point, newest first. One person's edits within half an hour are one version; restoring an older one starts a version of its own.
_Avoid_: revision, snapshot, history entry

**Request**:
Something a member company's contact asked the front desk for (access, billing, space or guests), kept in Open, Snoozed or Done. A reply closes it; a snooze brings it back on its own at its time.
_Avoid_: ticket, case, message

**Issue**:
A problem in a building (a door reader, the heating, a broken chair) that operations fixes, numbered OPS-n, with a status from Backlog to Done and a priority from Urgent to Low.
_Avoid_: ticket, bug, incident

**Channel**:
A conversation in the team's chat: a channel for a location or a topic, or a direct message with one teammate. @Name mentions a teammate.
_Avoid_: room, thread (a thread is the replies under one message)

**Article**:
A help page members read, in one collection, as a draft, scheduled for a day or live. Edits to a live article wait until they are published.
_Avoid_: doc, FAQ, page

**Gap**:
A search members made in the help center that found nothing; it can become a draft **Article** in one click.
_Avoid_: missing article, failed query

**Workflow**:
Steps that run on their own when something happens (a badge refused, an invoice a week late), on or off, with every **Run** kept for replay.
_Avoid_: automation, rule, zap

**Run**:
One time a **Workflow** or an **Agent** went through its steps, done, failed or waiting. A failed workflow run can be retried from where it broke.
_Avoid_: execution, job, instance

**Agent**:
An AI helper that works beside the team (Ledger chases invoices, Concierge books rooms, Keeper triages the buildings, Quill writes to members) and waits on a person before anything that reaches a member or costs money.
_Avoid_: bot, assistant

**Proposal**:
Something an **Agent** wants to do and waits on a person for: approve (maybe with an edit), reject with a reason, or snooze.
_Avoid_: request, suggestion, task

**Agent rule**:
Permission for one **Agent** to do one kind of thing without asking; proposals that fit it are approved as they arrive.
_Avoid_: policy, auto-approve

**Desk ask**:
Desks a member company is waiting for at a location. Placing desks for it, or letting it an office, counts them off; a desk added from the **Member portal** adds to it.
_Avoid_: request, booking, waitlist

**Member portal**:
What a member company's people use: bookings, guests, their team and desks, invoices. Spaces shows it as one **Client**'s main contact sees it.
_Avoid_: member app, customer portal

## Relationships

- A **Module** owns one **Service** and renders **Pulled files** fed by it.
- A real backend replaces a **Service**'s **Mock**, never the screens that call it.
- A **Module**'s **Service** sends **Posts** to the **Inbox**; screens never post.
- A **Lead** that is converted becomes one **Client**; a lost lead can be reopened, a converted one can't move again.
- A sent **Invoice** opens one **Receivable**; paying it in full shows the invoice as paid, writing it off or voiding the invoice closes it.
- An accepted **Quote** becomes one **Contract**; a **Contract** is active once every **Signer** has signed.
- A **Task**, **Note** or **Meeting** has at most one **Linked record**; removing the record leaves it linked under its last name.
- A **Request** comes from a **Client**'s contact; its company opens that client, or the member or **Lead** it is when it isn't a client.
- A room booked in the **Member portal** is a booking in Bookings, under the client's name; a booking made in Bookings for the client shows in its portal.
- A **Desk ask** is for one **Client** at one location; every desk on the floor plan belongs to a client or to nobody.
- A **Proposal** is decided once, by a person or an **Agent rule**; undo takes the decision back.
- A **Timeline task** belongs to one **Project**; one that waits on another moves later with it, and deleting a task frees what waited on it.
- A **Contact** who is a member company's admin links to that **Client**, under the client's current name.
- A **Conversation** in **Mail** may belong to one **Client**, **Lead** or **Contract**; its chip opens that record.
- An **Integration** is a made-up outside app; connecting it keeps only a masked hint of its key.
