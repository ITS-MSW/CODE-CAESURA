# Landing page

The public page at `/`. It is one continuous shot, driven by scroll: the camera dives into a lit window of the building, the window opens into the app, the camera pulls out, climbs a floor and dives again. Three moments: a booking, a deal, an invoice. A violet light starts at the booking and travels on; at the end the three rooms are lit. The app itself is unchanged behind sign-in.

Code lives in `features/landing/`; the route is `app/(landing)/`. It is not a module: it is not listed in `features/modules.ts`.

| Piece | File |
| --- | --- |
| When things happen, in screens of scroll | `timeline.ts` |
| The camera, the rooms, where the app rests | `geometry.ts` |
| The shot | `stage.tsx` |
| The window's frame and its screens | `frame.tsx`, `window-screens.tsx`, `screens/` |
| The violet light: lit rooms and its journey | `light.tsx` |
| Fly-through clips | `clips.ts`, `scrub.tsx` |
| What the visitor did (memory only), demo data | `day.tsx`, `service.ts` |
| Less motion, and the first paint | `static.tsx` |

## Fly-through clips

Until they exist, the camera moves over the still picture. There are four per theme, one per move in `timeline.ts`: building to reception, to the meeting room, to the back office, and back out. Each starts on the frame the one before it ended on, and clips 1 to 3 end on the lit room, centred.

1. Encode each clip so every frame can be sought: `ffmpeg -i in.mp4 -an -vf scale=1920:-2 -c:v libx264 -g 1 -crf 24 -pix_fmt yuv420p -movflags +faststart out.mp4`
2. Put the eight files in `public/landing/video/`.
3. Fill `CLIPS` in `clips.ts` with the file names and where the rooms sit in the last frames, as fractions of the frame.

## Rules

- The window shows real library screens. Never a picture of one.
- On phones a screen shows one focused part built from base components.
- Text stays at a headline, three short lines and one button.
- The landing imports only library code, so removing a module never breaks it. It reads `features/modules.ts` for the rail.

## Keep true

- The rooms' positions in `geometry.ts` are measured from the two building pictures. Measure again if the art changes.
- The pictures are 2576 wide. The camera stops at 2.8 times and blurs the building as the app opens, so it is never shown large and sharp.
