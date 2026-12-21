---
id: sigl-sprint2
usage: revue de sprint
slides: 9
needs3d: false
needsDataviz: true
template: sigl
heldOut: false
---

# Brief SIGL Sprint 2 · DATA BI : un socle solide avant les KPI

## Contexte

- **Cadre** : revue du Sprint 2 du lot **DATA BI**, projet SIGL 2027 de l'UBSI, **novembre 2026**.
- **Équipe DATA BI** : Nazim (PO) · Erwen (Airbyte) · Amiel (dbt, Dagster) · Tom (Metabase).
- **Sujet** : une chaîne de données qui copie les bases des applications des autres équipes (Airbyte), calcule des KPI (dbt, orchestré par Dagster) et les affiche (Metabase). Le domaine est le transport aérien : réservations, embarquement, passagers, vols.
- **Public** : l'équipe projet et les encadrants SIGL, en revue de sprint. Pas un jury de soutenance : on montre ce qui a été décidé et où on en est, honnêtement (l'ensemble est en conception et en test).
- **Thèse** : un changement ailleurs fausse un KPI en silence ; avant d'ajouter des KPI, on rend la chaîne solide. Trois briques forment le socle : gestion du changement, règles métier, couche intermédiaire. Deux KPI s'y branchent dès ce sprint : surbooking et remplissage.
- **Fil** : pourquoi ce sprint, ce qu'on a décidé, notre approche du SQL, le pipeline et la gestion du changement, les règles métier, la couche intermédiaire, l'avancement, merci.

## Charte d'origine

Cette présentation utilisait le **template SIGL Corporate 2026** :
- couleurs : indigo `#2A3B8C`, cyan `#45BBEC`, azur `#3D9FD7`, glacier `#98D6E1`, brume `#EAF5FB`, encre `#071426`, marine `#122347` ; une couleur d'alerte rouge `#D9465B` ;
- police Aptos (repli Albert Sans) ;
- le mot-marque **SIGL** en haut de chaque slide ; le logo n'est pas fourni (utiliser le mot-marque) ;
- des fonds illustrés propres au template (couverture, contenu, merci), non fournis.

Le deck doit **rester reconnaissable comme SIGL** (mot-marque, famille indigo/cyan), mais la direction visuelle peut **évoluer librement** : c'est un remake, on s'autorise des libertés.

## Règles pour le générateur

1. **Garder chaque fait, chiffre, nom, date et terme technique à l'identique** (noms d'outils, noms de tables, statuts, valeurs, dates).
2. **Ne jamais inventer de donnée.** Les valeurs marquées illustratives le restent, et la mention « illustrative » doit rester visible.
3. Une idée par slide. Le texte peut être **redistribué dans la slide**, notamment en étapes révélées au clic (les sections « Étapes » ci-dessous sont des révélations successives), mais **aucun fait ne disparaît**.
4. La présentation d'origine n'a **pas de notes d'orateur** : n'en invente pas de nouvelles idées. Des notes qui reprennent strictement le texte de la slide sont permises.
5. **Langue : français**, typographie française (espaces insécables avant `:`, `%`, `?`).
6. Les 9 slides ci-dessous sont dans l'ordre. Les blocs de code (SQL, JSON) sont du contenu : les garder exacts, en police à chasse fixe.

---

## Slide 1 : cover

**Message** : un socle solide avant les KPI.

**Texte visible**

- Mot-marque : `SIGL`
- Surtitre : `Sprint 2 · Lot DATA BI`
- Titre : `Un socle solide avant les KPI`
- Chapeau : `Gestion du changement, règles métier et couche intermédiaire : ce que nous avons décidé et où nous en sommes.`
- Équipe : `Équipe DATA BI` · `Nazim (PO) · Erwen (Airbyte) · Amiel (dbt, Dagster) · Tom (Metabase)`
- Pied : `UBSI · SIGL 2027 · Novembre 2026`

**Structure à schématiser** : libre. L'image peut évoquer un socle de trois briques (gestion du changement, règles métier, couche intermédiaire) qui porte des KPI.

---

## Slide 2 : pourquoi ce sprint

**Message** : un changement ailleurs fausse un KPI en silence.

**Texte visible**

- Titre : `Un changement ailleurs fausse un KPI en silence`
- Sous-titre : `Les bases des autres équipes changent tout le temps. Exemple vécu en octobre (valeur illustrative).`
- Chaîne en quatre maillons :
  1. `Application Embarquement` · tables `verified_passengers`, `boarding_cards`
  2. `Airbyte` · `Copie les données`
  3. `dbt` · `Calcule les KPI`
  4. `Dashboard Metabase` · `Taux de remplissage` · `86 %`
- Étapes :
  1. la table `boarding_cards` est barrée · `Table supprimée le 20/10`
  2. une frise apparaît : `19/10`, `20/10`, `26/10`, `27/10`
  3. sur le dashboard, `86 %` passe en alerte · `Faux, sans erreur affichée`
  4. sur la frise, l'intervalle du 20/10 au 26/10 · `6 jours avant de s'en rendre compte`
  5. `Notre réponse ce sprint : rendre la chaîne solide avant d'ajouter des KPI.`
- Pied : `Pourquoi ce sprint`

**Structure à schématiser** : une chaîne de quatre maillons de gauche à droite (source, copie, calcul, affichage). Une table disparaît à la source ; rien ne s'arrête ; le chiffre affiché au bout est faux sans le dire. Une frise temporelle montre l'angle mort de 6 jours entre la suppression (20/10) et la découverte (26/10).

---

## Slide 3 : ce qu'on a décidé

**Message** : d'abord le socle, puis les KPI, dès ce sprint.

**Texte visible**

- Titre : `D'abord le socle, puis les KPI, dès ce sprint`
- Sous-titre : `Ce que nous avons décidé en équipe.`
- `Le socle, notre priorité` — trois briques empilées, de bas en haut :
  1. `Gestion du changement` · `la chaîne tient`
  2. `Règles métier` · `écrites une fois`
  3. `Couche intermédiaire` · `garder et ressortir`
- Étape : `KPI branchés dessus, dès ce sprint` · `Surbooking` · `Risque de dépasser la capacité` · `Remplissage` · `Passagers enregistrés ÷ places`
- Citation : `Produire un KPI est simple. C'est la règle derrière qui ne l'est pas.` · `D'où l'ordre : on solidifie ce qui porte les chiffres, puis on y branche les KPI.`
- `Reporté` : `Taux de dégradation` · `Sprint 3` ; `Boucles de rétroaction` · `En réflexion`
- Pied : `Nos décisions`

**Structure à schématiser** : un empilement de trois briques numérotées (1 en bas) sur lequel viennent se brancher deux KPI. Deux sujets mis de côté, avec leur échéance.

---

## Slide 4 : notre approche du SQL

**Message** : comprendre et réduire notre dépendance au SQL.

**Texte visible**

- Titre : `Comprendre et réduire notre dépendance au SQL`
- Sous-titre : `Aujourd'hui, les règles et les résultats sont enfermés dans le SQL.`
- Bloc `Les règles, dans un fichier` : `Réservation confirmée` → `compte` ; `En cours, annulée, expirée` → `ne compte pas` ; `Refus au comptoir` → `absence` ; `Lisible par tous, sans SQL`
- Bloc `Le calcul, en SQL dans dbt` :
  ```
  select vol, count(*) as passagers
  from reservations
  where statut = 'confirmee'
  and enregistre = true
  group by vol
  -- calcul inchangé
  ```
  La ligne `where statut = 'confirmee'` est remplacée par `join regles using (statut)` : la condition sort du SQL vers le fichier de règles.
- Bloc `Les résultats, en JSON` :
  ```
  {
    "kpi": "remplissage",
    "valeur": 0.86,
    "regles": {
      "confirmee": "compte"
    }
  }
  ```
  `Lisible sans écrire de SQL`
- `Aujourd'hui, pour comprendre un chiffre, il faut lire le SQL.`
- `Ce qu'on change` : `Les règles sortent du SQL dans des fichiers lisibles. Les résultats sont exportés en JSON, lisibles sans SQL.`
- `Ce qui ne change pas` : `Les calculs restent en SQL dans dbt. On ne cherche pas à sortir du SQL : on comprend où il nous rend dépendants, et on réduit cette dépendance.`
- Pied : `Notre approche`

**Structure à schématiser** : trois zones de gauche à droite : fichier de règles → calcul SQL → résultat JSON. Le mouvement clé : la condition `statut = 'confirmee'` quitte le SQL et rejoint le fichier de règles ; le SQL la lit par jointure ; le résultat JSON porte la valeur et la règle appliquée.

---

## Slide 5 : le pipeline et la gestion du changement

**Message** : une chaîne qui s'arrête au lieu de se tromper.

**Texte visible**

- Titre : `Une chaîne qui s'arrête au lieu de se tromper`
- Sous-titre : `Le pipeline, et ce qui se passe quand une source change.`
- Maillons : `Applications` · `Les bases des autres équipes` ; `Airbyte` · `Copie les données` ; `dbt` · `Transforme et teste` ; `Metabase` · `86 %`
- `Dagster orchestre la chaîne` (sous Airbyte et dbt)
- Étapes (chacune : titre, phrase, signal visuel) :
  1. `La chaîne` · `Airbyte copie les données des applications, dbt les transforme et les teste, Dagster orchestre le tout, Metabase affiche les KPI.`
  2. `Une colonne est ajoutée` · `Airbyte la copie, dbt continue : un ajout ne casse rien.` · jeton `+ une colonne` qui va jusqu'au bout · `Rien ne casse`
  3. `Un changement cassant, côté copie` · `Airbyte met la synchronisation en pause : rien de faux n'entre dans la chaîne.` · jeton `Colonne supprimée` arrêté à Airbyte · `Synchronisation en pause` · `Derniers chiffres justes`
  4. `Un changement cassant, côté calcul` · `Un test dbt échoue et le traitement s'arrête en nommant le problème. Les dashboards gardent les derniers chiffres justes.` · jeton `Type modifié` arrêté à dbt · `Traitement arrêté` · `Derniers chiffres justes`
- Note : `Le bot Discord nous prévient quand une application modifie sa base. Il sera affiné par la suite.`
- Pied : `Le pipeline et la gestion du changement`

**Structure à schématiser** : la même chaîne qu'en slide 2, mais protégée : trois scénarios de changement envoyés depuis la source ; un ajout traverse tout ; une suppression est arrêtée à la copie ; un changement de type est arrêté au calcul ; à chaque fois le dashboard garde des chiffres justes. Dagster orchestre Airbyte et dbt.

---

## Slide 6 : les règles métier

**Message** : les règles métier, écrites une seule fois.

**Texte visible**

- Titre : `Les règles métier, écrites une seule fois`
- `Une règle métier` : `Une décision qui change un chiffre, sans être une donnée.`
- Exemples : `« Seules les réservations confirmées comptent. »` ; `« Un refus au comptoir compte comme une absence. »`
- `Fichier de règles` : `Réservation confirmée` → `compte` ; `Réservation en cours` → `ne compte pas` ; `Refus au comptoir` → `absence` ; `Seuil de risque surbooking` → `5 %`
- KPI lecteurs : `Surbooking` et `Remplissage`, chacun `Lit les règles, ne les contient pas`
- Étapes :
  1. `Écrite une fois, dans un fichier` · `Chaque règle vit dans un fichier lisible, et non plus cachée dans le SQL.`
  2. `Lue par tous les KPI` · `Le surbooking et le remplissage lisent le même fichier : ils comptent exactement les mêmes passagers.` · `Même définition`
  3. `Modifier une règle` · `Exemple : une réservation en cours doit-elle compter ? La modification est proposée, relue par un autre membre, validée, puis appliquée.` · cycle `Proposée` → `Relue` → `Validée` → `Appliquée` ; `Réservation en cours` passe de `ne compte pas` à `compte`
  4. `Une valeur inconnue` · `Si une application envoie un statut que le fichier ne connaît pas, le traitement s'arrête en le nommant. Aucun KPI ne devient faux en silence.` · `Une application envoie un nouveau statut : en_attente` · ligne `« en_attente »` → `inconnu` · `Arrêté, chiffres précédents gardés`
- Pied : `Les règles métier`

**Structure à schématiser** : un fichier unique de règles au centre, lu par deux KPI (une fourche). Un cycle de validation en quatre états pour modifier une règle. Un statut inconnu qui arrive de la source arrête la chaîne au lieu de fausser les KPI.

---

## Slide 7 : la couche intermédiaire

**Message** : garder et ressortir ce que les KPI ont montré.

**Texte visible**

- Titre : `La couche intermédiaire : garder et ressortir`
- Sous-titre : `Garder ce que les KPI ont montré, et avec quelles règles. Voici comment elle fonctionnera.`
- Frise de 7 photos hebdomadaires : `lun. 16/11`, `lun. 23/11`, `lun. 30/11`, `lun. 07/12`, `lun. 14/12`, `lun. 21/12`, `lun. 28/12` ; les 3 premières portent `Règles v1`, les 4 suivantes `Règles v2` ; un repère `Une règle change` entre le 30/11 et le 07/12.
- Étapes :
  1. `Une photo chaque semaine` · `Chaque lundi, une photo de chaque KPI sera prise en JSON.` · `Chaque lundi` · `Une photo de la semaine écoulée` ; `Une par KPI` · `Au format JSON` ; `Jamais écrasée` · `Les photos s'ajoutent, aucune n'est remplacée` ; `Conservée 1 an` · `Puis purgée`
  2. `Ce que contiendra une photo` · `Les valeurs, les règles appliquées, aucune donnée personnelle.` · `Les valeurs du KPI` · `Ce que le dashboard affichait` ; `Les règles appliquées` · `Pour savoir comment le chiffre a été obtenu` ; `Aucune donnée personnelle` · `Des chiffres agrégés, aucun passager` ; `Conservée 1 an` · `Pour revenir sur une période importante`
  3. `Ressortir une période` · `On pourra revenir sur une semaine importante, telle qu'elle était affichée.` · `86 %` · `Ressortir la photo du 23/11` · `Exactement ce que le dashboard montrait cette semaine-là, avec ses règles.` ; `Sans rien recalculer` · `On consulte, on ne modifie rien.`
  4. `La recalculer, au choix des règles` · `Avec les règles de l'époque, ou avec les règles actuelles.` · `86 %` · `Avec les règles de l'époque` · `Pour reproduire ou vérifier un chiffre passé.` ; `88 %` · `Avec les règles actuelles` · `Pour comparer des périodes à définition égale. Les règles appliquées sont indiquées.`
- Mention : `Dates et valeurs illustratives : les photos seront prises à partir de la mise en place de la couche.`
- Pied : `La couche intermédiaire`

**Structure à schématiser** : une frise de photos hebdomadaires, avec un changement de version des règles au milieu. On sélectionne une photo (23/11) : on peut la ressortir telle quelle (86 %), ou la recalculer avec les règles actuelles (88 %).

---

## Slide 8 : où en sommes-nous

**Message** : tout est en conception et en test, chaque brique fiable avant d'être montrée.

**Texte visible**

- Titre : `Où en sommes-nous`
- Chapeau : `L'ensemble est en cours de conception et de test, au regard de ce que nous faisons, pour garantir le meilleur de chacune de ces fonctionnalités.`
- Quatre chantiers, chacun entre `Conception` et `Test` :
  1. `Gestion du changement` · `Protections côté copie et côté calcul`
  2. `Règles métier` · `Fichiers de règles, relecture et validation`
  3. `Couche intermédiaire` · `Photos hebdomadaires des KPI et recalcul`
  4. `KPI surbooking et remplissage` · `Branchés sur le socle`
- `Notre priorité : que chaque brique soit fiable avant d'être montrée.`
- Pied : `Avancement`

**Structure à schématiser** : quatre chantiers au même stade, entre conception et test (aucun pourcentage : ne pas en inventer).

---

## Slide 9 : merci

**Texte visible**

- `Merci`
- `Questions & échanges`
- `Sprint 2 · Lot DATA BI · UBSI`
- Pied : `Équipe DATA BI`
