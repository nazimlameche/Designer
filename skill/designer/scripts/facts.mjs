// Fact coverage: node facts.mjs <brief.md> <deckDir>
// Every number of the brief (amounts, percentages, dates, years, counts) must be visible on a
// slide once all its steps have played. A fact that the brief only gives in a section headed
// "Notes…" (a heading or a bold label line) may be in the speaker notes instead.
// Prints { missing: [{ fact, context }], found, total }; exit code 1 if anything is missing.
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { openDeck } from './lib/serve-deck.mjs';

// A fact token, French formats: 17.12.2026 · 1 240 / 1 240 (thin, nbsp, space + 3 digits) ·
// 0,4 or 0.4 · optional unit % / € / k€ / M€ / Md€, "million(s)" = M€ and "milliard(s)" = Md€ (the
// deck says "0,4 million" for the brief's "0,4 M€") · an attached letter prefix (M36, T1, Q3).
const TOKEN = /(?<![\w,.])([A-Z])?(\d{1,2}\.\d{1,2}\.\d{4}|\d+(?:[\s\u00a0\u202f]\d{3}(?!\d))*(?:[.,]\d+)?)(?:[\s\u00a0\u202f]?(%|k€|M€|Md€|€|millions?(?![a-zé])|milliards?(?![a-zé])))?/g;
const UNIT = { million: 'M€', millions: 'M€', milliard: 'Md€', milliards: 'Md€' };

const canon = (prefix = '', num, unit = '') => {
  if (/^\d{1,2}\.\d{1,2}\.\d{4}$/.test(num)) return num; // a date stays as written
  return prefix + num.replace(/[\s\u00a0\u202f]/g, '').replace('.', ',') + (UNIT[unit] ?? unit);
};

export function extract(text) {
  const out = [];
  for (const line of text.split('\n')) {
    const body = line.replace(/^\s*(?:[-*>]|\d+\.)\s+/, ''); // list markers are not facts
    for (const m of body.matchAll(TOKEN)) out.push({ fact: canon(m[1], m[2], m[3]), bare: canon(m[1], m[2]), context: body.trim().slice(0, 100) });
  }
  return out;
}

// Brief → facts, each tagged notesOnly when every occurrence sits in a "Notes" section.
export function briefFacts(md) {
  md = md.replace(/^---\n[\s\S]*?\n---\n/, ''); // front matter is metadata
  const facts = new Map();
  let notes = false;
  for (const line of md.split('\n')) {
    const label = /^(?:#+\s+(.*)|\*\*([^*]+)\*\*)/.exec(line);
    if (label) notes = /^notes\b/i.test((label[1] ?? label[2]).trim());
    if (label?.[1] !== undefined) continue; // headings ("## Slide 3") are structure, not facts
    for (const f of extract(line)) {
      const prev = facts.get(f.fact);
      facts.set(f.fact, { ...f, notesOnly: notes && (prev ? prev.notesOnly : true) });
    }
  }
  return [...facts.values()];
}

// Visible text of every slide, all steps played: text nodes with opacity > 0 along their
// ancestors, not hidden, inside the 1920x1080 stage. Notes text separately.
async function deckText(deckDir) {
  const { page, close } = await openDeck(deckDir);
  try {
    const n = await page.evaluate(() => __deck.count());
    let visible = '', notes = '';
    for (let i = 1; i <= n; i++) {
      await page.evaluate((i) => __deck.goTo(i, 1e9), i);
      await page.evaluate(() => __deck.finish());
      const t = await page.evaluate(() => {
        const slide = document.querySelector('.slide.is-active');
        const stage = document.querySelector('.stage').getBoundingClientRect();
        const shown = (el) => {
          for (let e = el; e && e !== slide.parentElement; e = e.parentElement) {
            const cs = getComputedStyle(e);
            if (cs.display === 'none' || +cs.opacity === 0 || e.hidden) return false;
          }
          return getComputedStyle(el).visibility !== 'hidden';
        };
        const out = [];
        const walk = document.createTreeWalker(slide, NodeFilter.SHOW_TEXT);
        for (let node; (node = walk.nextNode());) {
          const el = node.parentElement;
          if (!node.textContent.trim() || el.closest('aside, .notes') || !shown(el)) continue;
          const range = document.createRange();
          range.selectNodeContents(node);
          const r = range.getBoundingClientRect();
          if (r.right <= stage.left || r.left >= stage.right || r.bottom <= stage.top || r.top >= stage.bottom) continue;
          out.push(node.textContent);
        }
        return { visible: out.join('\n'), notes: [...slide.querySelectorAll('aside, .notes')].map((a) => a.textContent).join('\n') };
      });
      visible += t.visible + '\n';
      notes += t.notes + '\n';
    }
    return { visible, notes };
  } finally {
    await close();
  }
}

export async function facts(briefPath, deckDir) {
  const wanted = briefFacts(await readFile(briefPath, 'utf8'));
  const { visible, notes } = await deckText(deckDir);
  // A brief number without a unit ("0,4 puis 1,2 M€": the unit is shared) matches it with any unit.
  const seen = (text) => new Set(extract(text).flatMap((f) => [f.fact, f.bare]));
  const onScreen = seen(visible), inNotes = seen(notes);
  const missing = wanted
    .filter((f) => !onScreen.has(f.fact) && !(f.notesOnly && inNotes.has(f.fact)))
    .map(({ fact, context, notesOnly }) => ({ fact, context, ...(notesOnly && { notesOnly }) }));
  return { missing, found: wanted.length - missing.length, total: wanted.length };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [brief, deck] = process.argv.slice(2);
  if (!brief || !deck) {
    console.error('usage: node facts.mjs <brief.md> <deckDir>');
    process.exit(1);
  }
  const r = await facts(brief, deck);
  console.log(JSON.stringify(r, null, 2));
  process.exit(r.missing.length ? 1 : 0);
}
