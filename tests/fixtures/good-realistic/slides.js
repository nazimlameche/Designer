Deck.slide('s1', { enter(tl) { tl.from('.hero', { y: 60, opacity: 0, duration: .8, ease: 'power3.out' }).from('.lead', { opacity: 0, duration: .5 }, '-=.3'); } });
Deck.slide('s2', { enter(tl, ctx) {
  gsap.registerPlugin(SplitText);
  const s = SplitText.create(ctx.el.querySelector('.split'), { type: 'lines', mask: 'lines' });
  tl.from(s.lines, { yPercent: 100, duration: .8, stagger: .1, ease: 'power4.out' });
} });
Deck.slide('s3', { enter(tl) { tl.from('.card', { y: 40, opacity: 0, stagger: .1, duration: .6 }); } });
Deck.slide('s4', { enter(tl) { tl.from('.chart rect', { scaleY: 0, transformOrigin: '50% 100%', stagger: .1, duration: .6 }); } });
Deck.slide('s5', {});
Deck.slide('s6', { enter(tl) { tl.from('.mask .in', { yPercent: 100, duration: .8, ease: 'power4.out' }); } });
Deck.slide('s7', { steps: [(tl) => tl.from('.kpi', { scale: .5, opacity: 0, stagger: .1, duration: .5 })] });
Deck.slide('s8', { enter(tl, ctx) {
  gsap.registerPlugin(SplitText);
  const s = SplitText.create(ctx.el.querySelector('.caps'), { type: 'lines', mask: 'lines' });
  tl.from(s.lines, { yPercent: 100, duration: .8, ease: 'power4.out' });
} });
