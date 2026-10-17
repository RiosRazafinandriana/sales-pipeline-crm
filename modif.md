# Journal des modifications

Date : 13 août 2026

## Décision d’architecture

Le suivi commercial, le document et le paiement restent trois notions séparées :

- `qualified_leads.lead_status` conserve exactement les colonnes Kanban existantes ;
- `devis.devis_status` décrit le cycle du document (`brouillon`, `envoyé`, `signé`, `refusé`, `payé`) ;
- `devis.payment_status` décrit le règlement (`unpaid`, `partial`, `paid`) ;
- `quote_payments` conserve chaque versement reçu.

Il n’y a donc **aucune nouvelle liste/colonne Kanban côté backend**. Le suivi des règlements reste un filtre opérationnel calculé dans le frontend à partir des devis signés ayant encore un solde.

## Ajouté

### Paiements manuels

- Nouvelle table `quote_payments` pour enregistrer plusieurs versements par devis.
- Champs de synthèse sur `devis` : `paid_amount`, `payment_status`, `last_payment_at`.
- Modes de paiement : virement, carte, espèces, chèque ou autre.
- Informations enregistrables : montant, date de réception, mode, référence et note interne.
- Protection contre les doubles clics/requêtes avec un `requestId` idempotent.
- Contrôle atomique en base : verrou du devis, contrôle du solde restant, insertion du paiement et mise à jour du devis dans une seule transaction.
- Un devis intégralement soldé passe à `payé`. Un acompte conserve le devis à `signé` avec le statut financier `partial`.
- Quand le solde est totalement réglé, la base déclenche aussi la transition Kanban existante vers `acquis`.
- Une activité « Paiement reçu enregistré » est ajoutée à l’historique du lead.
- Badges dynamiques : « Paiement à suivre », « Paiement partiel » et « Paiement reçu ».
- RLS activée sur `quote_payments`, accès par le backend `service_role` uniquement.

### API

- `GET /api/commercial/quotes/:quoteId/payments` : synthèse et historique des règlements.
- `POST /api/commercial/quotes/:quoteId/payments` : enregistrement manuel d’un règlement reçu.
- L’accès au devis est systématiquement vérifié via le projet associé au commercial.

### Interface commerciale

- La fenêtre intuitive d’enregistrement du paiement reste disponible dans les actions, avec : total, déjà payé, solde, montant, date, mode, référence et note.
- Message explicite dans la fenêtre : l’action enregistre un paiement déjà reçu et n’envoie aucun lien au client.
- Après une acceptation, les actions « Appeler », « Envoyer un message », « Planifier un rappel » et « Planifier RDV » restent disponibles.
- Les devis signés avec un solde créent une action « Paiement à suivre » qui revient dans l’onglet d’actions, au sein de la pile opérationnelle.
- Les rappels post-acceptation et post-acquisition sont maintenant réellement persistés dans l’historique.

### Qualité

- Tests unitaires ajoutés pour vérifier qu’un lead peut devenir acquis sans inventer un paiement.
- Tests unitaires ajoutés pour l’enregistrement manuel et le refus d’un paiement sur un devis non signé.

## Modifié

- La transition `a_repondu → acquis` change uniquement le statut commercial du lead. Elle ne marque plus automatiquement le devis comme payé.
- L’action « Modifier le devis » est proposée uniquement quand le devis est encore en brouillon.
- Le moteur d’actions inclut maintenant les dossiers acquis lorsqu’un paiement reste à suivre.
- Les paiements à suivre ne sont plus exposés dans un onglet séparé ; ils restent dans les actions et la priorité de traitement revient à « Prochainement ».
- Un paiement complet n’invente pas une nouvelle règle : il réutilise la transition backend existante vers `acquis`.
- Les actions des cartes, du menu et de la fiche ouverte utilisent les mêmes règles de disponibilité.
- L’historique transforme les événements techniques utiles en formulations métier : lead pris en charge, devis créé/envoyé, devis signé, client acquis et paiement reçu.
- La création d’une interaction vérifie maintenant l’accès du commercial au projet du lead.
- Le schéma de référence et la migration datée ont été mis à jour ensemble.

## Supprimé

- Suppression de la règle incorrecte « Acquis = devis payé ».
- Suppression des rappels simulés uniquement en mémoire pour les statuts post-acceptation.
- Suppression de l’action d’édition sur les devis déjà envoyés, signés, refusés ou payés.
- Suppression de l’onglet frontend séparé « Paiements à suivre ».
- Aucun bouton, endpoint ou mécanisme d’envoi de lien de paiement n’a été ajouté.
- Aucune colonne Kanban backend n’a été créée.

## Corrections déjà incluses dans le même ensemble de travail

- Signature client simplifiée sans OTP e-mail ni vérification des quatre derniers chiffres du téléphone.
- Interaction d’acceptation visible dans l’historique et badge dynamique « Devis accepté ».
- Transitions techniques masquées ou reformulées dans l’historique en événements compréhensibles.

## Fichiers principaux

- Migration : `database/migrations/20260813_quote_payments.sql`
- Schéma : `database/schema.sql`
- Backend paiement : `backend/src/devis/payments/`
- Règles métier : `backend/src/kanban/columns/a-repondu/a-repondu.service.ts`
- Moteur d’actions frontend : `frontend/src/portals/commercial/dashboard/commercialActionEngine.ts`
- Registre central : `frontend/src/portals/commercial/dashboard/commercialActionRegistry.ts`
- Interface : `frontend/src/portals/commercial/dashboard/CommercialDashboardPage.tsx`
- Dialogue : `frontend/src/portals/commercial/dashboard/components/QuickActionDialog.tsx`

## Vérifications effectuées

- Build backend : réussi.
- Build frontend TypeScript/Vite : réussi.
- Lint frontend : réussi.
- Lint backend ciblé sur les fichiers modifiés : réussi.
- Tests métier ciblés : 5 tests réussis.
- Suite backend complète relancée avec l’autorisation d’ouvrir le port HTTP local : **31 suites et 241 tests réussis**.
- `git diff --check` : réussi.

## Performance frontend

- Aucune dépendance ajoutée.
- Aucun SDK ou composant lourd ajouté au chargement initial.
- JavaScript initial après build : environ 325,8 Ko minifié / 101,8 Ko gzip.
- Dashboard commercial : environ 59,6 Ko minifié / 18,7 Ko gzip.
- GrapesJS reste isolé dans son chunk différé : environ 1,10 Mo minifié / 291 Ko gzip.

## Déploiement requis

Appliquer `database/migrations/20260813_quote_payments.sql` avant de déployer le backend. La migration corrige aussi les anciens devis passés artificiellement à `payé` par la transition vers `acquis` : sans trace de règlement, ils redeviennent `signé` avec un paiement à suivre.
