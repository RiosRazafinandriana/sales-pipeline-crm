# Scenarios de recette kanban

Jeu de test basé sur les leads seedés dans `kanban_test_leads_seed.sql`.

## Lead 1 - Amina Rakoto
- Statut initial: `nouveau`
- Scénario: cliquer `Prendre en charge`
- Attendu: `nouveau -> en_qualification`, une animation de transition, une interaction `changement_statut`

## Lead 2 - Mickael Randri
- Statut initial: `en_qualification`
- Scénario: lancer la qualification puis choisir `Créer un devis`
- Attendu: passage vers `devis_a_envoyer`, création d'une interaction de trace, aucune interaction parasite

## Lead 3 - Liva Andriaman
- Statut initial: `devis_a_envoyer`
- Scénario: envoyer le devis
- Attendu: `devis_a_envoyer -> devis_envoyé`, statut mis à jour après l'envoi mail, carte déplacée

## Lead 4 - Soa Rabearivelo
- Statut initial: `a_recontacter`
- Scénario: reprendre le lead puis créer un devis
- Attendu: `a_recontacter -> devis_a_envoyer`, rappel visible dans l'historique si un rappel a été saisi avant

## Lead 5 - Nina Rasoanaivo
- Statut initial: `devis_envoyé`
- Scénario: ouvrir le devis public et vérifier la consultation
- Attendu: horodatage `public_viewed_at`, pas de déplacement manuel côté frontend sur cette action

## Lead 6 - Hery Rajaonary
- Statut initial: `a_repondu`
- Scénario: valider la réponse devis puis marquer `acquis`
- Attendu: `a_repondu -> acquis`, historique cohérent, devis finalisé

## Lead 7 - Fetra Rakotomalala
- Statut initial: `a_relancer`
- Scénario: ouvrir la fiche, puis choisir `Classer comme perdu`
- Attendu: `a_relancer -> perdu`, devis de recette marqué `refusé`, une interaction de changement de statut et animation vers la colonne `Perdu`

## Lead 8 - Mira Razafimahery
- Statut initial: `acquis`
- Scénario: lecture seule
- Attendu: aucune transition disponible, pas de bouton actif pour déplacer

## Lead 9 - Tiana Razafindrakoto
- Statut initial: `perdu`
- Scénario: lecture seule
- Attendu: aucune transition possible

## Lead 10 - Noella Randriamanga
- Statut initial: `nouveau`
- Scénario: prendre en charge puis planifier un rappel plus tard
- Attendu: `nouveau -> en_qualification`, puis `en_qualification -> a_recontacter` avec `date_planifiee`

## Vérifications transverses
- Vérifier que chaque transition ajoute une seule interaction attendue
- Vérifier que les cartes animées arrivent en première position dans la colonne cible
- Vérifier que les rappels ont une date visible dans l'historique
- Vérifier que les devis publics enregistrent la vue avec `public_viewed_at`
- Vérifier que les colonnes terminales ne proposent aucune action incohérente
