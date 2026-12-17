// Copie les libs épinglées de node_modules vers skill/designer/vendor/ et écrit VERSIONS.json.
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { build } from 'esbuild';

const out = 'skill/designer/vendor';
const version = (p) => JSON.parse(readFileSync(`node_modules/${p}/package.json`, 'utf8')).version;

mkdirSync(out, { recursive: true });
for (const f of ['gsap', 'SplitText', 'Flip'])
  copyFileSync(`node_modules/gsap/dist/${f}.min.js`, `${out}/${f}.min.js`);

// three 0.187.0 ne publie plus de build minifié : on bundle three.module.js + three.core.js en un seul fichier ESM.
await build({
  entryPoints: ['node_modules/three/build/three.module.js'],
  bundle: true, minify: true, format: 'esm', legalComments: 'none',
  outfile: `${out}/three.module.min.js`,
});

writeFileSync(`${out}/VERSIONS.json`, JSON.stringify({ gsap: version('gsap'), three: version('three') }, null, 2) + '\n');
