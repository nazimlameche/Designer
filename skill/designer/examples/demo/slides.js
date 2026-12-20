// Courants du Trégor. Motion is narration: each move shows an order (reading, causality,
// time) or lands a figure. Entrances ease out (power3/power4), 0.5-0.9 s, staggers under 0.5 s.
// The only continuous motion is the swell on the cover, slow and below the text.
gsap.registerPlugin(SplitText);

const css = (name) => getComputedStyle(document.documentElement).getPropertyValue(name).trim();
const lines = (el) => SplitText.create(el, { type: 'lines', mask: 'lines' }).lines;

// ---- 1. Cover: the swell of the chenal, drawn as depth lines ---------------------------------
/* SKETCH cover · the swell under the title, our row of rotors in the accent
   glance: our rotors sit in the chenal's swell
   simple: depth lines of the sea under the title, one in the accent
   rich: one row in the accent = where the rotors stand (brief: the site in the chenal);
         the coordinates = where the chenal is (brief: the site)
   labels: the accent row "Nos hydroliennes" on a pill with a leader; the coordinates top right
   [ meta · title · lead ]                       48°50′ N, 3°00′ O
   ~~~~~~~~~~~~~~ swell, 44 rows, fading far ~~~~~~~~~~~~~~
   ~~~~~~~~~~~~~~~~~~~~~ row 7 accent ~~~~~ [Nos hydroliennes]
   build: title lines · meta · lead · swell sweeps front to back · label */

const ROWS = 44, COLS = 160;

function swell(THREE, ink, accent) {
  // One Line per row; the shader moves the water, so the CPU only advances uTime.
  const uniforms = { uTime: { value: 0 }, uReveal: { value: 0 } };
  const vertexShader = `
    uniform float uTime; uniform float uReveal;
    attribute float aRow;
    varying float vAlpha;
    void main() {
      vec3 p = position;
      float t = uTime;
      p.y += 0.22 * sin(0.55 * p.x + 0.35 * p.z + t)
           + 0.10 * sin(1.30 * p.x - 0.60 * p.z + 0.7 * t)
           + 0.04 * sin(2.90 * p.x + 1.10 * p.z - 1.3 * t);
      vec4 mv = modelViewMatrix * vec4(p, 1.0);
      gl_Position = projectionMatrix * mv;
      // fade with distance and at the sides; rows appear front to back, like a sounding sweep
      float edge = smoothstep(9.0, 5.0, abs(p.x));
      float far = 1.0 - aRow * 0.75;
      float sweep = smoothstep(aRow - 0.15, aRow, uReveal * 1.15);
      vAlpha = edge * far * sweep;
    }`;
  const fragment = (c) => `
    uniform float uReveal;
    varying float vAlpha;
    void main() { gl_FragColor = vec4(${c}, vAlpha); }`;
  // THREE.Color holds linear values; a raw ShaderMaterial writes straight to the sRGB canvas.
  const vec = (hex) => { const c = new THREE.Color(hex).convertLinearToSRGB(); return `vec3(${c.r.toFixed(3)}, ${c.g.toFixed(3)}, ${c.b.toFixed(3)})`; };
  const mat = (hex) => new THREE.ShaderMaterial({ uniforms, vertexShader, fragmentShader: fragment(vec(hex)), transparent: true, depthWrite: false });
  const inkMat = mat(ink), accentMat = mat(accent);

  const group = new THREE.Group();
  for (let r = 0; r < ROWS; r++) {
    const pos = new Float32Array(COLS * 3), row = new Float32Array(COLS).fill(r / (ROWS - 1));
    for (let c = 0; c < COLS; c++) pos.set([(c / (COLS - 1) - 0.5) * 20, 0, -r * 0.42], c * 3);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('aRow', new THREE.BufferAttribute(row, 1));
    group.add(new THREE.Line(g, r === 7 ? accentMat : inkMat)); // one orange line: our row of rotors
  }
  return { group, uniforms };
}

Deck.slide('cover', {
  enter(tl, ctx) {
    const q = gsap.utils.selector(ctx.el);
    tl.from(lines(q('.display')), { yPercent: 100, duration: 0.9, stagger: 0.1, ease: 'power4.out' })
      .from(q('.cover-text .meta'), { opacity: 0, y: 12, duration: 0.5, ease: 'power3.out' }, 0.15)
      .from(q('.lead'), { opacity: 0, y: 16, duration: 0.6, ease: 'power3.out' }, 0.35)
      .from(q('.coords'), { opacity: 0, duration: 0.6, ease: 'power2.out' }, 0.6)
      .from(q('.pin'), { opacity: 0, duration: 0.6, ease: 'power2.out' }, 2.4); // once the swell has swept in

    ctx.useThree().then(({ THREE, scene, camera }) => {
      const { group, uniforms } = swell(THREE, css('--ink'), css('--accent'));
      scene.add(group);
      camera.position.set(0, 2.1, 3.2);
      camera.lookAt(0, 1.55, -6);
      // ctx.loop: killed when the slide is left. The reveal plays once, the swell never stops
      // but moves at sea pace (a wave crest every ~10 s).
      ctx.loop(gsap.to(uniforms.uReveal, { value: 1, duration: 2.4, delay: 0.3, ease: 'power2.out' }));
      ctx.loop(gsap.to(uniforms.uTime, { value: Math.PI * 2 * 100, duration: 1000, repeat: -1, ease: 'none' }));
    });
  },
  still(ctx) { ctx.el.querySelector('.still').hidden = false; },
});

// ---- 2. Principle: one stage per click, the gauge fills with the story ------------------------

Deck.slide('principe', {
  enter(tl, ctx) {
    const q = gsap.utils.selector(ctx.el);
    tl.from(lines(q('.title')), { yPercent: 100, duration: 0.8, stagger: 0.08, ease: 'power4.out' })
      .from(q('.gauge'), { scaleX: 0, transformOrigin: '0 50%', duration: 0.7, ease: 'power3.inOut' }, 0.3);
  },
  steps: [0, 1, 2].map((i) => (tl, ctx) => {
    const q = gsap.utils.selector(ctx.el);
    tl.to(q('.gauge-fill'), { scaleX: (i + 1) / 3, duration: 0.6, ease: 'power3.inOut' })
      .to(q('.stages li')[i], { opacity: 1, y: 0, duration: 0.6, ease: 'power3.out' }, 0.15);
  }),
});

// ---- 3. Production: bars rise in calendar order, then the click points at the equinoxes -------

Deck.slide('production', {
  enter(tl, ctx) {
    const q = gsap.utils.selector(ctx.el);
    tl.from(lines(q('.title')), { yPercent: 100, duration: 0.8, ease: 'power4.out' })
      .from(q('.unit'), { opacity: 0, duration: 0.4 }, 0.3)
      .from(q('.bar i'), { scaleY: 0, duration: 0.7, stagger: 0.04, ease: 'power3.out', clearProps: 'transform' }, 0.35) // no subpixel gap at the axis
      .from(q('.bar b'), { opacity: 0, y: 8, duration: 0.4, stagger: 0.04, ease: 'power2.out' }, 0.75);
  },
  steps: [
    (tl, ctx) => {
      const q = gsap.utils.selector(ctx.el);
      tl.to(q('.bar.peak i'), { backgroundColor: css('--accent'), duration: 0.4, ease: 'power2.out' })
        .to(q('.callout'), { opacity: 1, duration: 0.5, ease: 'power2.out' }, 0.1)
        .from(q('.callout'), { y: 12, duration: 0.5, ease: 'power3.out' }, 0.1);
    },
  ],
});

// ---- 4. Households: the figure counts up and settles -------------------------------------------

const fmt = new Intl.NumberFormat('fr-FR');

Deck.slide('foyers', {
  enter(tl, ctx) {
    const q = gsap.utils.selector(ctx.el);
    const el = q('.count')[0], n = { v: 0 }, to = +el.dataset.to;
    el.textContent = '0';
    tl.to(n, { v: to, duration: 1.8, ease: 'power3.out', onUpdate: () => { el.textContent = fmt.format(Math.round(n.v)); } })
      .from(q('.big'), { y: 24, duration: 1.2, ease: 'power3.out' }, 0)
      .from(q('.lead'), { opacity: 0, y: 16, duration: 0.6, ease: 'power3.out' }, 0.9)
      .from(q('.s-foyers > .meta'), { opacity: 0, duration: 0.5, ease: 'power2.out' }, 1.2);
  },
});

// ---- 5. Quote: read at speaking pace, line by line ---------------------------------------------

Deck.slide('parole', {
  enter(tl, ctx) {
    const q = gsap.utils.selector(ctx.el);
    tl.from(lines(q('.quote')), { yPercent: 100, duration: 0.9, stagger: 0.12, ease: 'power4.out' })
      .from(q('.who'), { opacity: 0, y: 12, duration: 0.6, ease: 'power3.out' }, '-=0.3');
  },
});

// ---- 6. Vote: the three motions in order ------------------------------------------------------

Deck.slide('suite', {
  enter(tl, ctx) {
    const q = gsap.utils.selector(ctx.el);
    tl.from(lines(q('.title')), { yPercent: 100, duration: 0.8, ease: 'power4.out' })
      .from(q('.votes li'), { opacity: 0, y: 20, duration: 0.6, stagger: 0.12, ease: 'power3.out' }, 0.3)
      .from(q('.s-suite > .meta'), { opacity: 0, duration: 0.5 }, 0.9);
  },
});
