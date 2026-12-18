# Techniques: the ambition catalog

Every technique below runs in `examples/showcase/` or `examples/demo/` and passes `check`. For
each: when it serves the message, when it doesn't, the code, and what it costs. Costs were
measured in headless Chromium with **software WebGL (SwiftShader)** at 1920×1080, median / 90th
percentile frame time: 16.7 ms is a full 60 fps frame. A real GPU is 5–20× faster on WebGL; DOM
and SVG costs are similar.

Pick at most one hero technique per slide. The test: say in one sentence what the motion
*shows* ("the four clusters become one grid: one data model"). No sentence, no technique.

| need | technique | slide |
|---|---|---|
| a headline lands | SplitText lines / chars | showcase 5, demo 1 |
| a list is re-ordered, regrouped, filtered | Flip | showcase 5 |
| a network, a route, a boundary appears | SVG stroke drawing | showcase 6 |
| a zone spreads from a point | SVG mask | showcase 6 |
| a shape becomes another (today → target) | path morph | showcase 6 |
| a projection after the actuals | clip reveal | showcase 7 |
| a figure | count-up | showcase 3, 7; demo 4 |
| a chart builds in reading order | nested timelines | showcase 7 |
| layers of a system | CSS 3D exploded stack | showcase 8 |
| an architecture | Diagram (`diagrams.md`) | showcase 4 |
| a territory, a terrain, a field | Three.js shader | showcase 1–2, demo 1 |
| a tour of places, click by click | choreographed camera | showcase 2 |
| many items become one structure | particles morph | showcase 3 |

## 1. SplitText line-mask reveal

Serves: titles and quotes; the line rises out of a mask like a typeset slug. Not for body text
or anything read while it moves. Rule: line-height ≥ 1.2 or descenders are clipped (`check`
flags it). Splitting again on the next visit replaces the previous split.
Source: `examples/showcase/slides.js` (helper used by every slide)
```js
const lines = (el) => SplitText.create(el, { type: 'lines', mask: 'lines' }).lines;
tl.from(lines(q('.display')), { yPercent: 100, duration: 0.9, stagger: 0.1, ease: 'power4.out' })
```
Cost: none measurable (one transform per line, 16.7 ms).

## 2. SplitText characters

Serves: one short headline that is the slide's statement; chars rise in reading order. Keep the
total stagger under ~0.6 s (40 chars × 0.012 s). Not on two headlines in a row.
Source: `examples/showcase/slides.js` (slide `chantiers`)
```js
const { chars } = SplitText.create(q('.title'), { type: 'lines,chars', mask: 'lines' });
tl.from(chars, { yPercent: 110, duration: 0.7, stagger: 0.012, ease: 'power4.out' })
```
Cost: 16.7 ms with ~45 chars. Hundreds of chars on screen: split by words instead.

## 3. Flip: one layout becomes another

Serves: the same items re-read under a new order or grouping (by theme → by gain, by country →
by status). The eye follows each item, so the change itself is the argument. Not for a simple
reveal. Two layouts = two CSS rules keyed on an attribute; the step switches the attribute as a
tween, so going back reverts it. Record the targets' `style` first: a reverted Flip otherwise
leaves its start offsets inline. Fade small labels during the crossing.
Source: `examples/showcase/slides.js` (slide `chantiers`); CSS in `examples/showcase/deck.css`
```js
const state = Flip.getState(cards);
tl.set(cards, { attr: { style: (i) => cards[i].getAttribute('style') }, immediateRender: true });
tl.set(grid, { attr: { 'data-layout': 'ranked' }, immediateRender: true });
tl.add(Flip.from(state, { duration: 1.1, ease: 'power3.inOut', stagger: 0.05 }), 0)
  .fromTo(grid.querySelectorAll('span, em'), { opacity: 0 }, { opacity: 1, duration: 0.4, ease: 'power2.out' }, 0.9);
```
Source: `examples/showcase/deck.css`
```css
.cards[data-layout="ranked"] { display: flex; flex-direction: column; gap: var(--s-2); }
.cards[data-layout="ranked"] .card { order: var(--rank); grid-template-columns: 560px 200px 1fr; align-items: center; padding: 12px var(--s-3); }
```
Load `vendor/Flip.min.js` and `gsap.registerPlugin(SplitText, Flip)`. Cost: 16.7 ms for 6
cards (Flip animates width/height: keep it under ~30 elements).

## 4. Nested timelines

Serves: anything built in parts (axes, then series, then annotation). Each part is a function
returning its own timeline; the slide places them with the position parameter. Parts stay
readable and reusable, and the whole still reverts and finishes as one.
Source: `examples/showcase/slides.js` (slide `rendement`)
```js
function drawSeries(svg, duration) {
  const t = gsap.timeline();
  t.from(line, { strokeDashoffset: 1, autoRound: false, duration, ease: 'none' });
  [...dots.children].forEach((c, i) => {
    t.from(c, { scale: 0, transformOrigin: '50% 50%', duration: 0.3, ease: 'back.out(2.5)' }, (i / (YIELD.length - 1)) * duration);
  });
  return t;
}
tl.from(lines(q('.title')), { yPercent: 100, duration: 0.8, ease: 'power4.out' })
  .add(axes(svg), 0.2)
  .add(drawSeries(svg, 1.6), 0.5)
  .add(countUp(q('.count')[0], 1.6), 0.5)
```
Cost: none. Sync rule: an event inside the series (each dot) is placed at the time the stroke
reaches it (`i / (n - 1) * duration` with a linear draw).

## 5. Count-up

Serves: one figure the audience should feel growing (1 240 sensors, 78,6 %). Let it land before
speaking. Format with `Intl.NumberFormat('fr-FR')` (narrow spaces, comma decimals).
Source: `examples/showcase/slides.js`
```js
function countUp(el, duration = 1.6) {
  const n = { v: 0 }, to = +el.dataset.to, f = fmt(+el.dataset.dec || 0);
  return gsap.fromTo(n, { v: 0 }, { v: to, duration, ease: 'power3.out', onUpdate: () => { el.textContent = f.format(n.v); } });
}
```
Keep the final text in the HTML (`<span class="count" data-to="1240">1 240</span>`): it is
what reduced motion, export and the checks see. Cost: none.

## 6. SVG stroke drawing

Serves: things that exist as lines: rivers, routes, cables, timelines, a chart's series.
`pathLength="1"` in the HTML and `stroke-dasharray: 1 1` in CSS, then tween
`strokeDashoffset` from 1. **`autoRound: false`**, or GSAP rounds the value to 0 or 1 px and
the line pops instead of drawing.
Source: `examples/showcase/slides.js` (slide `reseau`)
```js
.from(q('.river'), { strokeDashoffset: 1, autoRound: false, duration: 1.4, stagger: 0.12, ease: 'power2.inOut' }, 0.2)
```
Dashed lines already use their dasharray: reveal them with a clip (§9) or a mask, as
`runtime/diagram.js` does for dashed edges. Cost: 16.7 ms for 6 paths under a filter.

## 7. SVG mask reveal

Serves: something spreading from a point (coverage, influence, contamination, a rollout). The
mask is a white shape; animate its geometry, not the content.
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
Cost: 16.7 ms on a 960×860 region. Masks repaint their content each frame: keep the masked
content simple (a hatch pattern, not a photo plus filters).

## 8. Path morph

Serves: a state becoming another state of the same thing (today's zone → 2030's, a curve
before/after). GSAP interpolates `d` number by number, so both paths need the **same command
list**: generate them with one function (same point count). For arbitrary shapes you would need
MorphSVGPlugin, which is not shipped.
Source: `examples/showcase/slides.js` (slide `reseau`)
```js
function blob({ cx, cy, rx, ry, rot, w }, n = 96) {
  return 'M' + pts.map((p) => p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join(' L') + ' Z';
}
tl.to(q('.zone-fill, .zone-line'), { attr: { d: blob(ZONE_2030) }, duration: 1.4, ease: 'power2.inOut' })
```
Set the start `d` with `setAttribute` in `enter`; the step's tween reverts to it. Cost: 16.7 ms
(two 96-point paths).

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
Cost: none.

## 10. SVG filter

Serves: a hand-inked, cartographic feel on a few lines (rivers on a map). Static use only: a
filter re-renders whenever its content changes, so never on an element animated every frame
for long, never on large areas, never animated `stdDeviation` / `scale`.
Source: `examples/showcase/index.html`
```html
<filter id="ink" x="-5%" y="-5%" width="110%" height="110%">
  <feTurbulence type="fractalNoise" baseFrequency="0.035" numOctaves="2" seed="7"/>
  <feDisplacementMap in="SourceGraphic" scale="6"/>
</filter>
```
Applied with `<g class="rivers" filter="url(#ink)">`. Cost: 16.7 ms while 6 paths draw under
it; a full-screen filter would not hold.

## 11. CSS 3D exploded stack

Serves: layers of a system shown as physical planes (platform layers, a tech stack); a step
lifts the layer being discussed. The tilt lives in CSS on a wrapper with
`transform-style: preserve-3d`; GSAP animates only `z` (translateZ) and colours. Text on the
planes needs horizontal padding (glyph overhang trips the overflow check). Not for more than
~5 planes, not for content that must be read at length.
Source: `examples/showcase/deck.css`
```css
.stack3d { width: 640px; height: 720px; perspective: 2400px; display: grid; place-items: center; }
.tilt { position: relative; width: 480px; height: 320px; transform: rotateX(58deg) rotateZ(-38deg); transform-style: preserve-3d; }
.plane.p2 { transform: translateZ(180px); }
```
Source: `examples/showcase/slides.js` (slide `socle`)
```js
.from(q('.plane'), { z: 0, opacity: 0, duration: 1, stagger: 0.12, ease: 'power3.out' }, 0.2)
tl.to(planes, { borderColor: (j) => (j === i ? css('--accent') : css('--hair')), duration: 0.5 }, 0)
  .to(planes[i], { z: `+=${60}`, duration: 0.6, ease: 'power3.out' }, 0)
```
Cost: 16.7 ms (3 composited planes).

## 12. Three.js custom shader

Serves: a territory, a terrain, a field of values that is the subject (the basin, the sea, a
heat map in space). The demo's swell (lines moved in the vertex shader) and the showcase's
contour terrain (iso-lines drawn per pixel by the fragment shader) are the two patterns. Full
code and rules in `3d.md`. Cost: demo swell 16.7 ms; contour terrain 33 ms at half resolution
with a 120×120 grid (83 ms at full resolution, 220×220: too heavy, see `3d.md` budget).

## 13. Choreographed camera, click by click

Serves: a tour of places (upstream, downstream, overview). One stop per step: the camera
flies, the stop's region lights up in the shader, its caption appears. The camera is a plain
object tweened by the step; `scene.onBeforeRender` applies it, so reverting a step flies back.
Source: `examples/showcase/slides.js` (slide `bassin`)
```js
const STOPS = [
  { cam: { x: -6.5, y: 4.2, z: 1.5, tx: -5.2, ty: 0.4, tz: -5.5 }, focus: { x: -3.6, y: -6 }, r: 3.4 },
];
steps: STOPS.map((stop, i) => (tl, ctx) => {
  tl.to(ctx.cam, { ...stop.cam, duration: 2, ease: 'power2.inOut' }, 0)
    .to(ctx.u.uFocus.value, { x: stop.focus.x, y: stop.focus.y, duration: 2, ease: 'power2.inOut' }, 0)
    .to(ctx.u.uFocusR, { value: stop.r, duration: 1.2, ease: 'power2.out' }, 0.6)
```
Cost: same as the scene; camera moves are free. Ease in-out, ~2 s: a camera never snaps.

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
Cost: one scene build per slide (~100 ms once, at the slide's start).

## 15. Particles that morph (one point = one item)

Serves: many items becoming one structure (1 240 sensors in four formats → one grid). Each
point is a real item when the count is honest. Two position attributes, one `uMorph` uniform
scrubbed by the step with `ease: 'none'`; each point has its own delay so the morph ripples.
Source: `examples/showcase/slides.js` (slide `capteurs`)
```js
g.setAttribute('aEnd', new THREE.BufferAttribute(end, 3));
g.setAttribute('aDelay', new THREE.BufferAttribute(delay, 1));
tl.to(ctx.u.uMorph, { value: 1, duration: 2.4, ease: 'none' }, 0)
```
Shader in `3d.md`. Cost: 1 240 points 16.7 / 33 ms. Up to ~20 000 points stays cheap on a GPU;
on software GL keep it under ~5 000. Many identical *meshes* (not points) would call for
`THREE.InstancedMesh`; the showcase has no example yet, so prefer points.

## 16. Animated architecture diagram

Serves: systems, flows, who plugs into what. Layers appear bottom-up, sources plug in on a
click, flows run along edges, `focus()` narrows the talk. Guide and API: `diagrams.md`.
Cost: 16.7 ms with 9 edges and 4 flows.

## 17. Ambient loop

Serves: life in a scene that is the slide's world (the swell, the river's flow), slow and away
from text. Always `ctx.loop`; never in `tl`. A ≥ 8 s cycle; amplitude ≤ 20 % of the main motion.
Source: `examples/demo/slides.js`
```js
ctx.loop(gsap.to(uniforms.uTime, { value: Math.PI * 2 * 100, duration: 1000, repeat: -1, ease: 'none' }));
```
Cost: whatever the scene costs per frame, all the time the slide is shown: budget it.
