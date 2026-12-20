# UX of a slide

A slide is read from 5 metres in 5 seconds while someone talks. Everything below serves that.

## Hierarchy

- One idea per slide; the title states it as a sentence ("Le rendement stagne sous
  l'objectif"). Topic titles ("Rendement") are a draft.
- Three levels at most: title, one hero (figure, chart, diagram, scene), supporting text.
- The hero takes the space. Supporting text sits beside or under it, never competes in size.
- Skip a step of the type scale between levels (24 / 32 / 44 / 64 / 96 / 176 px): title 96
  over text 44, figure 176 over caption 44. Adjacent steps (24 → 32) are too close to read as
  two levels; use them for text and its labels.
- Emphasis by one means at a time: the accent colour OR weight OR size, not all three.

## Density

- Aim for ≤ 40 words of running text per slide; notes (`<aside class="notes">`) carry what the
  speaker *says*, never facts the audience must see. When the brief has more facts than that,
  structure them (table, matrix, diagram, step reveal) instead of moving them to notes:
  `narrative.md`.
- ≤ 5 items in a list; a list of 6+ is a table, a grid or two slides.
- One chart per slide; one diagram per slide.
- Empty space is structure: a slide 40 % empty reads faster than one filled edge to edge.
  But it is *distributed* space (margins, gaps between groups), not a hole: content stacked
  from the top that leaves a band empty above the take-away reads as unfinished.
- Secondary notes on screen (the small grey lines under an item) are only what the speaker
  says aloud while pointing at it. Everything else goes to the notes or an annex reference
  ("détail : annexe B"); several 24 px notes packed in narrow blocks is a document, not a slide.

## Layout on the 1920×1080 stage

- Padding 160 px on the sides (`--s-6`); the foot sits 64 px from the bottom.
- Lay out with flex/grid in the slide's padding; never absolute pixel positions for text.
- Text measure: titles `max-width` 12–24 ch, body 30–40 ch; `text-wrap: balance` on titles.
- Proven layouts (see `templates/base/index.html` and the examples):
  - **cover**: display title bottom-left or left, meta line above, scene or image behind;
  - **statement**: one big title, one line under it;
  - **points**: title + 3 items, each a sentence, one lights per step;
  - **figure**: one huge number (`--t-figure`), one line saying what it means;
  - **panel + scene**: text column (≈ 720–880 px) on a solid surface, scene in the rest;
  - **chart**: title-claim top-left, KPI top-right, chart full width, source in the foot;
  - **diagram**: title, then columns by role;
  - **ask**: decisions as a numbered list, an illustration of what they build.
- Align to a few edges: the left text edge is the same on every slide.
- **Fill the body.** The body runs from the title's bottom to the take-away (or foot). Lay it
  out with its height in mind, never only from the top: grow the main visual to the free
  height (`flex: 1` on the chart, diagram or timeline; a taller track, larger nodes), or
  re-balance the columns so they end on the same line, or move the take-away up and let space
  sit in the margins. In the capture, look for any empty rectangle larger than about a quarter
  of the body. `check` fails `void` on a dense body (≥ 60 words) whose largest empty rectangle
  (ground colour, motif ignored) exceeds 20 % of it; sparse slides keep their calm space.
- A foot (context left, page number right) on content slides; none on the cover.

## Contrast and legibility

- WCAG AA: 4.5:1 for text under 32 px regular / 24 px bold, 3:1 above. `check` measures it
  (except over images and canvases: give such text a calm zone or a solid panel, then look at
  the capture).
- Text never below 24 px, labels, axes and footers included (`check` fails it).
- Muted text on surface is the usual failure; compute it when choosing tokens and note the
  ratio in a comment.
- Light text on dark: slightly lighter weight looks heavier; 400 is enough for 44 px+.
- Numbers: `font-variant-numeric: tabular-nums` when they line up or count up.
- French typography: narrow no-break space before `%`, `:`, `?`, `!` (`\u202f`), `’` not `'`,
  decimal comma (`Intl.NumberFormat('fr-FR')`).

## Accessibility of the page

- Every `<img>` has `alt` (empty for decoration); the still of a 3D slide has a real `alt`.
- Slides are `<section>`s with a heading; the deck is navigable by keyboard (runtime).
- Colour never alone: a legend, a label or a shape too.
- Reduced motion: the runtime shows final states; never put information only in motion.
- Speaker notes in every slide (`aside.notes`): what to say, what each click shows. They go to
  PPTX notes.

## Before shipping a slide, ask

1. Can someone who missed the talk get the point from the title alone?
2. Where does the eye land first? Is that the hero?
3. Is anything there "because slides have that"? Remove it.
4. Does every click change exactly one thing the speaker names?
