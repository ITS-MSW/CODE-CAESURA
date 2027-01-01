# Landing page

The public page at `/`, built one section at a time. So far it is the hero: one painted storm behind the headline and the app's Network page. The app itself is unchanged behind sign-in.

Code lives in `features/landing/`; the route is `app/(landing)/`. It is not a module: it is not listed in `features/modules.ts`.

| Piece | File |
| --- | --- |
| The words and links | `copy.ts` |
| Brand faces (Knewave, Fira Code) | `fonts.ts` |
| Layout of the hero | `hero.tsx` |
| Navbar | `nav.tsx` |
| Version pill (reads `package.json`) | `version-pill.tsx` |
| The backdrop and the waves at the foot | `painting.tsx` |
| The app window | `app-window.tsx` |
| Art | `public/landing/still/` |

## The window

The real sidebar and the library's Contact Network on the Network module's demo seed. It keeps nothing. It shows only as many people as fit, so it never scrolls on its own. Delete the landing page before you delete that module.

## Rules

- One painting fills the whole hero. Nothing cuts it where the app starts.
- The waves over the window stay quiet and touch only its foot. Nothing moves.
- The brand faces are for this page only. The window and the app keep theirs.
- The page scrolls; the app inside it does not.

## The art

Built from two tall paintings, one per theme. `backdrop-*` is the painting with its sea carried on downward. `backdrop-*-narrow` is the same with the calm middle cut out, for upright screens. `foot-*` is the painting's bottom waves, fading in from above.
