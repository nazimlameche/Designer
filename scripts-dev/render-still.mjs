// Renders a 3D slide's live scene, its text hidden, to the JPEG its still() shows.
//   node scripts-dev/render-still.mjs <deckDir> <slideNumber> <out.jpg> [waitMs=4500]
// Example: node scripts-dev/render-still.mjs examples/demo 1 examples/demo/assets/cover-houle.jpg
import { openDeck } from '../skill/designer/scripts/lib/serve-deck.mjs';

const [dir, n, out, wait = 4500] = process.argv.slice(2);
if (!dir || !n || !out) {
  console.error('usage: node scripts-dev/render-still.mjs <deckDir> <slideNumber> <out.jpg> [waitMs]');
  process.exit(1);
}
const { page, close } = await openDeck(dir, {}, { launchOptions: { args: ['--ignore-gpu-blocklist', '--enable-gpu'] } });
try {
  await page.evaluate((n) => __deck.goTo(n), +n);
  await page.waitForTimeout(+wait); // let the entrance reveal finish
  await page.addStyleTag({ content: '.slide.is-active > :not(canvas) { visibility: hidden !important }' });
  await page.screenshot({ path: out, type: 'jpeg', quality: 88 });
} finally {
  await close();
}
