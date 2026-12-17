// One choreography per slide (ids match the <section> ids). Contract: runtime/deck.js header.
// Scope selectors to the slide (q) and prefer tl.from(), so leaving or stepping back reverts cleanly.
// Durations: 0.4-0.8 s, ease-out ('power3.out') to enter, stagger under 0.5 s in total.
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

/* 3D slide: always pair the scene with still(). Continuous motion goes through ctx.loop().
Deck.slide('scene', {
  enter(tl, ctx) {
    ctx.useThree().then(({ THREE, scene, camera }) => {
      const mesh = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 1), new THREE.MeshNormalMaterial());
      scene.add(mesh);
      ctx.loop(gsap.to(mesh.rotation, { y: Math.PI * 2, duration: 40, repeat: -1, ease: 'none' }));
    });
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
