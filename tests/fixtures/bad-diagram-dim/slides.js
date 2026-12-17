Deck.slide('d', {
  enter(tl, ctx) {
    const d = Diagram.create(ctx.el, { edges: [{ id: 'ab', from: 'a', to: 'b' }] });
    d.draw(tl);
  },
});
