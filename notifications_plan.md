# Système de notifications projet

## Résumé

Mettre en place un système unifié de notifications pour les alertes métier les plus utiles du projet, avec deux canaux au départ: in-app et e-mail. Le cœur du système doit couvrir les rappels, les retards, les acceptations de devis et les paiements à suivre, avec une mise à jour temps réel légère dans l’interface quand l’utilisateur est connecté.

## Changements clés

- Créer un modèle de notification centralisé, lié au projet, au lead et au devis quand c’est pertinent.
- Définir des déclencheurs métier précis :
  - rappel planifié ou en retard
  - devis accepté
  - paiement partiel ou paiement complet
  - tâche de relance en attente
  - échéance dépassée
  - erreur de traitement ou d’envoi si elle bloque une action importante
- Réutiliser le panneau et le badge de notifications déjà présents dans le header pour l’affichage in-app.
- Ajouter une file de notifications côté backend pour historiser ce qui a été généré, lu, ignoré ou envoyé par e-mail.
- Envoyer un e-mail seulement pour les notifications importantes, pas pour tout.
- Garder un temps réel léger : rafraîchissement immédiat de l’UI quand une notification arrive, sans basculer sur un système push mobile complet.
- Prévoir une logique de préférences par utilisateur pour éviter le bruit, sans rendre la configuration trop lourde au départ.

## Implémentation prévue

- Backend :
  - table de notifications projet/utilisateur
  - service de génération de notifications à partir des événements métier existants
  - API de lecture, marquage lu/non lu, suppression/archivage
  - envoi e-mail asynchrone pour les notifications critiques
- Intégration métier :
  - brancher les événements déjà présents : relances, retards, acceptation, paiement, échéances
  - ne pas recréer des règles parallèles si le backend produit déjà l’événement source
- Frontend :
  - badge compteur dans le header
  - panneau liste des notifications
  - état lu/non lu
  - liens directs vers le lead, le devis, la relance ou l’action concernée
- Réactivité :
  - mise à jour instantanée dans l’interface via l’existant temps réel ou un mécanisme léger équivalent
  - pas de push mobile dans cette première version

## Tests à couvrir

- création d’une notification quand une relance devient en retard
- création d’une notification quand un devis est signé
- création d’une notification quand un paiement passe de partiel à complet
- absence de doublons sur le même événement
- marquage lu/non lu
- affichage correct du compteur dans le header
- envoi e-mail uniquement pour les événements prioritaires

## Hypothèses retenues

- Priorité initiale : rappels, retards, acceptation des devis et paiements.
- Canaux initiaux : in-app + e-mail.
- Temps réel : léger, pas de push mobile au début.
- On réutilise la base métier et le panneau existant plutôt que de créer un nouveau système séparé.
