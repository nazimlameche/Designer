# Historique du projet Designer

Journal lisible de ce qui a été fait, décidé et appris. **À mettre à jour à chaque étape** (nouvelle version du skill, nouveau run, décision de l'utilisateur).

- Spécification : [SPEC.md](SPEC.md) · Plan : [PLAN.md](PLAN.md)
- Leçons apprises par le skill lui-même : [skill/designer/LEARNINGS.md](skill/designer/LEARNINGS.md)
- Résumé détaillé de chaque run : `runs/<run>/summary.md`
- Branche de travail : `impl/novatech` · dépôt `nazimlameche/Designer`

## Le projet en une phrase

Un skill Claude Code, **Designer**, qui crée des présentations animées (GSAP, Three.js, SVG) publiées comme artefacts claude.ai, et qui s'améliore de version en version : on génère un deck, on le juge, on réécrit le skill, on garde ou on annule.

## Décisions de l'utilisateur (à respecter)

| Date | Décision |
|---|---|
| 2026-12-16 | Spec validée ; exécution par sous-agents ; Claude gère toute la pipeline et le versionning. |
| 2026-12-17 | La démo est trop simple : le skill doit savoir conceptualiser architectures, schémas, projets complets. Banc d'essai : refaire la présentation NOVATECH avec le skill. |
| 2026-12-17 | Artefact = librairies chargées depuis jsdelivr (versions épinglées) ; export hors ligne = librairies incluses. |
| 2026-12-18 | Pas d'interdictions dans le skill : des **méthodes** pour construire les schémas, les formes restent libres. |
| 2026-12-19 | Retours v0.1 : cover 3D fade et illisible → méthode 3D/2.5D ; manque de « verticalité » (profondeur de lecture) ; légende disparue ; fond blanc fatigant → savoir concevoir des fonds statiques beaux et lisibles. |
| 2026-12-21 | Demande d'un historique du projet tenu à jour (ce fichier). |
| 2026-12-20 | Méthode rendue **vérifiable** (traces dans le code + contrôles automatiques). Itérer seul jusqu'à v0.5 et ne montrer qu'une version qui en vaut la peine. |
| règle | Le skill ne cite jamais le contenu des briefs de test (pas de « contamination » du banc d'essai). |

## Chronologie

### Phase 1 — Fondations (2026-12-16 → 17)
- Socle du repo, librairies épinglées (three 0.187.0, gsap 3.15.1).
- Runtime du deck (`Deck.slide`, navigation, API de test `window.__deck`, 3D via `ctx.useThree`).
- Scripts : build mono-fichier, export PDF/PPTX et captures, **checks bloquants** (contraste, tailles, débordements, rognage…).
- Template de base + deck de démo (artefact `Mz2eUrSmVZBroSmb23CaYG`).
- Module de schémas animés (`Diagram`).
- Générateur isolé `harness/lib/generate.mjs` : session Claude vierge (pas de CLAUDE.md, pas de skills perso), seulement le skill Designer.

### Phase 2 — Skill v0 et banc NOVATECH (2026-12-17 → 18)
- Skill v0 : SKILL.md, références (direction artistique, motion, 3D, dataviz, schémas), vitrine.
- Brief NOVATECH extrait de la présentation d'origine (`harness/briefs/novatech.md`), `facts.mjs` vérifie que tous les chiffres sont à l'écran.

### Phase 3 — Itérations sur NOVATECH

| Version | Ce qui a changé dans le skill | Run | Coût | Résultat |
|---|---|---|---|---|
| v0 | Skill initial | novatech-v0 · [artefact](https://claude.ai/artifact/JJzTPmBpKfJHAoPswbwzhb) | 2,49 $ | Check OK, 76/79 chiffres. Démo jugée trop simple. |
| v0.1 | Méthode de schémas (question → forme, niveau C4, métaphore, croquis ASCII, chorégraphie) ; remake : garder/faire évoluer/casser ; un moment fort par acte ; règle « libellés inachevés » | novatech-v01 · [artefact](https://claude.ai/artifact/Ket28sKmaddb7n253JCy1x) | 2,72 $ | « Vrais progrès dans la conceptualisation et la composition. » Morph de la slide 02 jugé parfait. |
| v0.2 | Méthode 3D/2.5D, étape de profondeur, conception des fonds, règle des légendes | novatech-v02 · [artefact](https://claude.ai/artifact/7BxbwoVY4YSsgZJH7DTYUa) | 2,85 $ | Fond gris quadrillé, cover éclairée ; mais 3D sans libellés, schéma du socle appauvri. Le générateur ignore les étapes non vérifiées. |
| v0.3 | Croquis obligatoires (`glance/simple/rich/labels`) + checks `sketch` et `scene-labels` | novatech-v03 | 2,77 $ | **Gros saut** : fond ardoise, socle riche et lisible, valeurs sur les barres. Restent : cover générique, tableau de texte, zones vides. |
| v0.4 | Libellés 3D sémantiques, checks `text-grid` et `void`, notes secondaires allégées | novatech-v04 | 3,26 $ | **Meilleure version à ce jour** : compositions denses et équilibrées, numéros posés sur le schéma. Restent : couches de la cover non nommées, tableau qui contourne `text-grid`. |
| v0.5 | Toute distinction dessinée est nommée ou retirée ; méthode « objet héros » 3D ; `text-grid` mesuré en surface | novatech-v05 · [artefact](https://claude.ai/artifact/7unmAqZ94sPGJFzTWWJwgb) | 4,14 $ | **Meilleure version à ce jour** : cover lisible (3 couches nommées, pays en bâtiments, nouveaux pays en fil de fer), vraie chaîne dessinée pour « comment ça marche ». Restent : bloc euros serré (s06), grille de critères dense sous le schéma. |

Retour utilisateur sur la v0.5 (2026-12-21) : fond trop fade ; passer à un autre référentiel.

### Phase 4 — Deuxième banc : revue de Sprint 2 SIGL (2026-12-21 →)

- Source : artefact de l'utilisateur « Sprint 2 DATA BI · Un socle solide avant les KPI » (template SIGL Corporate 2026, 9 slides, schémas animés à étapes). Brief extrait dans `harness/briefs/sigl-sprint2.md` : contenu seul, charte SIGL décrite, libertés autorisées (remake).
- `runs/gen.mjs` prend le chemin du brief en 2ᵉ argument.

| Version | Ce qui a changé dans le skill | Run | Coût | Résultat |
|---|---|---|---|---|
| v0.6 | Fond « avec présence » en trois couches (champ tonal ΔL* 8–15, motif fin, grande figure du sujet recadrée), calme sous le texte, variation par acte, fonds de template redessinés en CSS ; check `ground` (écart L* du fond nu ≥ 8, mesuré 3,9 sur novatech-v05) ; template de base mis à jour | sigl-v06 · [artefact](https://claude.ai/artifact/DN7JvwxbEBEvWsHQx5UAJ3) | 2,42 $ | Check OK, tous les faits. **Fond nettement plus présent** (écart 13,4 contre 3,9) : marine SIGL éclairé, graticule, arcs radar ; couverture et merci plus sombres. Bons schémas (chaîne + frise, condition qui sort du SQL, jetons arrêtés, fourche des règles). Restent : légendes d'étapes qui s'accumulent (s05, s07 très dense), cover à moitié vide, passage du clair au sombre à valider. |

## Ce qu'on a appris

- Le générateur applique ce qui est **vérifié** et saute ce qui n'est que conseillé : chaque méthode importante doit laisser une trace contrôlable (v0.2 → v0.3).
- Les contrôles de composition (`void`, `text-grid`) ont fait progresser la mise en page plus que le texte de méthode.
- Chaque nouveau contrôle finit par trouver sa faille (bandeau décoratif pour `text-grid`, « nommées plus tard » pour les libellés) : il faut relire les captures à chaque run.
- Fond sombre (v0.3) et gris clair quadrillé (v0.4) fonctionnent tous deux ; le fond reste un choix de direction artistique, pas une règle.

## Reste à faire

- Retour de l'utilisateur sur sigl-v06 (fond, passage au sombre).
- Piste v0.7 : une légende d'étape remplace la précédente au lieu de s'empiler (s05, s07).
- Le générateur et les scripts supposent `node`, `claude` et Chromium Playwright disponibles : après un redémarrage, PATH et cache Playwright ont dû être rétablis (2026-12-21).
- `generate()` doit nettoyer les dossiers `/tmp/designer-gen-*` orphelins.
- Plan d'origine : tâche 8 (12 briefs de test, à valider), 9b, 10–13 (juge, décision, boucle de réflexion, jugement final), revue de branche, merge (avec accord).
