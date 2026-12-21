// Blocking checks (SPEC §9): node check.mjs <deckDir> [--baseline-frame-ms N]
// Prints { passed, gpu, frameMs, failures: [{ check, slide, detail }], skipped, measured } and exits 1 on any failure.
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
// `unnamed` holds an opt-out phrase found in its labels: field ("not named here", "pas nommées"):
// every drawn distinction carries a label or is removed (3d.md, diagrams.md).
export const SKETCH_FIELDS = ['glance', 'simple', 'rich', 'labels'];
// ponytail: a phrase list in English and French, not a reading of the scene; add phrasings as runs show them.
export const UNNAMED = /\b(?:not|never)\s+(?:named|labell?ed)|\bun(?:named|labell?ed)\b|\b(?:pas|non|jamais)\s+(?:nommé|étiqueté|libellé)e?s?|\bsans\s+(?:nom|libellé|étiquette)s?(?![\p{L}])/iu;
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
    // The labels: field runs until the next `field:` line, an ASCII-layout line or the comment's end.
    const labels = /\blabels\s*:([\s\S]*?)(?=\n[ \t*]*(?:[a-z]+\s*:|\[)|\*\/|$)/.exec(c);
    const unnamed = labels && UNNAMED.exec(labels[1])?.[0];
    out.push({ target: m[1], slides, missing, unnamed: unnamed ?? null });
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
  const boxes = new Map(); // positioned box of each label -> its rect and text, marked for the cover test
  for (const el of slide.querySelectorAll('*')) {
    if (el.closest('aside.notes, script, style, template, header, footer') || (col && col.contains(el))) continue;
    if (![...el.childNodes].some((n) => n.nodeType === 3 && n.data.trim()) || !vis(el)) continue;
    if (parseFloat(getComputedStyle(el).fontSize) < 23.5) continue;
    let abs = null;
    for (let a = el; a !== slide && !abs; a = a.parentElement) if (/^(absolute|fixed)$/.test(getComputedStyle(a).position)) abs = a;
    const r = el.getBoundingClientRect();
    if (abs && r.right > cb.left && r.left < cb.right && r.bottom > cb.top && r.top < cb.bottom) {
      labels++;
      if (!boxes.has(abs)) {
        const b = abs.getBoundingClientRect();
        abs.setAttribute('data-chk-label', '');
        boxes.set(abs, { text: abs.textContent.trim().replace(/\s+/g, ' ').slice(0, 30), left: b.left, top: b.top, right: b.right, bottom: b.bottom });
      }
    }
  }
  return { shapes, canvas: true, labels, boxes: [...boxes.values()] };
}

// Two scene labels overlapping each other (more than 4 px both ways).
export function labelOverlaps(boxes) {
  const out = [];
  boxes.forEach((a, i) => boxes.slice(i + 1).forEach((b) => {
    if (Math.min(a.right, b.right) - Math.max(a.left, b.left) > 4 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 4) {
      out.push(`labels "${a.text}" and "${b.text}" overlap`);
    }
  }));
  return out;
}

// The body of the active slide (voidProbe, textGrid): under its title (a title in a side column
// starts it at the top), above its take-away or footer, inside its padding. Without a title, the
// content box. Installed in the page as window.__chkZone.
function bodyZone(slide) {
  const vis = (e) => e.checkVisibility({ opacityProperty: true, visibilityProperty: true });
  const title = [...slide.querySelectorAll('h1, h2, h3')].find(vis);
  const sb = slide.getBoundingClientRect(), cs = getComputedStyle(slide);
  const inner = sb.width - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
  let col = title;
  while (col && col.parentElement !== slide) col = col.parentElement;
  // A title in a side column: the body is the whole content box, the column included.
  const top = !col || col.getBoundingClientRect().width < 0.6 * inner ? sb.top + parseFloat(cs.paddingTop) : title.getBoundingClientRect().bottom;
  const ends = [...slide.querySelectorAll('footer, .foot, .take, [data-takeaway]')].filter(vis)
    .map((e) => e.getBoundingClientRect().top).filter((t) => t > top);
  return {
    left: sb.left + parseFloat(cs.paddingLeft), right: sb.right - parseFloat(cs.paddingRight),
    top, bottom: Math.min(sb.bottom - parseFloat(cs.paddingBottom), ...ends),
  };
}

// Pixel probes run on a PNG screenshot of the final state, taken with the ground motif
// (.stage::before/::after) hidden, so "ground" is the stage's background colour alone.
// Decoded in the page (installed as window.__chkShot): an <img> drawn on a canvas, no PNG decoder.
async function shotPixels(b64) {
  const img = new Image();
  img.src = `data:image/png;base64,${b64}`;
  await img.decode();
  const c = document.createElement('canvas');
  c.width = img.width; c.height = img.height;
  const x = c.getContext('2d', { willReadFrequently: true });
  x.drawImage(img, 0, 0);
  x.fillStyle = getComputedStyle(document.querySelector('.stage')).backgroundColor;
  x.fillRect(0, 0, 1, 1);
  const g = x.getImageData(0, 0, 1, 1).data; // the ground colour, as the canvas paints it
  x.drawImage(img, 0, 0);
  return { d: x.getImageData(0, 0, c.width, c.height).data, w: c.width, g };
}

// Scene labels whose box (labels hidden for the shot) lies over the scene's meshes: more than
// 25 % of its pixels far (> 24 per channel) from the ground.
async function labelsOverMesh([b64, boxes]) {
  const { d, w, g } = await __chkShot(b64);
  return boxes.filter((b) => {
    let n = 0, far = 0;
    for (let y = Math.ceil(b.top) + 2; y < b.bottom - 2; y++) {
      for (let x = Math.ceil(b.left) + 2; x < b.right - 2; x++) {
        const i = (y * w + x) * 4;
        n++;
        if (Math.max(Math.abs(d[i] - g[0]), Math.abs(d[i + 1] - g[1]), Math.abs(d[i + 2] - g[2])) > 24) far++;
      }
    }
    return n && far / n > 0.25;
  }).map((b) => `label "${b.text}" covers a mesh`);
}

// Largest empty rectangle in the body zone of the active slide: below its title (first visible
// h1-h3; a title in a side column starts the zone at the top), above its take-away or footer
// (`footer`, `.foot`, `.take`, `[data-takeaway]`), inside its padding. Empty = 4 px cells whose
// every pixel is within 6 per channel of the ground. Also counts the body's words.
// Returns null without a title or for an h1 (cover, section title: calm space is chosen there).
// ponytail: zone found by convention (title, take-away classes), not by layout analysis.
async function voidProbe(b64) {
  const slide = document.querySelector('.slide.is-active');
  const vis = (e) => e.checkVisibility({ opacityProperty: true, visibilityProperty: true });
  const title = [...slide.querySelectorAll('h1, h2, h3')].find(vis);
  if (!title || title.tagName === 'H1') return null;
  const zone = __chkZone(slide);
  let words = 0;
  const walk = document.createTreeWalker(slide, NodeFilter.SHOW_TEXT);
  for (let n; (n = walk.nextNode());) {
    const el = n.parentElement, r = el.getBoundingClientRect();
    if (el.closest('aside.notes, script, style, template') || !vis(el)) continue;
    if (r.top >= zone.top - 1 && r.bottom <= zone.bottom + 1) words += n.data.split(/\s+/).filter((t) => /[\p{L}\p{N}]/u.test(t)).length;
  }
  const { d, w, g } = await __chkShot(b64);
  const C = 4, c0 = Math.ceil(zone.left / C), c1 = Math.floor(zone.right / C);
  const r0 = Math.ceil(zone.top / C), r1 = Math.floor(zone.bottom / C);
  if (c1 <= c0 || r1 <= r0) return null;
  const empty = (r, c) => {
    for (let y = r * C; y < r * C + C; y++) {
      for (let x = c * C; x < c * C + C; x++) {
        const i = (y * w + x) * 4;
        if (Math.max(Math.abs(d[i] - g[0]), Math.abs(d[i + 1] - g[1]), Math.abs(d[i + 2] - g[2])) > 6) return false;
      }
    }
    return true;
  };
  // Largest rectangle of empty cells: histogram of empty run heights, one stack pass per row.
  const h = new Array(c1 - c0).fill(0);
  let best = { a: 0 };
  for (let r = r0; r < r1; r++) {
    for (let c = c0; c < c1; c++) h[c - c0] = empty(r, c) ? h[c - c0] + 1 : 0;
    const st = [];
    for (let i = 0; i <= h.length; i++) {
      const v = i < h.length ? h[i] : 0;
      while (st.length && h[st.at(-1)] >= v) {
        const hh = h[st.pop()], l = st.length ? st.at(-1) + 1 : 0, a = hh * (i - l);
        if (a > best.a) best = { a, x: (c0 + l) * C, y: (r - hh + 1) * C, w: (i - l) * C, h: hh * C };
      }
      st.push(i);
    }
  }
  const area = (c1 - c0) * (r1 - r0);
  return { words, share: best.a / area, rect: best.a ? { x: best.x, y: best.y, w: best.w, h: best.h } : null };
}

// Text standing in for a diagram (diagrams.md §1): in the final state, >= 12 text cells of
// >= 6 words each, aligned in a grid (each shares its left edge with another cell, and its top
// edge with another). A cell is the block holding the text. Cells inside [data-table-is-claim]
// do not count. Returns the cell count, whether the container opted out anywhere, and two areas
// as shares of the body: `grid`, the cells' union box; `drawn`, the sum over drawings of each
// one's box (an <svg>'s visible shapes, the Three.js canvas, the [data-node] set), so a thin
// header strip and a chip row stay thin wherever they sit.
// ponytail: boxes, not ink; a diagram drawn in HTML/CSS without [data-node] counts as text.
function textGrid() {
  const slide = document.querySelector('.slide.is-active');
  const block = (e) => { while (e !== slide && /^(inline|contents)$/.test(getComputedStyle(e).display)) e = e.parentElement; return e; };
  const words = new Map();
  const walk = document.createTreeWalker(slide, NodeFilter.SHOW_TEXT);
  for (let n; (n = walk.nextNode());) {
    const el = n.parentElement;
    if (el.closest('aside.notes, script, style, template, svg, [data-table-is-claim]') || !el.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue;
    const u = block(el);
    words.set(u, (words.get(u) ?? 0) + n.data.split(/\s+/).filter((t) => /[\p{L}\p{N}]/u.test(t)).length);
  }
  const cells = [...words].filter(([, k]) => k >= 6).map(([u]) => u.getBoundingClientRect());
  const near = (a, b) => Math.abs(a - b) <= 4;
  const grid = cells.filter((r) => cells.some((s) => s !== r && near(s.left, r.left)) && cells.some((s) => s !== r && near(s.top, r.top)));
  const z = __chkZone(slide);
  // Area of the rects' union box, clipped to the body.
  const area = (rs) => {
    if (!rs.length) return 0;
    const w = Math.min(z.right, Math.max(...rs.map((r) => r.right))) - Math.max(z.left, Math.min(...rs.map((r) => r.left)));
    const h = Math.min(z.bottom, Math.max(...rs.map((r) => r.bottom))) - Math.max(z.top, Math.min(...rs.map((r) => r.top)));
    return Math.max(0, w) * Math.max(0, h);
  };
  const vis = (e) => e.checkVisibility({ opacityProperty: true, visibilityProperty: true });
  const box = (e) => e.getBoundingClientRect();
  const drawn = [...slide.querySelectorAll('svg')].filter(vis)
    .map((s) => area([...s.querySelectorAll('path, rect, circle, ellipse, line, polyline, polygon')].filter(vis).map(box)))
    .concat([...slide.querySelectorAll('canvas.deck-three')].filter(vis).map((c) => area([box(c)])))
    .concat(area([...slide.querySelectorAll('[data-node]')].filter(vis).map(box)))
    .reduce((a, b) => a + b, 0);
  const body = area([z]) || 1;
  return { cells: grid.length, optOut: !!slide.querySelector('[data-table-is-claim]'), grid: area(grid) / body, drawn: drawn / body };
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

// Spread of the ground itself: every slide's content hidden, the stage pseudo-elements (motif,
// tonal field) kept. L* of every 4th pixel of the stage, spread = p95 - p5. A flat colour with a
// thin 1 px grid measures ~0: thin lines sit below p5's 5 % of pixels; a tonal field, large
// shapes or a cropped drawing of the subject raise it.
async function groundSpread(b64) {
  const r = document.querySelector('.stage').getBoundingClientRect();
  const { d, w } = await __chkShot(b64);
  const lin = (c) => ((c /= 255) <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  const L = [];
  for (let y = Math.ceil(r.top); y < r.bottom; y += 4) {
    for (let x = Math.ceil(r.left); x < r.right; x += 4) {
      const i = (y * w + x) * 4;
      const Y = 0.2126 * lin(d[i]) + 0.7152 * lin(d[i + 1]) + 0.0722 * lin(d[i + 2]);
      L.push(Y > 216 / 24389 ? 116 * Math.cbrt(Y) - 16 : (24389 / 27) * Y);
    }
  }
  L.sort((a, b) => a - b);
  return L.length ? L[Math.floor(L.length * 0.95)] - L[Math.floor(L.length * 0.05)] : 0;
}

// Screenshot of the page, ground motif hidden (and the scene labels, when `labels`), as base64.
async function groundShot(page, labels) {
  await page.evaluate((labels) => {
    const s = document.createElement('style');
    s.id = '__chk';
    s.textContent = `.stage::before, .stage::after { visibility: hidden !important }${labels ? ' [data-chk-label] { visibility: hidden !important }' : ''}`;
    document.head.append(s);
    return new Promise(requestAnimationFrame);
  }, labels);
  const png = await page.screenshot();
  await page.evaluate(() => document.getElementById('__chk').remove());
  return png.toString('base64');
}

// Screenshot of the ground alone: the slides and the deck chrome hidden, the stage's
// pseudo-elements kept.
async function bareGroundShot(page) {
  await page.evaluate(() => {
    const s = document.createElement('style');
    s.id = '__chk';
    s.textContent = '.stage > *, body > :not(.stage):not(:has(.stage)) { visibility: hidden !important }';
    document.head.append(s);
    return new Promise(requestAnimationFrame);
  });
  const png = await page.screenshot();
  await page.evaluate(() => document.getElementById('__chk').remove());
  return png.toString('base64');
}

export const TEXT_GRID_CELLS = 12;
// A grid over 40 % of the body outweighing every drawing on the slide fails, drawn or not.
export const TEXT_GRID_SHARE = 0.4;
// Tuned on the examples, the template and a 10-slide generated deck: the two slides seen with an
// empty band measured 0.21 and 0.25; every other dense slide <= 0.18. Sparse slides (< 60 words
// in the body: a statement, three points) keep their calm space and are not judged.
export const VOID_SHARE = 0.2;
export const VOID_WORDS = 60;
// A deck that declares its ground (`Ground:` in deck.css) must give it presence: L* spread of the
// bare ground >= 8 on every slide. Measured: novatech-v05 (L*88, 64 px grid at 5 % ink, a faint
// vignette) 3.9, judged bland by its audience.
export const GROUND_SPREAD = 8;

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
  const measured = { void: {}, textGrid: {}, ground: {} }; // void: largest empty share of the body; textGrid: [cells, grid share, drawn share]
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
    await page.evaluate(`window.__chkShot = ${shotPixels}; window.__chkZone = ${bodyZone}`);

    // Pass 1, normal motion: play every animation, sample frames, inspect each resulting state.
    const count = await page.evaluate(() => __deck.count());
    const ids = await page.evaluate(() => [...document.querySelectorAll('.stage .slide')].map((s) => s.id));
    const js = await readFile(join(deckDir, 'slides.js'), 'utf8').catch(() => '');
    const sketches = parseSketches(js, ids);
    const declaresGround = /Ground:/.test(await readFile(join(deckDir, 'deck.css'), 'utf8').catch(() => ''));
    const flat = [];
    for (const k of sketches) {
      if (k.missing.length) fail('sketch', k.slides[0] ?? null, `SKETCH ${k.target} lacks ${k.missing.map((f) => f + ':').join(' ')}`);
      if (k.unnamed) fail('sketch', k.slides[0] ?? null, `SKETCH ${k.target} labels: leaves a drawn distinction unnamed ("${k.unnamed}"): label it on the drawing, or remove it`);
    }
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
      await page.evaluate(() => new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok))));
      finals[n] = await page.evaluate(opacities);
      // Diagram edges start undrawn: one never passed to draw() stays invisible.
      for (const id of await page.evaluate(undrawnEdges)) fail('edges', n, `edge ${id} never drawn`);
      for (const d of await page.evaluate(unfinishedLabels)) fail('labels', n, d);
      const sch = await page.evaluate(schemaProbe);
      if ((sch.canvas || sch.shapes >= 8) && !sketches.some((k) => k.slides.includes(n))) {
        fail('sketch', n, `${sch.canvas ? '3D canvas' : `<svg> with ${sch.shapes} shapes`} and no SKETCH ${ids[n - 1]} block in slides.js`);
      }
      if (sch.canvas && sch.labels < 2) fail('scene-labels', n, `${sch.labels} label(s) on the 3D scene, need >= 2 anchored HTML labels outside the text column`);
      if (sch.canvas) {
        for (const d of labelOverlaps(sch.boxes)) fail('scene-labels', n, d);
        for (const d of await page.evaluate(labelsOverMesh, [await groundShot(page, true), sch.boxes])) fail('scene-labels', n, d);
      }
      const grid = await page.evaluate(textGrid);
      if (grid.optOut && !sketches.some((k) => k.slides.includes(n))) fail('sketch', n, `data-table-is-claim and no SKETCH ${ids[n - 1]} block saying why in simple:`);
      const drawn = sch.canvas || sch.shapes >= 8 || await page.evaluate(() => !!document.querySelector('.slide.is-active [data-node]'));
      measured.textGrid[n] = [grid.cells, +grid.grid.toFixed(3), +grid.drawn.toFixed(3)];
      if (grid.cells >= TEXT_GRID_CELLS && !drawn) fail('text-grid', n, `${grid.cells} text cells of >= 6 words in a grid, no diagram: draw the stages, or mark the container data-table-is-claim`);
      else if (grid.cells >= TEXT_GRID_CELLS && grid.grid > TEXT_GRID_SHARE && grid.drawn < grid.grid) {
        const pc = (x) => Math.round(x * 100);
        fail('text-grid', n, `${grid.cells} text cells span ${pc(grid.grid)} % of the body > ${pc(TEXT_GRID_SHARE)} %, the drawing ${pc(grid.drawn)} %: a strip or a chip row is decoration; draw the stages larger than the grid, or mark it data-table-is-claim`);
      }
      const v = await page.evaluate(voidProbe, await groundShot(page, false));
      measured.void[n] = v && [+v.share.toFixed(3), v.words];
      if (declaresGround) {
        measured.ground[n] = +(await page.evaluate(groundSpread, await bareGroundShot(page))).toFixed(1);
        if (measured.ground[n] < GROUND_SPREAD) flat.push(n);
      }
      if (v && v.words >= VOID_WORDS && v.share > VOID_SHARE) {
        const { x, y, w, h } = v.rect;
        fail('void', n, `empty ${w}x${h} px at ${x},${y} = ${Math.round(v.share * 100)} % of the body > ${VOID_SHARE * 100} % (${v.words} words): grow the main visual or re-balance the columns`);
      }
    }
    if (flat.length) {
      fail('ground', null, `bare ground L* spread < ${GROUND_SPREAD} on slide(s) ${flat.join(', ')} (${flat.map((n) => measured.ground[n]).join(', ')}): a flat colour with a thin motif reads as no ground; add a tonal field or a large drawing from the subject (art-direction.md §4)`);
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

  return { passed: !failures.length, gpu, frameMs, failures, skipped, fontsOffline, measured };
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
