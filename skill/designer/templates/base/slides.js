// One choreography per slide (ids match the <section> ids). Contract: runtime/deck.js header.
// Scope selectors to the slide (q) and prefer tl.from(), so leaving or stepping back reverts cleanly.
// Durations: 0.4-0.8 s, ease-out ('power3.out') to enter, stagger under 0.5 s in total.
// MOMENTS (step 5, references/motion.md): one line per act: act · slides · technique · what it shows.
// SKETCH: above each schema slide, the ASCII sketch of references/diagrams.md §1 (elements, relations, order, build).
gsap.registerPlugin(SplitText);

Deck.slide('title', {
  enter(tl, ctx) {
    const q = gsap.utils.selector(ctx.el);
    const lines = SplitText.create(q('.display'), { type: 'lines', mask: 'lines' }).lines;
    tl.from(lines, { yPercent: 100, duration: 0.8, stagger: 0.08, ease: 'power4.out' })
      .from(q('.lead, .meta'), { y: 16, opacity: 0, duration: 0.5, stagger: 0.08, ease: 'power3.out' }, '-=0.4');
  },
});

Deck.slide('points', {
  enter(tl, ctx) {
    tl.from(ctx.el.querySelector('.title'), { y: 24, opacity: 0, duration: 0.6, ease: 'power3.out' });
  },
  // Points start hidden in deck.css and wait for their click. to() from the CSS state:
  // stepping back reverts to it.
  steps: [0, 1, 2].map((i) => (tl, ctx) => {
    tl.to(ctx.el.querySelectorAll('.points li')[i], { opacity: 1, x: 0, duration: 0.5, ease: 'power3.out' });
  }),
});

/* 3D slide: always pair the scene with still(). The scene must show the subject (a terrain, a
   network, a cloud of real items): no decorative shapes. Pattern from examples/showcase: plain
   state created synchronously and tweened by tl, applied in scene.onBeforeRender; continuous
   motion through ctx.loop(). Real scenes: examples/showcase/slides.js, examples/demo/slides.js.
Deck.slide('scene', {
  enter(tl, ctx) {
    const cam = (ctx.cam = { z: 14 });                 // the steps can tween ctx.cam too
    ctx.useThree().then(({ THREE, scene, camera }) => {
      // [one point per item of the brief, laid out by its data]
      const pos = [];
      for (let i = 0; i < 400; i++) pos.push((i % 20) * 0.4 - 3.8, Math.floor(i / 20) * 0.4 - 3.8, 0);
      const g = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      scene.add(new THREE.Points(g, new THREE.PointsMaterial({ color: getComputedStyle(document.documentElement).getPropertyValue('--accent-2').trim(), size: 0.06 })));
      scene.onBeforeRender = () => camera.position.set(0, 0, cam.z);
    });
    tl.to(cam, { z: 10, duration: 2.4, ease: 'power2.inOut' }, 0);
  },
  still(ctx) { ctx.el.querySelector('.still').hidden = false; },
});
*/

/* Diagram slide: edges drawn under the HTML nodes. Contract: runtime/diagram.js header.
Deck.slide('diagram', {
  enter(tl, ctx) {
    const d = (ctx.diagram = Diagram.create(ctx.el, {
      edges: [
        { id: 'ab', from: 'a', to: 'b', label: '[flux]' },
        { id: 'bc', from: 'b', to: 'c', route: 'orthogonal' },
      ],
    }));
    d.reveal(tl, ['a', 'b']);
    d.draw(tl, ['ab'], { at: '-=0.2' });
    ctx.loop(d.flow('ab'));
  },
  steps: [
    (tl, ctx) => { ctx.diagram.reveal(tl, ['c'], { from: 'scale' }); ctx.diagram.draw(tl, ['bc']); },
    (tl, ctx) => ctx.diagram.focus(tl, ['b', 'bc', 'c']),
  ],
});
*/
