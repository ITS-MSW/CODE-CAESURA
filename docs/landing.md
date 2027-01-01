# Landing page

The public page at `/`, built one section at a time: the hero (a muted painted storm behind the headline and the app's Network page, with a wave across its foot), then the features, then the closing. The app itself is unchanged behind sign-in.

Code lives in `features/landing/`; the route is `app/(landing)/`. It is not a module: it is not listed in `features/modules.ts`.

| Piece | File |
| --- | --- |
| The words and links | `copy.ts` |
| Tab icon, link preview, head tags | `app/icon.svg`, `app/favicon.ico`, `app/apple-icon.png`, `app/(landing)/` |
| Swiping over the windows on touch | `touch.ts` |
| The shared width (7xl) of the navbar, window, cards and footer | `container.tsx` |
| Its faces (Funnel Display, Fira Code) | `fonts.ts` |
| Layout of the hero | `hero.tsx` |
| Navbar | `nav.tsx` |
| Version pill (reads `package.json`) | `version-pill.tsx` |
| The painting and the front wave | `painting.tsx` |
| The app window | `app-window.tsx` |
| The feature cards | `features.tsx`, `feature-card.tsx` |
| Their windows and screens | `demo-window.tsx`, `windows/` |
| The dithered storm | `dither.tsx` |
| The closing and footer | `closing.tsx` |
| Art | `public/landing/still/` |

## The window

The real sidebar and the library's Contact Network on the Network module's demo seed. It keeps nothing. It shows only as many people as fit, and drops columns as it narrows, so it never scrolls on its own. Delete the landing page before you delete that module.

## Rules

- The art stays quiet: grey, close to `--background`, never competing with the words or the app.
- Two layers only: the painting behind, the front wave over the window's foot. The wave's edges stay crisp. Nothing moves.
- One painting, whole: never crop its sky or clouds, stretch it, copy it or fade it over the headline. It is only muted. The hero stays tall enough to hold it.
- Funnel Display (700, headlines and wordmark) and Fira Code are for this page only. The window and the app keep their own faces.
- The page scrolls; the app inside it does not.

## The art

`backdrop-*` is the tall painting per theme (clouds down both sides, open centre), greyed, its sky matched to the page colour. The rest keeps 0.4 of its contrast in dark and 0.16 in light, so both themes read equally quiet. It is drawn at page width from the top; above 1920px the page is shorter than the painting and the sea's foot is cut off. `wave-*` is the front wave cut out; its `-narrow` files have the calm middle cut out, for upright screens. Both are baked, so re-bake them if `--background` or `--paper` changes.

## The features

One card per screen, changing sides down the page: a title, a line, and a panel with the real screen in a window anchored top left and cut off right and bottom. The screens read their module's service, so they show the demo's data, and what is done in them isn't kept. Each is fetched as its card comes near. The panel shows no scrollbar.

Behind each window the dark painting (`clouds.webp`, in greys) is dithered with the library's Bayer field (`components/charts/bklit/dither`) in `--primary`, drawn on a canvas in the browser. Where a screen pins something to its foot or puts the card's subject below the first part (Approvals, Contracts on phones), its window file sizes it to what the panel shows. To show another screen, add it to `FEATURES` in `copy.ts` and to `SCREENS` in `feature-card.tsx`.

## The closing

"Now it’s quiet." and the way into the demo over the foot of the tall painting (`closing-light.webp`, `closing-dark.webp`: greyed, pulled toward `--background` like the hero, the top eased into the page), then the footer. The painting keeps its own shape and stands on the footer, so on a narrow screen both waves still show. `closing.tsx`.
