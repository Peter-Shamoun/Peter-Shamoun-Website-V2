# LLMemoryLane v3 tools

v3 is the horizontal timeline at `/llmemorylane/v3/` (files in `static/llmemorylane/v3/`).
One big picture at a time slides past while a large year counts up. Scrolling, swiping and
the arrow keys all move along the same track, and the track eases onto the nearest picture
when you stop. Unlisted and `noindex`.

## Run it

```sh
node tools/llmemorylane/v2/serve.mjs 8374
# open http://127.0.0.1:8374/llmemorylane/v3/
```

`serve.mjs` serves `static/` as the site root and gzips text like Vercel does. There's no build step.

## Check it

All of these need Playwright. They use a local install if there is one, else `/opt/node-tools`.

| command | what it checks |
| --- | --- |
| `node tools/llmemorylane/v3/check.mjs` | Every input (wheel, sideways trackpad, keys, mouse drag and flick, phone swipes both ways). Resting on a picture afterwards, at 1440, 1920 and 390. Spacing range. Captions are readable (≥ 4.5:1, ≥ 12 px). Flag labels fit. Keyboard and the hidden screen-reader list. The details sheet. Deep links (`#alexnet`). Reduced motion. No 4xx on load. `noindex`. No `why` text. |
| `node tools/llmemorylane/v3/strip.mjs <outdir> [W H frames]` | Scrolls start to end and saves evenly spaced frames plus `strip.png` (a contact sheet). Also measures fps on a continuous scroll. |
| `node tools/llmemorylane/v3/lighthouse.mjs` | Lighthouse, mobile and desktop, best of two runs. Fails under 95 on performance, accessibility or best practices. SEO is low on purpose (`noindex`). |
| `node tools/llmemorylane/v3/stress.mjs` | Slow 3G with 4× CPU on a phone, and fast 3G with 4× CPU on a laptop. Reports first paint, track ready, first picture loaded, and glide fps. |
| `node tools/llmemorylane/v3/smoke.mjs v1/ v2/ ""` | Each page loads with no script errors and no 4xx, keeps `noindex`, and its pictures arrive. |
| `node tools/llmemorylane/v3/og.mjs [v2]` | Redraws a share image (1200×630, under 100 KB). With no argument it draws `v3/og.png`: the title and five framed pictures with their years. With `v2` it draws `og.png`, the map's overview. |

To test against a copy of `static/` (for example, a fixture with extra data), set `LLML_STATIC=<path to static>`.
`LLML_V3_PATH` tells the v3 tools where the page lives under `/llmemorylane/`: `v3/` by default, and empty after the swap.

## Share images: public-domain and CC0 photos only

A share image travels without its page, so it can't carry photo credits. It may only use photos
whose licence needs no attribution (public domain or CC0) plus our own drawings. `og.mjs` enforces
this with its `ALLOW` list, which matches a `licence` in `photos-*.json` starting with "Public
domain" or "CC0":
- the page sees only allowed photo records, so other stops fall back to their drawings;
- every request to `photos/` is checked, and the run fails if any other photo is requested.

To change which pictures v3's image shows, edit `PICK` in `og.mjs`. Don't widen `ALLOW`.

## Release: make v3 the main page

`bash tools/llmemorylane/v3/release.sh [static/llmemorylane]` moves the current top-level map (v2)
into `/llmemorylane/v2/` and moves v3 up to `/llmemorylane/`. v1 stays at `/llmemorylane/v1/`.
It checks everything first and stops before moving anything if a precondition fails. Then it
rewrites the few paths that change:
- v2's `ROOT` becomes `../` and its v1 redirect becomes `../v1/`;
- v3's `SHARED` becomes `""` and its `OLDER` becomes `"v2/"`;
- og and canonical URLs are updated, and `noindex` is checked on all three pages.

After the swap, deep links still work. `#alexnet` opens v3, a marker id like `#dartmouth` opens
on its flag, an id only v2 has (`#mcculloch-pitts`) goes to `v2/`, and a v1-only id is forwarded
from there to `v1/` through v2's `aliases.json`. Try it on a copy first:

```sh
T=$(mktemp -d)/static && mkdir -p $T && cp -r static/llmemorylane static/assets $T/
bash tools/llmemorylane/v3/release.sh $T/llmemorylane
LLML_STATIC=$T LLML_V3_PATH= node tools/llmemorylane/v3/check.mjs
LLML_STATIC=$T LLML_PATH=v2/ node tools/llmemorylane/v2/check.mjs
LLML_STATIC=$T node tools/llmemorylane/v3/smoke.mjs v1/ v2/ ""
```

It doesn't commit or push.

## Change what's on the track

Everything is data. You don't need to touch the code.

- **Which stops:** `static/llmemorylane/v3/include.json` is a plain array of ids from
  `v3/data/events.json`. The track always sorts them by date, so the order in the list doesn't
  matter. An empty array, or no file, shows every entry in `events.json`.
- **Stop text:** `v3/data/events.json`. The track shows `title` and `line` (90 characters or
  fewer; without a `line` it falls back to the first sentence of `text`). The "more" sheet shows
  the date, `kicker`, `text`, `more`, compute, the full photo caption and credit, and `sources`.
  `why` is never shown.
- **Flags on the ground:** `v3/data/markers.json`, an array of
  `{ "date": "1974", "label": "First AI winter", "label_short": "AI winter" }`. `date` is a
  year or an ISO date. `label_short` is optional: a label too long for its stretch of paper uses
  it, and if that still doesn't fit, words are dropped from the end. Flags before the first
  picture are spread across the lead-in after the title.
- **Photos:** `static/llmemorylane/data/photos-a.json` and `photos-b.json`, shared with v1 and v2,
  keyed by `milestone` or `id`. Under the photo the track shows `caption_short` (or the caption up
  to its first comma or semicolon), then the author and licence. The 640 px file is used up to
  704 device pixels wide, and the 1280 px file above that.
- **Drawings:** a stop with no photo uses `../illus/v3/<id>.svg` if its id is listed in
  `static/llmemorylane/illus/v3/index.json`. List entries are ids, which are taken as 480×360, or
  `{ "id", "w", "h" }` for another shape. These drawings bring their own mat, so they get no frame or tilt.
  Any other stop uses the square `../illus/<id>.svg` and stands bare on the ground line.

Data loads from `v3/data/` first and falls back to `../data/` only when the file is missing.
Photos always come from `../data/`.

## How the track works (for the next engineer)

- `window.scrollY` is the camera position on the track, and the body is made tall to match.
  On desktop, native scroll drives it. Sideways wheel deltas and mouse drags are fed into the
  same scroll. On touch screens (`.stage.touch`, `touch-action: none`), swipes in either
  direction go through one code path: a slow drag scrubs, and a flick moves exactly one picture.
- Each frame writes the track's transform, the year text and the `.on` class of the centred
  stop. Nothing else changes per frame.
- **Spacing:** the gap is `clamp(0.55, √Δyears, 3) × base`. It never lets pictures overlap,
  and on phones it is at least one screen.
- **The year:** it holds at a stop's year while that stop's picture is near the centre, and only
  runs in the paper between pictures.
- **Settling:** about 160 ms after motion stops, the track glides to the nearest picture if it's
  within reach. Reach is 50% of the gap on phones, except in stretches wider than 1.5 screens. On
  desktop it's 50% when the gap is narrower than the screen, and 35% otherwise. With reduced
  motion it jumps instead of gliding.
