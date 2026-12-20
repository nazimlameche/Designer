/* SKETCH scene · one large cube
   glance: a cube fills the middle of the stage
   simple: the cube alone
   rich: none, a test fixture
   labels: "Core" drawn over the cube (wrong), "North" and "Axis" on top of each other (wrong)
*/
Deck.slide('scene', {
  enter(tl, ctx) {
    ctx.useThree().then(({ THREE, scene }) => {
      const cube = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1.4, 1.4), new THREE.MeshNormalMaterial());
      cube.rotation.set(0.5, 0.6, 0);
      scene.add(cube);
    });
  },
  still(ctx) { ctx.el.querySelector('.still').hidden = false; },
});
