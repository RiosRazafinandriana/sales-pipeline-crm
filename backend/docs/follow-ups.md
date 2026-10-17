# Relances configurables

Ce document décrit le cycle complet du système de relance semi-automatique, depuis la configuration du plan jusqu'à l'envoi validé, en couvrant la base de données, le backend et le frontend.

## 1. Objectif métier

Le système de relance sert à préparer des e-mails de suivi après l'envoi d'un devis, sans envoi automatique aveugle.

Le principe est le suivant :

- chaque projet possède son propre plan de relance
- le plan contient une suite d'étapes ordonnées
- chaque étape définit un délai relatif après l'envoi du devis
- quand une échéance arrive, la relance devient visible dans la file de validation
- un commercial doit encore valider et envoyer le message
- l'envoi final crée une interaction historisée sur le lead
- une réponse client arrête immédiatement les échéances encore actives

## 2. Base de données

### 2.1 Tables de configuration

Deux tables portent la configuration du plan :

- `follow_up_policies`
- `follow_up_policy_steps`

`follow_up_policies` contient :

- le `project_id`
- l'état actif ou en pause
- l'heure de préparation
- le fuseau horaire
- l'auteur de la dernière mise à jour

`follow_up_policy_steps` contient :

- la position de l'étape
- le délai en jours
- le libellé affiché à l'utilisateur
- l'état actif ou inactif

Les délais ne sont plus codés en dur comme `J+1`, `J+3` ou `J+7`.

### 2.2 Table d'exécution

La table `relances` stocke maintenant chaque occurrence concrète :

- le projet
- le devis concerné
- la politique utilisée
- l'étape exacte
- le libellé de l'étape
- le délai appliqué
- la date planifiée
- le statut de la relance
- les traces de validation, d'envoi, de report ou d'échec

Les statuts utilisés sont :

- `scheduled`
- `pending_approval`
- `sending`
- `sent`
- `skipped`
- `cancelled`

Leur sens est strict :

- `scheduled` : échéance future calculée, encore invisible dans la file urgente
- `pending_approval` : échéance atteinte, validation humaine requise
- `sending` : relance réservée pendant l'envoi pour éviter un double traitement
- `sent` : e-mail envoyé et interaction créée
- `skipped` : étape ignorée volontairement avec un motif
- `cancelled` : étape annulée automatiquement car elle n'est plus pertinente

### 2.3 Fonctions SQL

La base expose plusieurs fonctions métier :

- `follow_up_replace_policy(...)`
- `follow_up_refresh_queue()`
- `follow_up_claim(...)`
- `follow_up_mark_sent(...)`

Rôle de chaque fonction :

- `follow_up_replace_policy` remplace le plan d'un projet et réécrit les étapes
- `follow_up_refresh_queue` génère les relances à partir des devis envoyés et fait passer les échéances arrivées à maturité en validation
- `follow_up_claim` réserve une relance pour un commercial
- `follow_up_mark_sent` finalise l'envoi et crée l'interaction `relance`

### 2.4 Installation et migrations

Pour une base existante, appliquer dans cet ordre :

1. `database/migrations/20260807_configurable_follow_ups.sql`
2. `database/migrations/20260807_follow_up_post_validation_cycle.sql`

Le premier fichier crée la configuration, la table d'exécution et les RPC. Le
second sépare définitivement le statut du devis du statut du lead, ajoute les
annulations automatiques et finalise le cycle après validation. Le fichier
`database/schema.sql` contient l'état canonique destiné à une nouvelle base.

## 3. Backend

### 3.1 Module dédié

Le backend expose un module dédié aux relances dans `backend/src/follow-ups/`.

Ses responsabilités :

- lire et enregistrer le plan de relance par projet
- charger la file des relances
- réserver une relance avant envoi
- marquer une relance comme envoyée
- reporter ou ignorer une relance

### 3.2 Endpoints

Les routes principales sont :

- `GET /api/commercial/projects/:projectId/follow-ups/policy`
- `PUT /api/commercial/projects/:projectId/follow-ups/policy`
- `GET /api/commercial/follow-ups`
- `POST /api/commercial/follow-ups/:id/send`
- `PATCH /api/commercial/follow-ups/:id/postpone`
- `PATCH /api/commercial/follow-ups/:id/skip`
- `POST /api/commercial/kanban/leads/:leadId/quote-response`

Les routes de politique acceptent les rôles `client` et `commercial`, sous
réserve d'accès au projet. La file et ses actions sont réservées au rôle
`commercial`. L'endpoint `quote-response` est lui aussi réservé au rôle
`commercial` dans son contrat actuel.

### 3.3 Cycle technique

Le backend suit ce cycle :

1. un devis passe à l'état envoyé
2. la politique du projet fournit les étapes applicables
3. `follow_up_refresh_queue()` crée les relances planifiées
4. quand `scheduled_at` est atteint, la relance passe en `pending_approval`
5. le commercial ouvre la relance et la réserve avec `follow_up_claim()`
6. l'e-mail est préparé puis envoyé
7. `follow_up_mark_sent()` finalise l'opération
8. une interaction `relance` est créée sur le lead
9. le lead reste dans `a_relancer` et le devis reste au statut `envoyé`
10. la prochaine étape planifiée devient la prochaine action visible

Le rafraîchissement s'exécute au démarrage du backend, toutes les minutes et
avant la lecture de la file. La fonction SQL reste idempotente : elle peut être
appelée plusieurs fois sans créer deux occurrences de la même étape.

Les délais sont calculés depuis la date d'envoi initiale du devis. Une étape
`J3` correspond donc à trois jours après cet envoi, même si la validation de
`J1` a été reportée. Chaque occurrence reste indépendante et traçable.

Après la dernière étape, aucun passage automatique vers `perdu` n'est effectué.
Le lead reste dans `a_relancer` avec l'indication « Cycle terminé sans réponse »
jusqu'à la décision d'un commercial.

### 3.4 Sécurité et concurrence

Le backend évite les doublons grâce à deux idées :

- une relance ne peut être réservée qu'une seule fois
- la finalisation en base est idempotente côté workflow de sortie

Cela empêche deux commerciaux de valider la même relance en parallèle.

Les tâches `pending_approval` et `sending` sont toujours prioritaires : elles
sont retournées avant les échéances futures, affichées en tête de la page
`Relances` et utilisées en premier dans les badges et actions du Kanban.

## 4. Frontend

### 4.1 Vue commerciale

La page commerciale `Relances` sert de centre de validation :

- elle affiche les relances à valider
- elle affiche les relances planifiées
- elle affiche l'historique des relances envoyées, ignorées ou annulées
- elle permet de composer le mail final avant envoi
- les relances `pending_approval` et `sending` sont toujours triées avant les
  échéances planifiées et l'historique

Cette vue ne contient plus la configuration du plan de projet.

### 4.2 Vue client

La configuration du plan a été déplacée côté client sur la vue :

- `/client/automations/policy`

Cette vue permet au client de :

- activer ou mettre en pause le plan
- choisir l'heure de préparation
- choisir le fuseau horaire
- ajouter, modifier, supprimer et réordonner les étapes
- définir les délais personnalisés

### 4.3 Liaison avec les données

Le frontend consomme :

- `useFollowUpPolicy(projectId)` pour charger le plan
- `useSaveFollowUpPolicy(projectId)` pour l'enregistrer
- `useFollowUps(projectId)` pour afficher la file des relances
- `useSendFollowUp(id)` pour valider et envoyer
- `usePostponeFollowUp(id)` pour reporter
- `useSkipFollowUp(id)` pour ignorer

## 5. Transition de domaine liée

Oui, la transition de domaine existe déjà et elle est obligatoire :

- [`DEVIS_ENVOYE_VERS_A_RELANCER`](../src/domain/domain.constants.ts)

Elle est définie dans l'enum `Transition` comme :

- `devis_envoyé - a_relancer`

Elle va avec :

- la colonne `a_relancer`
- le statut devis `envoyé`, qui ne change pas pendant la relance
- `DevisEnvoyeColumnService`, qui porte l'unique règle métier de déplacement
- `KanbanTransitionService`, qui vérifie la colonne de départ et la version de la carte avant de résoudre le service de colonne
- la file des relances qui se met ensuite en route

Le contrôleur Kanban et le moteur automatique de relance appellent tous les deux
`KanbanTransitionService.execute()`. Il n'existe donc plus de mutation parallèle
dans `KanbanService` pour ce déplacement. Dans les deux cas, le même
`DevisEnvoyeColumnService` met à jour atomiquement le lead et l'interaction de
changement de statut. Le devis reste `envoyé` : `a_relancer` décrit une étape du
lead et non un état juridique du document. Seul l'auteur diffère : `commercial`
pour une action utilisateur et `systeme` pour une échéance automatique.

Une seconde transition couvre désormais une réponse reçue pendant le cycle :

- `A_RELANCER_VERS_A_REPONDU`
- `a_relancer - a_repondu`

Elle est portée par `ARelancerColumnService`, crée une interaction
`reponse_devis` et une interaction de changement de statut. Une acceptation ou un
refus depuis la consultation publique utilise cette transition. Les triggers SQL
annulent immédiatement les relances encore actives lorsqu'un devis devient
`signé`, `refusé` ou `payé`, ou lorsque le lead devient `a_repondu`, `acquis` ou
`perdu`.

Une réponse reçue par e-mail ou par une automatisation externe utilise le même
chemin métier :

```http
POST /api/commercial/kanban/leads/:leadId/quote-response
Authorization: Bearer <token commercial>
Content-Type: application/json

{
  "quoteId": "uuid-du-devis",
  "content": "Réponse reçue par e-mail : demande de modification."
}
```

L'orchestrateur choisit automatiquement `devis_envoyé → a_repondu` ou
`a_relancer → a_repondu`. L'appel est idempotent : si le lead est déjà dans
`a_repondu`, aucune interaction n'est créée en double.

## 6. Ce qu'il faut retenir

- le plan est configuré par projet
- les étapes sont libres et ordonnées
- la planification est calculée à partir de la date d'envoi du devis
- la validation humaine reste obligatoire
- l'envoi crée une interaction historisée
- le devis reste `envoyé` pendant tout le cycle de relance
- la fin du plan n'entraîne jamais une perte automatique
- une réponse, une acceptation ou un refus annule les relances actives restantes
- toutes les transitions Kanban passent par le même exécuteur et sont protégées par la version de la carte
- `DEVIS_ENVOYE_VERS_A_RELANCER` utilise la même règle de colonne en manuel et en automatique
