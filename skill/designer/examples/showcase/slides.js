// Bassin de la Sorre: the Designer showcase. One advanced technique per slide, each one carrying
// the slide's point. Entrances ease out (power3/power4), 0.5-0.9 s; camera moves ease in-out.
// Three.js pattern used throughout: the timeline tweens PLAIN state (camera, uniforms) created
// synchronously in enter(); scene.onBeforeRender copies it into the camera on every render.
// So steps work before Three.js has loaded, finish() lands them, going back reverts them, and
// seeking a paused timeline (capture.mjs) shows the right camera.
gsap.registerPlugin(SplitText, Flip);

const css = (name) => getComputedStyle(document.documentElement).getPropertyValue(name).trim();
// Line-mask reveal. Splitting again on the next visit replaces the previous split (no nesting).
const lines = (el) => SplitText.create(el, { type: 'lines', mask: 'lines' }).lines;
const fmt = (dec = 0) => new Intl.NumberFormat('fr-FR', { minimumFractionDigits: dec, maximumFractionDigits: dec });

// Count a number up inside el, from data-from (default 0) to data-to, data-dec decimals.
// A rate counts from a real value (the series' first point), never through impossible ones.
function countUp(el, duration = 1.6) {
  const n = { v: 0 }, from = +el.dataset.from || 0, to = +el.dataset.to, f = fmt(+el.dataset.dec || 0);
  return gsap.fromTo(n, { v: from }, { v: to, duration, ease: 'power3.out', onUpdate: () => { el.textContent = f.format(n.v); } });
}

// ---- Three.js helpers ---------------------------------------------------------------------------

// THREE.Color holds linear values; a raw ShaderMaterial writes straight to the sRGB canvas.
const srgb = (THREE, hex) => new THREE.Color(hex).convertLinearToSRGB();

// Camera rig: plain numbers the timelines can tween, applied to the real camera every frame.
const rig = (cam, camera) => { camera.position.set(cam.x, cam.y, cam.z); camera.lookAt(cam.tx, cam.ty, cam.tz); };

// HTML labels pinned to 3D points (3d.md, step 5). Every render projects each anchor to stage px
// and moves its label there; a label whose anchor leaves the frame hides. deck.css repeats the
// final camera's left/top: the still, the PDF and reduced motion (no Three.js) keep them there.
function pinLabels(THREE, camera, els, anchors) {
  const v = new THREE.Vector3();
  return () => {
    camera.updateMatrixWorld(); // rig() just moved it
    els.forEach((el, i) => {
      v.set(...anchors[i]).project(camera);
      const x = (v.x + 1) * 960, y = (1 - v.y) * 540;
      el.style.left = `${Math.round(x)}px`;
      el.style.top = `${Math.round(y)}px`;
      el.style.visibility = v.z < 1 && x > 120 && x < 1800 && y > 100 && y < 1040 ? '' : 'hidden'; // '' keeps the slide's own visibility
    });
  };
}

// ---- 1-2. The basin: a terrain drawn as contour lines by a fragment shader ---------------------

// The river's course, shared by both shaders: the vertex shader carves the valley, the fragment
// shader draws the river per pixel (per vertex, it would show the mesh's stair steps).
const RIVER = /* glsl */ `float riverX(float z) { return 1.6 * sin(z * 0.35) + 0.6 * sin(z * 0.9 + 1.0); }`;

const TERRAIN_VS = /* glsl */ `
  varying vec2 vXZ;
  varying float vH;
  varying float vDepth;
  ${RIVER}
  void main() {
    vec3 p = position;
    float d = p.x - riverX(p.z);
    float valley = 1.0 - exp(-d * d / 3.0);
    float hills = 0.55 * sin(p.x * 0.45 + 0.3) * cos(p.z * 0.38) + 0.25 * sin(p.x * 1.1 + p.z * 0.7) + 0.12 * sin(p.x * 2.3 - p.z * 1.9);
    p.y = 1.5 * valley * (1.0 + hills) + 0.2 * hills;
    vXZ = p.xz; vH = p.y;
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    vDepth = -mv.z;
    gl_Position = projectionMatrix * mv;
  }`;

// A stage rectangle (x0, y0, x1, y1, in CSS px of the 1920x1080 stage) kept free of 3D, so text
// never sits on live lines. Shared by the terrain and the markers.
const CLEAR = /* glsl */ `
  uniform vec4 uClear; uniform float uDpr;
  // 0 inside the rectangle, 1 beyond 96 px outside it
  float outside(vec4 r) {
    vec2 p = vec2(gl_FragCoord.x, 1080.0 * uDpr - gl_FragCoord.y) / uDpr; // stage px, y down
    vec2 d = max(r.xy - p, p - r.zw);
    return smoothstep(0.0, 96.0, max(d.x, d.y));
  }`;

const TERRAIN_FS = /* glsl */ `
  uniform vec3 uInk; uniform vec3 uAccent;
  uniform vec2 uFocus; uniform float uFocusR; uniform float uReveal; uniform float uTime;
  varying vec2 vXZ; varying float vH; varying float vDepth;
  ${RIVER}
  ${CLEAR}
  // anti-aliased iso-line of k every 1.0; fw = fwidth(k), the line is about w pixels wide
  float iso(float k, float fw, float w) { return 1.0 - min(abs(fract(k - 0.5) - 0.5) / (fw * w), 1.0); }
  void main() {
    float k = vH * 7.0, fw = fwidth(k);                              // one derivative for every line
    float minor = iso(k, fw, 0.7) * 0.4;
    float major = iso(k / 5.0, fw / 5.0, 1.1);
    float rd = abs(vXZ.x - riverX(vXZ.y));
    float flow = smoothstep(0.2, 0.8, abs(fract(vXZ.y * 0.4 + uTime * 0.1) * 2.0 - 1.0));
    float river = (1.0 - smoothstep(0.05, 0.11, rd)) * (0.75 + 0.25 * flow);
    float focus = 1.0 - smoothstep(uFocusR * 0.8, uFocusR, distance(vXZ, uFocus));
    float a = max(max(minor, major) * smoothstep(0.12, 0.4, rd), river); // flat valley floor: no jagged iso-lines
    a *= smoothstep(12.0, 8.5, max(abs(vXZ.x), abs(vXZ.y)));      // soft square edge
    a *= smoothstep(26.0, 10.0, vDepth);                             // fog with distance
    a *= 1.0 - smoothstep(0.25, 0.5, fw);                             // lines denser than ~2 px: fade, no moire
    a *= 1.0 - smoothstep(uReveal * 17.0 - 2.0, uReveal * 17.0, length(vXZ)); // reveal from the centre
    a *= outside(uClear);                                            // text stays on calm ground
    vec3 c = mix(uInk, uAccent, max(focus, step(0.5, river)));
    gl_FragColor = vec4(c, a);
  }`;

// Every pixel runs the contour shader: render at RES of the stage size, CSS scales it up.
const RES = 0.5;

// Uniforms are plain objects: they exist before Three.js loads, so timelines can tween them.
const terrainUniforms = (clear = { x: -1e4, y: -1e4, z: -1e4, w: -1e4 }) => ({
  uInk: { value: null }, uAccent: { value: null }, uTime: { value: 0 }, uClear: { value: clear }, uDpr: { value: RES },
  uFocus: { value: { x: -3.6, y: -6 } }, uFocusR: { value: 0.01 }, uReveal: { value: 0 }, // three takes any {x, y} for a vec2
});

function terrain(THREE, u) {
  const g = new THREE.PlaneGeometry(24, 24, 120, 120).rotateX(-Math.PI / 2);
  u.uInk.value = srgb(THREE, css('--muted'));
  u.uAccent.value = srgb(THREE, css('--accent'));
  const mat = new THREE.ShaderMaterial({ uniforms: u, vertexShader: TERRAIN_VS, fragmentShader: TERRAIN_FS, transparent: true, depthWrite: false });
  return new THREE.Mesh(g, mat);
}

// Starts the scene once Three.js is there.
function basinScene(ctx, u, cam, anchors) {
  ctx.useThree().then(({ THREE, renderer, scene, camera }) => {
    renderer.setPixelRatio(RES);
    renderer.setSize(1920, 1080, false);
    scene.add(terrain(THREE, u));
    const pin = pinLabels(THREE, camera, ctx.el.querySelectorAll('.pin'), anchors);
    scene.onBeforeRender = () => { rig(cam, camera); pin(); }; // every render, whatever moves cam
    ctx.loop(gsap.to(u.uTime, { value: 1000, duration: 1000, repeat: -1, ease: 'none' })); // the river's slow flow
  });
}

// A point on the river's course, z upstream (negative) to downstream.
const onRiver = (z) => [riverX(z), groundY(riverX(z), z) + 0.1, z];

// The cover ends where the basin slide starts: the cut between the two slides is invisible.
const COVER_END = { x: 0, y: 3.2, z: 9.5, tx: 0, ty: 3.6, tz: -2 };

/* SKETCH cover · true 3D, a contour terrain under the title
   glance: one river runs through the whole basin
   simple: the terrain in contour lines, the river in the accent, the title on calm ground
   rich: river in coral = the shared resource (brief: four régies, one river);
         the camera dolly lands on the view slide 2 starts from (continuity)
   labels: "La Sorre" pinned on the river, "Relief en courbes" on a hill (projected, pills + leaders)
   [ meta · title · lead ]                    Données d'exemple
            ~~ contours ~~  [Relief en courbes]
     [La Sorre] ╲ river (coral) ~~ contours ~~
   build: title lines · lead · terrain reveal from the centre + dolly · labels when it lands */
Deck.slide('cover', {
  enter(tl, ctx) {
    const q = gsap.utils.selector(ctx.el);
    const u = terrainUniforms({ x: 120, y: 560, z: 1000, w: 800 }); // the title's last line and the lead
    const cam = { x: 0, y: 6, z: 16, tx: 0, ty: 3.6, tz: -2 };
    basinScene(ctx, u, cam, [onRiver(-4.2), [5, groundY(5, -5) + 0.1, -5]]); // labels: La Sorre, the relief
    tl.from(lines(q('.display')), { yPercent: 100, duration: 0.9, stagger: 0.1, ease: 'power4.out' })
      .from(q('.cover-text .meta'), { opacity: 0, y: 12, duration: 0.5, ease: 'power3.out' }, 0.15)
      .from(q('.lead'), { opacity: 0, y: 16, duration: 0.6, ease: 'power3.out' }, 0.35)
      .from(q('.tag'), { opacity: 0, duration: 0.6, ease: 'power2.out' }, 0.6)
      .to(u.uReveal, { value: 1, duration: 2.6, ease: 'power2.out' }, 0.2)
      .to(cam, { ...COVER_END, duration: 3.2, ease: 'power2.inOut' }, 0)
      .from(q('.pin'), { opacity: 0, duration: 0.5, stagger: 0.1, ease: 'power2.out' }, 2.8); // once the camera lands
  },
  still(ctx) { ctx.el.querySelector('.still').hidden = false; },
});

// The terrain's height in JS, the same formula as TERRAIN_VS: markers sit on the ground.
const riverX = (z) => 1.6 * Math.sin(z * 0.35) + 0.6 * Math.sin(z * 0.9 + 1.0);
function groundY(x, z) {
  const d = x - riverX(z), valley = 1 - Math.exp(-d * d / 3);
  const hills = 0.55 * Math.sin(x * 0.45 + 0.3) * Math.cos(z * 0.38) + 0.25 * Math.sin(x * 1.1 + z * 0.7) + 0.12 * Math.sin(x * 2.3 - z * 1.9);
  return 1.5 * valley * (1 + hills) + 0.2 * hills;
}

// The four régies as one InstancedMesh: one draw call, one matrix and one colour per instance.
// State is plain ({ s: height 0..1, on: muted..accent 0..1 }), applied before each render.
const SITES = [[-4.6, -7.2], [-2.2, -4.6], [2.2, 2.2], [4.6, 4.4]]; // Haut-Sorre, Coteaux, Vallée, Confluence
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

// One stop per click: the camera flies, the contour lines of the stop turn coral, its caption
// lights, its régies' pins turn coral.
const STOPS = [
  { cam: { x: -6.5, y: 4.2, z: 1.5, tx: -5.2, ty: 0.4, tz: -5.5 }, focus: { x: -3.6, y: -6 }, r: 3.4, on: [1, 1, 0, 0] },
  { cam: { x: 7.5, y: 3.8, z: 9.5, tx: 2.2, ty: 0.3, tz: 1.5 }, focus: { x: 3.4, y: 3.2 }, r: 3.6, on: [0, 0, 1, 1] },
  { cam: { x: -2.5, y: 15, z: 4.5, tx: -2.5, ty: 0, tz: 0 }, focus: { x: 0, y: 0 }, r: 30, on: [1, 1, 1, 1] },
];

/* SKETCH bassin · the same terrain, one camera stop per click
   glance: two upstream régies, two downstream, one basin
   simple: the terrain with four pins, the panel listing the three stops
   rich: pins turn coral per stop = which régies the stop is about (brief: amont 9 800, aval 31 400 abonnés);
         contour focus circle = the area of the stop; last stop from above = the whole basin
   labels: each pin named by a projected label that follows the camera; the panel names each stop
   [ panel: title · Amont · Aval · Ensemble ] |  terrain, camera flies
                                              |   [Coteaux]┆   [Vallée]┆   [Confluence]┆
   build: pins rise · labels · stop 1 amont · stop 2 aval · stop 3 top view */
Deck.slide('bassin', {
  enter(tl, ctx) {
    const q = gsap.utils.selector(ctx.el);
    // Custom state lives on ctx (a fresh object per visit): the steps read ctx.cam, ctx.u, ctx.pins.
    const u = (ctx.u = terrainUniforms({ x: 0, y: 960, z: 1920, w: 1200 })); // the foot band
    u.uReveal.value = 1;
    const cam = (ctx.cam = { ...COVER_END });
    const pins = (ctx.pins = SITES.map(() => ({ s: 0, on: 0 })));
    basinScene(ctx, u, cam, SITES.map(([x, z]) => [x, groundY(x, z) + 0.75, z])); // a label on each pin's head
    ctx.useThree().then(({ THREE, scene }) => scene.add(sitePins(THREE, pins, u)));
    tl.to(cam, { tx: -2.6, x: -2.6, ty: 1.2, duration: 1.4, ease: 'power2.inOut' }, 0) // make room for the panel
      .from(q('.panel'), { xPercent: -8, opacity: 0, duration: 0.8, ease: 'power3.out' }, 0.2)
      .from(lines(q('.title')), { yPercent: 100, duration: 0.8, stagger: 0.08, ease: 'power4.out' }, 0.3)
      .to(pins, { s: 1, duration: 0.8, stagger: 0.12, ease: 'power3.out' }, 0.8)
      .from(q('.pin'), { opacity: 0, duration: 0.5, stagger: 0.12, ease: 'power2.out' }, 1.2);
  },
  steps: STOPS.map((stop, i) => (tl, ctx) => {
    const items = ctx.el.querySelectorAll('.tour li');
    tl.to(ctx.cam, { ...stop.cam, duration: 2, ease: 'power2.inOut' }, 0)
      .to(ctx.u.uFocus.value, { x: stop.focus.x, y: stop.focus.y, duration: 2, ease: 'power2.inOut' }, 0)
      .to(ctx.u.uFocusR, { value: stop.r, duration: 1.2, ease: 'power2.out' }, 0.6)
      .to(ctx.pins, { on: (j) => stop.on[j], duration: 0.6, ease: 'power2.out' }, 0.8)
      .to(items[i], { opacity: 1, borderLeftColor: css('--accent'), duration: 0.6, ease: 'power3.out' }, 0.4);
    if (i) tl.to(items[i - 1], { borderLeftColor: css('--hair'), duration: 0.6 }, 0.4);
  }),
  still(ctx) { ctx.el.querySelector('.still').hidden = false; },
});

// ---- 3. Sensors: 1 240 points, four clusters morph into one grid --------------------------------

const REGIES = [410, 380, 270, 180]; // sensors per régie, 1 240 in all

// Start: each régie its own "format" (blob, ring, lattice, spiral). End: one 40-column grid,
// a block of rows per régie.
function sensorLayout() {
  const n = REGIES.reduce((a, b) => a + b), start = new Float32Array(n * 3), end = new Float32Array(n * 3);
  const delay = new Float32Array(n);
  const centres = [[-2.2, 1.5], [2.3, 1.7], [-2.1, -1.6], [2.4, -1.5]];
  // grid rows where each régie's block starts: its own rows, one empty row between blocks
  const row0 = REGIES.map((_, r) => REGIES.slice(0, r).reduce((a, c) => a + Math.ceil(c / 40) + 1, 0));
  let k = 0;
  const rnd = (s) => { const x = Math.sin(s * 127.1) * 43758.5453; return x - Math.floor(x); }; // deterministic
  REGIES.forEach((count, r) => {
    const [cx, cy] = centres[r];
    for (let i = 0; i < count; i++, k++) {
      const t = i / count, a = rnd(k + 1) * Math.PI * 2, s = rnd(k + 7);
      let x, y;
      if (r === 0) { const rad = Math.sqrt(-2 * Math.log(1 - s * 0.999)) * 0.45; x = Math.cos(a) * rad; y = Math.sin(a) * rad; }
      else if (r === 1) { const rad = 1.05 + (s - 0.5) * 0.18; x = Math.cos(t * 6.283) * rad; y = Math.sin(t * 6.283) * rad * 0.8; }
      else if (r === 2) { x = ((i % 18) - 8.5) * 0.13 + ((i / 18) | 0) * 0.05; y = (((i / 18) | 0) - 7) * 0.13; }
      else { const th = t * 4 * Math.PI, rad = 0.15 + t * 1.0; x = Math.cos(th) * rad; y = Math.sin(th) * rad; }
      start.set([cx + x, cy + y, (rnd(k + 3) - 0.5) * 0.6], k * 3);
      end.set([((i % 40) - 19.5) * 0.15, (17.5 - row0[r] - ((i / 40) | 0)) * 0.14, 0], k * 3);
      delay[k] = (i % 40) / 40 * 0.5 + rnd(k + 11) * 0.5;
    }
  });
  return { n, start, end, delay };
}

const POINTS_VS = /* glsl */ `
  attribute vec3 aEnd; attribute float aDelay;
  uniform float uMorph; uniform float uTime; uniform float uSize;
  varying float vT;
  void main() {
    float t = clamp((uMorph - aDelay * 0.4) / 0.6, 0.0, 1.0);
    t = t * t * (3.0 - 2.0 * t);
    vec3 p = mix(position, aEnd, t);
    p.xy += (1.0 - t) * 0.035 * vec2(sin(uTime + aDelay * 40.0), cos(uTime * 0.8 + aDelay * 30.0)); // drift until it lands
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mv;
    gl_PointSize = uSize / -mv.z;
    vT = t;
  }`;

const POINTS_FS = /* glsl */ `
  uniform vec3 uFrom; uniform vec3 uTo;
  varying float vT;
  void main() {
    vec2 c = gl_PointCoord - 0.5;
    if (dot(c, c) > 0.25) discard; // round points
    gl_FragColor = vec4(mix(uFrom, uTo, vT), 1.0);
  }`;

/* SKETCH capteurs · 1 240 points, one per sensor
   glance: four data formats become one grid
   simple: the count, four clouds of points, then one grid
   rich: one point = one sensor (brief: 1 240); cloud shapes = the four formats;
         grid blocks sized by each régie's count (410 · 380 · 270 · 180)
   labels: the count and the lead in the panel; each block named by a projected label on the click
   [ panel: 1 240 · capteurs · after ]   ∴∴ ◯ ▦ @   →   ▤▤▤▤ [Haut-Sorre]
                                                       ▤▤▤  [Coteaux] ...
   build: count up · clouds drift · click: morph to the grid · after text · block labels */
Deck.slide('capteurs', {
  enter(tl, ctx) {
    const q = gsap.utils.selector(ctx.el);
    const u = (ctx.u = { uMorph: { value: 0 }, uTime: { value: 0 }, uSize: { value: 52 }, uFrom: { value: null }, uTo: { value: null } });
    const cam = (ctx.cam = { x: 0, y: 0, z: 10.5, tx: 0, ty: 0, tz: 0 });
    ctx.useThree().then(({ THREE, scene, camera }) => {
      const { start, end, delay } = sensorLayout();
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(start, 3));
      g.setAttribute('aEnd', new THREE.BufferAttribute(end, 3));
      g.setAttribute('aDelay', new THREE.BufferAttribute(delay, 1));
      u.uFrom.value = srgb(THREE, css('--muted'));
      u.uTo.value = srgb(THREE, css('--accent-2'));
      const points = new THREE.Points(g, new THREE.ShaderMaterial({ uniforms: u, vertexShader: POINTS_VS, fragmentShader: POINTS_FS }));
      points.position.x = 3.4;
      scene.add(points);
      // a label left of each régie's block of rows in the final grid (sensorLayout's end layout)
      const pin = pinLabels(THREE, camera, ctx.el.querySelectorAll('.pin'), REGIES.map((c, r) => {
        const row0 = REGIES.slice(0, r).reduce((a, k) => a + Math.ceil(k / 40) + 1, 0);
        return [-19.5 * 0.15 - 0.2 + points.position.x, (17.5 - row0 - (Math.ceil(c / 40) - 1) / 2) * 0.14, 0];
      }));
      scene.onBeforeRender = () => { rig(cam, camera); pin(); };
      ctx.loop(gsap.to(u.uTime, { value: 600, duration: 1000, repeat: -1, ease: 'none' })); // drift before the morph
    });
    tl.add(countUp(q('.count')[0], 1.8), 0)
      .from(q('.big'), { y: 24, duration: 1.2, ease: 'power3.out' }, 0)
      .from(q('.panel .lead'), { opacity: 0, y: 16, duration: 0.6, ease: 'power3.out' }, 0.8)
      .from(cam, { z: 13, duration: 2.4, ease: 'power2.out' }, 0);
  },
  steps: [
    (tl, ctx) => {
      tl.to(ctx.u.uMorph, { value: 1, duration: 2.4, ease: 'none' }, 0)
        .to(ctx.cam, { x: 0.6, y: -0.5, duration: 2.4, ease: 'power2.inOut' }, 0)
        .to(ctx.el.querySelector('.after'), { opacity: 1, duration: 0.6, ease: 'power3.out' }, 1.4)
        .to(ctx.el.querySelectorAll('.pin'), { opacity: 1, duration: 0.5, stagger: 0.08, ease: 'power3.out' }, 2.0);
    },
  ],
  still(ctx) { ctx.el.querySelector('.still').hidden = false; },
});

// ---- 4. Architecture: layers first, régies plug in, uses hang off, then the data layer leads ----

const SOURCES = ['haut', 'coteaux', 'vallee', 'confluence'];
const USES = ['elus', 'exploit', 'abonnes'];

/* SKETCH archi · C4 containers: three layers, régies on the left, uses on the right
   glance: every régie and every use goes through the data layer
   simple: régies → three stacked layers → uses, boxes and links
   rich: flows on the régie links = data coming in (brief: four régies);
         the data layer in the accent and taller = the claim; dashed base link = structural, not a flow
   labels: every node names itself; layers carry a sub-line; one link label, "API"
   [Haut-Sorre]──┐   [ Usages  ]──┬→[Élus]
   [Coteaux]─────┼→  [ DONNÉES ]  ├→[Exploitation]
   [Vallée]──────┤   [ Base    ]  └→[Abonnés]
   [Confluence]──┘
   build: layers · amont régies + flows · click: aval régies · click: uses · click: focus on données */
Deck.slide('archi', {
  enter(tl, ctx) {
    const d = (ctx.diagram = Diagram.create(ctx.el, {
      edges: [
        { id: 'infra', from: 'infra', to: 'donnees', dashed: true, arrow: 'none' },
        { id: 'api', from: 'donnees', to: 'usages', label: 'API' },
        ...SOURCES.map((s) => ({ id: 'in-' + s, from: s, to: 'donnees', route: 'orthogonal', toSide: 'left' })),
        ...USES.map((s) => ({ id: 'out-' + s, from: 'usages', to: s, route: 'orthogonal', fromSide: 'right', toSide: 'left' })),
      ],
    }));
    tl.from(lines(ctx.el.querySelector('.title')), { yPercent: 100, duration: 0.8, ease: 'power4.out' });
    d.reveal(tl, ['infra', 'donnees', 'usages'], { from: 'below', stagger: 0.12, at: 0.2 });
    d.draw(tl, ['infra', 'api'], { duration: 0.5, at: '-=0.2' });
    d.reveal(tl, ['haut', 'coteaux'], { from: 'scale', at: '-=0.2' });
    d.draw(tl, ['in-haut', 'in-coteaux'], { at: '-=0.3' });
    // Particles only travel on the drawn part of an edge: flows can start before their edge exists.
    SOURCES.forEach((s) => ctx.loop(d.flow('in-' + s, { count: 2, speed: 180 })));
  },
  steps: [
    (tl, ctx) => {
      ctx.diagram.reveal(tl, ['vallee', 'confluence'], { from: 'scale' });
      ctx.diagram.draw(tl, ['in-vallee', 'in-confluence'], { at: '-=0.3' });
    },
    (tl, ctx) => {
      ctx.diagram.reveal(tl, USES, { from: 'fade', stagger: 0.1 });
      ctx.diagram.draw(tl, USES.map((s) => 'out-' + s), { at: '-=0.4' });
    },
    (tl, ctx) => ctx.diagram.focus(tl, ['donnees', ...SOURCES, ...SOURCES.map((s) => 'in-' + s)]),
  ],
});

// ---- 5. Six projects: SplitText headline, then Flip from "by theme" to "by gain" -----------------

Deck.slide('projets', {
  enter(tl, ctx) {
    const q = gsap.utils.selector(ctx.el);
    const { chars } = SplitText.create(q('.title'), { type: 'lines,chars', mask: 'lines' });
    tl.from(chars, { yPercent: 110, duration: 0.7, stagger: 0.012, ease: 'power4.out' })
      .from(q('.card'), { opacity: 0, y: 24, duration: 0.5, stagger: 0.06, ease: 'power3.out' }, 0.3)
      .from(q('.gain'), { scaleX: 0, transformOrigin: '0 50%', duration: 0.6, stagger: 0.06, ease: 'power3.out' }, 0.6);
  },
  steps: [
    (tl, ctx) => {
      const grid = ctx.el.querySelector('.cards');
      const cards = [...grid.children];
      const state = Flip.getState(cards);
      // Reverting a Flip leaves its start offsets inline: record the cards' own style first, so
      // going back restores it (this set is reverted after the Flip, being added before it).
      tl.set(cards, { attr: { style: (i) => cards[i].getAttribute('style') }, immediateRender: true });
      // The layout change is a tween too (immediateRender: applied now, for Flip to measure it),
      // so going back reverts it with the Flip.
      tl.set(grid, { attr: { 'data-layout': 'ranked' }, immediateRender: true });
      tl.add(Flip.from(state, { duration: 1.1, ease: 'power3.inOut', stagger: 0.05 }), 0)
        // every label sits out the crossing (only the bars travel), so two texts never overlap
        .to(grid.querySelectorAll('b, span, em'), { opacity: 0, duration: 0.15, ease: 'power1.in' }, 0)
        .to(grid.querySelectorAll('b, span, em'), { opacity: 1, duration: 0.4, ease: 'power2.out' }, 1.35); // after the last card lands (1.1 s + 5 × 0.05 s)
    },
  ],
});

// ---- 6. Network map: rivers draw, the zone spreads under a mask, then morphs to 2030 -------------

// Closed outline of n points around (cx, cy). Every call returns the same command list
// (M, n-1 L, Z), so GSAP can tween one d into another number by number.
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
const ZONE_2027 = { cx: 460, cy: 420, rx: 230, ry: 150, rot: 0.62, w: [0.08, 0.06, 0.03] };
const ZONE_2030 = { cx: 540, cy: 500, rx: 400, ry: 230, rot: 0.68, w: [0.05, 0.08, 0.04] };

/* SKETCH reseau · a hand-SVG map, a zone that grows
   glance: interconnecting covers the basin by 2030
   simple: the rivers, the plants, one hatched zone
   rich: zone 2027 hatched = mutual aid today; morph to 2030 = three interconnections (brief);
         the zone line turns coral in 2030
   labels: a legend line per zone state in the panel, its swatch matching the zone
   [ panel: title · legend 2027 · legend 2030 ]   rivers draw ╲ ● plants
                                                  ░░ zone 2027 → ░░░░ zone 2030
   build: rivers draw · plants · zone spreads from the centre · legend · click: morph to 2030 */
Deck.slide('reseau', {
  enter(tl, ctx) {
    const q = gsap.utils.selector(ctx.el);
    q('.zone-fill, .zone-line').forEach((p) => p.setAttribute('d', blob(ZONE_2027)));
    tl.from(lines(q('.title')), { yPercent: 100, duration: 0.8, stagger: 0.08, ease: 'power4.out' })
      // pathLength="1" in the HTML: the dash runs 0..1. autoRound: false, or GSAP rounds it to 0 or 1 px
      .from(q('.river'), { strokeDashoffset: 1, autoRound: false, duration: 1.4, stagger: 0.12, ease: 'power2.inOut' }, 0.2)
      .from(q('.plants circle'), { scale: 0.6, opacity: 0, transformOrigin: '50% 50%', duration: 0.4, stagger: 0.08, ease: 'back.out(2)' }, 1.2)
      .fromTo(q('.spread'), { attr: { r: 0 } }, { attr: { r: 760 }, duration: 1.6, ease: 'power2.inOut' }, 1.5)
      .from(q('.legend.now'), { opacity: 0, y: 12, duration: 0.5, ease: 'power3.out' }, 1.8);
  },
  steps: [
    (tl, ctx) => {
      const q = gsap.utils.selector(ctx.el);
      tl.to(q('.zone-fill, .zone-line'), { attr: { d: blob(ZONE_2030) }, duration: 1.4, ease: 'power2.inOut' })
        .to(q('.zone-line'), { stroke: css('--accent'), duration: 0.6 }, 0.4)
        .to(q('.legend.later'), { opacity: 1, duration: 0.5, ease: 'power3.out' }, 0.6);
    },
  ],
});

// ---- 7. Yield chart: built from data, drawn with nested timelines --------------------------------

const YIELD = [76.1, 76.8, 77.0, 77.9, 77.4, 78.2, 78.0, 78.6]; // 2019-2026
const PROJ = [78.6, 79.8, 81.5, 83.0, 84.0];                    // 2026-2030
const X = (year) => 140 + (year - 2019) * (1400 / 11);
const Y = (v) => 520 - (v - 70) * 24; // 70-90 %, no zero baseline: a line chart reads change
const path = (vals, y0) => vals.map((v, i) => `${i ? 'L' : 'M'}${X(y0 + i).toFixed(1)} ${Y(v).toFixed(1)}`).join(' ');
const NS = 'http://www.w3.org/2000/svg';
const svgEl = (tag, attrs, parent) => {
  const el = document.createElementNS(NS, tag);
  for (const k in attrs) el.setAttribute(k, attrs[k]);
  parent.append(el);
  return el;
};

// Axes once per visit (idempotent): gridlines with labels, year ticks.
function axes(svg) {
  const g = svg.querySelector('.grid');
  g.replaceChildren();
  for (let v = 70; v <= 90; v += 5) {
    svgEl('line', { x1: 140, x2: 1560, y1: Y(v), y2: Y(v) }, g);
    svgEl('text', { x: 112, y: Y(v) + 8, 'text-anchor': 'end' }, g).textContent = `${v}\u202f%`;
  }
  for (const yr of [2019, 2022, 2026, 2030]) svgEl('text', { x: X(yr), y: 584, 'text-anchor': 'middle' }, g).textContent = yr;
  return gsap.timeline().from(g.children, { opacity: 0, duration: 0.4, stagger: 0.02, ease: 'power2.out' });
}

// A sub-timeline: the line draws, each dot lands as the stroke reaches it.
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

/* SKETCH rendement · a line chart against a target
   glance: the yield stays under its target
   simple: the yearly line and the 85 % target
   rich: dots = one value a year (brief: 2019-2026); the KPI counts to 78,6 %;
         dashed projection = 84 % in 2030 with the platform
   labels: target and projection named on their lines; axis values on the gridlines
   [ title ·  78,6 % en 2026 ]
   85 % ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─  Objectif 85 %
         ●──●──●──●──●──●──●──●  ┄┄┄┄ 84 % en 2030
   build: axes · line draws, dots land, count up · target · click: projection */
Deck.slide('rendement', {
  enter(tl, ctx) {
    const q = gsap.utils.selector(ctx.el), svg = q('.chart')[0];
    // Static setup: write the DOM directly. gsap.set() does not render while the global
    // timeline is paused, which is how capture.mjs takes its in-between frames.
    const attrs = (el, a) => { for (const k in a) el.setAttribute(k, a[k]); };
    attrs(q('.target')[0], { d: `M140 ${Y(85)} H1560` });
    attrs(q('.target-label')[0], { x: 1560, y: Y(85) - 16 });
    attrs(q('.proj')[0], { d: path(PROJ, 2026) });
    attrs(q('.proj-label')[0], { x: 1560, y: Y(76.5) + 8 });
    attrs(q('.proj-clip')[0], { x: X(2026) - 10, width: 0 });
    tl.from(lines(q('.title')), { yPercent: 100, duration: 0.8, ease: 'power4.out' })
      .add(axes(svg), 0.2)
      .add(drawSeries(svg, 1.6), 0.5)
      .add(countUp(q('.count')[0], 1.6), 0.5)
      .from(q('.target, .target-label'), { opacity: 0, duration: 0.5 }, 1.9);
  },
  steps: [
    (tl, ctx) => {
      const q = gsap.utils.selector(ctx.el);
      tl.to(q('.proj-clip'), { attr: { width: X(2030) - X(2026) + 20 }, duration: 1.2, ease: 'power2.inOut' })
        .to(q('.proj-label'), { opacity: 1, duration: 0.5, ease: 'power3.out' }, 0.9);
    },
  ],
});

// ---- 8. The ask: the platform as an exploded CSS 3D stack, one layer per decision ----------------

const LIFT = 64; // px of translateZ; the gap between layers (deck.css) is 240

Deck.slide('demande', {
  enter(tl, ctx) {
    const q = gsap.utils.selector(ctx.el);
    tl.from(lines(q('.title')), { yPercent: 100, duration: 0.8, stagger: 0.08, ease: 'power4.out' })
      // each plane rises 80px into its own place, bottom first: GSAP animates z (translateZ) only,
      // the tilt lives in CSS. Starting them all at z 0 would pile their labels on each other.
      .from(q('.plane'), { z: '-=80', opacity: 0, duration: 0.9, stagger: 0.15, ease: 'power3.out' }, 0.2)
      .from(q('.asks li'), { opacity: 0, y: 16, duration: 0.5, stagger: 0.1, ease: 'power3.out' }, 0.6);
  },
  // One decision per click: its ask lights up and stays lit (the slide ends with all three even),
  // its layer lifts and turns coral while the previous one settles back.
  steps: [0, 1, 2].map((i) => (tl, ctx) => {
    const q = gsap.utils.selector(ctx.el);
    const planes = q('.plane'), asks = q('.asks li');
    tl.to(planes, { borderColor: (j) => (j === i ? css('--accent') : css('--hair')), duration: 0.5 }, 0)
      .to(planes[i], { z: `+=${LIFT}`, duration: 0.6, ease: 'power3.out' }, 0)
      .to(asks[i], { color: css('--ink'), duration: 0.5 }, 0);
    if (i) tl.to(planes[i - 1], { z: `-=${LIFT}`, duration: 0.6, ease: 'power3.out' }, 0);
  }),
});
