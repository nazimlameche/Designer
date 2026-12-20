# Learnings

Lessons from generated decks, consolidated by the improvement loop. One line per lesson:
the failure seen, the rule that prevents it. Newest last. At most 150 lines; merge before adding.

- 2026-12-18 · novatech-v0 · Schemas drawn as ad-hoc SVG with no design step: pictograms piled up,
  no link drew on. Design every schema with `diagrams.md` §1 (question, zoom, metaphor, sketch,
  build, tool); the form stays free, the method does not.
- 2026-12-18 · novatech-v0 · Layer labels shipped as "NAME —" with nothing after the dash (two
  slides). `check` now fails `labels`; write the value or drop the dash.
- 2026-12-18 · novatech-v0 · A remake's cover reused the original's 3D motif, though the brief
  freed the direction. Decide keep / evolve / break, write why in `deck.css`.
- 2026-12-18 · novatech-v0 · Motion stayed at fades and staggers; no Flip, morph or camera move.
  Plan one signature moment per act in a `MOMENTS` list (`motion.md`) before choreographing.
- 2026-12-18 · novatech-v0 · Text-heavy 24 px tables (three slides) read but do not breathe.
  Structure first, then cut words before adding rows; leave one calm zone per slide.
- 2026-12-18 · novatech-v0 · Two pictograms per node overlapped above a row of nodes. Give every
  mark its own slot in the sketch (`diagrams.md` §1).
- 2026-12-18 · novatech-v0 · `facts` missed a figure written "N million" in the notes and "N M€" in
  the brief, and a brief number sharing one unit with its neighbours ("A puis B M€"). "million" /
  "milliard" now count as M€ / Md€; a unitless brief number matches it with any unit.
- 2026-12-19 · novatech-v01 · A 3D cover read as "boxes in space": unlit flat materials, no hero,
  no labels; the claim was not readable at a glance. Spatial schemas follow `3d.md` "Spatial
  diagrams": first-glance sentence, projection by purpose, one lit hero, anchored HTML labels.
- 2026-12-19 · novatech-v01 · Diagrams were clear but single-reading (boxes and lines). Run the
  depth pass of `diagrams.md` step 5: state and annotation layers, one more true dimension, a lens.
- 2026-12-19 · novatech-v01 · A chart's colours and a hatched bar had no key in the final state.
  Every encoding is keyed on screen (`dataviz.md` §2); reviewed in the SKILL.md step-7 list.
- 2026-12-19 · novatech-v01 · A near-white ground tired the eyes over a long deck. Design the
  ground (`art-direction.md` §4): toned or dark, a static motif from the world, on `.stage::before`.
- 2026-12-19 · novatech-v01 · Kept: one animated morph per act and a step-built graph were the
  strongest slides; the signature-moment plan (`motion.md`) produced them.
- 2026-12-20 · novatech-v02 · The generator applied the easy parts of the method (light, ground,
  legend) and skipped the steps that leave no visible mark: no labels on the 3D cover, no depth
  pass (the layered diagram came out poorer than the run before). The method is now traced:
  every schema has a SKETCH block with `glance:` `simple:` `rich:` `labels:`, and `check`
  fails a missing block or field (`sketch`).
- 2026-12-20 · novatech-v02 · A 3D cover with no label read as unnamed plates. `check` now fails a
  visible 3D canvas with fewer than two HTML labels outside the text column (`scene-labels`);
  pin labels to 3D anchors as in `examples/showcase/slides.js` (`pinLabels`).
- 2026-12-20 · novatech-v02 · A stacked bar was keyed only by coloured borders. Composed marks
  carry their values on or beside each segment (`dataviz.md` §2).
