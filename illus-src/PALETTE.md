# LLMemoryLane illustration pen and palette

Every illustration is drawn as if by one person with one marker set on a whiteboard.
Sources here are clean SVG. `node tools/llmemorylane/roughen.mjs` redraws them with the
site's own rough.js (`static/assets/rough.js`) into `static/llmemorylane/illus/<id>.svg`.
Commit both the source and the output.

## Palette

Ink does the drawing. Colour is a highlighter: it says "look here", it does not decorate.
One or two fills per drawing is the norm, three is the ceiling.

| name | hex | use |
|---|---|---|
| ink | `#1e1e1e` | every outline, all text, default stroke |
| pencil | `#868e96` | secondary strokes: guides, grid lines, ghosted "before" states, shadows |
| blue | `#a5d8ff` | the default highlight; screens, signals, data, cold things |
| red | `#ffc9c9` | error, loss, "wrong", the thing that fails |
| green | `#b2f2bb` | correct, "learned", the thing that works |
| yellow | `#ffec99` | paper, notes, light, the key idea (same yellow as the site's highlighter) |
| orange | `#ffd8a8` | warmth, wood, hardware, brass and copper |
| violet | `#d0bfff` | rare; at most one small area per drawing |
| frost | `#e9ecef` | winter grey; metal, cabinets, the two AI winters |

Chalk: `#ffffff` is allowed as stroke or text colour on an ink (blackboard) fill, and as a
solid fill for things that are white (paper, unlit glass) where the canvas would show through.

Accent strokes (lines only, never fills, use sparingly):
`#1971c2` (blue pen, same as the site's link colour) for signal and data flow arrows,
`#e03131` (red pen) for error, correction and "X".

No other colours. No gradients, no opacity tricks for shading (use hachure density instead),
no drop shadows, no glow.

## Pen

| what | value |
|---|---|
| outline stroke | `stroke-width` 2.2 (default) |
| detail stroke | 1.4 (small parts, inner lines, labels' underlines) |
| heavy stroke | 3 (one thing per drawing at most, e.g. the decision line) |
| roughness | 1.2 default; `data-rough="0.6"` for tiny parts so they stay legible; up to 2 for scribbles |
| bowing | 1.1 |
| hachure | angle -41, gap 6, weight 1.8 (the site's highlighter angle) |

Drawings are shown at anything from ~220 px to ~560 px wide, so do not go below 1.2 stroke
width and keep any detail you need to read at least ~8 px in the 400 box.

## Fills

Set `fill="#hex"` and choose a style with `data-fill`:

- `hachure` (default when a fill is set): mid-to-large areas, 40 px across or more.
  This is the house look.
- `solid`: small areas (under ~30 px: dots, LEDs, tubes, cells, keys) where hachure
  turns to noise, and big background masses that must read as one flat colour (paper, a screen).
- `cross-hatch`: dark or emphasised areas (shadow, a filled square on a board, ink blots).
- `dots`, `zigzag`, `dashed`: rarely; texture only.

`fill="none"` (or no fill) leaves a shape hollow. `stroke="none"` gives a fill with no outline.

## Text

- Virgil only, which the tool converts to outlines, so the output is self-contained and renders
  identically in `<img>` and inline. (An SVG in `<img>` cannot load web fonts, and embedding the
  61 KB font in every file would blow the size budget.) The page needs to provide nothing.
- Short labels only: a word, a number, a year, a 2–4 word phrase. Never a sentence. The blurb
  does the explaining; the drawing shows it.
- Size 14–28 in the 400 box. Below 14 it will be unreadable at small display sizes.
- `text-anchor` start/middle/end, `font-size`, `fill`, `letter-spacing`, `transform` work.
  `<tspan>` does not: use one `<text>` per line.

## Composition

- `viewBox="0 0 400 400"`, always.
- Subject centred, ~10% margin: keep ink inside 40..360 on both axes, apart from a ground
  line or a stray scribble.
- One subject, read in one second. Then one or two supporting details that reward a second look.
- Draw the idea, not the logo. Explain like a teacher at a whiteboard: arrows, labels, before/after.
- Most drawings sit on nothing. If they need ground, a single short pencil line is enough.
- No logos, no faces of real people (silhouettes and generic stick figures are fine), no emoji,
  no brains, no robots, no sparkles.

## House conventions (art direction)

- **People:** solid-ink head-and-shoulders silhouettes, seen from behind or the side. No faces, no clothes or hats.
  Plain stick figures (circle head, no face) only as a scale marker next to something big.
- **Robots and machines** are drawn as the real hardware (cameras, boxes, wheels). Never two eyes and a mouth.
- **Grey text** (`#868e96`) only for secondary or "old" values. A label that carries the idea is ink.
  Grey at 18 px is about 10 px on screen at a 220 px display, which is faint.
- **Claims** (`status: "claimed"` in the data): keep the top-right corner (x > 290, y < 110) empty. The engine
  stamps "claimed" there.
- **Fullness:** the subject group spans roughly 260–320 of the 400 box. Scale a group up if it sits small in
  the middle. Check every drawing on a 220 px contact sheet next to its neighbours in date order.
- **Labels:** at most about 25 characters per drawing (each character costs ~0.5 KB). Prefer one strong word.

## Animation (data-anim)

Only a handful of stops move (the lead capped it at 16). Stillness is the default, and it is what makes the few that move land.

Put `data-anim` on a `<g>`. The build then writes `illus/<id>.anim.svg` next to the normal `illus/<id>.svg`, and the normal file
comes out exactly as if the attribute weren't there. `illus/anim.json` lists every id that has an `.anim.svg`. The engine uses
the animated file only when the reader hasn't asked for reduced motion, and swaps it in when the stop becomes current (a
new src restarts it). Each `.anim.svg` also carries its own `prefers-reduced-motion` off-switch.

The vocabulary. Each motion ends on the still drawing:

| data-anim | what it does | default | use for |
|---|---|---|---|
| `light` | flickers on, once | 1.8s after 0.8s | a lamp or screen coming on |
| `pop` | scales up from nothing with a small overshoot, once | 0.5s after 0.6s | an answer, a ring, a badge |
| `drop` | falls in from 150 px above with a small bounce, once | 0.9s after 0.6s | a stone, a coin, a stamp |
| `grow` | rises from its bottom edge, once | 3s after 0.4s | something assembling (a fold, a stack) |
| `pulse` | slow opacity breathing, loops | 2.4s | lines of attention, a signal |
| `boil` | 2–3 hand-drawn takes shown in turn, loops | 0.6s per cycle | small sparks, rays, drips. It costs N× the group, so keep the group small |
| `move` | follows `data-anim-path="x,y x,y … 0,0"` offsets, loops (`data-anim-once="1"` plays once) | 3s | a ball, a marble, a dot on a route |

Modifiers: `data-anim-delay` (e.g. `1.2s`, to stagger several groups), `data-anim-dur`, and `data-anim-frames` (boil only, 2 or 3).
Groups can nest (e.g. `boil` rays inside a `light` lamp). Keep the `.anim.svg` under 25 KB as well. The build prints both sizes.
For play-once motions, put the "before" state outside the group, e.g. an unlit white bulb under the lit one (see perceptron).

## Subfolders and the thin pen

- One level of subfolders works: `illus-src/props/road.svg` → `static/llmemorylane/illus/props/road.svg`, id `props/road`.
  The no-argument build includes them.
- `<svg data-pen-width="1.5">` sets the default stroke width for the whole drawing (outline strokes without their own
  `stroke-width`). Use it for quiet background art such as roadside props, together with `<g opacity="0.7">`. Stops keep 2.2.

## Allowed SVG elements

`svg` (root), `title`, `desc`, `g` (with optional `transform`, `opacity`),
`path`, `line`, `polyline`, `polygon`, `rect` (with optional `rx`), `circle`, `ellipse`, `text`.
Anything else (gradients, filters, `use`, `image`, `clipPath`, `tspan`, `style`) fails the build.

## Per-shape attributes the tool reads

| attribute | effect |
|---|---|
| `stroke`, `stroke-width`, `fill` | as usual; `stroke` defaults to ink |
| `data-fill` | `hachure` (default), `solid`, `cross-hatch`, `zigzag`, `dots`, `dashed`, `zigzag-line` |
| `data-rough` | roughness for this shape |
| `data-bowing` | bowing for this shape |
| `data-gap`, `data-angle`, `data-weight` | hachure gap, angle, line weight |
| `data-strokes="1"` | draw the outline once instead of twice (cleaner, smaller; good for dense grids) |
| `stroke-dasharray` | dashed line; pair it with `data-strokes="1"` or the two passes blur the dashes |
| `transform`, `opacity` | kept as a wrapping `<g>` |
| `data-anim` (on `<g>`) and friends | see Animation above |

The `<title>` in the source becomes the output's `<title>` and `aria-label`.

## Budget

Each output under 25 KB. The expensive parts are text and hachure. Outlined Virgil costs
roughly 0.5 KB per character (a 7-letter word is ~4 KB), so a drawing gets ~25 characters of
label in total. A big hachured area costs 1–3 KB. If a file goes over, raise `data-gap`, use `data-strokes="1"` on dense repeats, or
switch the biggest fill to `solid`.
