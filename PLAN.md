# Designer — plan d'implémentation

> **Pour les agents :** sous-skill requis : superpowers:subagent-driven-development (recommandé) ou superpowers:executing-plans, tâche par tâche. Les étapes utilisent des cases à cocher (`- [ ]`).

**Objectif :** construire le skill Designer (decks HTML animés GSAP/Three.js publiés en artefacts) et la boucle qui l'améliore automatiquement.

**Architecture :** un skill autonome dans `skill/designer/` : runtime et scripts figés, plus du contenu réécrivable (SKILL.md, references, templates, LEARNINGS). À côté, un harnais Node dans `harness/` qui génère des decks via `claude -p` dans une config isolée, les vérifie avec les scripts du skill, les fait juger (par paires et par grille), puis garde ou annule chaque réécriture du skill avec git.

**Stack :** Node 24 (ESM, `node:test`), Playwright 1.66 (Chromium), GSAP 3.15.1, Three.js 0.187.0, pptxgenjs 4.0.1, pdf-lib, Claude Code CLI 2.1.x.

**Spec :** [SPEC.md](SPEC.md)

## Contraintes globales

- Scène 1920×1080, mise à l'échelle avec bandes noires ; navigation → / espace / clic / ← / Début / Fin ; hash `#slide-N` ; aucune étape ne se lance seule.
- Les libs sont livrées avec le deck (`vendor/`), aucun CDN à l'exécution. Le code propre au deck n'est pas minifié.
- Les images sont en `data:` ou en fichiers du deck, jamais distantes.
- Pas de `window.print`, ni de téléchargement, ni de popup dans le deck : l'export est local.
- Checks bloquants : 0 erreur console ; 0 requête hors des fichiers du deck ; 0 débordement ; texte ≥ 24 px ; contraste WCAG AA ; FPS médian ≥ 50 (ou ≤ 20 % de dégradation du temps de frame si le GPU est logiciel) ; reduced-motion lisible ; navigation aller-retour complète ; export PDF OK ; poids ≤ 3 Mo hors polices.
- Boucle : 12 briefs (9 d'entraînement, 3 témoins) ; 2 essais par brief ; au plus 5 cycles par session ; arrêt après 2 annulations d'affilée.
- Règle de garde :
  - aucun nouvel échec bloquant, comparé brief par brief ;
  - au moins 60 % de victoires sur les paires d'entraînement ;
  - pas de défaite majoritaire sur les témoins ;
  - une égalité vaut ½ victoire ;
  - un deck disqualifié perd d'office.
- Plafonds : `SKILL.md` ≤ 400 lignes, `LEARNINGS.md` ≤ 150 lignes ; consolidation tous les 3 cycles gardés.
- La boucle ne peut écrire que dans `skill/designer/{SKILL.md,references/,templates/,LEARNINGS.md}`.
- Le générateur headless n'a ni les skills et plugins globaux de l'utilisateur, ni MCP. Il n'écrit que des fichiers locaux.
- Chaque version gardée = un commit et un tag `skill-vN`. `runs/**/scores.json` est versionné, le reste de `runs/` est ignoré par git.
- Pas de statistiques inventées : un chiffre absent du brief devient un `[placeholder]`.

## Points de vigilance

1. **Navigation aux bornes** (← sur la première étape de la première slide, → à la fin du deck, slide sans étape) : rien ne bouge, pas d'erreur. → tests dans la Tâche 2.
2. **Fenêtre qui n'est pas en 16:9** (portrait, ultra-large, redimensionnement en cours de présentation) : la scène garde son ratio, avec des bandes noires, et le texte n'est jamais coupé. → test dans la Tâche 2.
3. **Mots français longs et accents** (« anticonstitutionnellement », « É ») dans une boîte étroite : le check de débordement les attrape. → fixture dans la Tâche 4.
4. **WebGL indisponible ou contexte perdu** : la slide 3D affiche son `still()`, sans erreur console. → test dans la Tâche 2, avec WebGL désactivé.
5. **Un `claude -p` qui plante ou dépasse le délai pendant un cycle** : l'essai est disqualifié, le cycle continue, rien n'est commité partiellement. → test dans la Tâche 12.

---

### Task 1: Socle du repo et libs vendor

**Fichiers :**
- Créer : `package.json`, `.gitignore`, `scripts-dev/vendor.mjs`, `tests/vendor.test.mjs`
- Créer (générés) : `skill/designer/vendor/gsap.min.js`, `skill/designer/vendor/SplitText.min.js`, `skill/designer/vendor/Flip.min.js`, `skill/designer/vendor/three.module.min.js`, `skill/designer/vendor/VERSIONS.json`

**Interfaces :**
- Produit : `npm run vendor`, qui copie depuis `node_modules` les fichiers ci-dessus et écrit `VERSIONS.json` `{gsap:"3.15.1", three:"0.187.0"}`. `npm test` = `node --test tests/`.

- [ ] **Étape 1 : écrire le test qui échoue**
```js
test('vendor pinned', () => {
  const v = JSON.parse(readFileSync('skill/designer/vendor/VERSIONS.json'));
  assert.deepEqual(v, { gsap: '3.15.1', three: '0.187.0' });
  for (const f of ['gsap.min.js','SplitText.min.js','Flip.min.js','three.module.min.js'])
    assert.ok(statSync(`skill/designer/vendor/${f}`).size > 1000);
});
```
- [ ] **Étape 2 :** `npm test`, résultat attendu : ÉCHEC (fichier manquant).
- [ ] **Étape 3 :** `package.json` avec les dépendances de dev, aux versions exactes : gsap 3.15.1, three 0.187.0, playwright 1.66.0, pptxgenjs 4.0.1, pdf-lib. Écrire `vendor.mjs`. `.gitignore` : `node_modules/`, `runs/**` sauf `runs/**/scores.json` et `runs/**/summary.md`, et `.claude-home/`. Lancer `npx playwright install chromium`.
- [ ] **Étape 4 :** `npm run vendor && npm test`, résultat attendu : SUCCÈS.
- [ ] **Étape 5 :** commit `chore: socle repo et libs vendor épinglées`.

### Task 2: Runtime du deck

**Fichiers :**
- Créer : `skill/designer/runtime/deck.js`, `skill/designer/runtime/deck.css`
- Créer : `tests/fixtures/mini/` (3 slides : une sans étape, une avec 2 étapes, une avec une scène Three.js et un `still`), `tests/runtime.test.mjs`, `tests/helpers/serve.mjs`

**Interfaces :**
- Produit (global navigateur) :
  - `Deck.slide(id: string, def: {enter?(tl, ctx), steps?: Array<(tl, ctx)=>void>, leave?(ctx), still?(ctx)})` ;
  - `window.__deck = { goTo(n: number, step?: number): Promise<void>, finish(): Promise<void>, count(): number, info(): {slide: number, step: number, steps: number, id: string} }` (slides indexées à partir de 1).
  - `ctx = { el: HTMLElement, reduced: boolean, three?: {renderer, scene, camera} }`. `ctx.three` est créé à la demande par `ctx.useThree()`, et détruit avec dispose à la sortie de la slide.
- Produit (tests) : `serve(dir): Promise<{url, close()}>`, un serveur statique.

- [ ] **Étape 1 : écrire les tests qui échouent** (`tests/runtime.test.mjs`)
  - `next advances steps then slides` : sur `mini`, 3 appuis sur → depuis le début donnent `info()` = `{slide:2, step:2}`.
  - `bounds are inert` : ← à `{1,0}` reste `{1,0}` ; Fin puis → reste sur la dernière slide ; 0 erreur console.
  - `hash sync` : `goTo(3)` donne `location.hash === '#slide-3'` ; recharger sur `#slide-2` donne `info().slide === 2`.
  - `letterbox` : avec une fenêtre de 1000×1400 et une autre de 2560×800, le rectangle de la scène a un ratio de 16/9 à ±0,01 près et tient dans la fenêtre.
  - `reduced motion shows final state` : avec `reducedMotion:'reduce'`, `goTo(2)` donne directement l'état final des étapes (vérifié par l'opacité d'un élément de fixture = 1).
  - `no webgl falls back to still` : avec `--disable-webgl`, la slide 3 affiche le `still`, avec 0 erreur console.
  - `finish()` met la slide courante à son état final (toutes les étapes jouées).
- [ ] **Étape 2 :** `npm test`, résultat attendu : ÉCHEC.
- [ ] **Étape 3 :** implémenter `deck.js` et `deck.css`.
  - Une GSAP timeline par étape. `finish()` appelle `progress(1)` sur toutes les timelines de la slide.
  - Mise à l'échelle par `transform: scale()` sur `.stage`, avec `ResizeObserver`.
  - État `{slide, step}` sauvegardé via `window.claude?.hot?.snapshot`.
  - Les boucles d'ambiance sont mises en pause hors écran.
- [ ] **Étape 4 :** `npm test`, résultat attendu : SUCCÈS.
- [ ] **Étape 5 :** commit `feat(runtime): moteur de deck, navigation, API de test`.

### Task 3: Build mono-fichier

**Fichiers :**
- Créer : `skill/designer/scripts/build.mjs`, `tests/build.test.mjs`

**Interfaces :**
- Consomme : la structure d'un deck, c'est-à-dire un dossier avec `index.html`, `deck.css`, `slides.js`, `runtime/`, `vendor/` et `assets/`.
- Produit : `build(deckDir: string, outFile: string): Promise<{bytes: number}>`. En ligne de commande : `node scripts/build.mjs <deckDir> <out.html>`.

- [ ] **Étape 1 : test** `single file is self-contained`. On construit `mini`, puis on ouvre le fichier unique en `file://` en bloquant tout le réseau (`route('**', abort)` sauf `file:`). Résultat attendu : `__deck.count() === 3`, 0 erreur console, et aucune balise `<script src` ni `<link href` locale dans le HTML.
- [ ] **Étape 2 :** lancer le test, résultat attendu : ÉCHEC.
- [ ] **Étape 3 :** implémenter. Les scripts et CSS sont intégrés en inline ; les `assets/` en `data:` ; `three.module` est intégré via un `<script type="importmap">` qui pointe sur une URL `data:` ; les polices Google Fonts restent des liens (autorisés par la plateforme).
- [ ] **Étape 4 :** lancer le test, résultat attendu : SUCCÈS.
- [ ] **Étape 5 :** commit `feat(scripts): build mono-fichier`.

### Task 4: Checks bloquants

**Fichiers :**
- Créer : `skill/designer/scripts/check.mjs`, `skill/designer/scripts/lib/contrast.mjs`, `tests/check.test.mjs`
- Créer : un dossier de fixtures par défaut, dans `tests/fixtures/` : `bad-console/`, `bad-network/`, `bad-overflow/` (avec « anticonstitutionnellement » et « É » dans une boîte de 200 px), `bad-small-text/`, `bad-contrast/`, `bad-nav/`, `bad-heavy/`

**Interfaces :**
- Produit : `check(deckDir: string, opts?: {baselineFrameMs?: number}): Promise<{passed: boolean, gpu: 'hardware'|'software', frameMs: number, failures: Array<{check: CheckId, slide: number|null, detail: string}>}>`
  - `CheckId = 'console'|'network'|'overflow'|'text-size'|'contrast'|'fps'|'reduced-motion'|'navigation'|'export'|'weight'`
- En ligne de commande : `node scripts/check.mjs <deckDir> [--baseline-frame-ms N]`, qui écrit le JSON sur stdout. Code de sortie 0 si tout passe, 1 sinon.

- [ ] **Étape 1 : tests.**
  - `mini` passe tous les checks.
  - Chaque fixture `bad-X` échoue exactement sur le check `X`, avec le bon numéro de slide.
  - `gpu` vaut `'hardware'` ou `'software'`, et on journalise la valeur.
  - En GPU logiciel avec `baselineFrameMs`, l'échec de `fps` se déclenche quand `frameMs > 1.2 × baseline`.
- [ ] **Étape 2 :** lancer les tests, résultat attendu : ÉCHEC.
- [ ] **Étape 3 :** implémenter, en parcourant chaque slide et chaque étape avec `__deck`.
  - Débordement : `scrollWidth > clientWidth` ou `scrollHeight > clientHeight` sur les éléments texte, ou une boîte qui sort de la scène.
  - Contraste : couleur calculée contre la couleur de fond effective, en remontant les ancêtres ; une image de fond est ignorée et signalée dans `detail`.
  - FPS : `requestAnimationFrame` pendant la lecture de chaque timeline.
  - GPU : déduit de `WEBGL_debug_renderer_info` (SwiftShader ou llvmpipe = logiciel).
  - Le check `export` appelle `export()` de la Tâche 5.
  - Poids : `du` du dossier, polices `.woff2` exclues.
- [ ] **Étape 4 :** lancer les tests, résultat attendu : SUCCÈS.
- [ ] **Étape 5 :** commit `feat(scripts): checks bloquants`.

### Task 5: Export PDF et PPTX

**Fichiers :**
- Créer : `skill/designer/scripts/export.mjs`, `skill/designer/scripts/capture.mjs`, `tests/export.test.mjs`

**Interfaces :**
- Produit :
  - `capture(deckDir, outDir, {intermediate?: number}): Promise<Array<{slide: number, final: string, frames: string[]}>>` : des PNG en 1920×1080. `intermediate` = le nombre d'images prises pendant chaque animation (3 par défaut pour le juge, 0 pour l'export). Les canvas WebGL utilisent `still()` s'il existe, sinon un rendu `preserveDrawingBuffer`.
  - `exportDeck(deckDir, {pdf?: string, pptx?: string}): Promise<void>`.
- En ligne de commande : `node scripts/export.mjs <deckDir> --pdf out.pdf --pptx out.pptx`.

- [ ] **Étape 1 : tests.**
  - Le PDF de `mini` a 3 pages, au format 1920×1080 pt (ratio 16:9).
  - Le PPTX de `mini` a 3 slides, et la note de la slide 2 est égale au texte de son `<aside class="notes">`.
  - `capture(mini, {intermediate:3})` donne 3 images par animation pour la slide 2.
- [ ] **Étape 2 :** lancer les tests, résultat attendu : ÉCHEC.
- [ ] **Étape 3 :** implémenter. Le PDF est assemblé avec pdf-lib à partir des captures finales ; le PPTX avec pptxgenjs, une image plein cadre par slide, plus les notes.
- [ ] **Étape 4 :** lancer les tests, résultat attendu : SUCCÈS.
- [ ] **Étape 5 :** commit `feat(scripts): export PDF/PPTX et captures`.

### Task 6: Template de base et deck de démo

**Fichiers :**
- Créer : `skill/designer/templates/base/{index.html,deck.css,slides.js}` (squelette + tokens neutres), `examples/demo/` (6 slides écrites à la main : une cover avec scène Three.js, une slide de narration à étapes, un graphique en barres animé, un compteur qui défile jusqu'à sa valeur, une citation, une conclusion), `tests/demo.test.mjs`

**Interfaces :**
- Consomme : le runtime (Tâche 2), `check` (Tâche 4) et `exportDeck` (Tâche 5).
- Produit : `templates/base` = le point de départ que copie le skill. Ses tokens CSS sont `--bg --surface --ink --muted --accent --accent-2 --font-display --font-text --s-1..--s-6 --t-xs..--t-xxl`.

- [ ] **Étape 1 : test.** `check('examples/demo').passed === true` et `check('skill/designer/templates/base').passed === true`.
- [ ] **Étape 2 :** lancer le test, résultat attendu : ÉCHEC.
- [ ] **Étape 3 :** écrire le template et la démo, en suivant les skills `motion-design` et `emil-design-eng` pour les durées et easings, et `unslop` pour les interdits.
- [ ] **Étape 4 :** lancer le test, résultat attendu : SUCCÈS. Puis publier `examples/demo` en artefact privé (via `publish_files`) et donner le lien à l'utilisateur. **Point de contrôle humain :** l'utilisateur valide le rendu du socle.
- [ ] **Étape 5 :** commit `feat: template de base et deck de démo`.

### Task 7: Générateur isolé

**Fichiers :**
- Créer : `harness/lib/generate.mjs`, `harness/lib/isolate.mjs`, `tests/isolate.test.mjs`

**Interfaces :**
- Produit :
  - `makeIsolatedHome(): string`. Crée `.claude-home/` avec seulement `.credentials.json`, copié depuis `~/.claude/`, et un `settings.json` minimal. Retourne le chemin, qui sera passé en `CLAUDE_CONFIG_DIR`.
  - `generate({skillDir: string|null, briefPath: string, outDir: string, timeoutMs?: number}): Promise<{ok: boolean, deckDir: string, costUsd: number|null, durationMs: number, error?: string}>`.
    - Crée `outDir/work/`.
    - Si `skillDir` est donné, le copie dans `work/.claude/skills/designer/`.
    - Copie le brief dans `work/BRIEF.md`.
    - Lance `claude -p "<prompt fixe : lis BRIEF.md, produis le deck dans ./deck/>" --output-format json --strict-mcp-config --permission-mode acceptEdits --allowedTools "Read,Write,Edit,Glob,Grep,Bash(node *)"` avec `cwd = work` et `CLAUDE_CONFIG_DIR` isolé.
    - Délai par défaut : 20 min.

- [ ] **Étape 1 : test d'isolation** (marqué `{skip: !process.env.LIVE}`, car il consomme le forfait). On lance `generate` avec un brief spécial qui demande seulement d'écrire dans `deck/skills.txt` la liste des skills disponibles. Résultat attendu : `designer` présent si `skillDir` est donné, et absence de `unslop`, `emil-design-eng`, `frontend-design` et `motion-design`.
- [ ] **Étape 2 :** `LIVE=1 node --test tests/isolate.test.mjs`, résultat attendu : ÉCHEC.
- [ ] **Étape 3 :** implémenter. Si l'isolation fuit encore, ajouter `--setting-sources project` et `--disable-slash-commands` (qui coupe tous les skills : réservé à la baseline RED), et consigner la combinaison retenue en commentaire.
- [ ] **Étape 4 :** relancer, résultat attendu : SUCCÈS.
- [ ] **Étape 5 :** commit `feat(harness): générateur headless isolé`.

### Task 8: Benchmark de 12 briefs

**Fichiers :**
- Créer : `harness/briefs/01-….md` à `12-….md`, `tests/briefs.test.mjs`

**Interfaces :**
- Produit, par brief, un frontmatter YAML : `{id, usage: 'presentation'|'pitch'|'rapport'|'projet', slides: 6..12, needs3d: bool, needsDataviz: bool, template: 'base'|null, heldOut: bool}`. Le corps contient : sujet, public, ton, durée, et les données chiffrées fournies.

- [ ] **Étape 1 : test.** 12 fichiers. 3 ou 4 par usage. Exactement 3 avec `needs3d`, 4 avec `needsDataviz`, 2 avec `template: base`, 3 avec `heldOut`. Les témoins couvrent 3 usages différents.
- [ ] **Étape 2 :** lancer le test, résultat attendu : ÉCHEC.
- [ ] **Étape 3 :** rédiger les briefs, en français. Les sujets sont inspirés des usages de l'utilisateur (soutenance d'école, cas business data, pitch, rapport chiffré), sans reprendre NOVATECH ni SDI tels quels.
- [ ] **Étape 4 :** lancer le test, résultat attendu : SUCCÈS. **Point de contrôle humain :** l'utilisateur relit et valide les 12 briefs. Le benchmark est figé ensuite.
- [ ] **Étape 5 :** commit `feat(harness): benchmark de 12 briefs`.

### Task 9: Skill v0 et baseline RED

**Fichiers :**
- Créer : `skill/designer/SKILL.md`, `skill/designer/references/{motion,ux,art-direction,3d,dataviz,export}.md`, `skill/designer/LEARNINGS.md` (vide, avec un en-tête), `tests/skill.test.mjs`
- Créer (sorties) : `runs/000-red/`, `runs/001-v0/` (scores versionnés)

**Interfaces :**
- Consomme : `generate` (Tâche 7), `check` (Tâche 4), les briefs (Tâche 8).
- Produit :
  - Le frontmatter de `SKILL.md` : `name: designer`, plus une `description` qui couvre « deck, présentation, pitch, slides animées, motion, 3D ».
  - Le workflow en 8 étapes de la SPEC §7.
  - `SKILL.md` décrit le contrat du runtime et indique les commandes `scripts/build.mjs`, `check.mjs` et `export.mjs`, avec des chemins relatifs au skill. Publication : `publish_files` du dossier `deck/`.

- [ ] **Étape 1 : test.** `SKILL.md` fait au plus 400 lignes, `LEARNINGS.md` au plus 150. Chaque fichier de `references/` est cité dans `SKILL.md`. Toutes les commandes citées existent.
- [ ] **Étape 2 :** lancer le test, résultat attendu : ÉCHEC.
- [ ] **Étape 3 : baseline RED.** Lancer `generate({skillDir:null})` sur les 12 briefs, 2 essais chacun, puis `check`. Écrire `runs/000-red/summary.md` avec les échecs observés, regroupés par motif. Les defauts des decks NOVATECH et SDI y sont ajoutés comme exemples.
- [ ] **Étape 4 :** rédiger le skill v0 pour corriger les motifs relevés. Les références condensent `motion-design` (director/, patterns/, timing-easing-tables), `emil-design-eng`, `fixing-motion-performance`, `unslop`, `baseline-ui`, `dataviz` et `fixing-accessibility`.
- [ ] **Étape 5 :** lancer le test de la Tâche 9 (SUCCÈS), puis générer v0 sur les 12 × 2. Le taux de réussite aux checks de v0 doit être supérieur à celui de RED ; sinon, itérer sur le skill avant de continuer.
- [ ] **Étape 6 :** commit `feat(skill): Designer v0 + baseline RED`, puis tag `skill-v0`.

### Task 10: Juge (par paires et par grille)

**Fichiers :**
- Créer : `harness/judge/pair.md`, `harness/judge/rubric.md`, `harness/lib/judge.mjs`, `tests/judge.test.mjs`

**Interfaces :**
- Consomme : `capture` (Tâche 5), `harness/human/feedback.json` (s'il existe).
- Produit :
  - `pair({briefPath, a: deckDir, b: deckDir}): Promise<'A'|'B'|'tie'>`. Lance deux appels `claude -p` (ordre A/B puis B/A, en isolation). Si les deux verdicts ne concordent pas, le résultat est `'tie'`.
  - `grade({briefPath, deckDir}): Promise<{narration, densite, da, motion, threeD: number|null, dataviz: number|null, finition, mean}>`, notes de 1 à 5.
  - `parseVerdict(text): 'A'|'B'|'tie'` et `parseGrade(text): object`. Le juge doit terminer par un bloc JSON ; s'il est invalide, le résultat est `'tie'` ou une note `null`, avec un avertissement journalisé.
  - Les exemples de `feedback.json` sont injectés dans les prompts, au plus 6.

- [ ] **Étape 1 : tests unitaires.** `parseVerdict` sur une sortie valide, une sortie sans JSON (`'tie'`) et une sortie avec un JSON invalide (`'tie'`). Test de combinaison : `('A','B')` donne `'tie'` ; `('A','A')` vu à travers l'inversion d'ordre donne une victoire de A.
- [ ] **Étape 2 :** lancer les tests, résultat attendu : ÉCHEC.
- [ ] **Étape 3 :** implémenter, et rédiger les prompts. La grille reprend les 7 critères de la SPEC §9, avec les interdits de look IA.
- [ ] **Étape 4 :** tests unitaires, résultat attendu : SUCCÈS. Puis un test de cohérence `LIVE` : `pair(demo, bad-overflow-like)` doit donner une victoire de la démo.
- [ ] **Étape 5 :** commit `feat(harness): juge par paires et grille`.

### Task 11: Règle de décision

**Fichiers :**
- Créer : `harness/lib/decide.mjs`, `tests/decide.test.mjs`

**Interfaces :**
- Produit : `decide({briefs: Array<{id, heldOut}>, current: Map<briefId, {dq: boolean[]}>, candidate: Map<briefId, {dq: boolean[]}>, pairs: Map<briefId, Array<'cur'|'cand'|'tie'>>}): {keep: boolean, winRateTrain: number, heldOutOk: boolean, newFailures: string[], reasons: string[]}`. C'est une fonction pure : un deck disqualifié est déjà converti en défaite dans `pairs`, en amont.

- [ ] **Étape 1 : tests**, avec les valeurs exactes de la spec :
  - 9 briefs d'entraînement × 4 paires = 36 paires : 22 victoires (61 %) donnent `keep` ; 21 victoires et 1 égalité (21,5 = 59,7 %) donnent un rejet ; le seuil est `winRateTrain >= 0.6` ;
  - une perte majoritaire sur les témoins donne un rejet même avec 100 % en entraînement ;
  - un nouveau deck disqualifié sur un brief où la version courante n'en avait aucun donne un rejet ;
  - un deck disqualifié chez la version courante comme chez la candidate n'est pas un *nouvel* échec.
- [ ] **Étape 2 :** lancer les tests, résultat attendu : ÉCHEC.
- [ ] **Étape 3 :** implémenter.
- [ ] **Étape 4 :** lancer les tests, résultat attendu : SUCCÈS.
- [ ] **Étape 5 :** commit `feat(harness): règle garder/annuler`.

### Task 12: Réécriture, consolidation et orchestrateur

**Fichiers :**
- Créer : `harness/reflect/reflect.md`, `harness/reflect/consolidate.md`, `harness/lib/reflect.mjs`, `harness/loop.mjs`, `tests/loop.test.mjs`

**Interfaces :**
- Consomme : `generate`, `check`, `pair`, `grade`, `decide`.
- Produit :
  - `reflect({skillDir, evidence: {failures, lostPairs, lowGrades}, mode: 'edit'|'consolidate'}): Promise<{changedFiles: string[]}>`. Lance un `claude -p` isolé sur une copie du skill. Une seule modification ciblée par appel. Il ne voit que les preuves issues des briefs d'entraînement.
  - `validateEdit(skillDir, changedFiles): string[]`. Retourne les violations : un fichier hors de `{SKILL.md, references/**, templates/**, LEARNINGS.md}`, ou un plafond de 400/150 lignes dépassé. S'il y a une violation, la candidate est rejetée sans être générée.
  - En ligne de commande : `node harness/loop.mjs [--cycles 5] [--parallel 2] [--stub]`.
    - Exécute baseline, puis cycles, puis decide.
    - Si gardée : commit, tag `skill-vN`, et écriture de `runs/<date>-cycleN/scores.json` (`{version, winRateTrain, heldOutOk, grades, checks, costUsd}`).
    - Si annulée : restauration de la version courante, et ajout dans `LEARNINGS.md` d'une ligne `Tenté sans succès : <résumé>`.
    - Arrêt après 2 annulations d'affilée.
    - Consolidation tous les 3 cycles gardés, soumise à la même règle.
  - `--stub` : le générateur et le juge sont remplacés par des faux déterministes (variable `DESIGNER_STUB`), pour les tests.

- [ ] **Étape 1 : tests** (en mode `--stub`) :
  - un scénario stub « la candidate gagne » donne un tag `skill-v1` et un `scores.json` ;
  - « la candidate perd deux fois » donne un arrêt après 2 cycles, sans tag, et `LEARNINGS.md` gagne 2 lignes ;
  - `validateEdit` rejette une modification de `runtime/deck.js` ;
  - `validateEdit` rejette un `SKILL.md` de 401 lignes ;
  - **un générateur stub qui plante ou dépasse le délai sur un essai** : cet essai est disqualifié, le cycle se termine, l'arbre git reste propre (pas de commit partiel) ;
  - `--cycles` n'est jamais dépassé (au plus 5).
- [ ] **Étape 2 :** lancer les tests, résultat attendu : ÉCHEC.
- [ ] **Étape 3 :** implémenter. Les tests stub tournent dans un clone temporaire du repo, avec `git init` dans `tmp`.
- [ ] **Étape 4 :** lancer les tests, résultat attendu : SUCCÈS.
- [ ] **Étape 5 :** commit `feat(harness): boucle d'amélioration`.

### Task 13: Jugement final par l'utilisateur

**Fichiers :**
- Créer : `harness/review.mjs`, `harness/human/README.md`, `tests/review.test.mjs`

**Interfaces :**
- Produit :
  - `prepareReview({versions: string[], briefs: string[]}): {dir: string, items: Array<{label: string, deckDir: string}>, key: string}`. Choisit 3 briefs, dont au moins 1 témoin, et 3 versions : la meilleure, la précédente gardée et v0. Les libellés sont neutres et mélangés (`Deck A`… `Deck I`). La correspondance est écrite dans `key`, un fichier hors de la vue de l'utilisateur.
  - Le format de `human/feedback.json` est `[{brief, ranking: string[], comments: string, judgeAgreed: boolean, at}]`.
- La publication des 9 decks en artefacts privés est faite par Claude en session (via `publish_files`), pas par le script.

- [ ] **Étape 1 : tests.** 9 éléments ; au moins 1 brief témoin ; aucun libellé ne révèle la version ; `key` permet de retrouver les versions.
- [ ] **Étape 2 :** lancer les tests, résultat attendu : ÉCHEC.
- [ ] **Étape 3 :** implémenter.
- [ ] **Étape 4 :** lancer les tests, résultat attendu : SUCCÈS.
- [ ] **Étape 5 :** commit `feat(harness): préparation du jugement humain`, puis push sur `origin`.

---

## Avenant du 2026-12-17 : schémas d'architecture et cas NOVATECH

Après la démo, l'utilisateur veut que le skill sache **conceptualiser des architectures, des schémas et des projets complets**, avec une ambition d'animation qui va au-delà de la démo. Le premier vrai test est le deck NOVATECH (artefact `KXhjosohnGcww4q3wKyXbT`), refait par une session neuve qui n'a que le skill.

Décisions de l'utilisateur :
- les 10 slides du corps du deck (de la cover à la conclusion), sans les annexes ;
- des schémas 2D animés, avec une ou deux scènes 3D fortes (la cover et le socle) ;
- tous les faits et chiffres conservés à l'identique ;
- une direction artistique nouvelle, sans rien imposer.

**Ambition (exigence de l'utilisateur)** : la houle 3D de la démo est un plancher, pas un plafond. Le skill doit exploiter tout ce que la pile permet :
- GSAP : SplitText, Flip, morphing de tracés, timelines imbriquées, scroll-free scrubbing ;
- Three.js : shaders, particules, instancing, caméras chorégraphiées, transitions entre scènes ;
- SVG : tracés animés, masques, filtres ;
- CSS 3D.

Les références du skill (Task 9) donnent pour chaque technique : quand elle sert le propos, un exemple complet, et son coût de performance. Le juge note l'ambition maîtrisée, pas l'effet gratuit.

Ordre d'exécution : Task 15, puis 14, 7, 9 (version ajustée, voir ci-dessous), puis 16. Les tâches 8 et 10 à 13 viennent ensuite.

**Ajustements de la Task 9 :**
- le skill a son propre `skill/designer/package.json` (Playwright, pdf-lib, pptxgenjs, esbuild). `SKILL.md` dit de lancer `npm install` dans le dossier du skill au premier usage ;
- ajouter `references/diagrams.md` ;
- la baseline RED attend la Task 8 (les briefs).

**Règles d'écriture apprises du socle, à faire figurer dans le skill :**
- un texte sous un masque a un `line-height` d'au moins 1,2 ;
- chaque slide 3D définit `still()` ;
- on écrit `useThree().then(...)` avec `ctx.loop`, jamais `await useThree()` suivi d'une tween ;
- les assets sont référencés depuis le HTML ou le CSS ;
- les écarts aux tokens sont déclarés dans `:root`.

### Task 14: Module de schémas animés

**Fichiers :**
- Créer : `skill/designer/runtime/diagram.js`, `tests/diagram.test.mjs`, `tests/fixtures/diagram/` (un deck de 3 slides : architecture en couches, flux entre blocs, cycle)
- Modifier : `skill/designer/templates/base/index.html` (un layout de schéma en commentaire, chargé après `deck.js`)

**Interfaces :**
- Consomme : le runtime (`Deck.slide`, `ctx`, les timelines GSAP), `gsap` en global.
- Produit (global `Diagram`, script classique) :
  - Les nœuds sont du **HTML écrit par l'auteur** : un élément porte `data-node="id"`. Le texte reste du vrai texte, stylé par les tokens et vérifiable par les checks.
  - Les liens sont déclarés en JS. Le module les dessine en SVG, dans un calque sous les nœuds, à l'intérieur de la slide.
  - `Diagram.create(slideEl, { edges: Array<{id, from, to, fromSide?: 'top'|'right'|'bottom'|'left'|'auto', toSide?, route?: 'straight'|'orthogonal'|'curve', label?: string, dashed?: boolean, arrow?: 'end'|'both'|'none'}> }) → d`.
  - `d.draw(tl, edgeIds, {stagger?, duration?})` : le lien se trace (stroke-dashoffset) et sa pointe apparaît à la fin.
  - `d.reveal(tl, nodeIds, {from?: 'below'|'fade'|'scale', stagger?})` : entrée des nœuds.
  - `d.flow(edgeId, {count?, speed?}) → tween` : des particules circulent le long du lien. C'est une boucle, à passer à `ctx.loop`.
  - `d.focus(tl, ids, {dim?: number})` : atténue tout le reste, pour la narration par étapes.
  - `d.layout()` : recalcule les tracés, à rappeler si un nœud bouge.
  - L'état final (après `finish()` ou en reduced-motion) montre tous les liens tracés, et aucun nœud atténué sauf si la dernière étape le demande.
  - Les labels de lien sont des éléments HTML positionnés au milieu du tracé. Ils respectent donc les checks de taille et de contraste.
- Le module est réécrit par personne d'autre : il fait partie du runtime figé.

- [ ] **Étape 1 : tests**, sur la fixture `diagram`, servie avec les mounts habituels :
  - `create` produit un `<svg>` avec un `<path>` par lien. Les deux extrémités de chaque path sont à moins de 2 px des bords des boîtes `data-node` concernées.
  - Le routage `orthogonal` ne produit que des segments horizontaux ou verticaux.
  - Après `finish()`, chaque path a `stroke-dashoffset` égal à 0. Sous reduced-motion, c'est le cas dès l'arrivée sur la slide.
  - `flow` enregistré via `ctx.loop` est en pause quand on quitte la slide.
  - `check('tests/fixtures/diagram')` passe, labels de liens compris.
  - Le build en fichier unique de la fixture fonctionne hors ligne.
- [ ] **Étape 2 :** lancer les tests, résultat attendu : ÉCHEC.
- [ ] **Étape 3 :** implémenter `diagram.js` en lisible et non minifié, sans nouvelle dépendance. Ajouter le chargement de `runtime/diagram.js` au build s'il est référencé.
- [ ] **Étape 4 :** lancer les tests, résultat attendu : SUCCÈS, et regarder les captures de la fixture.
- [ ] **Étape 5 :** commit `feat(runtime): module de schémas animés`.

### Task 15: Brief NOVATECH

**Fichiers :**
- Créer : `harness/briefs/novatech.md`

**Interfaces :**
- Produit : un brief au format de la Task 8, avec ce frontmatter : `{id: novatech, usage: projet, slides: 10, needs3d: true, needsDataviz: true, template: null, heldOut: false}`.
  - Le corps reprend, pour chacune des 10 slides du corps du deck (cover, diagnostic, analyse, recommandations, fonctionnement, mise-en-oeuvre, valorisation, cout, risques, conclusion), tout le texte visible et les notes de l'orateur, **à l'identique**. Il précise aussi la structure du schéma de chaque slide : quels blocs, quels liens.
  - Il contient le contexte (cas EPITA FDDM n°2, équipe Mooroon5, soutenance du 17.12.2026), et la consigne de garder tous les chiffres.
  - Il ne dit rien de la direction artistique actuelle (DA libre).

- [ ] **Étape 1 :** lire les fichiers des 10 slides de l'artefact et en extraire le texte, en ignorant le SVG décoratif.
- [ ] **Étape 2 :** écrire le brief. Vérification : chaque nombre présent dans les slides source se retrouve dans le brief (comptage par grep).
- [ ] **Étape 3 :** commit `docs(harness): brief NOVATECH`.

### Task 16: NOVATECH généré par une session neuve

**Interfaces :**
- Consomme : `generate` (Task 7), le skill v0 (Task 9), le brief NOVATECH (Task 15), `check`, `capture`.
- Produit : `runs/novatech-v0/` (le deck, `check.json`, les captures, `summary.md`), puis un artefact privé créé par le contrôleur, et un `scores.json` versionné.

- [ ] **Étape 1 :** `generate({skillDir: 'skill/designer', briefPath: 'harness/briefs/novatech.md', outDir: 'runs/novatech-v0'})`.
- [ ] **Étape 2 :** `check` du deck, puis capture des états finaux et des images intermédiaires.
- [ ] **Étape 3 :** le contrôleur regarde les captures et écrit `summary.md` : les échecs et les manques, classés par motif. Ce sont les premières entrées de `LEARNINGS.md`.
- [ ] **Étape 4 :** créer l'artefact privé et donner le lien à l'utilisateur. **Point de contrôle humain.**

## Après le plan

L'exécution de la **première session de 5 cycles** (SPEC §13, phase 4) n'est pas une tâche de code. On la lance avec `node harness/loop.mjs --cycles 5`, après accord de l'utilisateur sur le coût, puis on prépare le jugement final avec la Tâche 13.
