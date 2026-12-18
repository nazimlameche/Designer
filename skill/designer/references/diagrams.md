# Diagrams

An architecture slide makes one claim ("everything goes through the data layer"). The diagram
is the proof, built in the order the speaker explains it. If the claim fits in a list, use a list.

## 1. Choose the form from the claim

| the claim is about | form | layout |
|---|---|---|
| what sits on what (platform, stack) | **layers** | horizontal bands stacked bottom-up; consumers left/right |
| what goes where (data, money, users) | **flow** | left → right, one direction, branches fan out |
| a loop (feedback, lifecycle, DevOps) | **cycle** | 3–6 nodes on a circle, `route: 'curve'` |
| two criteria (effort × value) | **matrix** | 2×2 grid, items placed by data, axes named |
| order in time (phases, roadmap) | **timeline** | one axis, milestones above/below, today marked |
| where (sites, regions, network) | **map** | SVG map, points and lines (see `techniques.md` §6–8) |
| before vs after | **comparison** | two same-shaped diagrams side by side, or one that morphs |

Rules:
- 4 to 9 nodes visible at once. More: group them (one node "4 régies"), or split across steps.
- One direction of reading per diagram (left → right or bottom → top), never both.
- Node labels are nouns of 1–3 words, at least `--t-xs` (24 px); a sub-line in `--muted`.
- Edge labels only when the edge's meaning isn't obvious ("API", "nightly"), at most 3.
- One accent: the node or path the claim is about. Everything else in ink / muted.

## 2. Compose in HTML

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

## 3. Declare edges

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

## 4. Choreograph step by step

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

## 5. Pitfalls (each one seen)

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
