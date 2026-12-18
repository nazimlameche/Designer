# Designer — spécification

> Statut : brouillon à valider · 2026-12-17

## 1. Intention

Designer est un skill Claude Code qui produit des **decks de présentation animés**, publiés en artefacts Claude. Il couvre le motion design, l'UI/UX, la dataviz et la 3D.

Pourquoi : les decks faits jusqu'ici sans skill (NOVATECH, SDI Harness) sont des essais à améliorer. Leurs défauts reviennent d'un deck à l'autre :
- tout est positionné en pixels absolus, à la main, ce qui laisse des textes orphelins ;
- les slides sont trop denses ;
- des animations tournent en boucle à côté du texte et distraient ;
- la 3D est simulée en SVG, lourde et impossible à modifier.

Le skill doit **s'améliorer à chaque run**. Une boucle externe le génère, le mesure, le réécrit, puis garde ou annule la réécriture selon le score.

Succès = sur les mêmes briefs, la meilleure version du skill bat nettement la v0, d'abord selon le juge LLM, puis selon le jugement final de l'utilisateur.

## 2. Objectifs, non-objectifs, anti-objectifs

**Objectifs**
- Un deck = un artefact HTML sur mesure, navigué au clic ou au clavier, au rythme de l'orateur.
- Motion design maîtrisé avec GSAP (timelines, étapes, chorégraphie), 3D avec Three.js, graphiques de données animés.
- Une DA libre pour chaque deck, avec en option un template de base (tokens) défini par l'utilisateur.
- Usages : présentation, pitch, rapport, projet.
- Export PDF ou PPTX à la demande, qui montre les états finaux des animations (une image fixe choisie pour la 3D).
- Une boucle d'amélioration automatique, reproductible et versionnée sur git.

**Non-objectifs (v1)**
- Un PPTX au texte modifiable : la v1 exporte des images, une par slide, avec les notes.
- Les modes scroll et autoplay, l'export vidéo.
- React, R3F, le framework Motion.
- L'édition à la main dans Claude (ce qui exclut le type d'artefact Slides).

**Anti-objectifs** (le résultat est un échec même s'il « marche ») :
- Une animation gratuite, qui ne sert pas le propos, ou une boucle permanente à côté du texte.
- Un « look IA » : dégradés violets, glows, texte en dégradé, emojis en guise d'icônes, eyebrows en capitales espacées.
- Un deck qui dépend d'un CDN : les libs sont livrées avec le deck.
  *Amendement du 2026-12-18 :* la version hors ligne (`build.mjs`, un seul fichier) intègre les libs. La copie publiée en artefact claude.ai (`publish-prep.mjs`) charge GSAP et Three.js depuis jsdelivr, en versions épinglées (`vendor/VERSIONS.json`), car les fichiers minifiés (1,5 Mo) ne peuvent pas être publiés sans être lus. Tout autre CDN reste interdit.
- Un skill qui gonfle de run en run jusqu'à se contredire.
- Un skill sur-ajusté aux briefs du benchmark.
- Des statistiques ou citations inventées : les chiffres absents du brief deviennent des `[placeholders]`.

## 3. Contraintes

**Plateforme artefact** (vérifiées dans le guide du serveur claude-artifacts) :
- Scripts autorisés : inline, fichiers propres à l'artefact ou CDN de la liste blanche. On utilise les **fichiers propres** (décision : libs intégrées). Amendé le 2026-12-18 : pour l'artefact, GSAP et Three.js viennent de jsdelivr (liste blanche), versions épinglées ; voir §2.
- Images en `data:` ou en fichiers de l'artefact. Pas d'images distantes.
- Le cadre est sandboxé : `window.print`, les téléchargements et les popups sont bloqués. **L'export PDF/PPTX ne peut donc pas être un bouton dans le deck** : c'est la pipeline locale qui le produit.
- Le hash `#slide-3` est autorisé (lettres, chiffres, tirets), pas les query strings.
- Un republish recharge la page : l'état courant (slide, étape) passe par `claude.hot.snapshot`.
- Le guide demande de ne pas minifier le code propre au deck. Les libs vendor restent minifiées, elles ne sont pas éditées.

**Machine** : WSL2, Node 24, Claude Code CLI 2.1.x, Playwright disponible, `gh` installé.

**Budget** : au plus **5 cycles d'amélioration par session** de runs.

## 4. Approches retenues

| Décision | Options considérées | Choix et raison |
|---|---|---|
| Format | type Slides · HTML sur mesure · hybride | **HTML sur mesure** : Slides interdit GSAP et Three.js (pas de script, embed de 16 Ko sans réseau) |
| Libs | CDN · intégrées | **Intégrées** : le deck ne dépend d'aucun CDN |
| Stack | vanilla + GSAP + Three.js · React + Motion + R3F | **Vanilla** : zéro build côté deck, moins de surface pour le skill |
| Orchestration | script + `claude -p` · SDK/API · session pilotée | **Script Node + `claude -p` headless** : utilise le forfait, reproductible |
| Notation | par paires · absolue · les deux | **Les deux** : la paire décide garder/annuler, la grille suit la progression |

## 5. Architecture du repo

```
Designer/
  SPEC.md
  skill/designer/              ← le skill, seul élément que la boucle réécrit
    SKILL.md                   ← workflow + règles d'or, ≤ 400 lignes
    runtime/deck.js, deck.css  ← moteur de deck (figé, hors boucle)
    scripts/                   ← build mono-fichier, checks, export PDF/PPTX (figés, hors boucle)
    vendor/gsap.min.js, three.module.min.js (+ plugins GSAP utilisés)
    templates/base/            ← squelette HTML + tokens CSS par défaut
    references/                ← chargées à la demande
      motion.md  ux.md  art-direction.md  3d.md  dataviz.md  export.md
    LEARNINGS.md               ← leçons consolidées par la boucle, ≤ 150 lignes
  harness/                     ← la boucle, hors du skill
    briefs/                    ← 12 briefs (9 entraînement, 3 témoins)
    judge/                     ← prompts du juge : par paires + grille
    reflect/                   ← prompt de réécriture du skill
    loop.mjs                   ← orchestrateur
    human/feedback.json        ← tes verdicts, utilisés pour calibrer le juge
  runs/                        ← sorties (gitignored, sauf scores.json et résumé)
```

Le skill est **autonome** : il marche dans n'importe quel projet, et le harnais appelle les mêmes `scripts/`. `runtime/`, `vendor/` et `scripts/` sont **figés** : la boucle ne peut réécrire que `SKILL.md`, `references/`, `templates/` et `LEARNINGS.md`. Une modification du moteur est une décision humaine.

## 6. Le deck produit

**Structure** (ce que le skill génère) :
- `index.html` : les slides sous forme de `<section class="slide" id="…">` sur une scène fixe de 1920×1080, mise à l'échelle dans la fenêtre avec des bandes noires si besoin.
- `deck.css` : les tokens de DA (couleurs, typos, échelle, espacements) et les styles des slides.
- `slides.js` : une chorégraphie par slide, déclarée auprès du runtime.
- les fichiers du runtime, les libs vendor et les assets.

**Contrat du runtime** (à implémenter tel quel) :
```js
Deck.slide('cover', {
  enter(tl, ctx) {},       // animation d'arrivée (GSAP timeline), jouée à l'entrée
  steps: [(tl, ctx) => {}],// une étape par clic, révélations au rythme de l'orateur
  leave(ctx) {},           // nettoyage (dispose des scènes Three.js)
  still(ctx) {}            // optionnel : état figé pour l'export et le reduced-motion
});
```
- **Navigation** : → / espace / clic avancent d'une étape, puis passent à la slide suivante ; ← recule. Les touches Début et Fin sont gérées, le hash suit `#slide-N`. Rien ne se lance tout seul : chaque étape attend l'orateur.
- **Reduced-motion** : chaque slide s'affiche directement dans son état final, avec un simple fondu entre slides.
- **Boucles d'ambiance** : autorisées seulement si elles sont lentes et discrètes, loin du texte, et mises en pause hors écran.
- **3D** : une scène Three.js par slide qui en a besoin, créée à l'entrée et détruite à la sortie (dispose). Elle a une image de repli (`still`) pour l'export et le reduced-motion.
- **Notes de l'orateur** : `<aside class="notes">` dans chaque section, reprises dans l'export PPTX.
- **API de test** `window.__deck` : `goTo(n, step)`, `finish()` (amène la slide à son état final), `count()`, `info()`. Elle sert aux checks et à l'export.

**Publication** : le skill publie le dossier en artefact multi-fichiers (`publish_files`). Le build produit aussi une variante **mono-fichier**, avec tout intégré, pour l'usage hors ligne.

## 7. Contenu du skill (v0)

- `SKILL.md` : le workflow
  1. Comprendre le brief : public, but, ton, durée.
  2. Poser la narration : une idée par slide.
  3. Choisir la DA (en partant d'un template ou librement).
  4. Construire les slides.
  5. Chorégraphier les animations.
  6. Ajouter la 3D et la dataviz seulement là où elles servent le propos.
  7. S'auto-vérifier avec les checks.
  8. Publier.
- **Matière de départ** pour `references/` (extraite et condensée, pas copiée en bloc) :
  - plugin `motion-design` (director/, patterns/, reference/timing-easing-tables) → `motion.md` ;
  - `emil-design-eng` et `fixing-motion-performance` → `motion.md` et la perf ;
  - `unslop` et `baseline-ui` → `art-direction.md`, liste des interdits ;
  - `dataviz` → `dataviz.md` ;
  - `fixing-accessibility` → contraste et reduced-motion dans `ux.md`.
- La **baseline RED** (selon `writing-skills`) : les decks générés sur le benchmark *sans* le skill, ainsi que tes deux decks existants comme exemples des défauts à corriger.

## 8. Benchmark

- **12 briefs**, rédigés par Claude et validés par l'utilisateur. Ils couvrent les quatre usages (présentation, pitch, rapport, projet), avec 3 à 4 briefs par usage.
- Chaque brief précise : sujet, public, ton, nombre de slides (6 à 12), données fournies (pour la dataviz) et contraintes de DA éventuelles.
- 3 briefs demandent de la 3D, 4 demandent de la dataviz, 2 imposent un template de base.
- **9 briefs d'entraînement** : visibles par l'étape de réécriture.
- **3 briefs témoins** : jamais montrés à l'étape de réécriture, ils servent à détecter le sur-ajustement.
- Le benchmark est figé. Le modifier remet le compteur de versions à zéro.

## 9. Évaluation

**Checks bloquants** (Playwright, sur chaque deck) : un seul échec suffit à disqualifier la version pour ce brief.
1. Aucune erreur dans la console, aucune requête réseau hors des fichiers du deck.
2. Aucun texte qui déborde ou se fait couper (comparaison du `scrollWidth`/`scrollHeight` avec la boîte), rien qui sorte de la scène de 1920×1080.
3. Texte d'au moins 24 px sur la scène, contraste WCAG AA.
4. Performance : FPS médian ≥ 50 pendant les animations (WebGL compris).
5. En reduced-motion, chaque slide est lisible dans son état final.
6. La navigation parcourt toutes les slides et toutes les étapes, aller et retour, sans état cassé.
7. L'export PDF réussit. Poids total ≤ 3 Mo, hors polices.

**Juge par paires** : il décide de garder ou d'annuler.
- Il reçoit les captures des états finaux de chaque slide, plus 3 images intermédiaires par animation, pour la version courante (A) et la candidate (B), sur le même brief.
- Chaque paire est jugée deux fois, A/B puis B/A, pour neutraliser le biais de position. Un désaccord entre les deux passages compte comme une égalité.

**Grille absolue** : sert au suivi, elle n'a pas de pouvoir de décision. Notes de 1 à 5 sur :
- narration et hiérarchie ;
- densité et lisibilité ;
- direction artistique (cohérence, originalité, absence de look IA) ;
- motion (intention, easing, chorégraphie, rythme) ;
- 3D (pertinence, qualité), si la slide en a ;
- dataviz (exactitude, animation au service des données), si la slide en a ;
- finition (alignements, espacements, grille).

**Calibration** : les verdicts de l'utilisateur (`human/feedback.json`) sont injectés comme exemples dans le prompt du juge.

## 10. La boucle

```
v0 → générer 2 essais par brief (24 decks) → checks → grille     (baseline)
pour cycle = 1..5 :
  réécrire : un agent lit les échecs des checks, les verdicts perdus et les notes
             faibles (briefs d'entraînement uniquement), plus LEARNINGS.md,
             et propose UNE modification ciblée du skill
  générer 2 essais par brief avec la candidate (24 decks) → checks → paires contre la version
  courante → grille
  garder si : aucun nouvel échec bloquant
           ET la candidate gagne ≥ 60 % des paires d'entraînement
           ET ne perd pas la majorité des témoins
  sinon : annuler, et noter l'échec dans LEARNINGS.md pour ne pas refaire la même modification
  arrêt anticipé : 2 cycles annulés d'affilée
```
- Chaque génération est un `claude -p` headless, dans un dossier de travail isolé qui contient `.claude/skills/designer/` (copie de la version testée). Une sortie JSON trace le coût et la durée.
- Chaque version gardée = un commit et un tag `skill-vN`, avec ses scores. `runs/<date>-cycleN/scores.json` est versionné.
- **Isolation** (choix de Claude) : le générateur headless tourne avec une config isolée. Les skills et plugins globaux de l'utilisateur ne sont pas chargés, sinon la baseline RED et les comparaisons seraient faussées. Pendant la boucle, il écrit seulement des fichiers locaux, sans publication ni MCP artefacts.
- **Échantillonnage** : 2 essais par brief et par version. Une paire compare essai contre essai, soit 4 jugements par brief, chacun dans les deux ordres. Le taux de victoire se calcule sur l'ensemble.
- **Règles de décompte** (choix de Claude) :
  - une égalité vaut ½ victoire ;
  - un deck qui échoue un check bloquant perd sa paire d'office, sans passer par le juge ;
  - le critère « aucun nouvel échec » se compare à la version courante, brief par brief ;
  - les decks de la version courante sont réutilisés d'un cycle à l'autre, pas régénérés.
- **3D et FPS** (choix de Claude) : la phase 1 mesure si Chromium headless sous WSL2 a accès au GPU. S'il est en rendu logiciel, le check FPS des slides WebGL devient relatif : pas plus de 20 % de dégradation du temps de frame par rapport à la version courante.
- **Garde-fou contre le gonflement** : la réécriture respecte des plafonds de longueur. Tous les 3 cycles gardés, une étape de consolidation fusionne les règles redondantes ; elle est soumise à la même règle de garde.

## 11. Jugement final par l'utilisateur

En fin de session, la pipeline publie en artefacts privés, sur 3 briefs (dont au moins 1 témoin) :
- les decks de la meilleure version ;
- ceux de la version précédente gardée ;
- ceux de la v0.

L'ordre est mélangé et les versions sont masquées. L'utilisateur classe les decks et commente. Ses verdicts vont dans `human/feedback.json`, et un désaccord avec le juge est signalé.

## 12. Export

- `skill/designer/scripts/` (Playwright) : pour chaque slide, `__deck.goTo(n)` puis `finish()`, puis une capture en 1920×1080. Les canvas WebGL utilisent `still()`, ou un rendu avec `preserveDrawingBuffer`.
- **PDF** : une page par slide, état final.
- **PPTX** (pptxgenjs) : une image plein cadre par slide, avec les notes de l'orateur.
- Le skill sait lancer l'export quand l'utilisateur le demande. Les fichiers sont produits en local, puisque le cadre de l'artefact bloque les téléchargements.

## 13. Phases

1. **Socle** : runtime, build, vendor, checks, export, et un deck de démo écrit à la main qui passe tous les checks.
2. **Skill v0 + baseline** : briefs validés par l'utilisateur, references, génération RED (sans skill) puis v0.
3. **Boucle** : réécriture, paires, grille, garder ou annuler, tags.
4. **Première session de 5 cycles**, puis jugement final par l'utilisateur.

## 14. Laissé au constructeur

- Les noms exacts des fichiers, les prompts du juge et de la réécriture, les flags de `claude -p`.
- L'outillage Node : choix de Node ESM, un outil de mesure du contraste.
- La méthode de mesure des FPS.
- Le parallélisme des générations : 2 à 3 en parallèle, selon les limites du forfait (24 générations par cycle).
- **Choix pris par Claude (à corriger si besoin)** :
  - le même modèle par défaut pour la génération, le juge et la réécriture ;
  - 12 briefs ;
  - seuils de 60 % des paires, 50 FPS, 3 Mo ;
  - plafonds de 400 lignes pour SKILL.md et 150 pour LEARNINGS.md ;
  - moteur figé hors de la boucle.
