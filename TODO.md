# TODO Monetiq Flow

Ce fichier suit les chantiers de travail partagés avec Codex.

## Règles de suivi

- Un chantier commence par un plan avant toute modification de code.
- Chaque tâche doit préciser son périmètre, ses dépendances et sa validation.
- Les décisions importantes et les compromis sont conservés dans le plan du
  chantier concerné.
- Une tâche n'est cochée qu'après validation technique réelle.

## Configuration de collaboration

- [x] Auditer la configuration Claude en lecture seule.
- [x] Configurer les règles globales Codex sans modifier Claude.
- [x] Installer les copies indépendantes des skills personnels dans Codex.
- [x] Documenter le workflow de collaboration.
- [x] Ajouter un pont de lecture seule vers les règles Claude.
- [x] Ajouter un contrôle de divergence des skills.

## Chantier courant

- [x] **Refonte du visuel d'automatisation : pipeline de qualification**
  - Périmètre : `frontend/src/portals/client/automations/components/AutomationPipeline.tsx`, son module CSS, les imports des pages d'automatisation et le conteneur du graphe de détail.
  - Dépendances : aucune migration ni variable d'environnement. Les données actuelles du showcase restent la source du libellé des bases et des segments de sortie.
  - Décision : remplacer la métaphore du réseau neuronal par une scène métier DB source, flux animés, engrenages, statut de traitement et DB de leads qualifiés. Les flux restent en SVG/CSS pour éviter un moteur d'animation supplémentaire.
  - Validation : `npm.cmd exec tsc -- -b`, `npm.cmd run lint`, `npm.cmd run build`, captures headless desktop/mobile du composant isolé. La vérification du parcours authentifié est limitée par l'accès navigateur au backend local.

- [x] **Enrichissement quotidien du pipeline d'automatisation**
  - Périmètre : contrat `AutomationPipelineInsights`, données showcase quotidiennes et rendu du composant `AutomationPipeline`.
  - Décision : afficher le total du jour, la dernière entrée, les trois derniers lots horaires, le lot en traitement, sa durée, son débit et les résultats de sortie.
  - Validation : typecheck, lint, build et captures headless desktop/mobile du composant isolé.

- [x] **Pulsions séquencées par créneau de 2 heures**
  - Périmètre : trajectoires SVG et étiquettes des créneaux actifs dans les trois voies de `AutomationPipeline`.
  - Décision : chaque créneau actif produit une pulsion vers la pointe unique centrée de sa grande fenêtre. Les pulsions défilent une par une dans l'ordre alterné, tandis que l'étiquette révèle le créneau horaire à l'arrivée.
  - Validation : typecheck, lint, build et captures headless desktop/mobile du composant isolé.

- [x] **Sortie des pulsions après traitement**
  - Périmètre : prolongement synchronisé des flux sur le rail droit, jusqu'à la base qualifiée.
  - Décision : le même nombre de leads ressort après un délai visuel de traitement, avec une animation dédiée database ou recipients et une sortie progressive.
  - Validation : typecheck, lint, build et capture headless du pipeline avec vérification du rail entrant et sortant.

- [x] **Sommet aigu des pulsions**
  - Périmètre : géométrie des trajectoires de `AutomationPipeline`.
  - Décision : remplacer le sommet arrondi par une pointe nette au centre exact de chaque créneau actif.
  - Validation : typecheck, lint et build.

- [x] **Défilement lent et étiquette contextuelle**
  - Périmètre : cadence de la boucle et visibilité des informations dans les trois fenêtres.
  - Décision : boucle de 12 secondes par flux complet, un seul nombre mobile à la fois, et révélation temporaire de l'intervalle uniquement lorsque le flux atteint sa pointe.
  - Validation : typecheck, lint et build.

## Suivi du dernier ajustement

- [x] **Défilé séquentiel d'un flux complet**
  - Périmètre : état actif, phases entrante, engrenages, sortante et frise de `AutomationPipeline`.
  - Décision : un seul créneau est monté à la fois pendant 12 secondes, avec 4 secondes d'entrée, 2 secondes de traitement, 4 secondes de sortie et une pause de lisibilité.
  - Validation : typecheck, lint et build.

- [x] **Narration du flux par tranche de 2 heures**
  - Périmètre : orchestration et carte du pic dans `AutomationPipeline`.
  - Décision : chaque tranche renseignée monte pendant 4 secondes, garde sa carte explicative 12 secondes, puis sort pendant 4 secondes. La tranche suivante démarre après 12 secondes, ce qui laisse la sortie précédente terminer son chevauchement.
  - Validation : typecheck, lint, build et vérification visuelle des états entrant, sommet, chevauchement et sortie.

## Modèle de tâche

- [ ] **Titre** : objectif court et vérifiable
  - Périmètre : fichiers ou modules concernés
  - Dépendances : décisions, variables d'environnement ou migrations
  - Validation : typecheck, lint, test, build ou vérification adaptée
