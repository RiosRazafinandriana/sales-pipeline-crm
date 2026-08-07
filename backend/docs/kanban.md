# Module kanban

Le module kanban est le **seul endroit du backend qui écrit `qualified_leads.lead_status`**. Toute écriture applicative de ce champ passe par un handler de transition explicite. La colonne source et la version de la carte sont vérifiées avant l'écriture atomique. Aucune autre couche ne dérive ni ne modifie directement ce champ.

État vérifié au 7 août 2026. Les limites connues de sécurité et de cohérence sont détaillées dans `debt.md`.

---

## 1. Vocabulaire

`src/domain/` est la **source de vérité unique** du vocabulaire métier de tout le backend. Le kanban n'en est qu'un consommateur parmi d'autres — il n'en est pas le propriétaire.

```ts
import { Column, Transition, InteractionsType } from 'src/domain';
```

Toujours importer depuis `src/domain`, jamais depuis le fichier interne : le découpage de `domain.constants.ts` peut évoluer sans casser un seul import.

| Enum | Colonne SQL | Rôle |
|---|---|---|
| `Column` | `qualified_leads.lead_status` | les 9 colonnes du board |
| `Transition` | — | les déplacements autorisés, `"<départ> - <arrivée>"` |
| `InteractionsType` | `interactions.type` | appel, rappel, commentaire, rdv, changement_statut, message, relance, reponse_devis, consultation_devis |
| `InteractionActorType` | `interactions.auteur_type` | commercial, système |
| `appelState` | `interactions.statut_communication` | issue d'un appel |
| `StatutMessage` | `interactions.statut_communication` | statut d'un message sortant |
| `Canal` | `interactions.canal` | gmail, whatsapp, sms |
| `StatutDevis` | `devis.devis_status` | brouillon, envoyé, signé, refusé, payé |

`statut_communication` est une colonne partagée : la valeur attendue dépend du type de l'interaction (`appelState` pour un appel, `StatutMessage` pour un message).

`a_relancer` appartient uniquement à `Column` : un devis reste `envoyé` pendant
le suivi commercial. Le détail des échéances et validations vit dans `relances`.

### Pourquoi un dossier à part

Ce vocabulaire vivait auparavant dans `src/kanban/kanban.constants.ts`, alors qu'il servait aussi à `interactions`, `mail-account`, `devis` et `kpi`. Le nom mentait sur son contenu et forçait des modules sans rapport avec le board à dépendre du kanban. `StatutDevis` était lui isolé dans `src/devis/quotes/quote.constants.ts`.

Les deux fichiers ont été fusionnés dans `src/domain/`, hors de tout module feature : aucun module ne possède ce vocabulaire, il ne doit donc vivre dans aucun. Il n'est pas non plus dans `src/common/`, réservé à la plomberie technique (filtres, utils). Les valeurs et les noms n'ont pas changé lors du déplacement.

Toute nouvelle constante de domaine va dans `src/domain/`, jamais dans un module.

---

## 2. Endpoints

| Méthode | Route | Rôle |
|---|---|---|
| `GET` | `/api/commercial/kanban/leads` | leads filtrés par statut |
| `PATCH` | `/api/commercial/kanban/lead/:column/:tag_transition` | applique une transition |
| `POST` | `/api/commercial/kanban/leads/:idLead/quote-response` | signale une réponse reçue hors consultation publique |
| `PATCH` | `/api/commercial/kanban/leads/:idLead/priority` | marque un lead prioritaire |
| `POST` | `/api/commercial/kanban/leads/:idLead/treatment` | réserve le traitement du lead |
| `PATCH` | `/api/commercial/kanban/leads/:idLead/treatment/heartbeat` | prolonge le verrou de traitement |
| `DELETE` | `/api/commercial/kanban/leads/:idLead/treatment` | libère le traitement |
| `GET` | `/api/commercial/kanban/events?projectId=<uuid>` | flux SSE des changements du projet |

Le `GET` exige un `projectId` UUID. Il accepte aussi `search` et des **valeurs de `Column`** dans `statuses` (répétable : `?statuses=nouveau&statuses=a_recontacter`). Il n'y a plus de table de correspondance : la valeur reçue est celle stockée en base, validée par `@IsEnum(Column, { each: true })`.

`statuses` est optionnel dans le DTO, mais son omission transmet actuellement un tableau vide au filtre `.in()`. Elle ne signifie donc pas « toutes les colonnes » ; ce comportement doit être clarifié avant d'en faire un contrat d'API.

Seul le paramètre `tag_transition` contient des espaces (`en_qualification - devis_a_envoyer`) et doit donc être encodé (`%20`). Les valeurs de `column` n'en contiennent pas.

---

## 3. Le chemin d'une transition

```
PATCH /lead/:column/:tag_transition
      │
      ├─ ParseEnumPipe        valide :column et :tag_transition contre les enums
      │                       (kanban.controller.ts)
      ├─ KanbanTransitionService
      │   ├─ vérifie la colonne réellement stockée
      │   └─ capture la version courante du lead
      ├─ ColumnResolver       colonne → service de colonne
      ├─ <Colonne>Service     switch sur la transition
      │   └─ validateAs()     payload → DTO typé, ou 400
      ├─ handler              décide statut cible + interactions à tracer
      └─ applyTransition()    une seule écriture atomique
```

Chaque couche a une responsabilité et une seule :

**Le contrôleur** valide la forme des paramètres d'URL. Les pipes sont instanciés une fois au niveau module — sans eux, les types `Column` / `Transition` s'effaceraient à l'exécution et n'importe quelle chaîne passerait.

**Le resolver** (`columns/column.resolver.ts`) associe une colonne à son service. Comme le pipe garantit déjà que la colonne est valide, une absence dans la map signifie qu'aucun service n'est enregistré — colonne non implémentée ou terminale — et produit un `501`.

**Le service de colonne** route sur la transition, **puis** valide. Cet ordre est important : une transition valide dans l'enum mais interdite depuis cette colonne sort en 422 sans que le payload soit examiné, et chaque transition autorisée valide exactement son propre DTO. Une valeur absente de l'enum a déjà été rejetée en 400 par le contrôleur.

**Le handler** porte le scénario : il pose en dur le statut d'arrivée et le type des interactions. Ces valeurs ne viennent jamais du client — c'est la transition qui les détermine.

**Le repository** traduit le domaine en colonnes SQL et appelle la fonction Postgres. La transition peut aussi porter une mise à jour de devis optionnelle. La RPC verrouille le lead et refuse une version obsolète, ce qui protège les rejeux et les écritures concurrentes.

### Invariants garantis

Le chemin HTTP garantit actuellement que :

- l'utilisateur est authentifié et possède le rôle `commercial` ;
- l'accès au projet du lead est vérifié avant une action utilisateur ;
- l'identité du commercial vient du JWT et écrase toute valeur homonyme reçue dans le body ;
- la colonne demandée est comparée au `lead_status` réellement stocké ;
- la version du lead est contrôlée dans la transaction SQL ;
- un verrou actif appartenant à un autre commercial bloque la mutation ;
- les appels internes automatiques omettent volontairement le commercial et produisent une interaction système.

`KanbanTransitionService.execute()` reste une API interne : lorsqu'un autre module l'appelle directement, ce module doit avoir vérifié ou établi son contexte de confiance. Les appels HTTP ne doivent jamais contourner le contrôleur Kanban.

---

## 4. Validation des payloads

`columns/payload.validator.ts` expose `validateAs(cls, payload)` : `plainToInstance` → `validate` → instance typée, ou `BadRequestException`.

Deux options y sont centralisées :

```ts
{ whitelist: true, forbidNonWhitelisted: true }
```

Un champ absent du DTO est **rejeté**, pas ignoré. C'est délibéré : les champs qu'un client pourrait être tenté d'envoyer (statut d'arrivée, type d'interaction, auteur) sont des valeurs dérivées par le service. Les recevoir est une erreur du client, pas une donnée à écarter en silence.

**Règle pour écrire un DTO de transition** : il ne porte que ce que le client seul peut connaître.

| Nature | Exemples | Où ça vit |
|---|---|---|
| Saisi par le commercial | note, durée d'appel, issue de l'appel | dans le DTO |
| Décidé par la transition | statut d'arrivée, type d'interaction, auteur | en dur dans le handler |

`idLead` et, selon le cas, `idQuote` identifient les ressources ciblées et sont contrôlés côté service. Les DTO internes conservent `idCommercial` pour distinguer une action humaine d'une automatisation, mais le contrôleur ne fait jamais confiance à cette valeur dans le body : il injecte l'identifiant de l'utilisateur authentifié.

---

## 5. Écriture atomique

Une transition écrit le statut du lead **et** les interactions qui le tracent. Ces écritures doivent aboutir ensemble : un lead déplacé sans son événement d'audit rend l'historique incohérent, et rien en base ne rattrape l'écart (aucun trigger, les règles vivent en couche applicative).

`supabase-js` n'expose pas de transaction : PostgREST traite chaque requête indépendamment. La solution est une fonction Postgres appelée en `.rpc()` — **un appel = une instruction = une transaction**.

```sql
kanban_apply_transition(
  p_lead_id uuid,
  p_lead_status text,
  p_interactions jsonb,
  p_quote_id uuid DEFAULT NULL,
  p_quote_status text DEFAULT NULL,
  p_commercial_id uuid DEFAULT NULL,
  p_expected_version bigint DEFAULT NULL
)
```

Définie dans `database/schema.sql`, section `FONCTIONS`. `LANGUAGE plpgsql`, `RETURNS void` : elle met à jour le lead, insère les interactions via `jsonb_to_recordset` et, si les deux paramètres de devis sont présents, met aussi à jour `devis_status` dans la même transaction.

La fonction ne décide pas des statuts métier. Elle verrouille le lead, vérifie sa version, refuse le verrou d'un autre commercial et contrôle qu'un devis ciblé appartient bien au lead. Le contrôle du tenant reste dans la couche service, avant l'appel de la RPC.

Côté TypeScript, `KanbanRepository.applyTransition()` :

```ts
await this.kanbanRepository.applyTransition({
  idLead: dto.idLead,
  leadStatus: Column.DEVIS_ENVOYE,
  interactions: [
    {
      idCommercial: dto.idCommercial,
      type: InteractionsType.CHANGEMENT_STATUT,
      auteur: InteractionActorType.COMMERCIAL,
      contenu: tag_transition,
    },
  ],
  quote: {
    idQuote: dto.idQuote,
    quoteStatus: StatutDevis.ENVOYE,
  },
  expectedVersion: context.expectedVersion,
})
```

Le lead n'est pas répété dans chaque interaction : il est porté par la transition, donc commun à toutes. Le devis est lui aussi porté une seule fois par la mise à jour optionnelle ; une interaction `reponse_devis` peut en plus référencer son `idQuote` pour l'audit. Les champs optionnels omis ne sont pas sérialisés et la colonne reste `NULL`.

---

## 6. Codes de réponse d'une transition

| Situation | Code |
|---|---|
| Colonne ou transition hors enum, payload invalide, champ inconnu | `400` |
| Lead, commercial ou devis inexistant (violation de FK `23503`, ou devis non rattaché au lead `P0002`) | `404` |
| Conflit d'unicité ou carte devenue obsolète (`23505`, `P0003`) | `409` |
| Lead verrouillé par un autre commercial (`P0004`) | `409` |
| Transition valide mais non autorisée depuis cette colonne | `422` |
| Colonne légitime sans service enregistré, y compris une colonne terminale | `501` |
| Erreur Postgres inattendue | `500` |

Ces natures d'erreur sont distinctes. Le mapping des codes Postgres se fait dans `KanbanRepository.handleError`.

La fonction SQL lève explicitement `P0002` si le lead n'existe pas. L'existence ne dépend donc plus d'une violation indirecte de clé étrangère lors de l'insertion d'une interaction.

---

## 7. État actuel

**14 transitions sur 15 déclarées** sont implémentées côté backend.

| Colonne | Service | Transitions sortantes |
|---|---|---|
| `nouveau` | ✅ | 1/1 |
| `en_qualification` | ✅ | 3/3 |
| `devis_a_envoyer` | ✅ | 1/1 |
| `a_recontacter` | ✅ | 2/2 |
| `devis_envoyé` | ✅ | 2/2 |
| `a_repondu` | ✅ | 3/3 |
| `a_relancer` | ✅ | 2/3 |
| `acquis`, `perdu` | — | terminaux, aucun service nécessaire |

La seule transition déclarée mais non exposée par un service est
`a_relancer → devis_envoyé`. Le cycle courant conserve volontairement le lead
dans `a_relancer` après l'envoi d'une relance ; cette transition reste réservée
à un futur besoin métier et ne doit pas être appelée par le frontend.

---

## 8. Ajouter une transition

1. Déclarer la valeur dans `Transition` (`src/domain/domain.constants.ts`) si elle n'existe pas.
2. Créer le DTO dans `columns/<colonne>/dto/` — uniquement les champs saisis par le client.
3. Ajouter un `case` dans le `switch` du service, avec `await validateAs(<Dto>, payload)`.
4. Écrire le handler privé : statut d'arrivée en dur, interactions construites explicitement, un seul `applyTransition`.
5. Si la transition affecte un devis, fournir `quote: { idQuote, quoteStatus }` et, si nécessaire, rattacher `idQuote` à l'interaction d'audit.
6. Tester le cas nominal, le payload invalide, la transition interdite et les préconditions de statut/accès.

### Ajouter une colonne

1. Créer `columns/<colonne>/<colonne>.service.ts` implémentant `IColumnService`.
2. L'enregistrer dans `ColumnResolver` et dans les `providers` de `KanbanModule`.

Le message d'erreur de fin de `process()` doit citer la bonne colonne — c'est le piège classique du copier-coller entre services.

---

## 9. Directions d'extension

### Effets devis déjà intégrés

L'arbitrage sur la transaction a été tranché : `kanban_apply_transition` sait maintenant modifier un devis en même temps que le lead et ses interactions.

| Transition | Effet actuel sur le devis |
|---|---|
| `devis_a_envoyer → devis_envoyé` | `devis_status = 'envoyé'` |
| `a_repondu → acquis` | `devis_status = 'payé'` |
| `a_repondu → devis_a_envoyer` | `devis_status = 'refusé'` |
| `a_repondu → perdu` | `devis_status = 'refusé'` |

`sent_at` est renseigné lors du premier passage à `envoyé` et n'est pas écrasé lors d'un renvoi. Le passage à `payé` ne porte encore aucun horodatage. Surtout, `payé` ne signifie pas la même chose que `signé` ; cette distinction doit rester cohérente avec le parcours public et les KPI.

### Transitions de relance

Les transitions actives sont portées par les services de colonne standards :

| Transition | Effet métier |
|---|---|
| `devis_envoyé → a_relancer` | déplace le lead, conserve le devis `envoyé` et trace le changement |
| `a_relancer → a_repondu` | crée la réponse au devis et déplace le lead |
| `a_relancer → perdu` | clôture le lead et refuse le devis |

La table `relances` porte le cycle opérationnel (`scheduled`,
`pending_approval`, `sending`, `sent`, `skipped`, `cancelled`). Elle n'ajoute
aucune colonne Kanban et aucun statut documentaire.

### Réponse publique à un devis

Le refus public et la signature appellent maintenant l'orchestration Kanban
commune. Selon la colonne courante, elle exécute
`devis_envoyé → a_repondu` ou `a_relancer → a_repondu` et crée l'interaction
`reponse_devis`. Des triggers SQL annulent immédiatement les échéances actives
quand le devis devient `signé`, `refusé` ou `payé`, ou quand le lead atteint
`a_repondu`, `acquis` ou `perdu`.

La validité juridique de la réponse publique reste prioritaire : si le Kanban
est momentanément indisponible après une signature, le document signé reste
valide et l'échec de synchronisation est journalisé.

Une réponse détectée hors de la consultation publique peut être signalée par :

```http
POST /api/commercial/kanban/leads/:leadId/quote-response
Authorization: Bearer <token commercial>
Content-Type: application/json

{
  "quoteId": "uuid-du-devis",
  "content": "Réponse reçue par e-mail : le client souhaite échanger."
}
```

L'endpoint vérifie l'accès au lead et l'appartenance du devis, détecte la
colonne source et appelle la transition adaptée. Il ne dépend pas du verrou de
traitement, car un événement client externe doit rester enregistrable. Un
second appel après passage à `a_repondu` répond avec `alreadyProcessed: true`
et ne crée pas d'interaction en double.

### Tracer un appel sans déplacer la carte

`applyTransition` écrit **toujours** `lead_status`, et `process()` exige une `Transition`. Le kanban n'a donc aucun moyen de journaliser une interaction sans mouvement — par exemple un appel qui n'aboutit à aucune décision.

Ce cas est aujourd'hui couvert par `POST /api/commercial/interactions`, qui insère sans toucher au statut. Tant que ce besoin existe, cet endpoint ne peut pas être supprimé au profit du kanban.

### Couverture de tests

Des specs couvrent les services `DevisEnvoyeColumnService` et
`ARelancerColumnService`, l'orchestration des réponses au devis, ainsi que les
parcours publics de refus et de signature. Elles vérifient notamment le choix de
la transition selon la colonne source et l'idempotence d'une réponse dupliquée.

Les tests à compléter concernent encore les autres services de colonne, les
accès inter-tenant sur chaque route, le resolver, le repository et les scénarios
de concurrence réels contre Postgres.

---

## 10. Décisions passées

Une couche `domain/state` orchestrait auparavant les changements de statut : elle **dérivait** le statut du lead depuis l'issue d'un appel (`nrp → a_recontacter`) ou le statut d'un devis (`brouillon → devis_a_envoyer`), via une fonction Postgres `apply_lead_state_change`.

Elle a été supprimée. Ce qui a disparu avec elle :

- les dérivations automatiques appel → statut et devis → statut ;
- la règle « pas de rappel pour un lead jamais appelé » ;
- le vocabulaire concurrent `LeadStatus`, dont la valeur `intéressé` a été remplacée par `Column.EN_QUALIFICATION`.

Conséquence directe à connaître : les effets métier passent désormais par des
transitions explicites. L'action « Créer un devis » déclenche
`en_qualification → devis_a_envoyer`, tandis qu'un NRP, une messagerie ou un
rappel planifié déclenche `en_qualification → a_recontacter` avec une seule
interaction portant la date planifiée.

La création de devis exige désormais un lead en `devis_a_envoyer` (`CommercialQuotesService`).
