/*
 * Designer diagram module. Classic script, load after runtime/deck.js. Global: Diagram.
 *
 * Nodes are author HTML: any element inside the slide with data-node="id". Their text stays real
 * text, styled by the deck tokens and seen by the checks. Edges are declared here and drawn as SVG
 * in a layer under the nodes; labels are HTML pills over the middle of their edge.
 *
 *   const d = Diagram.create(slideEl, { edges: [{ id, from, to,
 *     fromSide?, toSide?: 'top'|'right'|'bottom'|'left'|'auto',   // default 'auto'
 *     route?: 'straight'|'orthogonal'|'curve',                    // default 'straight'
 *     label?: string, dashed?: boolean, arrow?: 'end'|'both'|'none' }] })   // arrow default 'end'
 *   d.draw(tl, edgeIds?, { stagger, duration, ease, at })  stroke draws, label then arrowhead appear.
 *                                                          No ids = every edge.
 *   d.reveal(tl, nodeIds, { from: 'below'|'fade'|'scale', stagger, duration, at })
 *   d.flow(edgeId, { count, speed }) -> repeating tween of particles along the edge. It MUST be
 *                                       passed to ctx.loop(), which pauses it under reduced motion
 *                                       and kills it on leave. Particles only travel on the drawn
 *                                       part of the edge.
 *   d.focus(tl, ids|null, { dim, duration, at })  dims every shown node/edge not in ids; null
 *                                       un-dims all. Nodes not revealed yet and edges not drawn
 *                                       yet are left alone.
 *   d.layout()                                     recompute the routes (call after moving a node;
 *                                       also runs when fonts load and when each draw() starts).
 *   d.destroy()                                    remove the layers (create() does it on revisit).
 *   `at` is the GSAP position parameter (e.g. '-=0.3'); by default animations append.
 *
 * Call create() in enter(): it replaces any layer left by a previous visit.
 * State contract, same as the runtime's CSS-hidden step reveals:
 *  - every edge starts undrawn and must be passed to draw(), in enter or in a step;
 *  - a node revealed in a step starts hidden: give it class "dg-later" in the HTML.
 * Then reverting a step (going back) restores exactly the state before it, and finish() /
 * reduced motion show everything drawn. check.mjs fails a deck with an edge never drawn.
 * Geometry comes from layout boxes (offsetLeft/Top): CSS transforms on a node or on its
 * ancestors inside the slide are ignored (create() warns). Position nodes with layout (grid,
 * flex, absolute + margins), not with transform. A node must be laid out (not display:none).
 * Styling: edges use --dg-stroke (default --muted); set it on [data-edge-group="id"] to
 * colour one edge, or on the slide for all of them. Particles use --accent.
 */
(function () {
  'use strict';

  const NS = 'http://www.w3.org/2000/svg';
  const W = 1920, H = 1080;
  const RADIUS = 12;           // orthogonal corner rounding
  const PORT_GAP = 32;         // min distance between two ports on one side
  const ARROW = 'M0 0 L-18 -9 L-13 0 L-18 9 Z'; // tip at the origin, pointing +x
  const NORMAL = { top: [0, -1], right: [1, 0], bottom: [0, 1], left: [-1, 0] };
  let uid = 0;

  const svg = (tag, attrs = {}, parent) => {
    const el = document.createElementNS(NS, tag);
    for (const k in attrs) el.setAttribute(k, attrs[k]);
    parent?.appendChild(el);
    return el;
  };
  const r1 = (v) => Math.round(v * 10) / 10;

  // Layout box of el in slide coordinates. offset* ignore transforms, so a node halfway
  // through its reveal (translated, scaled) still routes to where it will land.
  function box(el, slide) {
    if (!el.getClientRects().length) throw new Error(`Diagram: node "${el.dataset.node}" not laid out (display:none?)`);
    let x = 0, y = 0;
    for (let e = el; e && e !== slide; e = e.offsetParent) {
      x += e.offsetLeft + (e === el ? 0 : e.clientLeft);
      y += e.offsetTop + (e === el ? 0 : e.clientTop);
    }
    return { x, y, w: el.offsetWidth, h: el.offsetHeight, cx: x + el.offsetWidth / 2, cy: y + el.offsetHeight / 2 };
  }

  // Facing sides of two boxes: across the larger gap between them.
  function autoSides(a, b) {
    const dx = b.cx - a.cx, dy = b.cy - a.cy;
    const gx = Math.abs(dx) - (a.w + b.w) / 2, gy = Math.abs(dy) - (a.h + b.h) / 2;
    if (gx > gy) return dx > 0 ? ['right', 'left'] : ['left', 'right'];
    return dy > 0 ? ['bottom', 'top'] : ['top', 'bottom'];
  }

  const horizontal = (side) => side === 'left' || side === 'right';

  // Point on a side of b at coordinate v along that side.
  function portPoint(b, side, v) {
    if (side === 'top') return [v, b.y];
    if (side === 'bottom') return [v, b.y + b.h];
    if (side === 'left') return [b.x, v];
    return [b.x + b.w, v];
  }

  // Ports: every edge end attached to one side of one node gets its own point on that side.
  // Busiest sides are placed first; an orthogonal end then lines up with its partner end (or the
  // other node's centre) when the side allows it, which turns elbows into straight drops.
  // Ends that would crowd each other are spread evenly, ordered so their routes don't cross.
  function placePorts(ends) {
    const groups = new Map();
    for (const end of ends) {
      const k = end.node + '|' + end.side;
      if (!groups.has(k)) groups.set(k, []);
      groups.get(k).push(end);
    }
    const sorted = [...groups.values()].sort((a, b) => b.length - a.length);
    for (const group of sorted) {
      const b = group[0].box, h = horizontal(group[0].side);
      const lo = h ? b.y : b.x, len = h ? b.h : b.w;
      const pad = Math.min(32, len / 4);
      for (const e of group) {
        const p = e.partner.point;
        const target = p ? p[h ? 1 : 0] : h ? e.other.cy : e.other.cx;
        e.order = h ? e.other.cy : e.other.cx;
        e.v = e.route === 'orthogonal' ? Math.min(Math.max(target, lo + pad), lo + len - pad) : lo + len / 2;
      }
      group.sort((a, b2) => a.order - b2.order);
      const crowded = group.some((e, i) => i && e.v - group[i - 1].v < PORT_GAP);
      if (crowded) group.forEach((e, i) => { e.v = lo + (len * (i + 1)) / (group.length + 1); });
      for (const e of group) e.point = portPoint(b, e.side, e.v);
    }
  }

  // Orthogonal polyline from p0 (leaving along n0) to p3 (arriving against n3). Both ends first
  // leave their box by a STUB along the side normal, so same-side or backward edges go around
  // the box edge instead of along it.
  // ponytail: no obstacle avoidance, routes go through the mid-gap; place nodes so it is clear.
  const STUB = 24;
  function elbows(p0, s0, p3, s3) {
    const n0 = NORMAL[s0], n3 = NORMAL[s3];
    const a = [p0[0] + n0[0] * STUB, p0[1] + n0[1] * STUB], b = [p3[0] + n3[0] * STUB, p3[1] + n3[1] * STUB];
    const mid = (i) => (a[i] + b[i]) / 2;
    // the outermost of the two stubs along normal n (axis i)
    const outer = (i, n) => (n > 0 ? Math.max(a[i], b[i]) : Math.min(a[i], b[i]));
    let inner;
    if (horizontal(s0) && horizontal(s3)) {
      const forward = n0[0] !== n3[0] && (b[0] - a[0]) * n0[0] >= 0;
      if (n0[0] === n3[0]) inner = [[outer(0, n0[0]), a[1]], [outer(0, n0[0]), b[1]]];
      else if (forward) inner = [[mid(0), a[1]], [mid(0), b[1]]];
      else inner = [[a[0], mid(1)], [b[0], mid(1)]]; // backward: cross over between the rows
    } else if (!horizontal(s0) && !horizontal(s3)) {
      const forward = n0[1] !== n3[1] && (b[1] - a[1]) * n0[1] >= 0;
      if (n0[1] === n3[1]) inner = [[a[0], outer(1, n0[1])], [b[0], outer(1, n0[1])]];
      else if (forward) inner = [[a[0], mid(1)], [b[0], mid(1)]];
      else inner = [[mid(0), a[1]], [mid(0), b[1]]];
    } else {
      inner = [horizontal(s0) ? [b[0], a[1]] : [a[0], b[1]]];
    }
    return [p0, a, ...inner, b, p3];
  }

  // Polyline -> path with rounded corners; drops repeated and collinear points first.
  function roundedPath(pts) {
    pts = pts.filter((p, i) => !i || Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]) > 0.5);
    pts = pts.filter((p, i) => {
      if (!i || i === pts.length - 1) return true;
      const [a, c] = [pts[i - 1], pts[i + 1]];
      return Math.abs((p[0] - a[0]) * (c[1] - p[1]) - (p[1] - a[1]) * (c[0] - p[0])) > 0.5;
    });
    // label anchor: middle of the longest leg, so pills never sit on a corner
    let mid = null, best = -1;
    for (let i = 1; i < pts.length; i++) {
      const l = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
      if (l > best) { best = l; mid = [(pts[i][0] + pts[i - 1][0]) / 2, (pts[i][1] + pts[i - 1][1]) / 2]; }
    }
    let d = `M${r1(pts[0][0])} ${r1(pts[0][1])}`;
    for (let i = 1; i < pts.length; i++) {
      const p = pts[i];
      if (i === pts.length - 1) { d += ` L${r1(p[0])} ${r1(p[1])}`; break; }
      const a = pts[i - 1], c = pts[i + 1];
      const la = Math.hypot(p[0] - a[0], p[1] - a[1]), lc = Math.hypot(c[0] - p[0], c[1] - p[1]);
      const r = Math.min(RADIUS, la / 2, lc / 2);
      const ua = [(p[0] - a[0]) / la, (p[1] - a[1]) / la], uc = [(c[0] - p[0]) / lc, (c[1] - p[1]) / lc];
      d += ` L${r1(p[0] - ua[0] * r)} ${r1(p[1] - ua[1] * r)}`;
      d += ` Q${r1(p[0])} ${r1(p[1])} ${r1(p[0] + uc[0] * r)} ${r1(p[1] + uc[1] * r)}`;
    }
    return { d, mid };
  }

  // Path data, plus the direction of travel at both ends (for the arrowheads).
  function route(kind, p0, s0, p3, s3) {
    const n0 = NORMAL[s0], n3 = NORMAL[s3];
    const into = [-n3[0], -n3[1]];
    if (kind === 'orthogonal') {
      return { ...roundedPath(elbows(p0, s0, p3, s3)), start: n0, end: into };
    }
    if (kind === 'curve') {
      const dx = p3[0] - p0[0], dy = p3[1] - p0[1], dist = Math.hypot(dx, dy);
      const k0 = Math.max(48, dist * 0.25, Math.abs(dx * n0[0] + dy * n0[1]) * 0.6);
      const k3 = Math.max(48, dist * 0.25, Math.abs(dx * n3[0] + dy * n3[1]) * 0.6);
      const c1 = [p0[0] + n0[0] * k0, p0[1] + n0[1] * k0], c2 = [p3[0] + n3[0] * k3, p3[1] + n3[1] * k3];
      return { d: `M${r1(p0[0])} ${r1(p0[1])} C${r1(c1[0])} ${r1(c1[1])} ${r1(c2[0])} ${r1(c2[1])} ${r1(p3[0])} ${r1(p3[1])}`, start: n0, end: into };
    }
    const len = Math.hypot(p3[0] - p0[0], p3[1] - p0[1]) || 1;
    const u = [(p3[0] - p0[0]) / len, (p3[1] - p0[1]) / len];
    return { d: `M${r1(p0[0])} ${r1(p0[1])} L${r1(p3[0])} ${r1(p3[1])}`, start: u, end: u };
  }

  const angle = (u) => (Math.atan2(u[1], u[0]) * 180) / Math.PI;

  function create(slide, { edges: specs = [] } = {}) {
    slide.__diagram?.destroy();

    const nodes = new Map([...slide.querySelectorAll('[data-node]')].map((el) => [el.dataset.node, el]));
    const node = (id) => {
      const el = nodes.get(id);
      if (!el) throw new Error(`Diagram: no [data-node="${id}"] in #${slide.id}`);
      return el;
    };

    // Transforms are invisible to the layout boxes: say so (warn, not error: check fails on errors).
    const identity = (v) => v === 'none' || v === 'matrix(1, 0, 0, 1, 0, 0)';
    for (const [id, el] of nodes) {
      for (let e = el; e && e !== slide; e = e.parentElement) {
        const cs = getComputedStyle(e);
        if (!identity(cs.transform) || cs.translate !== 'none' || cs.scale !== 'none' || cs.rotate !== 'none') {
          console.warn(`Diagram: node "${id}" (or an ancestor) has a CSS transform; edges ignore it. Position with layout instead.`);
          break;
        }
      }
    }

    const layer = svg('svg', { class: 'dg-edges', viewBox: `0 0 ${W} ${H}`, 'aria-hidden': 'true' });
    slide.prepend(layer);
    const labels = document.createElement('div');
    labels.className = 'dg-labels';
    slide.append(labels);

    const edges = new Map();
    for (const spec of specs) {
      node(spec.from); node(spec.to);
      const e = { ...spec, route: spec.route || 'straight', arrow: spec.arrow || 'end' };
      e.g = svg('g', { class: 'dg-edge', 'data-edge-group': e.id }, layer);
      e.path = svg('path', {
        class: 'dg-path' + (e.dashed ? ' is-dashed' : ''),
        'data-edge': e.id, 'data-from': e.from, 'data-to': e.to, 'data-route': e.route,
      }, e.g);
      // The stroke draws with a normalised dash (pathLength 1), so re-routing mid-draw is safe.
      // A dashed edge already uses its dash pattern: it draws through a mask instead.
      if (e.dashed) {
        const id = `dg-mask-${++uid}`;
        const mask = svg('mask', { id, maskUnits: 'userSpaceOnUse', x: 0, y: 0, width: W, height: H }, e.g);
        e.drawEl = svg('path', { class: 'dg-mask', pathLength: 1 }, mask);
        e.path.setAttribute('mask', `url(#${id})`);
      } else {
        e.drawEl = e.path;
        e.path.setAttribute('pathLength', 1);
      }
      e.drawEl.style.strokeDasharray = '1 1';
      e.drawEl.style.strokeDashoffset = '1';
      e.arrows = ['start', 'end'].filter((k) => e.arrow === 'both' || (k === 'end' && e.arrow === 'end')).map((at) => {
        const holder = svg('g', {}, e.g);
        // Hidden states are written to the DOM, not gsap.set(): set() does not render while the
        // global timeline is paused (capture.mjs seeks with it paused).
        const head = svg('path', { class: 'dg-arrow', d: ARROW, transform: 'scale(0.4)', style: 'opacity:0' }, holder);
        return { at, holder, head };
      });
      if (e.label) {
        e.labelEl = document.createElement('div');
        e.labelEl.className = 'dg-label';
        e.labelEl.dataset.labelFor = e.id;
        const span = document.createElement('span');
        span.textContent = e.label;
        e.labelEl.append(span);
        labels.append(e.labelEl);
        span.style.opacity = '0';
        span.style.transform = 'translateY(8px)';
        e.labelInner = span;
      }
      edges.set(e.id, e);
    }
    const edge = (id) => {
      const e = edges.get(id);
      if (!e) throw new Error(`Diagram: no edge "${id}" in #${slide.id}`);
      return e;
    };

    function layout() {
      const boxes = new Map();
      const boxOf = (id) => boxes.get(id) || boxes.set(id, box(node(id), slide)).get(id);
      const ends = [];
      for (const e of edges.values()) {
        const a = boxOf(e.from), b = boxOf(e.to);
        const [sa, sb] = autoSides(a, b);
        e.s0 = !e.fromSide || e.fromSide === 'auto' ? sa : e.fromSide;
        e.s3 = !e.toSide || e.toSide === 'auto' ? sb : e.toSide;
        e.p0 = { node: e.from, side: e.s0, box: a, other: b, route: e.route };
        e.p3 = { node: e.to, side: e.s3, box: b, other: a, route: e.route };
        e.p0.partner = e.p3;
        e.p3.partner = e.p0;
        ends.push(e.p0, e.p3);
      }
      placePorts(ends);
      for (const e of edges.values()) {
        const r = route(e.route, e.p0.point, e.s0, e.p3.point, e.s3);
        e.path.setAttribute('d', r.d);
        e.drawEl.setAttribute('d', r.d);
        e.len = e.path.getTotalLength();
        for (const a of e.arrows) {
          const [x, y] = a.at === 'end' ? e.p3.point : e.p0.point;
          const dir = a.at === 'end' ? r.end : [-r.start[0], -r.start[1]];
          a.holder.setAttribute('transform', `translate(${r1(x)} ${r1(y)}) rotate(${r1(angle(dir))})`);
        }
        if (e.labelEl) {
          const m = r.mid ? { x: r.mid[0], y: r.mid[1] } : e.path.getPointAtLength(e.len / 2);
          e.labelEl.style.left = `${r1(m.x)}px`;
          e.labelEl.style.top = `${r1(m.y)}px`;
        }
      }
    }

    function draw(tl, ids, { stagger = 0.12, duration = 0.8, ease = 'power2.inOut', at } = {}) {
      const sub = gsap.timeline({ onStart: layout }); // late reflow (title rewrap...) moves nodes
      (ids ? [].concat(ids) : [...edges.keys()]).forEach((id, i) => {
        const e = edge(id), t = i * stagger;
        sub.to(e.drawEl, { strokeDashoffset: 0, duration, ease }, t);
        if (e.labelInner) sub.to(e.labelInner, { opacity: 1, y: 0, duration: 0.4, ease: 'power3.out' }, t + duration * 0.55);
        for (const a of e.arrows) {
          sub.to(a.head, { opacity: 1, scale: 1, svgOrigin: '0 0', duration: 0.3, ease: 'back.out(2.2)' }, a.at === 'start' ? t : t + duration - 0.1);
        }
      });
      tl.add(sub, at);
      return sub;
    }

    const REVEAL = { below: { y: 32, opacity: 0 }, fade: { opacity: 0 }, scale: { scale: 0.88, opacity: 0 } };
    function reveal(tl, ids, { from = 'below', stagger = 0.08, duration = 0.6, at } = {}) {
      const start = REVEAL[from] || REVEAL.below;
      const end = { y: 0, scale: 1, opacity: 1 };
      for (const k in end) if (!(k in start)) delete end[k];
      const ease = from === 'scale' ? 'back.out(1.4)' : 'power3.out';
      return tl.fromTo([].concat(ids).map(node), start, { ...end, duration, stagger, ease }, at);
    }

    function flow(id, { count = 3, speed = 240 } = {}) {
      const e = edge(id);
      const dots = Array.from({ length: count }, () => svg('circle', { class: 'dg-dot', r: 6, cx: -99, cy: -99, style: 'opacity:0' }, e.g));
      const state = { t: 0 };
      return gsap.to(state, {
        t: 1, duration: e.len / speed, ease: 'none', repeat: -1,
        onUpdate() {
          const drawn = 1 - (parseFloat(e.drawEl.style.strokeDashoffset) || 0);
          dots.forEach((c, i) => {
            const p = (state.t + i / count) % 1;
            const pt = e.path.getPointAtLength(p * e.len);
            c.setAttribute('cx', r1(pt.x));
            c.setAttribute('cy', r1(pt.y));
            // fade in/out at the ends; hidden ahead of the drawing stroke
            c.style.opacity = p <= drawn ? Math.min(1, p / 0.1, (1 - p) / 0.1) : 0;
          });
        },
      });
    }

    function focus(tl, ids, { dim = 0.25, duration = 0.5, at } = {}) {
      const keep = ids && new Set([].concat(ids));
      const targets = [...nodes].map(([id, el]) => ({ id, el, shown: () => +getComputedStyle(el).opacity > 0 }));
      for (const e of edges.values()) {
        const drawn = () => (parseFloat(e.drawEl.style.strokeDashoffset) || 0) <= 0.01;
        for (const el of [e.g, e.labelEl].filter(Boolean)) targets.push({ id: e.id, el, shown: drawn });
      }
      // Decided once, when the focus starts (GSAP function values run at a tween's first render),
      // not when the step is built: a reveal or draw earlier in the same timeline counts.
      // On screen = dimmed by Diagram (data-dg-dim, even at dim 0) or visible / drawn. What is not
      // on screen yet keeps its state, so un-dimming never shows it early.
      let plan = null;
      const want = (i) => {
        plan ||= targets.map((t) => (t.el.getAttribute('data-dg-dim') === '1' || t.shown()
          ? (!keep || keep.has(t.id) ? 1 : dim) : null));
        return plan[i];
      };
      const sub = gsap.timeline();
      // data-dg-dim marks Diagram's own dimming (check.mjs judges that text as if undimmed). Set
      // instantly, never tweened through fractions; reverted with the step like the opacity.
      sub.set(targets.map((t) => t.el), {
        immediateRender: false,
        attr: { 'data-dg-dim': (i, el) => (want(i) === null ? el.getAttribute('data-dg-dim') ?? '' : want(i) < 1 ? 1 : 0) },
      }, 0);
      sub.to(targets.map((t) => t.el), {
        opacity: (i, el) => want(i) ?? +getComputedStyle(el).opacity, duration, ease: 'power2.inOut',
      }, 0);
      tl.add(sub, at);
      return sub;
    }

    layout();
    // Web fonts or late styles can resize or move nodes after create(): follow them.
    const ro = new ResizeObserver(() => layout());
    nodes.forEach((el) => ro.observe(el));
    const onFonts = () => layout();
    document.fonts.addEventListener('loadingdone', onFonts);
    document.fonts.ready.then(() => slide.__diagram === api && layout());

    function destroy() {
      ro.disconnect();
      document.fonts.removeEventListener('loadingdone', onFonts);
      layer.remove();
      labels.remove();
      if (slide.__diagram === api) slide.__diagram = null;
    }
    const api = { draw, reveal, flow, focus, layout, destroy };
    slide.__diagram = api;
    return api;
  }

  window.Diagram = { create };
})();
