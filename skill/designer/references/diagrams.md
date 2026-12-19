# Diagrams: a design method

A schema slide makes one claim ("everything goes through the data layer"); the diagram is its
proof, built in the order the speaker explains it. If the claim fits in a list, use a list.
The form is free: a layered building, a river, a network, a city map, planes stacked in 3D. What
is not free is the method: every diagram goes through the six steps below, in order, and the
tool comes last. A remake's diagrams go through it too, whatever the original drew.

## 1. The method

**1. What question does the slide answer? → the form family.** From Dan Roam, *The Back of the
Napkin* (2008): each of the six questions has its own family of pictures.

| question | family | in a deck |
|---|---|---|
| who / what | portrait | the thing itself, its parts named (a product, an organisation, a stack) |
| how much | chart | bars, gauges, proportions (`dataviz.md`) |
| where | map | territory, sites, network on a plan (`techniques.md` §6–8) |
| when | timeline | one axis, milestones, tracks, today marked |
| how | flowchart | flow, chain, cycle, layers that feed each other |
| why | multivariable plot | matrix 2×2, before/after, cause → effect on two axes |

A slide may mix two (a network whose point is a count: how + how much); choose the one the
claim is about and let the other support it.

**2. For an architecture, choose the zoom level.** From Simon Brown's C4 model: **context** (the
system as one box, the people and systems around it), **containers** (the deployable blocks
inside: apps, stores, exchange layer), **components** (the parts of one container). One level
per slide; zoom in on the next slide, never inside the same picture. 4–9 elements at that level.

**3. Find the concept's own metaphor.** Ask what the content *is like* physically, in its own
words: a foundation that countries build on (building, layers), data that runs downstream
(river, flow), everything through one centre (hub, network), districts and roads (city), a
production line (machine), strata (geology, stacked plates). Derive the shape from the brief's
vocabulary, not from a template; the same content can carry several (§2). The metaphor can be
literal (3D plates, a terrain, a riverbed) or abstract (bands and lines that keep its
geometry). It decides the layout direction: a building reads bottom-up, a river left → right.

**4. Sketch before any code.** Write an ASCII sketch as a comment block above the slide in
`slides.js`: the elements, the relations, the reading order and the build. Give every element
its own slot in the sketch, marks included (an owner ring, a shield): two marks drawn on the
same spot will overlap on screen.
```text
/* SKETCH s04 · claim: la règle avant la technique · metaphor: building, rule on the roof
   [ DATA OFFICE ··································· ]   roof: the rule (step 1)
     ◯⛉    ◯⛉    ◯⛉    ◯⛉    ◯⛉    ◯⛉      ◯⛉  ◯⛉  ◯⛉  ◯⛉   owner + shield slot above each
    [P1]  [P2]  [P3]  [P4]  [P5]  [P6]    [n1][n2][n3][n4]  6 countries + 4 empty plots
      |     |     |     |     |     |       |   |   |   |    one plug each (step 4)
   [ ÉCHANGE · API et ETL                           ]
   [ RÉFÉRENTIEL · MDM hybride                      ]
   [ PLATEFORME · lakehouse groupe                  ]   foundations, read bottom-up
   reading: roof → plots → foundations; relations: country → échange, once
   build: mesh · office + owners · shields · kit n1 · échange (mesh fades) · MDM · plateforme + n2–4 */
```

**5. Choreograph the build in the order of the argument.** List what appears at each step and
why: each step is a sentence of the talk ("first the rule", "then each country plugs in
once"). The order comes from the claim, not from the drawing (top-to-bottom is rarely the
argument). The final state shows everything, and it is the picture the export keeps.

**6. Pick the tool last.** Each has a trade-off; choose by the form the sketch needs.

| tool | when | gives | costs |
|---|---|---|---|
| Diagram module (§4–7) | boxes joined by links | routing, `draw` / `flow` / `focus`, the `edges` check | nodes are laid-out HTML boxes; routes are straight, orthogonal or curved |
| hand-written SVG | geometric or metaphoric forms: a mesh on a circle, a river, a map, a building section | any shape, path morphs, masks | you draw the links (`techniques.md` §6), nothing checks they are drawn: read the captures |
| Three.js | spatial metaphors: terrain, stacked plates in space, a camera tour | depth, camera moves, shaders (`3d.md`) | `still()` required; text as HTML on calm space, never over lines |
| CSS 3D | a few planes with real text: an exploded stack | real text on the planes, cheap (`techniques.md` §11) | ≤ 5 planes; no links between them except drawn SVG |

Whatever the tool, the diagram has:
- **real text** (HTML or SVG `<text>`, never baked into an image), ≥ 24 px rendered (SVG counts
  its viewBox scale), AA contrast against what is under it;
- **links that draw on** (stroke drawing, `draw()`), never links that just fade in;
- **a step build** following step 5, and **a complete final state**: every label filled, no
  "ÉCHANGE —" waiting for a value that never came (`check` fails it as `labels`);
- one accent on the element the claim is about; everything else in ink / muted.

## 2. Worked examples (NOVATECH: a consulting remake, a group opening 4 countries on a data platform)

Each brief block below admits several good diagrams; two per block, both valid.

**"Un socle en couches, des pays qui s'y branchent"** (slides 1, 4, 10). Question: how
(how the group is built) → flowchart family; C4 *containers* (exchange, MDM, platform; the
countries as the systems around them). Metaphor: foundations under buildings.
- *Building section*: the sketch above. Layers as bands (Diagram nodes), countries as nodes on
  top, one edge per country into the exchange band; `focus()` on each chantier as it lands.
  Slide 10 reopens the same section complete: the loop of the deck.
- *Stacked plates in space*: three plates in Three.js seen from above as a map of countries;
  click by click the camera tilts to show the plates under the map, each country drops one line
  to the top plate (`techniques.md` §13, §6). The cover starts on the map, slide 4 builds the
  plates, slide 10 ends on the side view (§14 continuity).

**"15 → 45 → 10 liaisons"** (slide 3). Question: how much, caused by how → chart supported by
a network. Metaphor: a mesh against a hub.
- *One network that changes*: 10 points on a circle (hand SVG); 6 lit, their 15 chords draw;
  click: 4 more points, 45 chords draw fast, the count runs up; click: the chords morph into 10
  spokes to a centre plate (path morph, `techniques.md` §8). The figure under it is the hero.
- *Three small multiples*: the same circle three times side by side, each with its number as
  the hero (15 · 45 · 10); one per click, the third in the accent. Reads in the PDF at a
  glance; the comparison does the work instead of the motion.

**"Une chaîne de 5 étapes"** (slide 5: Sources → Échange → Référentiel → Plateforme →
Usages, 4 properties each, "Dupont SA" + "Dupont S.A." → G-0042). Question: how → flowchart;
C4 *containers*. Metaphor: a river, or a production line.
- *Flow with a traveller*: 5 Diagram nodes left → right, `flow()` on the edges; a table of the
  4 properties aligned under the columns, revealed column by column; the two "Dupont" chips
  travel and Flip into one G-0042 chip at the MDM (`techniques.md` §3).
- *River*: a hand-SVG riverbed; four tributaries (ERP, CRM, MES, WMS) join, pass a lock
  (exchange), a treatment plant (MDM: two drops become one), a reservoir (platform), and leave
  by channels (uses). The properties sit on the banks at each station, real text.

## 3. Layout rules (any tool)

- 4 to 9 elements visible at once. More: group them (one node "4 régies"), or split across steps.
- One direction of reading per diagram (left → right or bottom → top), never both.
- Element labels are nouns of 1–3 words, at least `--t-xs` (24 px); a sub-line in `--muted`.
- Link labels only when the link's meaning isn't obvious ("API", "nightly"), at most 3.

## 4. Diagram module: compose in HTML

Nodes are real HTML (`data-node="id"`), laid out with CSS grid or flex. The module draws the
edges under them from their layout boxes. Columns by role, rows by layer.
Excerpt, `examples/showcase/index.html` (slide `archi`):
```html
<div class="col regies">
  <div class="node regie" data-node="haut">Haut-Sorre</div>
  <div class="node regie dg-later" data-node="vallee">Vallée</div>
</div>
<div class="col layers">
  <div class="node layer key" data-node="donnees"><b>Données</b><span>Modèle commun, qualité, historique</span></div>
</div>
```
Excerpt, `examples/showcase/deck.css`:
```css
.layer { height: 120px; display: grid; grid-template-columns: 220px 1fr; align-items: center; }
.layer.key { border-color: var(--accent); height: 176px; }
.s-archi { --dg-stroke: #6d8b92; } /* edges: a quieter step of the muted tone */
```
Load `runtime/diagram.js` after `runtime/deck.js`. Spacing: leave ≥ 96 px between columns for
orthogonal edges to turn, ≥ 48 px between stacked nodes. A node receiving many edges must be
tall enough: ports on one side keep 32 px apart (`PORT_GAP`), so 4 edges need ~160 px.

## 5. Diagram module: declare edges

Excerpt, `examples/showcase/slides.js` (slide `archi`):
```js
{ id: 'socle', from: 'socle', to: 'donnees', dashed: true, arrow: 'none' },
{ id: 'api', from: 'donnees', to: 'usages', label: 'API' },
...SOURCES.map((s) => ({ id: 'in-' + s, from: s, to: 'donnees', route: 'orthogonal', toSide: 'left' })),
...USES.map((s) => ({ id: 'out-' + s, from: 'usages', to: s, route: 'orthogonal', fromSide: 'right', toSide: 'left' })),
```
- `route`: `straight` (aligned nodes), `orthogonal` (architecture: right angles, rounded
  corners), `curve` (cycles, organic flows).
- **Set `fromSide` / `toSide` explicitly when nodes are offset**: `auto` picks top/bottom when
  the vertical gap exceeds the horizontal one, and the edge then cuts through boxes.
- `arrow`: `end` default, `none` for structural links (layer on layer), `both` for exchanges.
- `dashed`: planned, optional, or structural-not-flow.

## 6. Diagram module: choreograph step by step

The order is the explanation. Typical sequence for layers: foundation → layers bottom-up →
the first sources plug in → flows start → (click) the rest plug in → (click) consumers hang off
→ (click) focus on the claim.
Excerpt, `examples/showcase/slides.js` (slide `archi`):
```js
d.reveal(tl, ['socle', 'donnees', 'usages'], { from: 'below', stagger: 0.12, at: 0.2 });
d.draw(tl, ['socle', 'api'], { duration: 0.5, at: '-=0.2' });
d.reveal(tl, ['haut', 'coteaux'], { from: 'scale', at: '-=0.2' });
d.draw(tl, ['in-haut', 'in-coteaux'], { at: '-=0.3' });
SOURCES.forEach((s) => ctx.loop(d.flow('in-' + s, { count: 2, speed: 180 })));
```
Last step, the claim (same file, `examples/showcase/slides.js`):
```js
(tl, ctx) => ctx.diagram.focus(tl, ['donnees', ...SOURCES, ...SOURCES.map((s) => 'in-' + s)]),
```
Store the diagram on `ctx` in `enter`
(`ctx.diagram = Diagram.create(…)`) to reach it in steps.

- `reveal` `from`: `below` for layers (they stack up), `scale` for things plugging in, `fade`
  for secondary items.
- `draw` sequences stroke → label → arrowhead; overlap it with the reveal (`at: '-=0.3'`) so
  edges leave as their node lands.
- `flow`: particles along an edge, for the edges that carry the claim (data in), not all.
  2 particles, speed 150–200 px/s. Starting a flow before its edge is drawn is fine: particles
  only travel on the drawn part.
- `focus(tl, ids)`: dims everything else to `dim` (0.25); `focus(tl, null)` restores.

## 7. Diagram module: pitfalls (each one seen)

| symptom | cause | fix |
|---|---|---|
| `check`: `edge X never drawn` | edge declared, never passed to `draw()` | draw it in enter or a step, or remove it |
| edges start from the wrong place | a node or an ancestor has a CSS `transform` (`create()` warns) | position with grid/flex/margins; animate with `reveal`, not your own transforms |
| edge goes through a box | `auto` side chose top/bottom | `fromSide` / `toSide` explicit |
| arrows piled on one side | too many ports for the node's height | taller node, or distribute edges over two sides |
| a step's node visible from the start | missing `dg-later` | add `class="dg-later"` to nodes revealed in steps |
| particles keep running after leaving / under reduced motion | `flow()` not passed to `ctx.loop` | `ctx.loop(d.flow(id))` |
| routes wrong after fonts load | node sizes changed | the module re-routes on font load and at each `draw()`; after moving a node yourself, `d.layout()` |
| node invisible, edge to (0,0) | node `display: none` | nodes must be laid out; hide with `dg-later` (opacity) |

Edges use `--dg-stroke` (default `--muted`); set it on the slide, or on
`[data-edge-group="id"]` for one edge. Particles use `--accent`. Labels are HTML pills
(`.dg-label`), checked like any text.
