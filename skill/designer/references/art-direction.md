# Art direction

The deck must look made for this subject by someone who cared, not generated. Direction comes
from the content, not from a style menu. Method and slop list adapted from *unslop* by Damir
Sokolovsky (@heydamir), CC-BY 4.0, plus baseline-ui rules.

## 1. Find the direction (five lines, written before any token)

1. **Product**: what is presented, to whom, to decide what. ("Shared data platform for four
   water utilities; elected officials; vote the first phase.")
2. **Character**: three adjectives a member of the audience would use afterwards. ("Precise,
   public-service, calm.")
3. **World**: where the subject lives physically, its materials, its documents. ("Hydrology,
   survey maps at night, contour lines, a river.")
4. **Moments**: the 2–3 slides that must hit hardest, and how (the terrain revealing; the
   clusters becoming one grid; the stack lifting on the ask).
5. **Signature**: one recurring device that belongs to this deck only (the coral survey mark
   for "the one thing to look at"; contour lines; a hatch).

Then derive the tokens from the world: the palette from its materials and documents, type from
its printed matter (map place names → a display serif; public signage → a grotesque sans).
Write the five lines as the top comment of `deck.css`, then design the ground (§4).
Excerpt, `examples/showcase/deck.css` (top of `:root`):
```css
  --bg: #0b2730;        /* deep basin water */
  --accent: #ff8466;    /* survey coral: the river, the key figure, the current step */
  --accent-2: #7cc6c9;  /* water: data and context */
```
The demo (`examples/demo/deck.css`, a tidal-energy brief) went the other way: marine charts,
chart paper, navigation ink, one buoy orange, one swell. That is close to the "cream + serif +
rust" template look below; it holds because every choice names something in the chart world
and the swell signs it. Two subjects, two worlds.

## 2. Remakes: decide the relationship to the original

A remake (an existing deck to redo) starts with a decision, not with the old file's look:
- **keep**: the brief imposes the brand or the audience expects it; keep its tokens and fonts,
  change structure and motion only;
- **evolve**: keep one or two traits that name something real (the brand colour, a motif the
  audience knows) and rebuild the rest from the five lines;
- **break**: the brief frees the direction, or the old look is on the slop list; nothing of it
  stays.
The old look is one option weighed against the five lines, not the starting point: an
original's motif (its 3D objects, its icons) stays only if it names something in the world.
Write the decision and its reason as the first line under the five lines in `deck.css`:
`/* Original: evolve. Keep the brand teal the audience knows; its stock photos named nothing. */`
(Seen in run novatech-v0: a remake reused the original's 3D motif by default.)

## 3. Tokens

- **Palette**: background, surface, ink, muted, one accent, at most one secondary data colour.
  The accent is rare: the key figure, the current step, the claim. Check every text pair for
  AA and note the ratio in a comment.
- **Type**: two families from Google Fonts (display + text), or one family in two weights.
  Display at 400–500 with slight negative tracking at large sizes; text at 400/500.
  Line-height 1.2 for titles (masks need it), 1.3–1.4 for text.
- **Scale**: the template's 24 / 32 / 44 / 64 / 96–104 / 168–176 px; spacing on an 8 px grid.
- **Deliberate exceptions** (a 280 px figure, a panel width) are tokens too, declared in
  `:root` with a comment. Slide styles use only tokens.
- A user template or brand guide replaces your choices: keep its tokens and fonts.

## 4. Design the ground

The ground is what the audience stares at for twenty minutes: design it like a token, from the
world, before the slides.
- **Luminance.** A near-white ground (L* above ~95, `#f4f3ef`, `#edf0f2`) glares on a projector
  and a screen over a long talk. Choose a toned light ground (L* ≈ 88–93: paper, stone, chart
  stock), a dark one (L* ≈ 10–25: night map, slate, blueprint), or, rarely, a mid-tone (L* ≈
  55–75, harder: check both ink directions). Then recompute every text pair for AA: `--surface`
  and `--muted` move with the ground.
- **Motif from the deck's world**, or none. Ask what surface the subject is drawn on: an
  engineer's plan (blueprint grid, isometric grid), a notebook or a survey (grid paper with
  major and minor lines), a map (faint contour lines), print and archives (paper grain), a lab
  or a measuring instrument (dot grid), a calm institution (a tonal vignette only). These are
  prompts, not a menu: the motif names something real, like the signature.
- **Presence: three layers.** A flat colour with a thin grid reads as no ground at all: the
  audience calls it bland. Build the ground in up to three static layers, CSS only:
  1. *Tonal field* (required): the light of the world, a large gradient across the stage with
     ΔL* ≈ 8–15 between its lightest and darkest zones (radial light falling from where the
     text sits towards the edges, a horizon band, a lit desk). Carry the palette's hue in it,
     not grey: a slate that goes towards the accent, a paper that warms at one edge.
  2. *Motif* (optional): the surface the subject is drawn on, thin, ΔL* ≈ 3–6 (ink at 4–8 %
     alpha), cells on the 8 px grid (48–64 px), aligned with the slide padding.
  3. *Figure* (optional, the strongest): one large drawing from the subject, cropped by the
     stage edge, at 2–5× the scale of anything on the slides, ΔL* ≈ 4–8: the contour of a
     plan, a giant chain link, an oversized axis, the deck's signature form in outline. It
     lives in the margins and corners, never behind a paragraph.
  `check` measures the bare ground of a deck that declares one: L* spread p95−p5 ≥ 8
  (`ground`).
- **Calm where text sits.** The field is lightest (or darkest, on a dark ground) under the text
  column; motif and figure fade there with a `mask-image` gradient, or text panels of
  `--ground`/`--surface` sit over them. Recompute AA for `--muted` against the darkest point of
  the field that text crosses, not only against `--ground`. Static: no motion in the ground.
  A 3D slide clears transparent over it; its fog is the field's colour at the horizon.
- **Where it lives.** `--ground` is a colour on `.stage`; field, motif and figure go on
  `.stage::before` / `.stage::after`
  (template `deck.css`). A `background-image` on `.stage` or `.slide` makes `check` skip the
  contrast of every text above it; on the pseudo-element, text is still measured against
  `--ground`.
- **One family per deck, varied by act.** One ground everywhere, and a declared variation that
  marks the structure: the cover and act breaks take the dark (or inverted) tone, the figure at
  its largest; content slides keep the field. Switch with a class or `data-ground` on `.stage`
  set from `enter()`, not with a `background-image` on `.slide`.
- **A template's ground.** When the user's template has illustrated backgrounds (cover,
  content, closing), keep their family (palette, where the light falls, what they depict) and
  redraw them in CSS at the same three layers; their image files are not available to you.
- **Record it** in the `deck.css` header, under the five lines:
  `/* Ground: chart stock L*91 falling to L*80 at the corners, 64 px survey grid at 5 % ink,
  the survey's contour lines cropped bottom right, because the subject is a survey. */`

## 5. The slop list (remove on sight)

Visual:
- purple / blue / pink gradients, gradient text, glows, neon on black, glassmorphism;
- glossy blobs, abstract 3D shapes, particles for decoration, a rotating globe "for tech";
- drop shadows on everything, cards inside cards, rounded-everything at 24 px+;
- emoji as icons or bullets, icon grids where each item gets a generic icon;
- uppercase tracked labels above every title ("OUR VISION"), "New" badges, pulsing dots;
- centred everything; equal three-column feature grids by default;
- stock photo of handshakes / people pointing at screens;
- a different entrance animation per element "for variety".
Copy:
- topic titles ("Introduction", "Our solution"); hype words (revolutionary, seamless,
  cutting-edge, unlock, empower); a tagline on every slide; invented numbers.
Template looks to avoid (they read as "AI deck" in 2026):
- cream background + serif + rust/terracotta accent;
- navy or black + amber/gold, or + neon green/cyan;
- purple-to-blue gradient hero; white + one saturated blue "SaaS" look.
If your direction lands on one of these, it must come from the subject (a navy for a naval
subject is fine when the rest is specific), and the signature must make it unmistakable.

## 6. What makes it look designed

- A grid: the same left edge, the same top for titles, the foot at the same place.
- Real content from the brief, set like a publication: precise numbers, units, sources.
- Few elements, each placed on purpose; generous space; strong size contrast. Generous space
  is distributed by the layout (margins, gaps, the visual grown to the body's height), never a
  leftover band where the content stopped (`ux.md`, "Fill the body").
- One signature device used consistently (a colour role, a line style, a texture).
- Images that are the subject (territory, product, people of the brief), generated stills of
  your own 3D scene, or none. No placeholder stock.
- Charts and diagrams in the deck's tokens, not library defaults.

## 7. Check

Squint at the capture grid (`capture.mjs`): do all slides look like one deck? Is there one
place per slide where the eye lands? Would the audience guess the subject with the text blurred?
