// Blocking checks (SPEC §9): node check.mjs <deckDir> [--baseline-frame-ms N]
// Prints { passed, gpu, frameMs, failures: [{ check, slide, detail }], skipped } and exits 1 on any failure.
import { mkdtemp, readdir, readFile, rm, stat } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { exportDeck } from './export.mjs';
import { minRatio, textContrast } from './lib/contrast.mjs';
import { openDeck } from './lib/serve-deck.mjs';

const MAX_BYTES = 3 * 1024 * 1024;
const FONT = /\.(woff2?|ttf|otf)$/i;
const ALLOWED_HOSTS = new Set(['fonts.googleapis.com', 'fonts.gstatic.com']); // allowed by the artifact platform
const SOFTWARE_GL = /SwiftShader|llvmpipe|softpipe/i;

// Bytes of every file in the deck folder, fonts excluded.
export async function deckBytes(dir) {
  const entries = await readdir(dir, { recursive: true, withFileTypes: true });
  const files = entries.filter((e) => e.isFile() && !FONT.test(e.name));
  const sizes = await Promise.all(files.map((e) => stat(join(e.parentPath, e.name)).then((s) => s.size)));
  return sizes.reduce((a, b) => a + b, 0);
}

// Hardware: median 50 fps. Software rendering is too slow to judge in absolute terms,
// so it only fails when 20% slower than a baseline measured on the same machine.
export function fpsVerdict({ gpu, frameMs, baselineFrameMs }) {
  if (gpu === 'hardware') return frameMs > 20 ? `median ${Math.round(1000 / frameMs)} fps < 50` : null;
  if (baselineFrameMs && frameMs > 1.2 * baselineFrameMs) {
    return `frame ${frameMs.toFixed(1)} ms > 1.2 x baseline ${baselineFrameMs} ms (software GPU)`;
  }
  return null;
}

const median = (xs) => {
  const s = [...xs].sort((a, b) => a - b);
  return s.length ? (s[(s.length - 1) >> 1] + s[s.length >> 1]) / 2 : 0;
};

// SKETCH blocks of slides.js (diagrams.md §1 step 4). A block comment with a line starting
// `SKETCH <target>`; <target> names its slides, several joined by "/" or ",": a slide id
// (`cover`) or a 1-based index (`s4`, `s04`). Each block carries the four method fields.
export const SKETCH_FIELDS = ['glance', 'simple', 'rich', 'labels'];
export function parseSketches(js, ids) {
  const out = [];
  for (const [c] of js.matchAll(/\/\*[\s\S]*?\*\//g)) {
    const m = /^[ \t]*(?:\/\*)?[ \t]*SKETCH[ \t]+([^\s·:]+)/m.exec(c);
    if (!m) continue;
    const slides = m[1].split(/[/,]/).map((t) => {
      const i = ids.indexOf(t);
      if (i >= 0) return i + 1;
      const k = /^s(\d+)$/i.exec(t);
      return k && +k[1] >= 1 && +k[1] <= ids.length ? +k[1] : null;
    }).filter(Boolean);
    const missing = SKETCH_FIELDS.filter((f) => !new RegExp(`\\b${f}\\s*:`).test(c));
    out.push({ target: m[1], slides, missing });
  }
  return out;
}

// ---- In-page probes (serialised into the page by page.evaluate) ----------------------------

// rAF intervals until no GSAP timeline or finite CSS animation runs (at least minMs, at most maxMs).
function sampleFrames([minMs, maxMs]) {
  // Infinitely repeating tweens (ambient loops) never settle: they don't count as busy.
  const busy = () => __deck.timelines().some((t) => t.isActive()
    && (t.totalDuration() < 1e5 ? true : t.getChildren(true, true, true).some((c) => c.isActive() && c.totalDuration() < 1e5)))
    || document.getAnimations().some((a) => a.playState === 'running' && Number.isFinite(a.effect?.getComputedTiming().endTime));
  return new Promise((done) => {
    const out = [];
    let t0, last;
    requestAnimationFrame(function frame(t) {
      if (t0 === undefined) t0 = t; else out.push(t - last);
      last = t;
      if (t - t0 < maxMs && (t - t0 < minMs || busy())) requestAnimationFrame(frame);
      else done(out);
    });
  });
}

// Every visible text element of the active slide: overflow, size, colours, opacity.
function inspectSlide() {
  const slide = document.querySelector('.slide.is-active');
  const stageBox = document.querySelector('.stage').getBoundingClientRect();
  const ctx = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
  ctx.canvas.width = ctx.canvas.height = 1;
  const rgba = (c) => { // any CSS colour (oklch, color-mix...) -> sRGB
    ctx.clearRect(0, 0, 1, 1);
    ctx.fillStyle = c;
    ctx.fillRect(0, 0, 1, 1);
    const d = ctx.getImageData(0, 0, 1, 1).data;
    return [d[0], d[1], d[2], d[3] / 255];
  };
  const out = (r, box) => r.left < box.left - 1 || r.right > box.right + 1 || r.top < box.top - 1 || r.bottom > box.bottom + 1;
  const clips = (cs, axis) => cs[`overflow${axis}`] !== 'visible';
  const ancestors = (el) => { const a = []; for (let e = el; e; e = e.parentElement) a.push(e); return a; };
  // Paint of an SVG element (its fill) or the CSS colour, null for gradients/patterns.
  const paint = (e, ecs) => {
    if (!(e instanceof SVGElement)) return rgba(ecs.color);
    if (ecs.fill === 'none') return [0, 0, 0, 0];
    if (ecs.fill.startsWith('url')) return null;
    const c = rgba(ecs.fill);
    c[3] *= +ecs.fillOpacity;
    return c;
  };

  const items = [];
  for (const el of slide.querySelectorAll('*')) {
    if (el.closest('aside.notes, script, style, template')) continue;
    const texts = [...el.childNodes].filter((n) => n.nodeType === 3 && n.data.trim());
    if (!texts.length || !el.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue;
    const range = document.createRange();
    const rects = texts.flatMap((n) => { range.selectNodeContents(n); return [...range.getClientRects()]; });
    if (!rects.length) continue;
    const cs = getComputedStyle(el);
    const full = texts.map((n) => n.data.trim()).join(' ');
    const text = full.slice(0, 40);
    const overflow = [];

    // Rendered font size in stage px: font-size times the scale of every ancestor transform
    // (rotation-proof; stage scale is 1 at 1920x1080). SVG adds its viewBox scale via getScreenCTM.
    let scale = 1;
    if (el instanceof SVGElement) { const m = el.getScreenCTM(); if (m) scale = Math.hypot(m.a, m.b); }
    else for (const a of ancestors(el)) { const m = new DOMMatrix(getComputedStyle(a).transform); scale *= Math.hypot(m.a, m.b); }
    const px = parseFloat(cs.fontSize) * scale;

    // Range rects span the font's whole ascent+descent, taller than the line box when
    // line-height < ~1.15: shrink them vertically to the glyphs' real ink before judging clipping.
    // Measure the glyphs as rendered: text-transform and small-caps change the letters.
    const shown = { uppercase: full.toUpperCase(), lowercase: full.toLowerCase(),
      capitalize: full.replace(/(^|\s)(\S)/g, (_, a, b) => a + b.toUpperCase()) }[cs.textTransform] ?? full;
    ctx.font = `${cs.fontStyle} ${cs.fontVariantCaps === 'normal' ? '' : 'small-caps'} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
    const m = ctx.measureText(shown);
    const k = px / parseFloat(cs.fontSize) || 1;
    const insetTop = Math.max(0, m.fontBoundingBoxAscent - m.actualBoundingBoxAscent) * k;
    const insetBottom = Math.max(0, m.fontBoundingBoxDescent - m.actualBoundingBoxDescent) * k;
    const r = {
      left: Math.min(...rects.map((x) => x.left)), right: Math.max(...rects.map((x) => x.right)),
      top: Math.min(...rects.map((x) => x.top)) + insetTop, bottom: Math.max(...rects.map((x) => x.bottom)) - insetBottom,
    };

    // The box the text lays out in: inline elements belong to their block.
    let box = el;
    while (box !== slide && /^(inline|contents)$/.test(getComputedStyle(box).display)) box = box.parentElement;
    const b = box.getBoundingClientRect();
    if (r.left < b.left - 1 || r.right > b.right + 1) overflow.push('wider than its box');
    // Clipped by any ancestor with overflow other than visible (the stage itself included).
    for (const a of ancestors(el)) {
      const acs = getComputedStyle(a), ab = a.getBoundingClientRect();
      const lim = {
        left: clips(acs, 'X') ? ab.left : -Infinity, right: clips(acs, 'X') ? ab.right : Infinity,
        top: clips(acs, 'Y') ? ab.top : -Infinity, bottom: clips(acs, 'Y') ? ab.bottom : Infinity,
      };
      if (out(r, lim)) { overflow.push('clipped'); break; }
    }
    if (out(r, stageBox)) overflow.push('outside the 1920x1080 stage');

    // Background: what is painted under the text centre, topmost first.
    // Diagram focus() dims context on purpose and marks it data-dg-dim="1": that text is judged
    // as if undimmed. Any other opacity (an author's .muted { opacity: .6 }) counts.
    let opacity = 1;
    for (const a of ancestors(el)) if (a.getAttribute('data-dg-dim') !== '1') opacity *= +getComputedStyle(a).opacity;
    const fg = paint(el, cs);
    if (fg) fg[3] *= opacity;
    const x = Math.min(Math.max((r.left + r.right) / 2, 0), innerWidth - 1);
    const y = Math.min(Math.max((r.top + r.bottom) / 2, 0), innerHeight - 1);
    const hit = document.elementsFromPoint(x, y);
    const stack = hit.includes(el) ? hit.slice(hit.indexOf(el)) : ancestors(el);
    // An <svg> root is see-through; its shapes paint their fill.
    let layers = fg && [];
    for (const e of fg ? stack : []) {
      const ecs = getComputedStyle(e);
      if ((e !== el && /^(CANVAS|IMG|VIDEO|IFRAME|OBJECT|EMBED|image|foreignObject)$/.test(e.tagName)) || ecs.backgroundImage !== 'none') { layers = null; break; }
      const bg = e !== el && e instanceof SVGGeometryElement ? paint(e, ecs) : rgba(ecs.backgroundColor);
      if (!bg) { layers = null; break; }
      if (bg[3] > 0) layers.push(bg);
      if (bg[3] >= 1) break;
    }
    items.push({ text, overflow, px, weight: +cs.fontWeight || 400, fg, layers });
  }
  return items;
}

// Ids of the active slide's Diagram edges whose stroke is not fully drawn.
function undrawnEdges() {
  const slide = document.querySelector('.slide.is-active');
  return [...slide.querySelectorAll('.dg-path, .dg-mask')]
    .filter((p) => parseFloat(getComputedStyle(p).strokeDashoffset) > 0.01)
    .map((p) => p.closest('[data-edge-group]')?.dataset.edgeGroup);
}

// Labels left unfinished in the final state: a text block ending in "—", "–", ":" or "…" (the
// value after it never came), or a label shape (SVG <text>, diagram node or edge label) left empty.
function unfinishedLabels() {
  const slide = document.querySelector('.slide.is-active');
  const out = [], units = new Set();
  const block = (e) => { while (e !== slide && /^(inline|contents)$/.test(getComputedStyle(e).display)) e = e.parentElement; return e; };
  for (const el of slide.querySelectorAll('*')) {
    if (el.closest('aside.notes, script, style, template') || !el.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue;
    if (el.matches('svg text, [data-node], .dg-label') && !el.textContent.trim() && !el.querySelector('img, svg, canvas')) {
      out.push(`empty <${el.tagName.toLowerCase()}${el.dataset.node ? ` data-node="${el.dataset.node}"` : ''}>`);
    }
    if ([...el.childNodes].some((n) => n.nodeType === 3 && n.data.trim())) units.add(el instanceof SVGElement ? el.closest('text') ?? el : block(el));
  }
  for (const u of units) {
    const t = (u instanceof SVGElement ? u.textContent : u.innerText).trim().replace(/\s+/g, ' ');
    if (/[—–:…]$/.test(t)) out.push(`"${t.slice(-40)}" ends with "${t.at(-1)}": unfinished label`);
  }
  return out;
}

// What makes the active slide a schema in its final state: an <svg> with >= 8 visible shapes,
// or a visible Three.js canvas. For a canvas, `labels` counts the scene's on-screen names: visible
// text >= 23.5 px over the canvas box, outside the text column (the slide's child holding its
// first h1-h3), not in a header or footer, and absolutely positioned (itself or an ancestor
// under the slide): projected labels are, a text column in flow is not.
// ponytail: geometric heuristic; a label set in flow, or a column without a heading, fools it.
function schemaProbe() {
  const slide = document.querySelector('.slide.is-active');
  const vis = (e) => e.checkVisibility({ opacityProperty: true, visibilityProperty: true });
  const shapes = Math.max(0, ...[...slide.querySelectorAll('svg')].filter(vis)
    .map((s) => [...s.querySelectorAll('path, rect, circle, ellipse, line, polyline, polygon')].filter(vis).length));
  const canvas = [...slide.querySelectorAll('canvas.deck-three')].find(vis); // the runtime's Three.js canvas
  if (!canvas) return { shapes, canvas: false, labels: 0 };
  const cb = canvas.getBoundingClientRect();
  let col = slide.querySelector('h1, h2, h3');
  while (col && col.parentElement !== slide) col = col.parentElement;
  let labels = 0;
  for (const el of slide.querySelectorAll('*')) {
    if (el.closest('aside.notes, script, style, template, header, footer') || (col && col.contains(el))) continue;
    if (![...el.childNodes].some((n) => n.nodeType === 3 && n.data.trim()) || !vis(el)) continue;
    if (parseFloat(getComputedStyle(el).fontSize) < 23.5) continue;
    let abs = false;
    for (let a = el; a !== slide && !abs; a = a.parentElement) abs = /^(absolute|fixed)$/.test(getComputedStyle(a).position);
    const r = el.getBoundingClientRect();
    if (abs && r.right > cb.left && r.left < cb.right && r.bottom > cb.top && r.top < cb.bottom) labels++;
  }
  return { shapes, canvas: true, labels };
}

// Effective opacity and text of every text element (visible or not), by key.
function opacities() {
  const slide = document.querySelector('.slide.is-active');
  const res = {};
  for (const el of slide.querySelectorAll('*')) {
    if (el.closest('aside.notes, script, style, template')) continue;
    const text = [...el.childNodes].filter((n) => n.nodeType === 3).map((n) => n.data.trim()).join(' ').trim();
    if (!text) continue;
    const parts = [];
    for (let e = el; e !== slide; e = e.parentElement) {
      parts.unshift(`${e.tagName}${[...e.parentElement.children].filter((s) => s.tagName === e.tagName).indexOf(e)}`);
    }
    let o = el.checkVisibility({ visibilityProperty: true }) ? 1 : 0;
    for (let e = el; e && o; e = e.parentElement) o *= +getComputedStyle(e).opacity;
    res[parts.join('>')] = { o, text: text.slice(0, 40) };
  }
  return res;
}

// ---- The check ------------------------------------------------------------------------------

export async function check(deckDir, { baselineFrameMs } = {}) {
  const failures = [];
  const seen = new Set();
  const fail = (check, slide, detail) => {
    // An error repeats on every visit of its slide: keep the first sighting, from the slide-by-slide
    // pass, where `slide` is exact (during keyboard walks it can lag one slide behind).
    const k = check === 'console' ? `console|${detail}` : `${check}|${slide}|${detail}`;
    if (!seen.has(k)) { seen.add(k); failures.push({ check, slide, detail }); }
  };
  const skipped = { contrast: 0 };
  let current = null; // slide being exercised, for console attribution
  let navErrors = null; // page errors collected during the navigation walk
  let fontsOffline = false;
  const allowed = (u) => { try { return ALLOWED_HOSTS.has(new URL(u).hostname); } catch { return false; } };

  const bytes = await deckBytes(deckDir);
  if (bytes > MAX_BYTES) fail('weight', null, `${(bytes / 1048576).toFixed(2)} MB > 3 MB (fonts excluded)`);

  const onPage = async (page) => {
    page.on('console', (m) => {
      if (m.type() === 'error' && !allowed(m.location().url)) fail('console', current, m.text().split('\n')[0]);
    });
    // Google Fonts load for real so text is measured in its real font. Offline, the run goes on
    // with fallback fonts and says so.
    page.on('requestfailed', (r) => { if (allowed(r.url())) fontsOffline = true; });
    page.on('pageerror', (e) => { fail('console', current, String(e)); navErrors?.push(String(e)); });
    // Other external requests are recorded and answered empty, so the run stays offline and the
    // stand-in does not also show up as a console error.
    await page.route('**/*', (route) => {
      const url = new URL(route.request().url());
      if (url.hostname === '127.0.0.1' || ALLOWED_HOSTS.has(url.hostname)) return route.continue();
      fail('network', null, url.href);
      const type = { stylesheet: 'text/css', script: 'text/javascript' }[route.request().resourceType()];
      return route.fulfill({ status: 200, body: '', contentType: type, headers: { 'access-control-allow-origin': '*' } });
    });
  };

  let page, close;
  try {
    ({ page, close } = await openDeck(deckDir, {}, { onPage, launchOptions: { args: ['--ignore-gpu-blocklist', '--enable-gpu'] } }));
  } catch (e) {
    fail('navigation', null, `deck did not start: ${String(e.message || e).split('\n')[0]}`);
    return { passed: false, gpu: null, frameMs: 0, failures, skipped, fontsOffline };
  }
  let gpu, frameMs;
  try {
    await page.evaluate(() => document.fonts.ready);
    const renderer = await page.evaluate(() => {
      const gl = document.createElement('canvas').getContext('webgl2') || document.createElement('canvas').getContext('webgl');
      if (!gl) return '';
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const name = gl.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER);
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return name;
    });
    gpu = renderer && !SOFTWARE_GL.test(renderer) ? 'hardware' : 'software';

    // Pass 1, normal motion: play every animation, sample frames, inspect each resulting state.
    const count = await page.evaluate(() => __deck.count());
    const ids = await page.evaluate(() => [...document.querySelectorAll('.stage .slide')].map((s) => s.id));
    const js = await readFile(join(deckDir, 'slides.js'), 'utf8').catch(() => '');
    const sketches = parseSketches(js, ids);
    for (const k of sketches) if (k.missing.length) fail('sketch', k.slides[0] ?? null, `SKETCH ${k.target} lacks ${k.missing.map((f) => f + ':').join(' ')}`);
    const frames = [], finals = [], steps = [];
    const inspect = async (n) => {
      for (const it of await page.evaluate(inspectSlide)) {
        const label = `"${it.text}"`;
        for (const o of it.overflow) fail('overflow', n, `${label}: ${o}`);
        if (it.px < 23.5) fail('text-size', n, `${label}: ${it.px.toFixed(1)}px < 24px`);
        if (!it.layers) { skipped.contrast++; continue; }
        const ratio = textContrast(it.fg, it.layers), min = minRatio(it.px, it.weight);
        if (ratio < min) fail('contrast', n, `${label}: ${ratio.toFixed(2)}:1 < ${min}:1`);
      }
    };
    for (let n = 1; n <= count; n++) {
      current = n;
      await page.evaluate((n) => __deck.goTo(n), n);
      frames.push(...await page.evaluate(sampleFrames, [300, 5000]));
      await inspect(n);
      steps[n] = (await page.evaluate(() => __deck.info())).steps;
      for (let s = 1; s <= steps[n]; s++) {
        await page.keyboard.press('ArrowRight');
        // A broken keyboard is the navigation check's business: still inspect the right state.
        if ((await page.evaluate(() => __deck.info())).step !== s) await page.evaluate(([n, s]) => __deck.goTo(n, s), [n, s]);
        frames.push(...await page.evaluate(sampleFrames, [0, 5000]));
        await inspect(n);
      }
      await page.evaluate(() => __deck.finish());
      finals[n] = await page.evaluate(opacities);
      // Diagram edges start undrawn: one never passed to draw() stays invisible.
      for (const id of await page.evaluate(undrawnEdges)) fail('edges', n, `edge ${id} never drawn`);
      for (const d of await page.evaluate(unfinishedLabels)) fail('labels', n, d);
      const sch = await page.evaluate(schemaProbe);
      if ((sch.canvas || sch.shapes >= 8) && !sketches.some((k) => k.slides.includes(n))) {
        fail('sketch', n, `${sch.canvas ? '3D canvas' : `<svg> with ${sch.shapes} shapes`} and no SKETCH ${ids[n - 1]} block in slides.js`);
      }
      if (sch.canvas && sch.labels < 2) fail('scene-labels', n, `${sch.labels} label(s) on the 3D scene, need >= 2 anchored HTML labels outside the text column`);
    }
    frameMs = median(frames);
    const slow = fpsVerdict({ gpu, frameMs, baselineFrameMs });
    if (slow) fail('fps', null, slow);

    // Navigation: forward with ArrowRight through every slide and step, then back to the start.
    current = null;
    navErrors = [];
    const want = [];
    for (let n = 1; n <= count; n++) for (let s = 0; s <= steps[n]; s++) want.push(`${n}:${s}`);
    const walk = async (key) => {
      const seen = [];
      for (let i = 0; i < want.length + 5; i++) {
        const { slide, step } = await page.evaluate(() => __deck.info());
        current = slide;
        if (seen.at(-1) === `${slide}:${step}`) break;
        seen.push(`${slide}:${step}`);
        await page.keyboard.press(key);
      }
      return seen;
    };
    await page.evaluate(() => __deck.goTo(1, 0));
    const fwd = await walk('ArrowRight');
    const back = await walk('ArrowLeft');
    for (const [name, path, end] of [['forward', fwd, want.at(-1)], ['backward', back, want[0]]]) {
      const missing = want.filter((k) => !path.includes(k));
      if (missing.length || path.at(-1) !== end) {
        fail('navigation', +path.at(-1).split(':')[0], `${name} walk stopped at ${path.at(-1)}, never reached ${missing.join(', ') || end}`);
      }
    }
    for (const e of navErrors) fail('navigation', null, `page error while navigating: ${e}`);
    navErrors = null;

    // Pass 2, reduced motion: each slide must open with everything visible in its final state.
    await page.emulateMedia({ reducedMotion: 'reduce' });
    current = null;
    await page.reload();
    await page.waitForFunction(() => window.__deck, null, { timeout: 10000 });
    for (let n = 1; n <= count; n++) {
      current = n;
      await page.evaluate((n) => __deck.goTo(n), n);
      const got = await page.evaluate(opacities);
      for (const [k, { o, text }] of Object.entries(finals[n])) {
        const g = got[k]?.o ?? 0;
        if (o > 0.01 && g < o - 0.01) fail('reduced-motion', n, `"${text}": opacity ${g.toFixed(2)} instead of ${o.toFixed(2)}`);
      }
    }
    current = null;
  } finally {
    await close();
  }

  const tmp = await mkdtemp(join(tmpdir(), 'designer-check-'));
  try {
    const pdf = join(tmp, 'deck.pdf');
    await exportDeck(deckDir, { pdf });
    if (!(await stat(pdf)).size) fail('export', null, 'empty PDF');
  } catch (e) {
    fail('export', null, String(e.message || e));
  } finally {
    await rm(tmp, { recursive: true, force: true });
  }

  return { passed: !failures.length, gpu, frameMs, failures, skipped, fontsOffline };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { values, positionals } = (await import('node:util')).parseArgs({
    allowPositionals: true,
    options: { 'baseline-frame-ms': { type: 'string' } },
  });
  if (!positionals[0]) {
    console.error('usage: node check.mjs <deckDir> [--baseline-frame-ms N]');
    process.exit(1);
  }
  const baseline = values['baseline-frame-ms'];
  const res = await check(resolve(positionals[0]), { baselineFrameMs: baseline === undefined ? undefined : +baseline });
  console.log(JSON.stringify(res, null, 2));
  process.exit(res.passed ? 0 : 1);
}
