/*
 * Designer deck runtime. Classic script, load after vendor/gsap.min.js and before slides.js.
 *
 *   Deck.slide(id, { enter(tl, ctx), steps: [(tl, ctx) => {}], leave(ctx), still(ctx) })
 *   window.__deck = { goTo(n, step), finish(), count(), info(), timelines() }   // slides are 1-indexed
 *   timelines() -> the current slide's [enter, ...played steps] GSAP timelines (read-only, for capture)
 *
 * ctx = { el, reduced, three, useThree(), loop(tween) }
 *   useThree() -> Promise<{ renderer, scene, camera, THREE }>, created once per visit and
 *   disposed when the slide is left. Without WebGL (or under reduced motion) it calls
 *   still(ctx) and the promise never resolves, so slide code needs no null check.
 *   loop(tween) registers an ambient repeating tween: paused under reduced motion,
 *   killed when the slide is left.
 * Three.js is loaded with import('three'): index.html must map "three" in an importmap.
 */
(function () {
  'use strict';

  const W = 1920, H = 1080;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const defs = {};
  let slides = [], deck, stage;
  let cur = -1, step = 0, tls = [], ctx = null;

  window.Deck = { slide(id, def) { defs[id] = def; } };

  // Author code must not break navigation mid-talk: report and carry on.
  function call(fn, ...args) {
    if (!fn) return;
    try { return fn(...args); } catch (e) { console.error(e); }
  }

  const def = () => defs[slides[cur].id] || {};
  const nSteps = () => (def().steps || []).length;
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const finishAll = () => tls.forEach((t) => t.progress(1));

  function timeline(fn) {
    const tl = gsap.timeline();
    call(fn, tl, ctx);
    return tl;
  }

  // ---- Three.js ----------------------------------------------------------

  let hasGL; // probed once: each probe costs a WebGL context
  function webgl() {
    if (hasGL === undefined) {
      try { hasGL = !!document.createElement('canvas').getContext('webgl2'); } catch { hasGL = false; }
    }
    return hasGL;
  }

  async function initThree(c, d) {
    const fallback = () => { call(d.still, c); return null; };
    if (reduced || !webgl()) return fallback();
    let THREE, renderer;
    try {
      THREE = await import('three');
      if (c.left) return null;
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    } catch {
      return fallback();
    }
    renderer.setPixelRatio(1); // ponytail: stage is 1920x1080 then CSS-scaled; raise for >1080p screens if blurry
    renderer.setSize(W, H, false);
    renderer.domElement.className = 'deck-three';
    c.el.prepend(renderer.domElement);
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(45, W / H, 0.1, 100);
    camera.position.z = 5;
    const render = () => renderer.render(scene, camera);
    gsap.ticker.add(render);
    const lost = () => {
      gsap.ticker.remove(render);
      renderer.domElement.remove();
      fallback();
    };
    renderer.domElement.addEventListener('webglcontextlost', lost);
    c.three = { renderer, scene, camera, THREE };
    c.disposeThree = () => {
      gsap.ticker.remove(render);
      [scene.background, scene.environment].forEach((t) => t?.isTexture && t.dispose());
      scene.traverse((o) => {
        o.geometry?.dispose();
        [].concat(o.material || []).forEach((m) => {
          for (const k in m) if (m[k]?.isTexture) m[k].dispose();
          m.dispose();
        });
      });
      renderer.domElement.removeEventListener('webglcontextlost', lost);
      renderer.dispose();
      renderer.forceContextLoss();
      renderer.domElement.remove();
      c.three = undefined;
    };
    return c.three;
  }

  // ---- Slide context -----------------------------------------------------

  function makeCtx(el, d) {
    const loops = [];
    let threeP = null;
    const c = {
      el, reduced, three: undefined,
      left: false, pending: [], disposeThree: null,
      useThree() {
        if (!threeP) { threeP = initThree(c, d); c.pending.push(threeP); }
        return threeP.then((t) => t || new Promise(() => {}));
      },
      loop(tween) {
        loops.push(tween);
        if (reduced) tween.pause();
        return tween;
      },
      dispose() {
        c.left = true;
        loops.forEach((t) => t.revert());
        call(c.disposeThree);
      },
    };
    return c;
  }

  // ---- Navigation --------------------------------------------------------

  function leave() {
    if (cur < 0) return;
    call(def().leave, ctx);
    tls.reverse().forEach((t) => t.revert());
    tls = [];
    ctx.dispose();
    slides[cur].classList.remove('is-active');
    slides[cur].setAttribute('aria-hidden', 'true');
  }

  // Show slide i (0-based) with s steps played. s > 0 shows everything in its final state.
  function render(i, s) {
    leave();
    cur = clamp(i, 0, slides.length - 1);
    const el = slides[cur];
    el.classList.add('is-active');
    el.removeAttribute('aria-hidden');
    ctx = makeCtx(el, def());
    const n = nSteps();
    s = reduced ? n : clamp(s, 0, n);
    tls = [timeline(def().enter)];
    step = 0;
    while (step < s) playStep();
    if (s || reduced) finishAll();
    sync();
  }

  function playStep() {
    finishAll(); // a click during an animation completes it before the next starts
    const tl = timeline(def().steps[step]);
    tls.push(tl);
    step++;
    if (reduced) tl.progress(1);
  }

  function next() {
    if (step < nSteps()) playStep();
    else if (cur < slides.length - 1) render(cur + 1, 0);
  }

  function prev() {
    if (step > 0 && !reduced) { tls.pop().revert(); step--; }
    else if (cur > 0) render(cur - 1, Infinity);
  }

  // location.replace rather than history.replaceState: the artifact frame has an opaque origin.
  function sync() {
    const h = '#slide-' + (cur + 1);
    if (location.hash !== h) location.replace(h);
  }

  const hashSlide = () => +(/^#slide-(\d+)$/.exec(location.hash) || [])[1] || 0;

  function fit() {
    const s = Math.min(deck.clientWidth / W, deck.clientHeight / H);
    stage.style.transform = `translate(-50%, -50%) scale(${s})`;
  }

  async function settle() {
    await Promise.allSettled(ctx.pending);
    await new Promise(requestAnimationFrame);
  }

  const api = {
    goTo(n, s = 0) { render(n - 1, s); return settle(); },
    finish() {
      while (step < nSteps()) playStep();
      finishAll();
      slides[cur].getAnimations().forEach((a) => a.finish()); // the CSS fade-in
      return settle();
    },
    count: () => slides.length,
    info: () => ({ slide: cur + 1, step, steps: nSteps(), id: slides[cur].id }),
    timelines: () => [...tls],
  };

  function start(data) {
    deck = document.querySelector('.deck');
    stage = deck.querySelector('.stage');
    slides = [...stage.querySelectorAll('.slide')];
    slides.forEach((s) => s.setAttribute('aria-hidden', 'true'));
    new ResizeObserver(fit).observe(deck);
    fit();

    addEventListener('keydown', (e) => {
      if (e.target.closest?.('input, textarea, select, [contenteditable]')) return;
      switch (e.key) {
        case 'ArrowRight': case ' ': case 'PageDown': next(); break;
        case 'ArrowLeft': case 'PageUp': prev(); break;
        case 'Home': render(0, 0); break;
        case 'End': render(slides.length - 1, 0); break;
        default: return;
      }
      e.preventDefault();
    });
    deck.addEventListener('click', (e) => { if (!e.target.closest('a, button')) next(); });
    addEventListener('hashchange', () => {
      const n = hashSlide();
      if (n && n !== cur + 1) render(n - 1, 0);
    });

    window.claude?.hot?.snapshot?.(() => ({ slide: cur + 1, step }));
    if (data?.slide) render(data.slide - 1, data.step);
    else render((hashSlide() || 1) - 1, 0);
    window.__deck = api;
  }

  document.addEventListener('DOMContentLoaded', () => {
    const hot = window.claude?.hot;
    if (hot?.ready) hot.ready(start);
    else start(hot?.data);
  });
})();
