# Techniques: the ambition catalog

Every technique below runs in `examples/showcase/` or `examples/demo/` and passes `check`. For
each: when it serves the message, the code, and what it costs. A block marked *Excerpt* is cut
from the named file; open the file for the full code.

Pick at most one hero technique per slide. The test: say in one sentence what the motion
*shows* ("the four clusters become one grid: one data model"). No sentence, no technique.
Plan the deck's signature moments here first, one per act (`motion.md`, "Signature moments"):
the transforms (Flip §3, morph §8, camera §13–14, particles §16) carry an argument across
steps or slides; fades and staggers only order things.

| need | technique | slide |
|---|---|---|
| a headline lands | SplitText lines / chars | showcase 5, demo 1 |
| a list is re-ordered, regrouped, filtered | Flip | showcase 5 |
| a network, a route, a boundary appears | SVG stroke drawing | showcase 6 |
| a zone spreads from a point | SVG mask | showcase 6 |
| a shape becomes another (today → target) | path morph | showcase 6 |
| one arrangement becomes the next (mesh → hub) | Flip on nodes, or morph | showcase 5, 6 |
| the next slide continues the last | scene continuity | showcase 1–2 |
| a projection after the actuals | clip reveal | showcase 7 |
| a figure | count-up | showcase 3, 7; demo 4 |
| a chart builds in reading order | nested timelines | showcase 7 |
| layers of a system | CSS 3D exploded stack | showcase 8 |
| an architecture, any schema | the method of `diagrams.md`, then its tool | showcase 4, 8 |
| a territory, a terrain, a field | Three.js shader | showcase 1–2, demo 1 |
| a tour of places, click by click | choreographed camera | showcase 2 |
| a few places or items in a 3D scene | InstancedMesh | showcase 2 |
| many items become one structure | particles morph | showcase 3 |

## What things cost

`check` and any headless measurement run on software WebGL (SwiftShader) and are capped by the
display refresh: a frame never measures under **16.7 ms**, so "16.7 ms" only means "under the
floor", not "free". `check` fails a scene only when it is clearly slower than the demo's. So
judge cost by what drives it:

| driver | what makes it grow | typical offenders |
|---|---|---|
| **per-pixel (fragment) work** | covered pixels × shader instructions × overdraw | full-screen shaders, `fwidth`, loops, transparent layers stacked |
| **vertex work** | vertices × vertex shader cost | dense planes (200×200 = 40 000 vertices), many lines |
| **draw calls** | separate meshes | one mesh per item instead of instancing |
| **layout** | animating size/position properties of many DOM nodes | Flip on 50+ elements, `width`/`top` tweens |
| **paint** | repainting large areas | SVG filters and masks on big regions, `filter: blur()`, box-shadow tweens |
| **composite only** | nothing to worry about | `transform`, `opacity` on a few dozen elements |

Budgets for a deck (one hero scene at a time, 1920×1080):
- full-screen fragment-heavy shader (iso-lines, noise, distance fields): render at
  `setPixelRatio(0.5–0.75)` and keep the mesh ≤ 120×120. Measured: the contour terrain took
  83 ms per frame at full resolution with 220×220 vertices, 33 ms at 0.5 with 120×120 (software GL;
  a GPU is 5–20× faster).
- points: ≤ 5 000 on software GL, ~50 000 on a GPU. Lines: ≤ 10 000 vertices.
- one draw call per kind of thing: 4 markers or 4 000, one InstancedMesh.
- DOM: Flip ≤ 30 elements; SVG filter on small static groups only; ≤ 2 ambient loops per slide.

## 1. SplitText line-mask reveal

Serves: titles and quotes; the line rises out of a mask like a typeset slug. Not for body text
or anything read while it moves. Rule: line-height ≥ 1.2 or descenders are clipped (`check`
flags it). Splitting again on the next visit replaces the previous split.
Source: `examples/showcase/slides.js` (helper, then its use on the cover)
```js
const lines = (el) => SplitText.create(el, { type: 'lines', mask: 'lines' }).lines;
tl.from(lines(q('.display')), { yPercent: 100, duration: 0.9, stagger: 0.1, ease: 'power4.out' })
```
Cost: composite only (one transform per line).

## 2. SplitText characters

Serves: one short headline that is the slide's statement; chars rise in reading order. Keep the
total stagger under ~0.6 s (40 chars × 0.012 s). Not on two headlines in a row.
Source: `examples/showcase/slides.js` (slide `chantiers`)
```js
const { chars } = SplitText.create(q('.title'), { type: 'lines,chars', mask: 'lines' });
tl.from(chars, { yPercent: 110, duration: 0.7, stagger: 0.012, ease: 'power4.out' })
```
Cost: composite only; with hundreds of chars on screen, split by words.

## 3. Flip: one layout becomes another

Serves: the same items re-read under a new order or grouping (by theme → by gain, by country →
by status). The eye follows each item, so the change itself is the argument. Two layouts = two
CSS rules keyed on an attribute; the step switches the attribute as a tween, so going back
reverts it. Record the targets' `style` first: a reverted Flip otherwise leaves its start
offsets inline. **Every text label fades out during the move and back in once landed**: only
the shapes travel (the bars), so two titles never cross on screen.
Source: `examples/showcase/slides.js` (slide `chantiers`, the whole step)
```js
(tl, ctx) => {
  const grid = ctx.el.querySelector('.cards');
  const cards = [...grid.children];
  const state = Flip.getState(cards);
  tl.set(cards, { attr: { style: (i) => cards[i].getAttribute('style') }, immediateRender: true });
  tl.set(grid, { attr: { 'data-layout': 'ranked' }, immediateRender: true });
  tl.add(Flip.from(state, { duration: 1.1, ease: 'power3.inOut', stagger: 0.05 }), 0)
    .to(grid.querySelectorAll('b, span, em'), { opacity: 0, duration: 0.15, ease: 'power1.in' }, 0)
    .to(grid.querySelectorAll('b, span, em'), { opacity: 1, duration: 0.4, ease: 'power2.out' }, 1.35); // after the last card lands (1.1 s + 5 × 0.05 s)
},
```
Source: `examples/showcase/deck.css`
```css
.cards[data-layout="ranked"] { display: flex; flex-direction: column; gap: var(--s-2); }
.cards[data-layout="ranked"] .card { order: var(--rank); grid-template-columns: 560px 200px 1fr; align-items: center; padding: 12px var(--s-3); }
```
Load `vendor/Flip.min.js` and `gsap.registerPlugin(SplitText, Flip)`. Cost: layout, every
frame of the move, for each target: fine for 6 cards, keep it under ~30.

## 4. Nested timelines

Serves: anything built in parts (axes, then series, then annotation). Each part is a function
returning its own timeline; the slide places them with the position parameter. Parts stay
readable and reusable, and the whole still reverts and finishes as one. An event inside a part
(each dot) is placed at the time the stroke reaches it (`i / (n - 1) * duration`, linear draw).
Source: `examples/showcase/slides.js` (slide `rendement`; `svgEl` and `path` are defined above it)
```js
function drawSeries(svg, duration) {
  const line = svg.querySelector('.line'), dots = svg.querySelector('.dots');
  line.setAttribute('d', path(YIELD, 2019));
  dots.replaceChildren();
  YIELD.forEach((v, i) => svgEl('circle', { cx: X(2019 + i), cy: Y(v), r: 8 }, dots));
  const t = gsap.timeline();
  t.from(line, { strokeDashoffset: 1, autoRound: false, duration, ease: 'none' });
  [...dots.children].forEach((c, i) => {
    t.from(c, { scale: 0, transformOrigin: '50% 50%', duration: 0.3, ease: 'back.out(2.5)' }, (i / (YIELD.length - 1)) * duration);
  });
  return t;
}
```
Placed in `enter` (Excerpt, `examples/showcase/slides.js`):
```js
tl.from(lines(q('.title')), { yPercent: 100, duration: 0.8, ease: 'power4.out' })
  .add(axes(svg), 0.2)
  .add(drawSeries(svg, 1.6), 0.5)
  .add(countUp(q('.count')[0], 1.6), 0.5)
```
Cost: none beyond what the parts animate.

## 5. Count-up

Serves: one figure the audience should feel growing (1 240 sensors). Let it land before
speaking. A rate or a level counts **from a real value** (`data-from`, the series' first point),
never from 0 through impossible values (a yield of 17,9 %). Format with
`Intl.NumberFormat('fr-FR')` (narrow spaces, decimal comma). Keep the final text in the HTML: it
is what reduced motion, export and the checks see.
Source: `examples/showcase/slides.js`
```js
const fmt = (dec = 0) => new Intl.NumberFormat('fr-FR', { minimumFractionDigits: dec, maximumFractionDigits: dec });
function countUp(el, duration = 1.6) {
  const n = { v: 0 }, from = +el.dataset.from || 0, to = +el.dataset.to, f = fmt(+el.dataset.dec || 0);
  return gsap.fromTo(n, { v: from }, { v: to, duration, ease: 'power3.out', onUpdate: () => { el.textContent = f.format(n.v); } });
}
```
Source: `examples/showcase/index.html`
```html
<p class="kpi"><span class="count" data-from="76.1" data-to="78.6" data-dec="1">78,6</span>&#8239;%<small>en 2026</small></p>
```
Cost: none.

## 6. SVG stroke drawing

Serves: things that exist as lines: rivers, routes, cables, timelines, a chart's series.
`pathLength="1"` in the HTML and `stroke-dasharray: 1 1` in CSS, then tween
`strokeDashoffset` from 1. **`autoRound: false`**, or GSAP rounds the value to 0 or 1 px and
the line pops instead of drawing.
Source: `examples/showcase/slides.js` (slide `reseau`) and `examples/showcase/deck.css`
```js
.from(q('.river'), { strokeDashoffset: 1, autoRound: false, duration: 1.4, stagger: 0.12, ease: 'power2.inOut' }, 0.2)
```
Source: `examples/showcase/deck.css`
```css
.river { fill: none; stroke: var(--accent-2); stroke-width: 3; stroke-linecap: round; stroke-dasharray: 1 1; }
```
Dashed lines already use their dasharray: reveal them with a clip (§9) or a mask, as
`runtime/diagram.js` does for dashed edges. Cost: paint of the path's bounds per frame; low.

## 7. SVG mask reveal

Serves: something spreading from a point (coverage, influence, a rollout). The mask is a white
shape; animate its geometry, not the content.
Source: `examples/showcase/index.html`
```html
<mask id="spread" maskUnits="userSpaceOnUse" x="0" y="0" width="960" height="860">
  <circle class="spread" cx="520" cy="470" r="0" fill="#fff"/>
</mask>
```
Source: `examples/showcase/slides.js`
```js
.fromTo(q('.spread'), { attr: { r: 0 } }, { attr: { r: 760 }, duration: 1.6, ease: 'power2.inOut' }, 1.5)
```
Cost: paint, the masked region repaints every frame. Keep the masked content simple (a hatch
pattern, not a photo plus filters) and the region under ~1000×1000.

## 8. Path morph

Serves: a state becoming another state of the same thing (today's zone → 2030's, a curve
before/after). GSAP interpolates `d` number by number, so both paths need the **same command
list**: generate them with one function (same point count). Arbitrary shapes would need
MorphSVGPlugin, which is not shipped.
Source: `examples/showcase/slides.js` (slide `reseau`)
```js
function blob({ cx, cy, rx, ry, rot, w }, n = 96) {
  const pts = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const r = 1 + w[0] * Math.sin(2 * a + 0.6) + w[1] * Math.sin(3 * a + 1.9) + w[2] * Math.sin(5 * a + 0.3);
    const x = Math.cos(a) * rx * r, y = Math.sin(a) * ry * r;
    pts.push([cx + x * Math.cos(rot) - y * Math.sin(rot), cy + x * Math.sin(rot) + y * Math.cos(rot)]);
  }
  return 'M' + pts.map((p) => p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join(' L') + ' Z';
}
```
In `enter`, `q('.zone-fill, .zone-line').forEach((p) => p.setAttribute('d', blob(ZONE_2027)));`;
the step tweens to the other shape (Excerpt, `examples/showcase/slides.js`):
```js
tl.to(q('.zone-fill, .zone-line'), { attr: { d: blob(ZONE_2030) }, duration: 1.4, ease: 'power2.inOut' })
```
Cost: paint of the two paths; low at 96 points.

## 9. Clip reveal (dashed projection)

Serves: a projection or forecast continuing the actuals. A dashed line can't be drawn with its
dash offset: reveal it with a `clipPath` rect growing left to right.
Source: `examples/showcase/index.html`
```html
<defs><clipPath id="proj-reveal"><rect class="proj-clip" x="0" y="0" width="0" height="600"/></clipPath></defs>
```
Source: `examples/showcase/slides.js`
```js
tl.to(q('.proj-clip'), { attr: { width: X(2030) - X(2026) + 20 }, duration: 1.2, ease: 'power2.inOut' })
```
Cost: low.

## 10. SVG filter

Serves: a hand-inked, cartographic feel on a few lines (rivers on a map). Static use only: a
filter re-renders whenever its content changes, so never on large areas, never animated
`stdDeviation` / `scale`.
Source: `examples/showcase/index.html`
```html
<filter id="ink" x="-5%" y="-5%" width="110%" height="110%">
  <feTurbulence type="fractalNoise" baseFrequency="0.035" numOctaves="2" seed="7"/>
  <feDisplacementMap in="SourceGraphic" scale="6"/>
</filter>
```
Applied with `<g class="rivers" filter="url(#ink)">`. Cost: paint, high per pixel: the
filtered group is re-rendered on every frame its content animates. Keep it on small groups.

## 11. CSS 3D exploded stack

Serves: layers of a system shown as physical planes (platform layers, a tech stack); a step
lifts the layer being discussed. The tilt lives in CSS on a wrapper with
`transform-style: preserve-3d`; GSAP animates only `z` (translateZ) and colours. The gap
between planes must exceed the lift, or a lifted plane cuts into the next one. Text on the
planes needs horizontal padding (glyph overhang trips the overflow check). ≤ 5 planes.
Source: `examples/showcase/deck.css`
```css
.stack3d { width: 640px; height: 720px; perspective: 2400px; display: grid; place-items: center; }
.tilt { position: relative; width: 440px; height: 280px; margin-top: 320px; transform: rotateX(58deg) rotateZ(-38deg); transform-style: preserve-3d; }
.plane span { display: block; padding: 0 var(--s-1); font: 400 var(--t-l)/1.2 var(--font-display); }
.plane.p2 { transform: translateZ(240px); } /* 240px between layers: a lifted layer (64px) never reaches the next */
.plane.p3 { transform: translateZ(480px); }
```
Source: `examples/showcase/slides.js` (slide `socle`; `css(name)` reads a token from `:root`)
```js
steps: [0, 1, 2].map((i) => (tl, ctx) => {
  const q = gsap.utils.selector(ctx.el);
  const planes = q('.plane'), asks = q('.asks li');
  tl.to(planes, { borderColor: (j) => (j === i ? css('--accent') : css('--hair')), duration: 0.5 }, 0)
    .to(planes[i], { z: `+=${LIFT}`, duration: 0.6, ease: 'power3.out' }, 0)
    .to(asks[i], { color: css('--ink'), duration: 0.5 }, 0);
  if (i) tl.to(planes[i - 1], { z: `-=${LIFT}`, duration: 0.6, ease: 'power3.out' }, 0);
}),
```
The asks light up one per click and stay lit: a decision slide ends with every ask even.
Cost: composite only (3 layers).

## 12. Three.js custom shader

Serves: a territory, a terrain, a field of values that is the subject (the basin, the sea).
Two patterns: lines moved in the vertex shader (the demo's swell; vertex work, light) and
iso-lines drawn per pixel by the fragment shader (the showcase terrain; fragment work, heavy).
Code and rules in `3d.md`. Cost: see the budget above; the terrain is the heaviest scene in the
examples and renders at half resolution.

## 13. Choreographed camera, click by click

Serves: a tour of places (upstream, downstream, overview). One stop per step: the camera flies,
the stop's region lights up in the shader, its caption appears, its markers turn coral. The
camera is a plain object tweened by the step; `scene.onBeforeRender` applies it, so reverting a
step flies back. **Custom state lives on `ctx`**: `enter` creates it (`ctx.cam`, `ctx.u`,
`ctx.pins`, fresh objects each visit) and the steps read it from there.
Source: `examples/showcase/slides.js` (slide `bassin`, the steps)
```js
steps: STOPS.map((stop, i) => (tl, ctx) => {
  const items = ctx.el.querySelectorAll('.tour li');
  tl.to(ctx.cam, { ...stop.cam, duration: 2, ease: 'power2.inOut' }, 0)
    .to(ctx.u.uFocus.value, { x: stop.focus.x, y: stop.focus.y, duration: 2, ease: 'power2.inOut' }, 0)
    .to(ctx.u.uFocusR, { value: stop.r, duration: 1.2, ease: 'power2.out' }, 0.6)
    .to(ctx.pins, { on: (j) => stop.on[j], duration: 0.6, ease: 'power2.out' }, 0.8)
    .to(items[i], { opacity: 1, borderLeftColor: css('--accent'), duration: 0.6, ease: 'power3.out' }, 0.4);
  if (i) tl.to(items[i - 1], { borderLeftColor: css('--hair'), duration: 0.6 }, 0.4);
}),
```
Cost: camera moves are free; the scene costs what it costs. Ease in-out, ~2 s: a camera never snaps.

## 14. Scene continuity between slides

Serves: the next slide zooms into the previous one (cover → the basin tour). Each slide owns its
renderer (the runtime creates and disposes it), so continuity is staged: slide N+1 starts its
camera exactly where slide N ended, with the same scene builder; the runtime's 0.4 s cross-fade
hides the cut.
Source: `examples/showcase/slides.js`
```js
const COVER_END = { x: 0, y: 3.2, z: 9.5, tx: 0, ty: 3.6, tz: -2 };
const cam = (ctx.cam = { ...COVER_END });
```
Cost: one scene build per slide (once, at the slide's start).

## 15. InstancedMesh: one draw call for many objects

Serves: markers for a few places (the four régies) or thousands of identical objects (sites,
buildings, trees). One geometry, one material, one matrix and one colour per instance; a step
tweens plain per-instance state (`{ s, on }`) and `onBeforeRender` writes it into the instances.
Call the writer once before the first render: `setColorAt` creates `instanceColor`, and the
material compiles without per-instance colour if it doesn't exist yet (the pins render black).
`onBeforeCompile` adds the terrain's clear zone to the built-in material, so pins vanish under
the text areas like the lines do.
Source: `examples/showcase/slides.js` (slide `bassin`)
```js
function sitePins(THREE, pins, u) {
  const geo = new THREE.CylinderGeometry(0.09, 0.02, 0.7, 20).translate(0, 0.35, 0); // a pin, wide head up
  const mat = new THREE.MeshBasicMaterial();
  mat.onBeforeCompile = (sh) => { // the terrain's clear zone applies to the pins too
    Object.assign(sh.uniforms, { uClear: u.uClear, uDpr: u.uDpr });
    sh.fragmentShader = CLEAR + sh.fragmentShader.replace('#include <dithering_fragment>', '#include <dithering_fragment>\n  if (outside(uClear) < 0.5) discard;');
  };
  const mesh = new THREE.InstancedMesh(geo, mat, SITES.length);
  const muted = new THREE.Color(css('--ink')), accent = new THREE.Color(css('--accent'));
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), v = new THREE.Vector3(), sc = new THREE.Vector3(), c = new THREE.Color();
  const apply = () => {
    SITES.forEach(([x, z], i) => {
      mesh.setMatrixAt(i, m.compose(v.set(x, groundY(x, z), z), q, sc.set(1, 0.001 + pins[i].s, 1)));
      mesh.setColorAt(i, c.lerpColors(muted, accent, pins[i].on));
    });
    mesh.instanceMatrix.needsUpdate = true;
    mesh.instanceColor.needsUpdate = true;
  };
  apply(); // before the first render: setColorAt creates instanceColor, which the shader must see when compiled
  mesh.onBeforeRender = apply;
  mesh.frustumCulled = false; // instances move; the geometry's bounds don't follow them
  return mesh;
}
```
In `enter` (Excerpt, `examples/showcase/slides.js`): the state, the mesh once Three is there,
the pins rising.
```js
const pins = (ctx.pins = SITES.map(() => ({ s: 0, on: 0 })));
ctx.useThree().then(({ THREE, scene }) => scene.add(sitePins(THREE, pins, u)));
.to(pins, { s: 1, duration: 0.8, stagger: 0.12, ease: 'power3.out' }, 0.8);
```
`groundY(x, z)` is the terrain's height formula in JS, so markers sit on the shaded ground.
Cost: one draw call whatever the count; per-frame CPU is the loop over instances (fine to
~10 000; beyond, update only when state changes).

## 16. Particles that morph (one point = one item)

Serves: many items becoming one structure (1 240 sensors in four formats → one grid). Each
point is a real item when the count is honest. Two position attributes, one `uMorph` uniform
scrubbed by the step with `ease: 'none'`; each point has its own delay so the morph ripples.
Source: `examples/showcase/slides.js` (slide `capteurs`; the shader is in `3d.md`)
```js
const { start, end, delay } = sensorLayout();
const g = new THREE.BufferGeometry();
g.setAttribute('position', new THREE.BufferAttribute(start, 3));
g.setAttribute('aEnd', new THREE.BufferAttribute(end, 3));
g.setAttribute('aDelay', new THREE.BufferAttribute(delay, 1));
```
and the step (`examples/showcase/slides.js`):
```js
tl.to(ctx.u.uMorph, { value: 1, duration: 2.4, ease: 'none' }, 0)
```
Cost: vertex work per point plus small fragment work per point sprite; see the budget above.

## 17. Animated architecture diagram

Serves: systems, flows, who plugs into what. Layers appear bottom-up, sources plug in on a
click, flows run along edges, `focus()` narrows the talk. Guide and API: `diagrams.md`.
Cost: paint of the edges while drawing, low; flows are a few moving dots.

## 18. Ambient loop

Serves: life in a scene that is the slide's world (the swell, the river's flow), slow and away
from text. Always `ctx.loop`; never in `tl`. A ≥ 8 s cycle; amplitude ≤ 20 % of the main motion.
Source: `examples/demo/slides.js`
```js
ctx.loop(gsap.to(uniforms.uTime, { value: Math.PI * 2 * 100, duration: 1000, repeat: -1, ease: 'none' }));
```
Cost: whatever the scene costs per frame, for as long as the slide is shown: it is the budget.
