Deck.slide('d', {
  enter(tl, ctx) {
    const d = Diagram.create(ctx.el, { edges: [{ id: 'ab', from: 'a', to: 'b' }, { id: 'ba', from: 'b', to: 'a', route: 'curve', fromSide: 'bottom', toSide: 'bottom' }] });
    d.draw(tl, ['ab']); // defect: 'ba' is never drawn
  },
});
