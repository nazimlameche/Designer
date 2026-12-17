---
id: novatech
usage: projet
slides: 10
needs3d: true
needsDataviz: true
template: null
heldOut: false
---

# Brief NOVATECH : un socle data commun pour ouvrir 4 pays en 3 ans

## Contexte

- **Cadre** : cas n°2 de l'enseignement FDDM, EPITA. Équipe **Mooroon5**. Soutenance du **17.12.2026**.
- **Entreprise étudiée** : NOVATECH, 850 M€ de chiffre d'affaires, présente dans 6 pays européens, qui veut ouvrir 4 pays de plus en 3 ans.
- **Problématique** (à reprendre mot pour mot) : « Comment structurer le patrimoine data, sa gouvernance et le SI pour ouvrir 4 pays en 3 ans sans reproduire le SI éclaté d'aujourd'hui ? »
- **Public** : un jury. C'est un cas académique : l'équipe s'exprime en consultants devant la direction de NOVATECH (les slides parlent de « la direction », du CODIR, et disent « nous vous demandons »). Le jury attend des chiffres sourcés, des hypothèses assumées et une décision claire.
- **Durée et ton** : durée non précisée (ne pas en inventer). Ton professionnel et démonstratif, deux voix d'orateurs (« Voix A » et « Voix B », voir les notes).
- **Thèse** : au lieu que chaque pays recrée son SI, chaque nouveau pays se branche sur un socle data commun, avec un kit d'ouverture. « Un socle commun et un kit par pays : la croissance sans la dette. » La règle (gouvernance, conformité) passe avant la technique.
- **Décision demandée** : lancer la vague 1, 9 mois pour ≈ 0,4 M€.
- **Fil de la présentation** : quatre questions. Pourquoi agir (diagnostic), pourquoi maintenant (analyse), quoi concrètement (recommandations, fonctionnement, mise en œuvre), pour quelle valeur (valorisation, coût), puis risques, décision et conclusion.

## Règles pour le générateur

1. **Garder chaque fait, chiffre, nom, date, source et la problématique à l'identique.** Aucun chiffre ne peut être arrondi, converti ou reformulé.
2. **Ne jamais inventer de donnée.** Si une information manque, ne pas la combler.
3. Une idée par slide. Le texte peut être **redistribué à l'intérieur d'une même slide** (par exemple réparti sur des étapes qui apparaissent l'une après l'autre), mais **aucun fait ne doit disparaître**.
4. **Direction visuelle entièrement libre** : le brief ne dit rien du rendu. Les sections « Structure à schématiser » décrivent des concepts, pas un dessin.
5. **Langue : français**, avec les accents et la typographie française (espaces insécables avant `:`, `%`, `€`, `M€`).
6. **Conserver les notes de l'orateur**, mot pour mot, slide par slide. Les marques `[Clic]` dans les notes indiquent les étapes de révélation progressive de la slide (le contenu apparaît en plusieurs temps).
7. Conserver les **sources en pied de slide** et les **renvois** (annexes, diapos de cours, numéros de slide). Les annexes elles-mêmes ne font pas partie de ce brief : ne pas les inventer, mais garder les renvois tels quels. Les numéros de slide cités (« slide 7 », « slides 03 à 07 ») suivent les repères `01` à `09` des surtitres ci-dessous (la cover n'a pas de numéro).
8. Les 10 slides ci-dessous sont dans l'ordre : cover, diagnostic, analyse, recommandations, fonctionnement, mise-en-oeuvre, valorisation, cout, risques, conclusion.
9. Les abréviations « hyp. » (hypothèse), M0 à M36 (mois), M€, k€, ≈, ≤ et `<` doivent rester telles quelles.

---

## Slide 1 : cover

**Message** : chaque nouveau pays se branche sur un socle data commun.

**Texte visible**

- Surtitre : `EPITA · FDDM · CAS 2`
- Titre : `Chaque nouveau pays se branche sur un socle data commun`
- Sous-titre : `NOVATECH · 850 M€ · 6 pays, 4 de plus en 3 ans`
- Signature : `Mooroon5 · 17.12.2026`
- Étiquette : `PROBLÉMATIQUE`
- Problématique : `Comment structurer le patrimoine data, sa gouvernance et le SI pour ouvrir 4 pays en 3 ans sans reproduire le SI éclaté d’aujourd’hui ?`
- Take-away : `Un socle commun et un kit par pays : la croissance sans la dette.`
- Textes de description du visuel (à respecter dans l'esprit) : « nouveaux pays à l’arrière du socle » ; « socle data commun en trois couches relié aux pays » ; « quatre nouveaux pays autour du socle ».

**Notes de l'orateur**

> Voix A. NOVATECH réalise 850 M€ dans 6 pays européens et veut ouvrir 4 pays de plus en 3 ans. Notre thèse : au lieu que chaque pays recrée son SI, chaque nouveau pays se branche sur un socle data commun, avec un kit d’ouverture. Notre problématique : comment structurer le patrimoine data, sa gouvernance et le SI pour ouvrir quatre pays en trois ans sans reproduire le SI éclaté d’aujourd’hui ? La suite répond à quatre questions : pourquoi agir, pourquoi maintenant, quoi concrètement, et pour quelle valeur.

**Structure à schématiser** : un socle data commun en trois couches (les trois couches ne sont pas nommées sur cette slide : elles seront nommées slide 4 comme couche d'échange, référentiel unique et plateforme), des pays qui s'y raccordent par des liens, 4 nouveaux pays disposés autour du socle et en arrière, des flux animés qui vont des pays vers le socle. L'image doit dire : un centre commun, des pays en périphérie, chacun relié une fois. C'est la slide d'ouverture : elle porte la thèse et la problématique.

---

## Slide 2 : diagnostic

**Message** : un SI éclaté bloque déjà les 4 ambitions de la direction.

**Texte visible**

- Surtitre : `01 / DIAGNOSTIC · POURQUOI AGIR`
- Titre : `Un SI éclaté bloque déjà les 4 ambitions de la direction`
- Légende du schéma central : `EN DIRECT · LE SI ACTUEL, 4 INCIDENTS EN BOUCLE`
- Nœuds du SI actuel : `ERP A`, `ERP B`, `CRM 1`, `EXCEL`, `ERP C`, `CRM 2`, `?`
- Description du schéma : « 3 ERP, 2 CRM et des fichiers Excel reliés point à point ; un fichier ressaisi à la main, un flux rompu, un client en double, un système sans responsable »
- Les 4 incidents (chacun : numéro, incident, constat cité du sujet, ambition bloquée) :
  1. `Un fichier ressaisi à la main` · `« fréquemment sur des fichiers »` · `→ Industrie`
  2. `Un flux qui casse` · `« interfaces spécifiques »` · `→ Supply chain`
  3. `Un client en double` · `« 2 CRM et bases locales »` · `→ Client`
  4. `Un système sans responsable` · `« pas de catalogue »` · `→ Toutes`
- Légende de lecture : `« » le constat du sujet · → l’ambition bloquée · hypothèses d’audit : annexe L`
- Bloc `ORDRES DE GRANDEUR DU SECTEUR` :
  - `≈ 25 %` · `de doublons clients`
  - `40 %` · `du temps IT en intégrations`
  - `≈ 10 j` · `de clôture (hyp.)`
- Take-away : `Problématique : comment ouvrir 4 pays en 3 ans sans reproduire ce SI éclaté ?`
- Sources : `Sources : doublons, Validity 2024 · temps IT, MuleSoft 2023 (n = 1 050) · clôture : hypothèse de l’équipe (annexe L)`

**Notes de l'orateur**

> Voix A. Pourquoi agir ? La direction a quatre ambitions à trois ans : performance industrielle, connaissance client, supply chain et IA. Toutes butent sur le même SI, hérité des acquisitions : 3 ERP, 2 CRM et des fichiers Excel, reliés au cas par cas. Quatre incidents s’y rejouent en boucle. Ce ne sont pas des inventions : chacun découle d’un constat écrit dans le sujet, cité à droite entre guillemets. Les échanges reposent « fréquemment sur des fichiers », il existe des « interfaces spécifiques » sans cartographie, « 2 CRM et des bases locales », et aucun catalogue. Chacun bloque une ambition. Un : un export part de l’ERP A et attend dans Excel, l’industrie pilote avec dix jours de retard. Deux : un flux casse, la supply chain ne voit plus ses stocks. Trois : le même client existe deux fois, la connaissance client est faussée. Quatre : personne ne répond de l’ERP C ; sans responsable ni catalogue, aucune ambition n’a de données documentées, l’IA encore moins. En bas à droite, des repères de marché, que nous mesurerons chez NOVATECH en vague 1 : environ un quart de doublons dans une base clients type, 40 % du temps des équipes IT passé à construire des intégrations, et une clôture que nous estimons à dix jours, au-dessus de la médiane de six jours, parce que le sujet parle d’une consolidation « complexe » de trois ERP. Chaque hypothèse et la façon de la vérifier sont en annexe L. Ces blocages existent déjà avec six pays. D’où notre problématique : comment ouvrir quatre pays en trois ans sans reproduire ce SI éclaté ?

**Structure à schématiser** : le SI actuel comme un graphe désordonné de 7 nœuds (ERP A, ERP B, ERP C, CRM 1, CRM 2, Excel, un système inconnu `?`) reliés au cas par cas, point à point. Quatre incidents localisés sur ce graphe (un fichier ressaisi à la main, un flux rompu, un client en double, un système sans propriétaire), chacun relié à son constat écrit dans le sujet (citation) et à l'ambition qu'il bloque (Industrie, Supply chain, Client, Toutes). Relation : incident → constat → ambition bloquée. En contrepoint, trois repères chiffrés du secteur (doublons, temps IT, clôture), les deux premiers sourcés, le troisième marqué hypothèse. Les 4 ambitions de la direction : performance industrielle, connaissance client, supply chain, IA.

---

## Slide 3 : analyse

**Message** : sans socle, chaque nouveau pays multiplie les liaisons.

**Texte visible**

- Surtitre : `02 / ANALYSE · POURQUOI MAINTENANT`
- Titre : `Sans socle, chaque nouveau pays multiplie les liaisons`
- Trois situations successives, avec leur étiquette et leur chiffre :
  - `01 · Aujourd’hui, 6 pays` : `15` · `liaisons possibles entre 6 pays`
  - `02 · + 4 pays, sans socle` : `45` · `liaisons possibles : trois fois plus`
  - `03 · + 4 pays, avec un socle` : `10` · `connexions, une par pays`
- Description du visuel : « Pays reliés deux à deux, puis par un socle commun »
- Tableau (en-têtes : `Domaine` · `Applications` · `Ce qui circule à chaque ouverture` · `Acteurs`) :
  - `Clients` · `2 CRM, bases locales` · `ventes vers le groupe, clients multi-pays` · `Dir. commerciale, services`
  - `Produits` · `3 ERP, 25 000 références` · `référentiel vers les pays, multilingue` · `Dir. industrielle`
  - `Supply chain` · `WMS et TMS différents` · `stocks et transports entre pays` · `Dir. supply chain`
  - `Finance` · `ERP, outils de reporting` · `consolidation mensuelle vers le groupe` · `DAF, contrôle de gestion`
  - `Transverse` · `80 applications métiers` · `fichiers, interfaces non cartographiées` · `DSI centrale ; pas de CDO`
- Take-away : `4 domaines critiques : sans socle, jusqu’à 45 liaisons ; avec un socle, 10 connexions.`
- Sources : `Domaines, applications, acteurs : sujet · matrice : annexe H · liaisons, pire cas : annexe I · cours, diapo 29`

**Notes de l'orateur**

> Voix B. Pourquoi maintenant ? Trois situations côte à côte. À gauche, aujourd’hui : si chacun des 6 pays échange avec chacun des autres, cela fait jusqu’à 15 liaisons. [Clic] Au centre, 4 pays de plus sans rien changer : jusqu’à 45 liaisons possibles, trois fois plus à maintenir et à sécuriser. [Clic] À droite, avec un socle commun : chaque pays se branche une seule fois, 10 connexions. En bas, ce que chaque ouverture fait circuler, domaine par domaine, avec les applications et les acteurs cités dans le sujet : les clients dans 2 CRM, les produits dans 3 ERP, les stocks dans des WMS et TMS différents, la finance consolidée chaque mois. Et en transverse, une DSI centrale mais pas de Chief Data Officer. Le détail du calcul et la matrice de criticité sont en annexe.

**Structure à schématiser** : une comparaison en trois états du même ensemble de pays. (1) 6 pays reliés deux à deux : 15 liaisons. (2) 10 pays toujours reliés deux à deux : 45 liaisons, soit trois fois plus. (3) 10 pays reliés chacun une seule fois à un socle commun : 10 connexions. Le visuel doit faire sentir l'explosion combinatoire puis sa résolution par le socle (révélation en trois temps). En dessous, une matrice domaine × (applications, ce qui circule, acteurs) à 5 lignes : les 4 domaines critiques (Clients, Produits, Supply chain, Finance) plus une ligne Transverse.

---

## Slide 4 : recommandations

**Message** : le socle se construit une fois ; chaque nouveau pays s'y branche avec le kit. Six chantiers, la règle avant la technique.

**Texte visible**

- Surtitre : `03 / RECOMMANDATIONS · NOTRE RÉPONSE`
- Titre : `Le socle : six chantiers, la règle avant la technique`
- Étiquettes du schéma : `6 PAYS HISTORIQUES`, `LE SOCLE SE CONSTRUIT`, `DATA OFFICE`, `ÉCHANGE`, `MDM`, `PLATEFORME`, `PAYS 1 UE`, `PAYS 2 UE`, `PAYS 3 ADÉQUAT`, `PAYS 4 HORS UE` (dans le visuel d'origine, ÉCHANGE, MDM et PLATEFORME sont suivis d'un tiret de repère : `ÉCHANGE —`, `MDM —`, `PLATEFORME —`).
- Descriptions du visuel : « 6 pays historiques reliés point à point et 4 emplacements vides » ; « les liaisons point à point disparaissent » ; « Data Office et un owner de la donnée dans chaque pays » ; « plateforme data groupe et reporting » ; « couche d’échange » ; « MDM et fiches uniques » ; « chaque pays historique se branche une fois sur la couche d’échange » ; « bouclier de conformité sur chaque pays » ; « le pays 1 ouvre avec le kit minimal : owner et règles de conformité » ; « le pays 1 se branche sur la couche d’échange » ; « les pays 2 à 4 arrivent sur le socle complet ».
- Les 6 chantiers (numéro, nom, livrable et échéance) :
  - `01` · `Gouvernance et glossaire` · `Charte, owners, glossaire v1 · M6`
  - `02` · `Conformité par famille de pays` · `Matrice validée par le DPO · M9`
  - `03` · `Kit minimal, pays 1` · `Pays 1 ouvert avec le kit pays · M9`
  - `04` · `Couche d’échange standard` · `Pays raccordés, contrats de flux · M18`
  - `05` · `Référentiel unique (MDM)` · `Fiche unique clients, produits · M18`
  - `06` · `Plateforme data groupe` · `Reporting consolidé v1 · M27`
- Bloc `LE KIT PAYS, À CHAQUE OUVERTURE` : `Owner local, glossaire groupe, règles de sa famille, templates ERP et CRM, flux déclarés`
- Take-away : `Le socle se construit une fois ; chaque nouveau pays s’y branche avec le kit.`
- Sources : `Cours : Data Office fédéré (diapo 126), MDM hybride (diapo 80), réglementaire « juge de paix » (diapo 84) · RGPD art. 25, chap. V`

**Notes de l'orateur**

> Voix B. Notre réponse, concrètement. Au départ, nos six pays historiques sont reliés point à point. Le socle, ce sont six chantiers, dans l’ordre où on les met en place : la règle d’abord, la technique ensuite. [Clic] Un : la gouvernance. Un Data Office fédéré, comme le recommande le cours, un owner de la donnée dans chaque pays, l’anneau au pied de chaque bâtiment, et un glossaire commun traduit dans chaque langue. [Clic] Deux : la conformité. Chaque pays reçoit son bouclier selon sa famille réglementaire. On la pose avant la technique, pour ne pas construire des flux qu’il faudrait refaire, ni exposer le groupe à une amende. [Clic] Trois : le kit pays, ce que chaque pays applique en ouvrant : un owner local, le glossaire groupe, les règles de sa famille, les templates ERP et CRM du groupe, et ses flux déclarés. Le pays 1 ouvre avec ce kit, vers le neuvième mois. [Clic] Quatre : la couche d’échange. Les liaisons point à point disparaissent, chaque pays se branche une seule fois. [Clic] Cinq : le MDM pose une fiche unique client et produit. [Clic] Six : la plateforme groupe alimente le reporting consolidé, et les pays 2 à 4 arrivent sur le socle complet.

(Dans la note, « l’anneau au pied de chaque bâtiment » décrit l'ancien dessin : le générateur peut le reformuler en visuel équivalent ou le garder tel quel dans les notes, sans en faire une contrainte visuelle.)

**Structure à schématiser** : un socle en construction, révélé chantier par chantier dans l'ordre 01 à 06. État initial : 6 pays historiques reliés point à point, avec 4 emplacements vides pour les futurs pays. Puis : (01) une couche de gouvernance au-dessus, le Data Office fédéré, avec un owner de la donnée dans chaque pays ; (02) un bouclier de conformité sur chaque pays, selon sa famille réglementaire (UE, adéquat, hors UE) ; (03) le kit pays appliqué à l'ouverture du pays 1 (owner et règles de conformité) ; (04) une couche d'échange où chaque pays se branche une seule fois, ce qui supprime les liaisons point à point ; (05) un référentiel unique MDM (fiches uniques client et produit) ; (06) la plateforme data groupe et son reporting, sur laquelle arrivent les pays 2 à 4. Trois couches techniques empilées (échange, MDM, plateforme) sous une couche de règles (Data Office, conformité). À côté, la liste des 6 chantiers avec échéance (M6, M9, M9, M18, M18, M27) et le contenu du kit pays.

---

## Slide 5 : fonctionnement

**Message** : chaque donnée a un chemin, un format, une fraîcheur et une durée de vie connus.

**Texte visible**

- Surtitre : `04 / RECOMMANDATIONS · COMMENT ÇA MARCHE`
- Titre : `De la saisie au tableau de bord : un chemin, des règles`
- Tableau : 5 étapes en colonnes (en-tête : nom, puis précision), 4 critères en lignes.

| | `SOURCES` · `ERP, CRM, MES, WMS` | `ÉCHANGE` · `API et ETL` | `RÉFÉRENTIEL` · `MDM hybride` | `PLATEFORME` · `lakehouse groupe` | `USAGES` · `pilotage, IA` |
|---|---|---|---|---|---|
| `STOCKAGE` | `Bases relationnelles des applications, inchangées` | `Aucun stockage durable : la donnée transite` | `Base relationnelle : fiches uniques clients, produits` | `Tables brutes, nettoyées, puis en étoile ; capteurs en séries temporelles` | `Tableaux de bord ; index vectoriel seulement si un cas d’IA le justifie` |
| `FORMAT ET CONTRAT` | `Chaque flux sortant a un contrat : champs, format, owner` | `JSON par API, fichiers par ETL ; contrats versionnés` | `Identifiant groupe ; langues, devises, formats locaux` | `Formats ouverts, lignage de chaque table` | `Indicateurs définis dans le glossaire` |
| `FRAÎCHEUR` | `Saisie au fil de l’eau` | `Temps réel pour les commandes ; la nuit pour la finance` | `Mise à jour à chaque création ou modification` | `Quotidienne ; horaire pour les stocks` | `Date de fraîcheur affichée sur chaque tableau` |
| `CYCLE DE VIE` | `Durées légales par domaine (annexe G)` | `Alerte et reprise quand un flux casse` | `Historique des versions de chaque fiche` | `Purge automatique à échéance ; sauvegarde 3-2-1` | `Accès selon les droits du catalogue` |

- Exemple animé qui suit une donnée dans le chemin (quatre temps) : `Dupont SA ≠ S.A.` (deux écritures du même client) → `1 fiche · G-0042` → `G-0042 · étoile` → `G-0042 · pilotage`.
- Take-away : `Chaque donnée a un chemin, un format, une fraîcheur et une durée de vie connus.`
- Sources : `Cours : ETL, ESB, API (diapo 29), étoile (49), lakehouse (51), fraîcheur (74), vectoriel (67) · sauvegarde 3-2-1 : CNIL, 2024`

**Notes de l'orateur**

> Voix B. Concrètement, comment circule une donnée ? Elle naît dans les applications des pays, ERP, CRM, MES, qui gardent leurs bases relationnelles. Chaque flux sortant a un contrat : les champs, le format, le responsable, et une version, pour qu’un changement de structure ne casse rien. [Clic] La couche d’échange la transporte : en temps réel par API pour les commandes, la nuit par ETL pour la finance. [Clic] Le référentiel MDM garde une fiche unique par client et par produit : Dupont SA et Dupont S.A. deviennent une seule fiche, avec un identifiant groupe et des libellés dans chaque langue. [Clic] La plateforme stocke la donnée brute, puis nettoyée, puis modélisée en étoile pour le reporting ; les mesures des capteurs y sont rangées en séries temporelles. Côté cycle de vie : des durées de conservation par domaine, une purge automatique à échéance, une sauvegarde 3-2-1 comme le recommande la CNIL. [Clic] Et on n’ajoute une base vectorielle que si un cas d’usage d’IA le justifie, par exemple chercher dans les notices techniques.

**Structure à schématiser** : une chaîne de 5 étapes en flux continu : Sources (ERP, CRM, MES, WMS) → Échange (API et ETL) → Référentiel (MDM hybride) → Plateforme (lakehouse groupe) → Usages (pilotage, IA). Sur chaque étape, 4 propriétés à lire en transversal : stockage, format et contrat, fraîcheur, cycle de vie. Le parcours d'un exemple de donnée la transforme au fil des étapes : deux écritures du même client (« Dupont SA » et « Dupont S.A. ») sont fusionnées par le MDM en une fiche d'identifiant groupe G-0042, puis modélisée en étoile dans la plateforme, puis consommée dans un tableau de bord de pilotage. Le message : le même chemin pour toutes les données, avec des règles explicites à chaque étape.

---

## Slide 6 : mise-en-oeuvre

**Message** : trois vagues, des livrables datés, des ouvertures encadrées.

**Texte visible**

- Surtitre : `05 / MISE EN ŒUVRE`
- Titre : `Trois vagues, des livrables datés, des ouvertures encadrées`
- Bandeau supérieur : `LE SOCLE · CE QUE NOUS CONSTRUISONS`
  - `VAGUE 1` : `M6 charte et glossaire · M9 matrice de conformité et kit`
  - `VAGUE 2` : `M18 échange et MDM clients, produits`
  - `VAGUE 3` : `M27 plateforme et reporting consolidé · M36 tous les pays raccordés`
  - Descriptions du visuel : « socle après la vague 1 », « socle après la vague 2 », « socle après la vague 3 ».
  - `QUI CONSTRUIT` : `Data Office, DSI, intégrateurs`
  - `CONDUITE DU CHANGEMENT` : `Référents data formés dans chaque pays` · `Un champion local à chaque ouverture` · `Adoption : usage du catalogue et du MDM`
- Axe du temps : `M0`, `M6`, `M12`, `M18`, `M24`, `M30`, `M36`
- Bandeau inférieur : `LA CROISSANCE CONTINUE`
  - `PAYS 1 · M9` : `kit minimal`
  - `PAYS 2 · M18` : `+ échange et MDM`
  - `PAYS 3 · M27` : `kit complet`
  - `PAYS 4 · M33` : `kit complet`
  - `QUI DÉCIDE` : `Comité data : CODIR, data officer, DPO`
- Take-away : `Un pays n’ouvre que sur feu vert du comité data : owner nommé, règles validées par le DPO, kit appliqué.`
- Sources : `Calendrier proposé par l’équipe ; le sujet fixe 4 nouveaux pays en 3 ans · responsabilités : annexe C · conduite du changement : annexe O`

**Notes de l'orateur**

> Voix A. Premier temps, le plan : trois vagues. Vague 1, neuf mois : la gouvernance, le glossaire, les règles de conformité par famille de pays et le kit minimal. Vague 2, jusqu’au dix-huitième mois : la couche d’échange et le MDM clients et produits. Vague 3 : la plateforme groupe, le reporting consolidé et la remise à niveau des pays historiques. Deuxième temps, en dessous : la croissance continue, mais on n’ouvre aucun pays tant que la gouvernance et la conformité ne sont pas posées. Le pays 1 ouvre donc au neuvième mois avec le kit minimal, le pays 2 au dix-huitième avec l’échange et le MDM, les pays 3 et 4 avec le kit complet. Le pays 1 sera raccordé à l’échange et au MDM en vague 2 : c’est son plan de rattrapage. Et chaque ouverture passe par un feu vert du comité data, sur trois critères vérifiables : un owner local nommé, les règles de conformité validées par le DPO, le kit appliqué.

**Structure à schématiser** : une frise unique de 36 mois (M0 à M36) lue sur deux pistes parallèles qui partagent le même axe. Piste 1, « ce que nous construisons » : le socle qui s'enrichit en trois vagues (vague 1 jusqu'à M9 : gouvernance, glossaire, conformité, kit ; vague 2 jusqu'à M18 : échange et MDM ; vague 3 jusqu'à M36 : plateforme, reporting, tous les pays raccordés), avec l'état du socle après chaque vague. Piste 2, « la croissance continue » : les 4 ouvertures de pays placées sur l'axe (M9, M18, M27, M33), chacune avec le niveau de kit reçu (minimal, minimal + échange et MDM, complet, complet). Relation clé : une ouverture n'a lieu que si le socle l'a rendue possible, et chaque ouverture passe une porte de décision tenue par le comité data (CODIR, data officer, DPO) selon 3 critères. Deux rôles transverses : qui construit (Data Office, DSI, intégrateurs) et la conduite du changement (référents data, champion local, adoption).

---

## Slide 7 : valorisation

**Message** : trois indicateurs prouvent que la donnée sert la croissance, et le socle est couvert s'il libère au moins 11 % du temps passé en intégrations.

**Texte visible**

- Surtitre : `06 / VALORISATION`
- Titre : `Trois indicateurs prouvent que la donnée sert la croissance`
- Deux états comparés : `01 · AUJOURD’HUI` puis `02 · DANS 3 ANS`
- Les 3 indicateurs (enjeu, nom, valeur actuelle, valeur cible, échelle, note) :
  - `FIABILITÉ` · `Doublons clients` : `≈ 25 %` (`AUJOURD’HUI · HYP.`) puis `< 5 %` (`CIBLE À 3 ANS`) · échelle `0 · · · 30 %` · note : `Départ : base contacts moyenne (Validity 2024). Cible : hypothèse.`
  - `EFFICACITÉ` · `Clôture mensuelle` : `≈ 10 j` (`AUJOURD’HUI · HYP.`) puis `6 j` (`CIBLE À 3 ANS`) · échelle `0 · · · 12 j` · note : `Cible : médiane APQC, 6,0 j (n = 11 117). Départ : hypothèse.`
  - `CROISSANCE` · `Fiabiliser un nouveau pays` : `≤ 15 mois` (`AUJOURD’HUI · HYP.`) puis `3 mois` (`CIBLE À 3 ANS`) · échelle `0 · · · 16 mois` · note : `Départ : borne haute, projet ERP complet (Panorama 2024). Cible : hypothèse.`
- Bloc `CE QUE CHAQUE AMBITION GAGNE` :
  - `Industrie` · `capteurs reliés aux produits`
  - `Client` · `une fiche unique`
  - `Supply chain` · `stocks visibles partout`
  - `IA` · `données documentées`
- Bloc en euros (deux barres comparées) :
  - `SOCLE · PAR AN` : `≈ 1,1 M€ · 3,5 M€ sur 3 ans, puis maintenance`
  - `INTÉGRATIONS · AN` : `≤ 10 M€ · 40 % du temps IT, borne haute`
- Take-away : `Le socle est couvert s’il libère au moins 11 % du temps passé en intégrations.`
- Sources : `Sources : APQC (n = 11 117) · Validity 2024 · Panorama 2024 · MuleSoft 2023 · Avasant 2025 · coût du socle : slide 7 · calculs : annexe M`

**Notes de l'orateur**

> Voix B. Pour quelle valeur ? Trois indicateurs, un par enjeu. Aujourd’hui : environ 25 % de doublons, une clôture autour de 10 jours, et jusqu’à 15 mois pour fiabiliser un nouveau pays : sans socle, chaque pays refait son intégration ERP, et un projet ERP complet dure en médiane 15,5 mois selon Panorama. C’est un plafond, puisqu’un tel projet inclut aussi la refonte des processus. [Clic] Dans 3 ans : moins de 5 % de doublons, une clôture à 6 jours, la médiane APQC, et 3 mois par pays grâce au kit. Les valeurs de départ seront mesurées dès la vague 1. Chaque ambition y gagne : l’industrie des mesures reliées aux produits, le client une fiche unique, la supply chain des stocks visibles partout, l’IA des données documentées. [Clic] En euros, un ordre de grandeur. Le socle coûte environ 3,5 millions sur trois ans, puis 1,1 million par an de maintenance : la slide suivante le détaille. En face, les intégrations sur mesure absorbent 40 % du temps des équipes IT. Sur un budget IT d’au plus 25 millions, c’est au plus 10 millions par an, une borne haute puisque le budget comprend aussi licences et matériel. Le socle est donc couvert s’il libère au moins 11 % de ce temps. Nous ne promettons pas ce chiffre : nous le mesurerons, et c’est le premier critère pour poursuivre après la vague 1.

**Structure à schématiser** : trois jauges « avant / après » (aujourd'hui → dans 3 ans), chacune sur sa propre échelle : doublons clients (≈ 25 % vers < 5 %, échelle 0 à 30 %), durée de clôture (≈ 10 j vers 6 j, échelle 0 à 12 j), délai pour fiabiliser un nouveau pays (≤ 15 mois vers 3 mois, échelle 0 à 16 mois). Un indicateur par enjeu (fiabilité, efficacité, croissance). Les valeurs de départ sont des hypothèses, les cibles sont sourcées ou hypothétiques selon la note : le visuel doit rendre cette différence lisible (« hyp. »). Quatre gains par ambition (Industrie, Client, Supply chain, IA). Puis une comparaison de deux grandeurs en euros : le coût annuel du socle (≈ 1,1 M€ par an) contre le coût annuel des intégrations (≤ 10 M€, borne haute), d'où le seuil de rentabilité : 11 % du temps d'intégration à libérer. Ordre de révélation : aujourd'hui, puis dans 3 ans, puis la comparaison en euros.

---

## Slide 8 : cout

**Message** : le socle coûte ≈ 3,5 M€ sur 3 ans, puis ≈ 1,1 M€ par an de maintenance, et la vague 1 n'engage que 0,4 M€.

**Texte visible**

- Surtitre : `07 / VALORISATION · COÛT DU SOCLE`
- Titre : `≈ 3,5 M€ sur 3 ans, puis ≈ 1,1 M€ par an de maintenance`
- Légende du graphique : `EN M€ · PAR VAGUE, PUIS EN RÉGIME`
- Quatre barres :
  - `0,4 M€` · `VAGUE 1` · `M0 → M9`
  - `1,2 M€` · `VAGUE 2` · `M9 → M18`
  - `1,9 M€` · `VAGUE 3` · `M18 → M36`
  - `1,1 M€` · `RÉGIME` · `par an, après M36`
- Bloc `MISE EN PLACE · 36 MOIS ≈ 3,5 M€` (trois postes) :
  - `Équipe interne · 1,6 M€` : `4 à 7 personnes à plein temps, 87 k€ chacune, charges comprises`
  - `Intégrateurs · 1,1 M€` : `≈ 1 760 jours à 650 € : échange, MDM, plateforme, kit`
  - `Logiciels · ≈ 0,75 M€` : `catalogue, intégration, MDM, plateforme : à confirmer par appel d’offres`
- Bloc `RÉGIME · ≈ 1,1 M€ PAR AN` : `6 personnes, abonnements, et maintenance des flux et du MDM (20 % de la prestation externe par an)`
- Bloc `REPÈRE` : `≈ 5 % d’un budget IT de 25 M€ par an.`
- Take-away : `La vague 1 n’engage que 0,4 M€ : la suite se décide sur des mesures, pas sur une promesse.`
- Sources : `Coûts unitaires : APEC 2025, Hays 2026, Avasant 2025 · volumes et logiciels : estimations de l’équipe · calculs : annexe M`

**Notes de l'orateur**

> Voix A. Combien coûte le socle ? Nous avons chiffré trois postes, vague par vague. Les coûts unitaires sont sourcés ; les volumes sont notre estimation, détaillée en annexe. L’équipe interne d’abord : de quatre à sept personnes à plein temps, au salaire médian APEC des métiers de la data, charges comprises, soit 1,6 million sur trois ans. Les intégrateurs ensuite : environ 1 760 jours pour la couche d’échange, le MDM, la plateforme et le kit, au tarif journalier relevé par Hays, soit 1,1 million. Les logiciels enfin : environ 0,75 million, une hypothèse à confirmer par appel d’offres, car aucun éditeur MDM ou plateforme ne publie de prix fiable. Au total, environ 3,5 millions sur trois ans, puis 1,1 million par an de maintenance : l’équipe qui reste, les abonnements, et l’entretien des flux et du MDM. C’est de l’ordre de 5 % du budget IT par an. Surtout, la vague 1 n’engage que 0,4 million : on décide la suite au vu des mesures.

**Structure à schématiser** : deux lectures du même budget. (a) Une répartition dans le temps : trois barres cumulables, une par vague (0,4 puis 1,2 puis 1,9 M€, soit 3,5 M€ sur 36 mois), suivies d'une quatrième barre de nature différente, le régime annuel après M36 (1,1 M€ par an). (b) Une répartition par poste du total de 3,5 M€ : équipe interne 1,6 M€ + intégrateurs 1,1 M€ + logiciels ≈ 0,75 M€, chaque poste avec sa formule (effectif × salaire, jours × tarif, estimation à confirmer). Un encart sur le régime (6 personnes, abonnements, maintenance à 20 % de la prestation externe) et un repère relatif (≈ 5 % d'un budget IT de 25 M€). Mise en valeur de la vague 1 (0,4 M€) comme point de décision : engagement faible, suite décidée sur des mesures.

---

## Slide 9 : risques

**Message** : quatre risques réduits, trois recommandations prioritaires ; les risques sont réduits, pas supprimés, et ces trois recommandations lancent la vague 1.

**Texte visible**

- Surtitre : `08 / RISQUES ET DÉCISION`
- Titre : `Quatre risques réduits, trois recommandations prioritaires`
- Les 4 risques (chacun : risque, ce qui arrive sans action ou le choix fait, réponse, niveau avant puis après) :
  1. `Le MDM est long et coûteux` · `SI RIEN N’EST FAIT` : `Le référentiel unique arrive trop tard` · `NOTRE RÉPONSE` : `D’abord 2 domaines : clients, produits` · niveau `ÉLEVÉ` puis `RÉDUIT`
  2. `Ouvrir le pays 1 avant le MDM` · `NOTRE CHOIX` : `Ouvrir vite, au risque d’un silo` · `NOTRE RÉPONSE` : `Règles posées avant l’ouverture, raccordement en vague 2` · niveau `ÉLEVÉ` puis `RÉDUIT`
  3. `Les pays n’adhèrent pas` · `SI RIEN N’EST FAIT` : `Le socle existe mais personne ne l’utilise` · `NOTRE RÉPONSE` : `Stewards locaux financés par le budget d’ouverture` · niveau `ÉLEVÉ` puis `RÉDUIT`
  4. `Le data officer tarde à arriver` · `SI RIEN N’EST FAIT` : `Le Data Office n’a pas de pilote, la vague 1 glisse` · `NOTRE RÉPONSE` : `Un owner métier nommé par le CODIR assure l’intérim` · niveau `ÉLEVÉ` puis `RÉDUIT`
- Bloc `NOS 3 RECOMMANDATIONS PRIORITAIRES` :
  1. `Créer le Data Office fédéré`
  2. `Conditionner chaque ouverture de pays au kit`
  3. `Lancer la vague 1 : 9 mois, ≈ 0,4 M€`
- Take-away : `Les risques sont réduits, pas supprimés : ces trois recommandations lancent la vague 1.`

**Notes de l'orateur**

> Voix A. Qu’est-ce qui peut rater ? Quatre risques, et ce qui arrive si on ne fait rien. Le MDM est long : le référentiel unique arriverait trop tard. Ouvrir le pays 1 avant le MDM : c’est notre choix, pour ne pas retarder la croissance, au risque d’un silo. Les pays n’adhèrent pas : le socle existerait sans être utilisé. Et le data officer que le groupe recrute tarde à arriver : le Data Office n’aurait pas de pilote. [Clic] Notre réponse à chacun : un MDM limité d’abord aux clients et aux produits ; des règles posées avant l’ouverture du pays 1, puis son raccordement en vague 2 ; des stewards locaux financés par le budget d’ouverture ; un owner métier nommé par le CODIR en intérim. Ces réponses réduisent les risques, sans les supprimer. [Clic] Ce que nous vous demandons, comme annoncé : créer le Data Office fédéré, conditionner chaque ouverture de pays au kit, et lancer la vague 1, neuf mois, environ 0,4 million, équipe, intégrateurs et premiers outils compris ; la suite se décide au vu des mesures. Pour conclure, voici le résultat à M36.

**Structure à schématiser** : une matrice de 4 risques traités en deux temps (révélation en trois étapes : les risques, puis les réponses, puis la décision). Pour chaque risque : un risque, sa conséquence si rien n'est fait (ou, pour le risque 2, le choix assumé de l'équipe), et la réponse apportée. Un indicateur de niveau qui passe de ÉLEVÉ à RÉDUIT pour chacun des 4 risques (aucun n'est à zéro). Puis une conclusion de décision : les 3 recommandations prioritaires comme condition de lancement de la vague 1 (Data Office fédéré, ouverture conditionnée au kit, lancement de la vague 1 en 9 mois pour ≈ 0,4 M€).

---

## Slide 10 : conclusion

**Message** : à M36, dix pays sont sur un socle commun, pour 3,5 M€ ; la décision demandée est de lancer la vague 1.

**Texte visible**

- Surtitre : `09 / CONCLUSION`
- Titre : `À M36, dix pays sur un socle commun, pour 3,5 M€`
- Étiquettes du schéma final : `DATA OFFICE`, `ÉCHANGE`, `MDM`, `PLATEFORME`, `PAYS 1 UE`, `PAYS 2 UE`, `PAYS 3 ADÉQUAT`, `PAYS 4 HORS UE`, `À M36 · 10 PAYS BRANCHÉS` (les étiquettes ÉCHANGE, MDM et PLATEFORME portent un tiret de repère dans le visuel d'origine, comme à la slide 4).
- Descriptions du visuel : les mêmes qu'à la slide 4 (« 6 pays historiques reliés point à point et 4 emplacements vides » ; « les liaisons point à point disparaissent » ; « Data Office et un owner de la donnée dans chaque pays » ; « plateforme data groupe et reporting » ; « couche d’échange » ; « MDM et fiches uniques » ; « chaque pays historique se branche une fois sur la couche d’échange » ; « bouclier de conformité sur chaque pays » ; « le pays 1 ouvre avec le kit minimal : owner et règles de conformité » ; « le pays 1 se branche sur la couche d’échange » ; « les pays 2 à 4 arrivent sur le socle complet »).
- Bloc `NOS RECOMMANDATIONS` :
  - `1` · `Un Data Office fédéré fixe les règles`
  - `2` · `Aucun pays n’ouvre sans kit ni feu vert`
  - `3` · `Un socle construit une fois, en 3 vagues`
- Bloc `CE QUE NOUS IMPLÉMENTONS` :
  - `M6` · `Gouvernance et glossaire`
  - `M9` · `Conformité par famille de pays`
  - `M9` · `Kit pays, ouverture du pays 1`
  - `M18` · `Échange API et ETL sous contrat`
  - `M18` · `MDM clients et produits`
  - `M27` · `Plateforme et reporting groupe`
- Take-away : `Décision : lancer la vague 1, 9 mois pour ≈ 0,4 M€.`
- Sources : `Détail : slides 03 à 07 · coût : annexe M · réponse point par point au sujet : annexe N`

**Notes de l'orateur**

> Voix A. Pour conclure, voici le résultat de la transformation, à trois ans. Les six pays historiques et les quatre nouveaux sont tous branchés une seule fois sur un socle commun : une couche d’échange, un référentiel unique clients et produits, une plateforme groupe, et au-dessus un Data Office qui fixe les règles. Nos trois recommandations : un Data Office fédéré, parce que la règle passe avant la technique ; aucune ouverture de pays sans kit ni feu vert du comité data ; et un socle construit une fois, en trois vagues. Ce que nous implémentons, dans l’ordre : gouvernance et glossaire à M6, conformité et kit du pays 1 à M9, échange et MDM à M18, plateforme à M27. Le tout pour environ 3,5 millions sur trois ans. Notre demande aujourd’hui : lancer la vague 1, neuf mois pour environ 0,4 million d’euros. Merci, nous sommes prêts pour vos questions.

**Structure à schématiser** : l'état final de la transformation, qui boucle sur la slide 1 et sur la slide 4. Un socle complet : couche de règles en haut (Data Office fédéré + owner dans chaque pays + bouclier de conformité), trois couches techniques (échange, MDM, plateforme et reporting groupe), 10 pays (6 historiques + 4 nouveaux, avec leurs familles réglementaires UE, UE, adéquat, hors UE pour les 4 nouveaux) chacun branché une seule fois, sans liaison point à point. À côté : les 3 recommandations (règle, porte d'ouverture, construction unique en 3 vagues) et la liste datée des 6 réalisations (M6, M9, M9, M18, M18, M27). Le visuel se termine sur la décision : lancer la vague 1, 9 mois, ≈ 0,4 M€.
