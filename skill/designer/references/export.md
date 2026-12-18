# Export and publication

All commands run from the user's folder; `<skill>` is the skill folder. The deck folder holds
only its own files: `runtime/` and `vendor/` come from the skill.

## Artifact (default)

```bash
node <skill>/scripts/publish-prep.mjs ./deck ./publish --search "A deck for the …: what it covers, how it looks, other names for it."
```
- Copies `index.html`, `slides.js`, `deck.css`, `assets/` and the skill's `runtime/` into
  `./publish` (must be outside `./deck`).
- Rewrites `vendor/…` references to pinned jsdelivr URLs (versions from `vendor/VERSIONS.json`:
  gsap 3.15.1 `dist/` files, three 0.187.0 `build/three.module.js`). Fails on a vendor file it
  does not know.
- Writes `<meta name="claude:search" content="…">` right after `<title>`: two to four plain
  sentences, under 600 characters, saying what the deck is and what it looks like. Without
  `--search` it writes a placeholder and warns: fill it before publishing.
- Prints the files to publish. Read each one (runtime included), then call `publish_files`
  with `{ as: <path relative to ./publish>, path: <absolute path> }` for every file and a title
  (the deck's title). Republishing: pass `slug` and `base_version` from the first publish.
- Google Fonts links stay as they are (allowed host).
- No `publish_files` tool (headless): stop at a checked `./deck/` and say so.

## Single HTML file (offline, email)

```bash
node <skill>/scripts/build.mjs ./deck ./deck.html
```
Inlines CSS, JS, the importmap targets and every asset referenced from HTML attributes or CSS
`url()` as data URIs. Assets referenced only from a JS string are NOT inlined: reference them
from the HTML (`<img class="still" src="assets/…">`). Google Fonts stay remote (offline, the
fallback fonts in the stack are used).

## PDF and PPTX

```bash
node <skill>/scripts/export.mjs ./deck --pdf ./deck.pdf --pptx ./deck.pptx
```
- One page per slide, the **final state** of each slide (all steps), captured under reduced
  motion: 3D slides show their `still()` image. A missing or outdated still = a wrong page.
- PPTX: each slide is a full-bleed image (not editable text) with the slide's
  `<aside class="notes">` as speaker notes and an alt text.
- PDF pages are 1920×1080 pt images.
- `check` runs an export test: a slide that throws breaks the export.

## Captures (for you)

```bash
node <skill>/scripts/capture.mjs ./deck ./captures 3
```
`sNN.png` = final state of slide NN; `sNN-aK-fI.png` = frame I of animation K (enter = a0,
step k = ak) at evenly spaced times. Frames are taken by seeking paused timelines, so anything
driven outside the timeline (a `requestAnimationFrame` loop, `gsap.set` during a pause) shows
its state at the moment of capture, not the seeked one.

## Stills of 3D slides

```bash
node <skill>/scripts/still.mjs ./deck 2 ./deck/assets/bassin.jpg [--step N]
```
See `3d.md`.
