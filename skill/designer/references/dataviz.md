# Data on slides

Condensed from the dataviz method (form first, colour last, check everything) for a projected,
animated deck. A chart slide makes one claim; the chart proves it in under 10 seconds.

## 1. Form before colour

| the data's job | form |
|---|---|
| one number that matters | **figure**: the number huge, one line of meaning (no chart) |
| change over time | line (≥ 5 points) or bars (few periods) |
| compare categories | horizontal bars, sorted, labelled at the end |
| part of a whole | one stacked bar or a 100 % bar; a pie only for 2–3 parts |
| two measures | two charts, or index both to 100; **never a dual axis** |
| distribution | dot strip, histogram |
| ranking change | slope chart, or Flip from one order to another (`techniques.md` §3) |
| target / threshold | a reference line, labelled, in a secondary colour |
| forecast | the actual solid, the projection dashed, revealed after (§9 of techniques) |

If it is two or three numbers, it is not a chart: use figures side by side.
If it is stages × attributes in sentences, it is not a table either: draw the stages and
annotate them (`diagrams.md` §1, "Stages × attributes"). A table stays only when comparing
across its rows is the claim; the SKETCH `simple:` line says so (`check`: `text-grid`).

## 2. Anatomy

- Title = the claim ("Le rendement stagne sous l'objectif"); the KPI top right; the source and
  "données d'exemple" when relevant in the foot.
- One axis. Line charts don't need zero; bars always start at zero.
- Grid: hairlines in `--hair`, 4–5 lines, labels at the left in `--muted`, ≥ 24 px.
- Marks thin and clean: lines 3–4 px, round joins; dots ≥ 8 px radius on a projected deck;
  bars with ≥ 25 % gaps, square or 4 px radius ends.
- Direct labels on what matters (the last value, the target, the projection's end), never a
  number on every point. No legend for one series; for 2–4, label series at their end.
- **Every encoding has a key in the final state.** Each colour, pattern (hatch, dash, outline)
  and shape that means something is named on screen: a direct label on or beside the mark
  (preferred: "estimate" written on the hatched bar), or a legend set next to
  the marks with swatches drawn exactly like them, ≥ 24 px. The accent on one bar is keyed too,
  by the title or a label. A key lives in the final state: a step that introduces an encoding
  shows its key in the same step and it stays; never only in the notes or a reverted step.
  Two encodings of one bar chart on different slides keep the same key.
- **Composed marks carry their values.** A stacked or segmented bar (a cost split, a share of a
  whole) writes each segment's value and name on the segment, or beside it with a short leader
  when the segment is too thin; a key alone (coloured borders, swatches) makes the eye shuttle
  and cannot be read from the back of the room. The total sits at the end of the bar.
- Text in text colours (ink / muted), not in the series colour; the mark beside it carries
  identity. Exception: a reference line's label may take the line's colour if it passes AA.
- Emphasis by form: the point that matters is the accent (last dot, the key bar); everything
  else ink or `--accent-2`. Sequential data: one hue light → dark. Never a rainbow.
- Numbers formatted for the audience's locale (`Intl.NumberFormat('fr-FR')`), tabular figures.

## 3. Build it from data, in SVG

Data as arrays in `slides.js`, scales as two functions, the SVG in the HTML with a `viewBox`
(text size counts at the rendered scale, keep ≥ 24 px).
Source: `examples/showcase/slides.js` (slide `rendement`)
```js
const X = (year) => 140 + (year - 2019) * (1400 / 11);
const Y = (v) => 520 - (v - 70) * 24; // 70-90 %, no zero baseline: a line chart reads change
const path = (vals, y0) => vals.map((v, i) => `${i ? 'L' : 'M'}${X(y0 + i).toFixed(1)} ${Y(v).toFixed(1)}`).join(' ');
```
Simple bars can stay in HTML/CSS: `height: calc(var(--v) * 85%)` with `--v` per bar
(`templates/base/deck.css`), grown with `tl.from(bars, { scaleY: 0 })`.
Set static attributes with `setAttribute` in `enter` (not `gsap.set`, which does not render
while capture pauses the global timeline).

## 4. Animate honestly

The animation follows how the data is read:
- axes and grid first (fast, 0.4 s), then the series, then the annotation (target, label);
- a line draws left to right at a constant speed (`ease: 'none'`): easing would distort time;
- dots land when the line reaches them (`techniques.md` §4, nested timelines);
- bars grow from the baseline, staggered in reading order, ease-out;
- the KPI counts up with the series (same start, same duration);
- the projection or comparison is a **step**: the speaker says "with the platform" and clicks.
Never animate a value through a wrong state (no bounce past the value, no bars shrinking
below zero), never morph between charts of different scales.

## 5. Check

- Does the title state what the chart shows? Would the chart alone convince a sceptic?
- One accent, one claim; everything else recessive.
- In the final capture, take one encoding at a time: can each colour and
  pattern be named from the screen alone? If not, add its label or legend.
- Every segment of a stacked or segmented bar shows its value on or beside it.
- Labels ≥ 24 px; no label collision in the capture (look at `capture.mjs` frames too: labels
  appearing before their mark look wrong).
- Sample data labelled as such. Never invent data: missing numbers are `[à compléter]`.
