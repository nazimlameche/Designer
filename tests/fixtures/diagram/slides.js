// Three diagram patterns: layered architecture, pipeline with labels and a flow, cycle.
const ease = 'power3.out';

/* SKETCH archi · test fixture
   glance: four sites plug into one platform
   simple: boxes and links
   rich: none, a test fixture
   labels: every node names itself
*/
Deck.slide('archi', {
  enter(tl, ctx) {
    const d = Diagram.create(ctx.el, {
      edges: [
        { id: 'use-data', from: 'use', to: 'data' },
        { id: 'data-base', from: 'data', to: 'base', dashed: true, arrow: 'both' },
        ...['fr', 'be', 'ch', 'ma'].map((c) => ({ id: 'e-' + c, from: c, to: 'use', route: 'orthogonal' })),
      ],
    });
    tl.from(ctx.el.querySelector('.title'), { y: 24, opacity: 0, duration: 0.6, ease });
    d.reveal(tl, ['base', 'data', 'use'], { from: 'below', at: '-=0.3' });
    d.draw(tl, ['data-base', 'use-data'], { duration: 0.5, at: '-=0.3' });
    d.reveal(tl, ['fr', 'be', 'ch', 'ma'], { from: 'scale', at: '-=0.2' });
    d.draw(tl, ['e-fr', 'e-be', 'e-ch', 'e-ma'], { at: '-=0.3' });
  },
});

/* SKETCH pipeline · test fixture
   glance: data flows through three stages
   simple: boxes and links
   rich: none, a test fixture
   labels: every node names itself
*/
Deck.slide('pipeline', {
  enter(tl, ctx) {
    const d = (ctx.diagram = Diagram.create(ctx.el, {
      edges: [
        { id: 'e1', from: 'src', to: 'ing', label: 'CDC' },
        { id: 'e2', from: 'ing', to: 'lake', label: 'batch' },
        { id: 'e3', from: 'lake', to: 'bi', route: 'orthogonal', label: 'SQL' },
        { id: 'e4', from: 'lake', to: 'ml', route: 'orthogonal', label: 'API' },
        { id: 'e5', from: 'ml', to: 'src', fromSide: 'bottom', toSide: 'bottom', route: 'curve', dashed: true, label: 'réentraînement' },
      ],
    }));
    tl.from(ctx.el.querySelector('.title'), { y: 24, opacity: 0, duration: 0.6, ease });
    d.reveal(tl, ['src', 'ing', 'lake', 'bi'], { from: 'below', at: '-=0.3' });
    d.draw(tl, ['e1', 'e2', 'e3'], { at: '-=0.2' });
    window.__flow = ctx.loop(d.flow('e2', { count: 3 }));
  },
  steps: [
    (tl, ctx) => ctx.diagram.focus(tl, ['lake', 'e3', 'bi']),
    (tl, ctx) => ctx.diagram.focus(tl, null), // must not show "ml" (class dg-later) early
    (tl, ctx) => {
      ctx.diagram.reveal(tl, ['ml'], { from: 'scale' });
      ctx.diagram.draw(tl, ['e4']);
      ctx.diagram.draw(tl, ['e5'], { duration: 1.1, at: '-=0.2' });
    },
  ],
});

/* SKETCH cycle · test fixture
   glance: the loop closes on itself
   simple: boxes and links
   rich: none, a test fixture
   labels: every node names itself
*/
Deck.slide('cycle', {
  enter(tl, ctx) {
    const order = ['measure', 'analyse', 'decide', 'act'];
    const sides = [['right', 'top'], ['bottom', 'right'], ['left', 'bottom'], ['top', 'left']];
    const d = Diagram.create(ctx.el, {
      edges: order.map((id, i) => ({
        id: 'c' + i, from: id, to: order[(i + 1) % 4],
        fromSide: sides[i][0], toSide: sides[i][1], route: 'curve',
      })),
    });
    tl.from(ctx.el.querySelectorAll('.cycle-text > *'), { y: 24, opacity: 0, duration: 0.6, stagger: 0.1, ease });
    d.reveal(tl, order, { from: 'scale', at: '-=0.3' });
    // stagger = duration: the cycle closes as one continuous stroke
    d.draw(tl, ['c0', 'c1', 'c2', 'c3'], { duration: 0.45, stagger: 0.45, ease: 'none' });
    ['c0', 'c1', 'c2', 'c3'].forEach((id) => ctx.loop(d.flow(id, { count: 1, speed: 160 })));
  },
});
