# Landing page

The public page at `/`, built one section at a time. So far it is the hero: a greyed painted storm behind the headline and the app's Network page, with a wave across its foot. The app itself is unchanged behind sign-in.

Code lives in `features/landing/`; the route is `app/(landing)/`. It is not a module: it is not listed in `features/modules.ts`.

| Piece | File |
| --- | --- |
| The words and links | `copy.ts` |
| Brand faces (Knewave, Fira Code) | `fonts.ts` |
| Layout of the hero | `hero.tsx` |
| Navbar | `nav.tsx` |
| Version pill (reads `package.json`) | `version-pill.tsx` |
| The backdrop and the front wave | `painting.tsx` |
| The app window | `app-window.tsx` |
| Art | `public/landing/still/` |

## The window

The real sidebar and the library's Contact Network on the Network module's demo seed. It keeps nothing. It shows only as many people as fit, and drops columns as it narrows, so it never scrolls on its own. Delete the landing page before you delete that module.

## Rules

- The art stays quiet: grey, close to `--background`, never competing with the words or the app.
- Two layers only: the painting behind, the front wave over the window's foot. The wave's edges stay crisp. Nothing moves.
- The painting's own sea fades out before the wave, so the water never doubles.
- The brand faces are for this page only. The window and the app keep theirs.
- The page scrolls; the app inside it does not.

## The art

`backdrop-*` is a tall painting per theme with its sea faded out; the page greys it in CSS. `wave-*` is the front wave cut out, with its grey and its mix toward the page colour baked in (so re-bake it if `--background` or `--paper` changes). The `-narrow` files have the calm middle cut out, for upright screens.
