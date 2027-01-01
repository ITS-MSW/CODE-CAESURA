# Landing page

The public page at `/`, built one section at a time. So far it is the hero: a painted storm with the running app standing in it. The app itself is unchanged behind sign-in.

Code lives in `features/landing/`; the route is `app/(landing)/`. It is not a module: it is not listed in `features/modules.ts`.

| Piece | File |
| --- | --- |
| The words and links | `copy.ts` |
| Navbar | `nav.tsx` |
| Version pill (reads `package.json`) | `version-pill.tsx` |
| Layout of the hero | `hero.tsx` |
| Sky, the water at the end and spray | `painting.tsx` |
| The app window and its view switch | `app-window.tsx` |
| The screens the window shows | `screens.tsx` |
| Art | `public/landing/still/` |

## Layers, back to front

The painting is used twice. At the top, its sky sits behind the navbar and headline, hung from the app's top edge so both bolts show just above it. At the end, its water is where the app stands: the far sea, the app window fading out, the front wave over the window's foot, then spray. The wave and spray ignore the pointer.

The painting holds still. Only the app moves, plus the night spray, which leans a little toward the mouse (not under reduced motion).

## Rules

- The window shows real library screens on the library's demo data. Never a picture of one.
- The landing imports only library code, so removing a module never breaks it.
- The app stays mostly clear of the art: water covers only the window's last few rem.
- The page scrolls; the hero is taller than one screen.

## The art

Every layer is the same 2520 by 1409 crop of one painting, so they stay registered when drawn in the same box. Light mode has its own sky and wave.

Upright screens use `sky-*-narrow.webp`: the sky with the calm middle cut out, so both bolts and crests fit a narrow screen. Rebuild these when the sky changes: join the left and right 38% with a 4% cross-fade.
