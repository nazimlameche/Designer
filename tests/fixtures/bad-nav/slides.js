// defect: ArrowLeft swallowed on slide 2, so the deck cannot be walked back to the start
addEventListener('keydown', (e) => {
  if (e.key === 'ArrowLeft' && window.__deck?.info().slide === 2) e.stopImmediatePropagation();
}, true);

Deck.slide('cover', {
  enter(tl) { tl.from('#title', { opacity: 0, y: 40, duration: 0.6 }); },
});

Deck.slide('points', {
  steps: [
    (tl) => tl.to('#p1', { opacity: 1, duration: 0.4 }),
    (tl) => tl.to('#p2', { opacity: 1, duration: 0.4 }),
  ],
});

/* SKETCH scene · one spinning cube
   glance: a cube turns on its Y axis
   simple: the cube alone
   rich: none, a test fixture
   labels: "Cube" and "Axe Y" placed beside it
*/
Deck.slide('scene', {
  enter(tl, ctx) {
    ctx.useThree().then(({ THREE, scene }) => {
      const cube = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshNormalMaterial());
      scene.add(cube);
      ctx.loop(gsap.to(cube.rotation, { y: Math.PI * 2, duration: 8, repeat: -1, ease: 'none' }));
    });
  },
  still(ctx) { ctx.el.querySelector('.still').hidden = false; },
});
