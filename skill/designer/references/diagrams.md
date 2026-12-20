# Diagrams: a design method

A schema slide makes one claim ("everything goes through the data layer"); the diagram is its
proof, built in the order the speaker explains it. If the claim fits in a list, use a list.
The form is free: a layered building, a river, a network, a city map, planes stacked in 3D. What
is not free is the method: every diagram goes through the seven steps below, in order, and the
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

**Stages × attributes is a diagram, not a table.** Content that reads as stages (a path, a
pipeline, a lifecycle) each described by the same attributes (where it is stored, how fresh,
who owns it) is a "how" question: draw the stages as the diagram (the path itself, a shape per
stage that says what it is, what transits between them, the one example that travels along),
then attach the attributes as short annotations on each stage (2–5 words, on the drawing), or
reveal them one stage at a time, the full sentence going to the notes. Keep a full table only
when reading *across rows* is the claim (the same question answered differently by each
option), and write that reason in the SKETCH `simple:` line. A header strip of chevrons or a
row of chips above the grid is decoration, not the diagram: the diagram is the thing that
occupies the space and carries the stages; the text hangs off it. `check` fails `text-grid`
when a final state holds ≥ 12 cells of ≥ 6 words aligned in a grid and either nothing is drawn
(no `<svg>` of 8+ shapes, no 3D canvas, no diagram node), or the cells' union box spans
> 40 % of the body (title to take-away) while the drawings' boxes (each `<svg>`'s shapes, the
canvas, the diagram nodes) add up to less than it. A container marked `data-table-is-claim` is
exempt, and the slide then needs its SKETCH block. `measured.textGrid` gives, per slide,
`[cells, grid share, drawn share]`.

**2. For an architecture, choose the zoom level.** From Simon Brown's C4 model: **context** (the
system as one box, the people and systems around it), **containers** (the deployable blocks
inside: apps, stores, message bus), **components** (the parts of one container). One level
per slide; zoom in on the next slide, or in one lens inset (step 5), never by mixing levels in
the main picture. 4–9 elements at that level.

**3. Find the concept's own metaphor.** Ask what the content *is like* physically, in its own
words: a foundation that sites build on (building, layers), data that runs downstream
(river, flow), everything through one centre (hub, network), districts and roads (city), a
production line (machine), strata (geology, stacked plates). Derive the shape from the brief's
vocabulary, not from a template; the same content can carry several (§2). The metaphor can be
literal (3D plates, a terrain, a riverbed) or abstract (bands and lines that keep its
geometry). It decides the layout direction: a building reads bottom-up, a river left → right.

**4. Sketch before any code.** Write an ASCII sketch as a comment block above the slide in
`slides.js`: the elements, the relations, the reading order and the build. Give every element
its own slot in the sketch, marks included (a badge, a status dot): two marks drawn on the
same spot will overlap on screen. The block is the trace of the method, and `check` reads it:
its first line starts `SKETCH <slide id>` (or `s<N>`, the 1-based index; several joined by `/`)
and it holds four fields, filled before the code:
- `glance:` the one sentence a viewer must get in 3 seconds, without the speaker;
- `simple:` the first clear form (step 4), in one line;
- `rich:` what the depth pass (step 5) adds, one entry per layer, each naming the brief fact it carries;
- `labels:` how every visual element is named on screen (direct label, legend, anchored label).
  Every visual distinction you draw (a separate part, a colour, a layer, a material) carries a
  label or is removed: a distinction left unnamed is noise. No opt-out: `check` fails `sketch`
  on "not named", "pas nommé", "unlabeled", "sans libellé" and the like in this field.
`check` fails a block missing a field (`sketch`), and a slide whose final state holds an `<svg>`
of 8+ shapes or a 3D canvas that no block names. The form stays free; the trace does not.
```text
/* SKETCH s04 · claim: one record, every clinic · metaphor: building, the rules on the roof
   glance: every clinic plugs once into one shared record
   simple: three layers, five clinics on top, one link each
   rich: status dot per clinic = live / planned (brief: 5 open, 3 to open);
         three empty plots, dashed = the clinics to come (brief: 3 to open);
         the roof = the medical committee's sharing rules (brief: who sees what)
   labels: layers and clinics name themselves; status key under the roof; plots "à ouvrir"
   [ COMITÉ MÉDICAL · règles de partage ············ ]   roof: the rules (step 1)
     ◯●    ◯●    ◯●    ◯●    ◯●      ◯●  ◯●  ◯●     referent + status slot above each
    [C1]  [C2]  [C3]  [C4]  [C5]    [n1][n2][n3]      5 clinics + 3 empty plots
      |     |     |     |     |       |   |   |       one plug each (step 4)
   [ STOCKAGE · archives et imagerie             ]
   [ IDENTITÉ · index patient unique             ]
   [ DOSSIER · dossier patient partagé           ]   foundations, read bottom-up
   reading: roof → plots → foundations; relations: clinic → stockage, once
   build: today's links · comité + referents · status · n1 · stockage (links fade) · identité · dossier + n2–3 */
```

**5. Deepen the sketch once ("verticalité").** The first clear form is a draft: it proves the
structure and stops there (boxes and lines, one reading). Do one more pass for depth, so the
picture holds a second and third reading for whoever looks longer:
- **three layers of reading**: (1) the *structure*, seen from the back of the room (shapes,
  positions, the hero); (2) the *state* on the same marks: flows, quantities, status (stroke
  width, fill value, a dashed or hatched mark); (3) the *annotation*: the numbers and short
  callouts written on the drawing, at the place they are about, not in a side list; when a
  list must stay beside it, number its items and put each number on its part of the drawing,
  so the list and the drawing answer each other;
- **encode one more true dimension** from the brief, the one the claim leans on: volume
  (stroke width or area ∝ the quantity), time (position, a ghost of the before, dashed for
  planned), ownership (an enclosure or band per owner), risk (value or hatch on the fragile
  part). Map it to size, value or position; hue alone is the weakest channel;
- **show the levels**: one lens on the element the claim is about, a circle or inset with a
  leader to its spot, holding its next C4 level (its 3–5 components). One lens per slide;
- **every layer carries a fact from the brief**: point at it and say the fact, and write it as
  one `rich:` entry. A layer with nothing to say is decoration: drop it. A `rich:` line that
  stays empty, or a final state poorer than `simple:`, means the pass was skipped. Layers 2 and 3 stay recessive (muted, thinner, smaller)
  so layer 1 still reads at first glance; the build reveals them in order, layer by layer.
Before / after, a regional blood service (3 collection centres, 1 lab, 6 hospitals; weekly
units per route; two hospitals private; one route served by a single courier):
```text
BEFORE  [C1][C2][C3] ──→ [ LAB ] ──→ [H1]…[H6]          true, clear, says nothing more
AFTER   [C1]━━━━┓                  ┌ public ─────────┐ ┌ private ─┐
        [C2]━━━━╋━━→ ( LAB ) ═════→│ H1  H2  H3  H4  │ │ H5 ┄ H6  │
        [C3]────┛     ◯ lens: tri · test · stock
        stroke ∝ units/week, numbers on the strokes (420 · 380 · 150);
        ownership = two bands; ┄ = the single-courier route, hatched, "1 coursier";
        the lens opens the lab into its 3 stations. build: structure · volumes · owners · risk · lens
```
**6. Choreograph the build in the order of the argument.** List what appears at each step and
why: each step is a sentence of the talk ("first the rules", "then each clinic plugs in
once"). The order comes from the claim, not from the drawing (top-to-bottom is rarely the
argument). The final state shows everything, and it is the picture the export keeps.

**7. Pick the tool last.** Each has a trade-off; choose by the form the sketch needs.

| tool | when | gives | costs |
|---|---|---|---|
| Diagram module (§4–7) | boxes joined by links | routing, `draw` / `flow` / `focus`, the `edges` check | nodes are laid-out HTML boxes; routes are straight, orthogonal or curved |
| hand-written SVG | geometric or metaphoric forms: a mesh on a circle, a river, a map, a building section | any shape, path morphs, masks | you draw the links (`techniques.md` §6), nothing checks they are drawn: read the captures |
| Three.js | spatial metaphors: terrain, stacked plates in space, a camera tour | depth, camera moves, shaders (`3d.md`) | `still()` required; text as HTML on calm space, never over lines |
| isometric SVG (2.5D) | volumes, layers or a plan in depth where labels and counts must stay exact | depth with real text, a still that is the page (`3d.md` "Spatial diagrams") | you draw the faces back to front; hand-checked like any SVG |
| CSS 3D | a few planes with real text: an exploded stack | real text on the planes, cheap (`techniques.md` §11) | ≤ 5 planes; no links between them except drawn SVG |

A spatial form (Three.js, isometric SVG, CSS 3D) then goes through `3d.md` "Spatial diagrams":
first-glance sentence, projection, focal element, light, anchored labels, camera.
Whatever the tool, the diagram has:
- **real text** (HTML or SVG `<text>`, never baked into an image), ≥ 24 px rendered (SVG counts
  its viewBox scale), AA contrast against what is under it;
- **links that draw on** (stroke drawing, `draw()`), never links that just fade in;
- **a step build** following step 6, and **a complete final state**: every label filled, no
  "STOCKAGE —" waiting for a value that never came (`check` fails it as `labels`);
- one accent on the element the claim is about; everything else in ink / muted.

## 2. Worked examples (three classic shapes, two valid forms each)

**A shared platform that sites plug into** (a hospital group: 5 clinics, 3 to open, one patient
record). Question: how (how the group is built) → flowchart family; C4 *containers* (storage,
patient identity, shared record; the clinics as the systems around them). Metaphor: foundations
under buildings.
- *Building section*: the sketch above. Layers as bands (Diagram nodes), clinics as nodes on
  top, one edge per clinic into the storage band; `focus()` on each layer as it lands. The
  closing slide reopens the same section complete: the loop of the deck.
- *Stacked plates in space*: three plates in Three.js seen from above as a map of the region;
  click by click the camera tilts to show the plates under the map, each clinic drops one line
  to the top plate (`techniques.md` §13, §6). The cover starts on the map, the architecture
  slide builds the plates, the close ends on the side view (§14 continuity).

**Connections that explode, then a hub** (8 airports linked point to point: 28 routes; 12
airports: 66; with a hub: 12). Question: how much, caused by how → chart supported by a
network. Metaphor: a mesh against a hub.
- *One network that changes*: 12 points on a circle (hand SVG); 8 lit, their 28 chords draw;
  click: 4 more points, 66 chords draw fast, the count runs up; click: the chords morph into 12
  spokes to a centre (path morph, `techniques.md` §8). The figure under it is the hero.
- *Three small multiples*: the same circle three times side by side, each with its number as
  the hero (28 · 66 · 12); one per click, the third in the accent. Reads in the PDF at a
  glance; the comparison does the work instead of the motion.

**A 5-stage chain where two records become one** (a parcel: Commande → Préparation → Tri →
Transport → Livraison, 3 properties each; two labels for the same parcel merge into one
tracking number at the sorting hub). Question: how → flowchart; C4 *containers*. Metaphor: a
river, or a production line.
- *Flow with a traveller*: 5 Diagram nodes left → right, `flow()` on the edges; a table of the
  properties aligned under the columns, revealed column by column; the two label chips travel
  and Flip into one tracking chip at the sorting hub (`techniques.md` §3).
- *Conveyor*: a hand-SVG conveyor belt; the parcel moves station to station (a shelf, a sorting
  machine where two labels fuse into one, a truck, a door), the properties sit under each
  station, real text.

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
{ id: 'infra', from: 'infra', to: 'donnees', dashed: true, arrow: 'none' },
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
d.reveal(tl, ['infra', 'donnees', 'usages'], { from: 'below', stagger: 0.12, at: 0.2 });
d.draw(tl, ['infra', 'api'], { duration: 0.5, at: '-=0.2' });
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
