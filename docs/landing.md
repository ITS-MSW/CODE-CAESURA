# Landing page

The public page at `/`. It is one shot, driven by scroll: the camera flies into the lit window of the building, the window opens into the app, one client is followed through a booking, a deal and an invoice, and the camera pulls back out. The app itself is unchanged behind sign-in.

Code lives in `features/landing/`; the route is `app/(landing)/`. It is not a module: it is not listed in `features/modules.ts`.

| Piece | File |
| --- | --- |
| When things happen, in screens of scroll | `timeline.ts` |
| Where the building, the lit window and the app sit | `geometry.ts` |
| The shot | `stage.tsx` |
| The window's frame, and moving between screens | `frame.tsx`, `window-screens.tsx` |
| The card carried from screen to screen | `token.tsx` |
| One screen per moment | `screens/` |
| What the visitor did (memory only), demo data | `day.tsx`, `service.ts` |
| Less motion, and the first paint | `static.tsx` |

## Rules

- The window shows real library screens. Never a picture of one.
- On phones a screen shows one focused part built from base components.
- Text stays at a headline, three short lines and one button.
- The landing imports only library code, so removing a module never breaks it. It reads `features/modules.ts` for the rail.

## Keep true

- The lit window's position in `geometry.ts` is measured from the two building pictures. Measure again if the art changes.
- The pictures are 2576 wide. The camera blurs the building as the app opens, so it is never shown enlarged and sharp.
- The travelling card looks for its two ends on the screens (`token.tsx`). If a screen's words change, check it still lands.
