# NOVATECH, généré par le skill v0 (session isolée)

- Run : 2026-12-18, coût 2,49 $, 18 min, 92 tours, `ok`.
- `check` : réussi, 0 échec (frameMs 16,7 en rendu logiciel).
- `facts.mjs` : 76 faits sur 79. Les manquants sont « 5 » et « 1,2 », qui viennent des blocs « Structure à schématiser » et ne sont pas des faits à afficher, et « 0,4 », présent dans une note orateur et non retrouvé.
- Captures : `captures/` (10 états finaux, 78 images intermédiaires) ; planches `grid-1.jpg` et `grid-2.jpg`.

## Ce qui marche

- **Narration de conseil** : un titre-message par slide (« Un SI éclaté bloque déjà les 4 ambitions… », « ≈ 3,5 M€ sur 3 ans, puis ≈ 1,1 M€ par an… »). Lus à la suite, les titres racontent l'histoire. Chaque slide a une conclusion soulignée et une ligne de sources.
- **Densité structurée** : les listes du brief sont devenues des matrices (domaines × applications × flux × acteurs ; étapes × stockage, format, fraîcheur, cycle de vie), une frise de vagues, une jauge avant/après et des barres de coût. La liste et l'ordre des 10 slides sont respectés.
- **Schémas qui portent le propos** : 15 → 45 → 10 liaisons (maillage, puis étoile autour du socle) ; la spaghetti du SI actuel avec ses incidents numérotés ; le socle en couches sous le Data Office, construit chantier par chantier, repris en conclusion.
- **Direction artistique** sobre et cohérente : Archivo + IBM Plex Mono, papier gris, encre bleu acier, accent brique. Aucun motif de slop.
- La cover 3D a son image fixe `still()` et passe par `ctx.loop`.

## Défauts, classés par motif (entrées pour LEARNINGS.md)

1. **Le module Diagram n'est pas utilisé.** Tous les schémas sont des SVG écrits à la main dans `slides.js` (`socleSVG`, maillages). Conséquences : pas de liens tracés par `draw()`, pas de `focus()`, et des schémas que `check` ne contrôle pas (labels de liens, liens jamais tracés). Le skill doit dire quand Diagram est obligatoire (boîtes reliées par des flèches) et quand un SVG libre est permis (maillage géométrique, graphique).
2. **Libellés inachevés** : les couches du socle affichent « ÉCHANGE — », « MDM — », « PLATEFORME — », avec un tiret qui ne mène à rien (slides 4 et 10). Il faut une vérification de rendu qui repère un texte se terminant par un tiret ou un deux-points.
3. **Cover 3D en cubes isométriques flottants** : c'est l'esthétique de l'ancien deck, que le brief demandait d'abandonner (DA libre). La scène est techniquement correcte, mais générique ; elle ne tire rien des techniques ambitieuses du skill (shader, particules, caméra chorégraphiée).
4. **Ambition d'animation timide** : entrées en fondu et en décalage, construction du socle clic par clic. Pas de Flip, pas de morphing, pas de transition de caméra entre slides. Le catalogue `techniques.md` n'est presque pas exploité.
5. **Densité de texte** : plusieurs slides (5, 6, 9) frôlent la limite, avec beaucoup de texte de 24 px en tableau. C'est lisible, mais il y a peu de respiration.
6. **Pictogrammes serrés** : les anneaux « owner » et les boucliers se chevauchent au-dessus des pays (slides 4 et 10).
7. **Un fait dans les notes non retrouvé** (« 0,4 » de la voix A en conclusion) : à vérifier dans `<aside>`.

## Pistes pour le skill (v0.1)

- SKILL.md, étape 4 : « boîtes reliées → `Diagram` obligatoire », avec la vitrine en exemple.
- Une règle de check, ou une ligne de `facts.mjs`, sur les textes visibles terminés par « — » ou « : ».
- Art direction : « une refonte ne reprend pas l'esthétique de l'original », et des scènes 3D à construire à partir du concept (couches, flux) plutôt que d'objets génériques.
- Motion : demander au moins un moment fort par acte (transition de caméra, Flip ou morphing), choisi dans `techniques.md`.
