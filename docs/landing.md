# Landing page

The public page at `/`: one working day at Meridian Works, from 07:00 to 21:00, then what is in the template. The app itself is unchanged behind sign-in.

Code lives in `features/landing/`; the route is `app/(landing)/`. It is not a module: it is not listed in `features/modules.ts`.

| Piece | File |
| --- | --- |
| The hours, their headlines and art | `hours.ts` |
| What the visitor did (memory only) | `day.tsx` |
| Each window's data | `service.ts` |
| The frame around a live screen | `window.tsx` |
| One window per hour | `windows/` |
| The clock in the Notch, the light | `clock.tsx`, `daylight.tsx` |
| Art | `public/landing/` |

## Rules

- A window shows a real library screen. Never a picture of one.
- On phones a window shows one focused part (the `focus` prop) built from base components.
- A headline and one short line at most per section.
- What one hour does is read by the next through `useDay()`. A reload starts the day again.
- The landing imports only library code, so removing a module never breaks it. It reads `features/modules.ts` for the list.

## Keep true

- The price card shows no figure until `PRICE` in `price.tsx` is set.
- The counts and file lists in `under-hood.tsx` are copied from the repository; update them when they change.
- `USED_BY` in `switchboard.tsx` follows the imports between `features/` folders.

The clay art is 1152 by 864 for the rooms and up to 2576 wide for the building. Don't show a room wider than about 36rem.
