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
- Attendu: horodatage `public_viewed_at`, une interaction `consultation_devis`, badge `Devis consulté`, aucun déplacement du lead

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
- Vérifier que les devis publics enregistrent la vue avec `public_viewed_at` et une interaction `consultation_devis`
- Vérifier que les colonnes terminales ne proposent aucune action incohérente

## Cycle de relance configurable

### Préparation

1. Configurer depuis le portail client un plan actif avec deux étapes, par exemple `J+1` et `J+3`.
2. Choisir une heure de préparation et le bon fuseau horaire.
3. Envoyer un devis lié à un lead de recette.
4. Avancer `sent_at` en environnement de test ou attendre l'échéance.
5. Exécuter `select public.follow_up_refresh_queue();` si le cron n'est pas utilisé.

### Échéance arrivée

- Attendu en base : l'étape concernée est `pending_approval`.
- Attendu dans `Relances` : la carte est dans `À valider`, avant les tâches planifiées.
- Attendu dans le Kanban : le lead passe de `devis_envoyé` à `a_relancer` avec animation.
- Attendu sur la carte : badge `Relance J1 à valider` ou le délai réellement configuré.
- Attendu sur le devis : `devis_status` reste `envoyé`.

### Validation et envoi

- Ouvrir la relance, modifier le message si nécessaire et envoyer.
- Attendu en base : la relance passe à `sent` et possède `sent_at`.
- Attendu dans l'historique : une interaction `relance`, sans doublon.
- Attendu sur la carte : badge `Relance J1 envoyée` et prochaine étape `J3 prévue`.
- Attendu sur le lead : il reste dans `a_relancer`.

### Fin du plan

- Envoyer ou ignorer toutes les étapes sans enregistrer de réponse.
- Attendu : badge `Cycle de relance terminé`.
- Attendu : aucun passage automatique vers `perdu`.

## Réponse reçue hors consultation publique

### Depuis `devis_envoyé`

Appeler :

```http
POST /api/commercial/kanban/leads/<lead_id>/quote-response
Authorization: Bearer <token commercial>
Content-Type: application/json

{
  "quoteId": "<quote_id>",
  "content": "Réponse reçue par e-mail : demande de modification."
}
```

- Attendu : `devis_envoyé -> a_repondu`.
- Attendu : une interaction `reponse_devis` et une interaction `changement_statut`.
- Attendu : badge `Réponse reçue` et animation vers `A répondu`.

### Depuis `a_relancer`

- Rejouer le même appel sur un lead en `a_relancer`.
- Attendu : `a_relancer -> a_repondu`.
- Attendu : toutes les relances `scheduled`, `pending_approval` ou `sending` deviennent `cancelled`.
- Attendu : les badges de relance active disparaissent.

### Idempotence et sécurité

- Rejouer exactement la même requête après le passage à `a_repondu`.
- Attendu : réponse `alreadyProcessed: true`, aucune interaction supplémentaire.
- Utiliser un `quoteId` appartenant à un autre lead.
- Attendu : rejet de la requête, aucun statut ni historique modifié.
- Utiliser un lead d'un projet inaccessible.
- Attendu : réponse `403`, aucune donnée métier exposée.

## Réponse depuis la consultation publique

- Refuser un devis public avec un motif.
- Attendu : devis `refusé`, lead `a_repondu`, interaction `reponse_devis`, relances actives annulées.
- Signer un devis public.
- Attendu : devis `signé`, lead `a_repondu`, interaction `reponse_devis`, relances actives annulées.
- Répéter la soumission publique.
- Attendu : aucune réponse ou interaction dupliquée.
