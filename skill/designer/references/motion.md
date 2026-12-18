# Motion

Condensed from motion-design practice (director / patterns / reference), Emil Kowalski's
design engineering notes and the motion-performance rules. Motion in a deck has one job: make
the talk easier to follow. It shows **what to look at, in what order, and what changed**.

## Should it move at all?

Ask per element: what does the motion tell? Valid answers:
- **Order**: this comes first, that follows (the speaker's sequence).
- **Origin / relation**: this comes from there, these belong together, this replaces that.
- **Change**: the value grew, the layout re-sorted, the zone spread.
- **Emphasis**: this one, now (one per slide).
- **World**: a slow ambient that sets the place (the swell, the river), far from text.
No answer, no motion: it appears with its group, or is simply there.

## Three layers, one budget

| layer | what | how much |
|---|---|---|
| primary | the hero: title, key figure, the diagram's claim | one per slide, the strongest motion |
| secondary | supporting text, labels, axes | lighter, shorter, follows the primary |
| ambient | loops that set the world | ≤ 20 % of the primary's amplitude, ≥ 8 s cycles, `ctx.loop` |

Attention budget: one thing moving strongly at a time. Motion covering more than a third of the
screen is a scene change, use it only for that.

## Easing

- Entrances: **ease-out** (`power3.out`, `power4.out` for line masks, `expo.out` for big
  moves). Fast start, gentle landing: things feel responsive.
- Exits and leaving elements: ease-in, 65–75 % of the entrance duration.
- Moves from A to B on screen (camera, Flip, morph): **ease-in-out** (`power2.inOut`,
  `power3.inOut`).
- Scrubbed progress (draw a line at data speed, morph driven per element): `none`.
- Overshoot (`back.out(2)`) only on small marks landing (dots, pins), never on text or panels.
- Never linear on position for UI elements; never `elastic` / `bounce` in a professional deck.

## Durations (1920×1080 stage, seen from a room)

| motion | duration |
|---|---|
| small element fade / slide (label, item) | 0.4–0.6 s |
| title line reveal | 0.7–0.9 s |
| panel, card, layout change (Flip) | 0.8–1.2 s |
| line drawing, chart series | 1.2–1.8 s |
| camera move, morph, map spread | 1.5–2.5 s |
| cover sequence (everything) | ≤ 3.5 s |

A step's motion should finish within ~1.5 s of the click: the speaker is waiting.

## Choreography

- **Lead with the hero**, then the rest within 0.3–0.5 s. Total stagger of a group < 0.5 s
  (6 items × 0.06–0.08 s; chars × 0.012 s).
- Overlap, don't queue: the next element starts while the previous lands (position `'-=0.3'`
  or absolute times). Sequential waits feel slow.
- **Consistent spatial origin**: things of one kind enter from the same side, the side that
  matches the reading or the data flow (left → right, bottom → top for layers). Distances small:
  12–32 px for text, `yPercent: 100` for masked lines.
- Same kind, same motion: all titles of the deck reveal the same way. Variety comes from the
  hero technique of each slide, not from random entrance styles.
- Hidden-until-step elements: hidden in CSS (`opacity: 0`), revealed by `tl.to()` in the step.
  Entrance elements: `tl.from()` (the final state is the HTML, which export and checks see).

## Steps (clicks)

A step = one beat of the talk. It should change one thing that the speaker names: an item
lights, a layer lifts, the next region plugs in, a projection extends. Patterns:
- **Reveal**: the next item appears; the previous one stays but is de-emphasised.
- **Focus**: everything not discussed dims (`Diagram.focus`, opacity 0.25–0.4).
- **Transform**: the same elements re-arrange (Flip), morph (path `d`), or the camera moves.
3–4 steps per slide maximum; beyond, split the slide.

## Techniques that look good (from Emil and studio practice)

- Never animate from `scale(0)`: start at 0.6–0.95 with opacity, things look like they grow
  from somewhere.
- Line masks (`SplitText` `mask: 'lines'`) beat fades for titles: crisp, typographic.
- `clip-path: inset()` / SVG clip rect for reveals of images and dashed lines.
- A small blur (≤ 8 px) can hide a crossing between two states; never a continuous blur
  animation (paint-heavy).
- Count-ups only for the figure that matters, ease-out so the last digits settle slowly.

## Performance

- Animate compositor properties: `transform` (x, y, scale, rotate, z) and `opacity`. Colours
  and SVG attributes are fine on small elements.
- Avoid animating `width`/`height`/`top`/`left`, `box-shadow`, `filter: blur()` on large areas,
  CSS variables that feed transforms (they invalidate style for every descendant).
- Flip animates size: fine for ≤ 30 elements.
- SVG filters re-render their content when it changes: keep them on small static groups.
- Loops: one or two per slide, through `ctx.loop` (paused under reduced motion, killed on leave).

## Reduced motion

The runtime opens every slide in its final state (all steps played) when the user prefers
reduced motion, calls `still()` for 3D slides and pauses `ctx.loop` tweens. So the final state
must not depend on a loop or a timer: `check` (reduced-motion) compares both.
