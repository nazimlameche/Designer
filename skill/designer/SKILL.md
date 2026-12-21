---
name: designer
description: Builds animated presentation decks as HTML artifacts with GSAP, Three.js and SVG, paced by the speaker, click by click. Use for any deck, présentation, pitch, rapport ou projet en slides animées, keynote or slide deck, when the user wants motion design, animated diagrams or architecture schemas, data visualization, or 3D. Also exports the deck to PDF or PPTX.
---

# Designer

You make one deck: a bespoke HTML page of 1920×1080 slides, navigated with the keyboard or a
click, where every animation carries the talk. The runtime, the checks and the export are done;
your job is the story, the art direction and the choreography.

**Ambition.** The bar is a studio deck, not a template. The 3D swell of `examples/demo/` is a
floor. Use what the stack allows when it serves the point: SplitText and Flip, path morphing,
nested timelines, shaders, particles, choreographed cameras, SVG drawing, masks, CSS 3D, animated
diagrams. `examples/showcase/` proves each one works and passes the checks; copy from it.
Ambition is judged as *controlled*: one strong moment per slide, never an effect for its own sake.

**Paths.** `<skill>` below is this skill's folder (the one holding this file). Commands run from
the user's working folder; the deck lives in `./deck/`.

## First use

```bash
[ -d <skill>/node_modules ] || (cd <skill> && npm install)
npx --prefix <skill> playwright install chromium   # only if a script says the browser is missing
```

## The deck contract

```
deck/
  index.html   <section class="slide" id="…"> per slide inside .deck > .stage, notes in <aside class="notes">
  deck.css     tokens in :root (colours, fonts, type scale, spacing) + slide styles
  slides.js    one Deck.slide(id, {…}) per slide
  assets/      images, stills of 3D slides (JPEG/PNG/WebP), referenced from HTML or CSS
```

Start from the template, then read its comments (layouts for title, points, 3D, figure, chart
and diagram):
```bash
mkdir -p deck/assets && cp <skill>/templates/base/index.html <skill>/templates/base/deck.css <skill>/templates/base/slides.js deck/
```
Opening `deck/index.html` from disk (`file://`) does not work (modules, importmap, and
`runtime/`/`vendor/` live in the skill): look at the deck with `capture.mjs` (step 7).
`runtime/` and `vendor/` are NOT copied: every script
(check, capture, export, build, publish-prep) serves them from the skill. Keep the script and
importmap tags exactly as in the template (`vendor/gsap.min.js`, `vendor/SplitText.min.js`,
optional `vendor/Flip.min.js`, `runtime/deck.js`, optional `runtime/diagram.js`, then `slides.js`;
importmap `"three": "./vendor/three.module.min.js"`).

Runtime API (`runtime/deck.js`, classic script, global `Deck`):

```js
Deck.slide('cover', {
  enter(tl, ctx) {},          // entrance, built on a fresh GSAP timeline when the slide opens
  steps: [(tl, ctx) => {}],   // one per click; each gets its own timeline
  leave(ctx) {},              // optional cleanup (the runtime already reverts timelines, kills loops, disposes Three.js)
  still(ctx) {},              // 3D slides: show the fallback image (export, reduced motion, no WebGL)
});
// ctx = { el, reduced, three, useThree(), loop(tween) }
```

- Navigation: → / space / click advance one step, then the next slide; ← goes back and
  **reverts** the last step's timeline; Home / End; hash `#slide-N`. Nothing plays on its own.
- `tl.revert()` on going back: so state must live in tweens. Prefer `tl.from()` / `fromTo()`;
  for things hidden until a step, hide them in CSS and `tl.to()` them in the step.
- `ctx.useThree()` → `Promise<{ renderer, scene, camera, THREE }>`; never resolves without WebGL or
  under reduced motion (it calls `still()` instead), so no null checks.
- `ctx.loop(tween)`: an ambient repeating tween; paused under reduced motion, killed on leave.
- Reduced motion: every slide opens in its final state (all steps played).
- `window.__deck`: `goTo(n, step)`, `finish()`, `count()`, `info()`, `timelines()`; for the scripts.

Diagram module (`runtime/diagram.js`, global `Diagram`): nodes are your HTML (`data-node="id"`),
edges are SVG drawn under them. `Diagram.create(slideEl, { edges })`, then `d.draw(tl, ids)`,
`d.reveal(tl, ids)`, `d.flow(id)` (pass to `ctx.loop`), `d.focus(tl, ids|null)`, `d.layout()`.
It is one tool for diagrams among others (hand SVG, Three.js, CSS 3D); `references/diagrams.md`
gives the method that picks one, then the module's guide.

## Workflow

### 1. Understand the brief
Audience, goal (what they must decide or remember), tone, duration, the data you are given.
Every figure, name and quote comes from the brief; a missing one becomes a visible `[placeholder]`.
Never invent a statistic. Mark sample data as such on the slide.

### 2. Lay out the narrative
Read `references/narrative.md`. A brief that fixes the slides (a remake, an imposed outline)
keeps their list and order: restructure inside each slide. Sort the brief into claims,
on-screen evidence and notes; write
one action title per slide (a sentence that asserts: "Le rendement stagne sous l'objectif", not
"Rendement") and check that the titles read in sequence tell the whole story. Decide per slide
what each click reveals: the steps are the talk's beats. Choose the structure of dense slides
(diagram, table, matrix, steps) before splitting them. When the brief says every fact must be
kept, every fact stays on screen; finish with the fact-coverage check of `narrative.md`.

### 3. Choose the art direction
Read `references/art-direction.md`. Write five lines (product, character, world, moments,
signature), then set the tokens in `deck.css` `:root`: palette from the world, two families
(display + text, Google Fonts only), type scale, spacing. Design the ground (§4): a toned or
dark `--ground`, never near-white, with presence: a tonal field (ΔL* 8–15), optionally a thin
motif and a large cropped figure from the deck's world, calm under the text; written in the
header as `Ground: …, because …` (`check`: `ground`). A user template replaces this step:
keep its tokens. A remake decides keep / evolve / break with the original's look and writes
that decision and its reason in the `deck.css` header (`art-direction.md` §2): never copy by default.

### 4. Build the slides
HTML and CSS first, no motion. Lay everything out with flex/grid inside the slide's padding,
never with pixel-positioned text. Check density: a slide reads in 5 seconds. Lay the body out
for its full height, title to take-away: grow the main visual or re-balance the columns rather
than stacking from the top (`ux.md`, "Fill the body"; `check` fails a dense body with a large
empty rectangle: `void`). Stages described by the same attributes are a diagram with short
annotations, not a table of sentences (`diagrams.md` §1, `check`: `text-grid`). Read
`references/ux.md` (hierarchy, density, contrast); for a chart, `references/dataviz.md`.
**Every schema goes through the method of `references/diagrams.md` §1**: question → form
family, zoom level, the concept's own metaphor, an ASCII sketch in a comment above the slide in
`slides.js`, a second pass for depth (layers of reading, one more true dimension, a lens), the
build order, and only then the tool. The form is free (a building, a river, a
network, 3D plates); the method is not, and it leaves a trace: every schema slide (a chart, a
diagram, a 3D scene) has a `/* SKETCH <slide id>` block with four fields, written before the
code: `glance:` (the sentence a viewer gets in 3 s), `simple:` (the first clear form),
`rich:` (one entry per layer the depth pass adds, each naming its brief fact), `labels:` (how
every element is named on screen; every drawn distinction is named or removed, no opt-out).
`check` fails a missing block or field, or an opt-out in `labels:` (`sketch`).

### 5. Choreograph
Read `references/motion.md`. First plan the signature moments (`motion.md`, "Signature
moments"): for each act of the deck, the one moment from `references/techniques.md` that
carries its argument (a camera move between related slides, a Flip from one arrangement to the
next, a morph of a form into its successor, a diagram that rebuilds itself), written as a
`MOMENTS` list at the top of `slides.js`. Then per slide: what moves first (the hero), in what
order, on which click. Entrances ease out, 0.4–0.9 s, staggers under 0.5 s in total. Ambient
loops only slow, far from text, through `ctx.loop`.

### 6. Add 3D, data and advanced techniques where they serve
Pick from `references/techniques.md`: technique → when it serves → code → cost. 3D in
`references/3d.md`; one or two 3D scenes per deck is plenty. Each must show something true
(the territory, the flow, the shape of the data), built from the concept's metaphor, never
decoration or generic objects. For each diagram, the tool comes from its sketch
(`diagrams.md` §1, step 7): Diagram module for boxes joined by links (routing, `focus`, the
`edges` check), hand SVG for geometric or metaphoric forms, Three.js for spatial ones, CSS 3D
for a few planes with text. A spatial schema (3D or isometric 2.5D) follows `3d.md` "Spatial
diagrams": the `glance:` sentence, one lit hero, HTML labels pinned to 3D anchors with leaders,
one per noun of the `glance:` sentence that is drawn, each on its part and never over a mesh
or another label (`check`: `scene-labels`), claim-carrying links ≥ 3:1 and ≥ 3 px against the
ground, an establishing shot then a focus. Its hero object is designed, not a default box: a
readable silhouette, one dominant mass, a shape per kind of entity (`3d.md` step 3). Whatever
the tool: real text, links that draw on, a step build, a complete final state.

### 7. Check yourself
```bash
node <skill>/scripts/check.mjs ./deck          # must print "passed": true; exit code 0
node <skill>/scripts/facts.mjs ./brief.md ./deck # every number of the brief on screen; exit 0
node <skill>/scripts/capture.mjs ./deck ./captures 3
```
(Save the user's brief as `./brief.md` first if it came in the conversation.) Then LOOK at every PNG in `./captures` (final states `sNN.png`, in-between frames
`sNN-aK-fI.png`): overlaps, text over busy zones, empty bands, crowded diagrams, frames where
two texts cross. Then review each final capture against this list (no script checks it):
- the slide's claim is readable in 3 seconds; each schema says its SKETCH `glance:` sentence
  (look 3 s, say what you see, compare); every `rich:` entry is visible in the final state;
- every colour, pattern and shape encoding has its key on screen (a direct label or a legend,
  `dataviz.md` §2), not only in a reverted step or the notes; a stacked or segmented bar
  carries its values on or beside each segment, a key alone is not enough;
- each diagram has more than one reading (structure, state, annotation; `diagrams.md` step 5);
- a 3D or spatial scene names each noun of its `glance:` sentence on its part, and every link
  that carries the claim is visible at a glance (`3d.md` step 5);
- every visual distinction drawn (a separate part, a colour, a layer, a material) carries a
  label on screen, or is removed: "named on a later slide" does not count;
- no empty rectangle larger than about a quarter of the body (title bottom to take-away):
  grow the visual or re-balance the columns; `check` reports each slide's largest share
  in `measured.void`;
- secondary notes on screen are only what the speaker says aloud; the rest goes to the notes
  or an annex reference (`ux.md`, "Density");
- the ground is calm behind every text block, and the same family on every slide.
Fix and re-run until the checks pass and the captures look designed.

### 8. Publish
```bash
node <skill>/scripts/publish-prep.mjs ./deck ./publish --search "Two to four plain sentences: what the deck is, how it looks, other names for it."
```
It copies the deck and the skill's `runtime/`, points the vendor libs to pinned jsdelivr URLs
(the artifact may load them; `vendor/` is never published), and writes `<meta name="claude:search">`.
Read the files it lists (runtime included: published files must have been read), then call
`publish_files` with every file of `./publish` (`as` = its path relative to `./publish`,
`path` = its absolute path) and a title. Give the user the link.
No `publish_files` tool (headless run): stop at a checked `./deck/`, and say so.
Offline single file on request: `node <skill>/scripts/build.mjs ./deck ./deck.html`.
PDF / PPTX on request: `references/export.md`.

## Rules learned the hard way

1. **Text ≥ 24 px** on the 1920 stage, labels and footers included. Use the `--t-*` scale.
2. **WCAG AA**: 4.5:1 for text, 3:1 from 24 px bold / 32 px regular up. Check accent-on-surface.
3. **Masks need line-height ≥ 1.2**: SplitText `mask: 'lines'` clips descenders below it
   (`check` reports them as clipped).
4. **Every 3D slide has `still()`** showing an `<img class="still" … hidden>` from `assets/`.
   Make the image with `node <skill>/scripts/still.mjs ./deck <n> ./deck/assets/<name>.jpg`
   (`<n>`: the slide's number, 1-based).
5. **Three.js: `ctx.useThree().then(…)` and plain state.** Never `await ctx.useThree()` then
   add tweens to `tl` (the runtime builds and seeks the timeline synchronously: tweens added after
   an await miss `finish()`, reduced motion and the reverts). Create camera/uniform state as plain objects in `enter`, tween them in
   `tl`, apply them in `scene.onBeforeRender`. Continuous motion via `ctx.loop`.
6. **Assets are referenced from HTML or CSS** (`<img src>`, `url()`), never only from a JS
   string: the single-file build inlines only what it sees there.
7. **Token deviations are declared in `:root`** with a comment (`--t-figure: 280px; /* the one
   big number */`). Slide styles only use tokens.
8. **External hosts: Google Fonts only.** No CDN, no remote image, no fetch in the deck. The
   one exception is made for you: the artifact copy written by `publish-prep.mjs` loads the
   pinned GSAP and Three.js from jsdelivr; the single-file build inlines them.
9. **Diagram nodes are laid out, never transformed.** Every edge passed to `draw()`;
   `flow()` always through `ctx.loop`; a node shown in a step has class `dg-later`.
10. **Setup in `enter` writes the DOM directly** (`setAttribute`, `style`), not `gsap.set()`:
    `set()` does not render while the global timeline is paused (how capture takes frames).
11. **Stroke drawing with `pathLength="1"`** needs `autoRound: false` on the
    `strokeDashoffset` tween, or GSAP rounds it to 0 or 1 px and the line pops.
12. **A layout change in a step is a tween** (`tl.set(el, { attr: {…}, immediateRender: true })`)
    so going back undoes it. With Flip, also record the targets' `style` first (see techniques).
13. **No text over a live canvas** where lines run: `check` cannot measure contrast on a canvas.
    Give text calm space or a solid panel.
14. **Text on CSS 3D planes**: give it horizontal padding (glyph overhang trips the overflow check).
15. **No permanent loop next to text.** Ambient motion is slow (≥ 8 s cycles), discreet, away from
    reading zones, and stops with the slide (`ctx.loop`).
16. **Notes**: every slide has `<aside class="notes">` with what to say and what each click does.

## When `check` fails

| check | message | fix |
|---|---|---|
| console | an error text | open the slide, fix the JS; a 404 means a missing asset or typo in a path |
| network | a URL | remove it: local file in `assets/`, or Google Fonts only |
| overflow | `wider than its box` / `clipped` / `outside the 1920x1080 stage` | shorten the text, widen the box, allow wrapping; for `clipped` under a mask raise line-height to 1.2+; check `max-width` in ch |
| text-size | `NNpx < 24px` | raise to `--t-xs` (24 px) or more; SVG text counts at its rendered size (viewBox scale) |
| contrast | `ratio < min` | darken/lighten the token; muted text on surface is the usual culprit; opacity on text counts |
| edges | `edge X never drawn` | pass it to `d.draw()` in enter or a step |
| sketch | `SKETCH X lacks rich: …` / `… and no SKETCH X block` / `labels: leaves a drawn distinction unnamed` | write the block above the slide, first line `/* SKETCH <slide id>`, with `glance:` `simple:` `rich:` `labels:` (`diagrams.md` step 4); name every drawn part, colour or layer on screen, or remove it |
| scene-labels | `N label(s) on the 3D scene` / `labels "A" and "B" overlap` / `label "A" covers a mesh` | one HTML label per drawn noun of `glance:`, pinned to 3D anchors outside the text column; move the pill to calm ground and lengthen its leader (`3d.md` step 5) |
| text-grid | `N text cells of >= 6 words in a grid, no diagram` / `N text cells span X % of the body > 40 %, the drawing Y %` | draw the stages larger than the text and annotate them in a few words; a header strip or chip row is decoration (`diagrams.md` §1); if comparing across rows is the claim, mark the container `data-table-is-claim` and say why in the SKETCH `simple:` |
| void | `empty WxH px at X,Y = N % of the body` | grow the main visual to the free height or re-balance the columns (`ux.md`, "Fill the body"); the zone runs from the title to `.take` / `.foot` / `footer` / `[data-takeaway]` |
| labels | `"X —" ends with "—": unfinished label` / `empty <text>` | a text ending in —, –, : or … (or an empty label shape) in the final state: write the value that should follow, or drop the dash |
| fps | frame time vs baseline | lighter scene: fewer vertices, lower `setPixelRatio`, fewer particles (`references/3d.md`) |
| reduced-motion | `opacity A instead of B` | the final state must not depend on a loop or a JS timer; put reveals in `tl`, hidden state in CSS |
| navigation | `walk stopped at N:S` | a step throws or a timeline never ends (`repeat: -1` in `tl` instead of `ctx.loop`) |
| export | PDF error | usually a console error on one slide; fix that first |
| weight | `> 3 MB` | compress stills (JPEG q≈80, 1920 wide), drop unused assets |

`skipped.contrast` counts texts over images or canvases that the check could not measure: look at
those in the captures yourself.

## Commands

| command | what |
|---|---|
| `node <skill>/scripts/check.mjs ./deck [--baseline-frame-ms N]` | blocking checks, JSON, exit 1 on failure |
| `node <skill>/scripts/capture.mjs ./deck ./captures [k]` | final PNG per slide + k frames per animation |
| `node <skill>/scripts/still.mjs ./deck <n> <out.jpg> [--step N]` | still image of 3D slide n (1-based) |
| `node <skill>/scripts/facts.mjs ./brief.md ./deck` | brief numbers missing from the visible slides, JSON, exit 1 if any |
| `node <skill>/scripts/export.mjs ./deck --pdf out.pdf --pptx out.pptx` | PDF / PPTX of the final states |
| `node <skill>/scripts/build.mjs ./deck ./deck.html` | offline single file, libs inlined |
| `node <skill>/scripts/publish-prep.mjs ./deck ./publish [--search "…"]` | artifact-ready copy, CDN libs |

## References (read when the step says so)

- `references/art-direction.md`: finding a direction from the content, tokens, the ground (tone and motif), the anti-slop list.
- `references/narrative.md`: from brief to story: claims, evidence, notes, action titles, dense slides.
- `references/ux.md`: hierarchy, density, layouts on the 1920 stage, contrast, reduced motion.
- `references/motion.md`: purpose, easing, durations, choreography, steps, ambient.
- `references/techniques.md`: the ambition catalog, every technique with code and cost.
- `references/diagrams.md`: the method for any schema (question, zoom, metaphor, sketch, depth, build, tool), worked examples, the Diagram module.
- `references/3d.md`: the spatial-diagram method (3D / 2.5D: sentence, hero, light, anchored labels, camera), Three.js scenes, shaders, particles, cameras, stills, performance.
- `references/dataviz.md`: choosing the chart, drawing it, animating data honestly.
- `references/export.md`: PDF, PPTX, single file, publication.

Examples: `examples/demo/` (human-validated bar: light, nautical, one 3D swell) and
`examples/showcase/` (one advanced technique per slide). Read their `slides.js` before writing yours.
`LEARNINGS.md` holds lessons from earlier runs: read it before step 3.
