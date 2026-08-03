# Module kanban

Le module kanban est le **seul endroit du backend qui écrit `qualified_leads.lead_status`**. Toute évolution du statut d'un lead passe par une transition explicite d'une colonne vers une autre. Aucune autre couche ne dérive ni ne modifie ce champ.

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
| `Transition` | — | les 14 déplacements autorisés, `"<départ> - <arrivée>"` |
| `InteractionsType` | `interactions.type` | appel, rappel, commentaire, rdv, changement_statut, message |
| `InteractionActorType` | `interactions.auteur_type` | commercial, système |
| `appelState` | `interactions.statut_communication` | issue d'un appel |
| `StatutMessage` | `interactions.statut_communication` | statut d'un message sortant |
| `Canal` | `interactions.canal` | gmail, whatsapp, sms |
| `StatutDevis` | `devis.devis_status` | brouillon, envoyé, a_relancer, signé, refusé, payé |

`statut_communication` est une colonne partagée : la valeur attendue dépend du type de l'interaction (`appelState` pour un appel, `StatutMessage` pour un message).

**Attention au faux ami** — `StatutDevis.A_RELANCER` et `Column.A_RELANCER` valent tous deux `'a_relancer'` mais ne désignent pas le même objet : l'un est un statut de devis, l'autre une colonne du board. Les deux enums vivant désormais dans le même fichier, la confusion est plus facile qu'avant : vérifier lequel on importe.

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
| `PATCH` | `/api/commercial/kanban/leads/:idLead/priority` | marque un lead prioritaire |

Le `GET` attend des **valeurs de `Column`** dans `statuses` (répétable : `?statuses=nouveau&statuses=a_recontacter`). Il n'y a plus de table de correspondance entre clés front et statuts : la valeur reçue est celle stockée en base, validée par `@IsEnum(Column, { each: true })`.

Les deux paramètres d'URL de la transition contiennent des espaces (`en_qualification - devis_a_envoyer`) et doivent donc être encodés (`%20`).

---

## 3. Le chemin d'une transition

```
PATCH /lead/:column/:tag_transition
      │
      ├─ ParseEnumPipe        valide :column et :tag_transition contre les enums
      │                       (kanban.controller.ts)
      ├─ ColumnResolver       colonne → service de colonne
      ├─ <Colonne>Service     switch sur la transition
      │   └─ validateAs()     payload → DTO typé, ou 400
      ├─ handler              décide statut cible + interactions à tracer
      └─ applyTransition()    une seule écriture atomique
```

Chaque couche a une responsabilité et une seule :

**Le contrôleur** valide la forme des paramètres d'URL. Les pipes sont instanciés une fois au niveau module — sans eux, les types `Column` / `Transition` s'effaceraient à l'exécution et n'importe quelle chaîne passerait.

**Le resolver** (`columns/column.resolver.ts`) associe une colonne à son service. Comme le pipe garantit déjà que la colonne est valide, une absence dans la map ne peut signifier qu'une chose : la colonne n'est pas encore implémentée → `501`.

**Le service de colonne** route sur la transition, **puis** valide. Cet ordre est important : une transition inconnue sort en 422 sans que le payload soit examiné, et chaque transition valide exactement son propre DTO.

**Le handler** porte le scénario : il pose en dur le statut d'arrivée et le type des interactions. Ces valeurs ne viennent jamais du client — c'est la transition qui les détermine.

**Le repository** traduit le domaine en colonnes SQL et appelle la fonction Postgres.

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

---

## 5. Écriture atomique

Une transition écrit le statut du lead **et** les interactions qui le tracent. Ces écritures doivent aboutir ensemble : un lead déplacé sans son événement d'audit rend l'historique incohérent, et rien en base ne rattrape l'écart (aucun trigger, les règles vivent en couche applicative).

`supabase-js` n'expose pas de transaction : PostgREST traite chaque requête indépendamment. La solution est une fonction Postgres appelée en `.rpc()` — **un appel = une instruction = une transaction**.

```sql
kanban_apply_transition(p_lead_id uuid, p_lead_status text, p_interactions jsonb)
```

Définie dans `database/schema.sql`, section `FONCTIONS`. `LANGUAGE sql`, `RETURNS void` : un `UPDATE` puis un `INSERT ... SELECT` alimenté par `jsonb_to_recordset`. **Aucune règle métier, aucune validation** — elle reçoit une décision déjà prise et l'écrit.

Côté TypeScript, `KanbanRepository.applyTransition()` :

```ts
await this.kanbanRepository.applyTransition({
  idLead: dto.idLead,
  leadStatus: Column.DEVIS_A_ENVOYER,
  interactions: [
    { idCommercial, type: InteractionsType.APPEL, auteur: ..., contenu: dto.note, ... },
    { idCommercial, type: InteractionsType.CHANGEMENT_STATUT, auteur: ..., contenu: tag_transition },
  ],
})
```

Le lead n'est pas répété dans chaque interaction : il est porté par la transition, donc commun à toutes. Les champs optionnels omis ne sont pas sérialisés et la colonne reste `NULL`.

---

## 6. Codes de réponse

| Situation | Code |
|---|---|
| Colonne ou transition hors enum, payload invalide, champ inconnu | `400` |
| Lead ou commercial inexistant (violation de FK, `23503`) | `404` |
| Transition valide mais non autorisée depuis cette colonne | `422` |
| Colonne légitime, service pas encore écrit | `501` |

Les quatre natures d'erreur sont distinctes. Le mapping des codes Postgres se fait dans `KanbanRepository.handleError`.

Note : la fonction SQL ne vérifie pas l'existence du lead — c'est de la validation, volontairement exclue. Un identifiant inexistant fait échouer l'`INSERT` sur la clé étrangère, ce qui donne le `23503` traduit en `404`. Le garde-fou est gratuit tant que **toute transition écrit au moins une interaction**.

---

## 7. État actuel

**5 transitions sur 14** sont implémentées.

| Colonne | Service | Transitions sortantes |
|---|---|---|
| `nouveau` | ✅ | 1/1 |
| `en_qualification` | ✅ | 3/3 |
| `devis_a_envoyer` | ✅ | 1/1 |
| `a_recontacter` | ❌ | 0/2 |
| `devis_envoyé` | ❌ | 0/2 |
| `a_repondu` | ❌ | 0/3 |
| `a_relancer` | ❌ | 0/2 |
| `acquis`, `perdu` | — | terminaux, aucun service nécessaire |

---

## 8. Ajouter une transition

1. Déclarer la valeur dans `Transition` (`src/domain/domain.constants.ts`) si elle n'existe pas.
2. Créer le DTO dans `columns/<colonne>/dto/` — uniquement les champs saisis par le client.
3. Ajouter un `case` dans le `switch` du service, avec `await validateAs(<Dto>, payload)`.
4. Écrire le handler privé : statut d'arrivée en dur, interactions construites explicitement, un seul `applyTransition`.

## Ajouter une colonne

1. Créer `columns/<colonne>/<colonne>.service.ts` implémentant `IColumnService`.
2. L'enregistrer dans `ColumnResolver` et dans les `providers` de `KanbanModule`.

Le message d'erreur de fin de `process()` doit citer la bonne colonne — c'est le piège classique du copier-coller entre services.

---

## 9. Directions d'extension

### Le périmètre de la fonction SQL

`kanban_apply_transition` ne connaît que `qualified_leads` et `interactions`. Or plusieurs transitions restantes concernent le devis :

| Transition | Écriture supplémentaire probable |
|---|---|
| `devis_a_envoyer → devis_envoyé` | `devis_status = 'envoyé'`, `sent_at` |
| `devis_envoyé → a_relancer` | `devis_status`, table `relances` |
| `a_repondu → acquis` | `devis_status = 'signé'`, `signed_at` |
| `a_repondu → perdu` | `devis_status = 'refusé'` |
| `a_relancer → devis_envoyé` | `devis_status` |

Contexte : **`devis_status` n'est écrit qu'une fois**, à la création du devis, en `brouillon`. Aucun code ne le met à jour ensuite. La table `relances` existe au schéma sans aucune ligne de code.

Deux options, à trancher avant d'écrire ces transitions :

- **élargir la fonction Postgres** à `devis` (et `relances`) — l'atomicité reste garantie, le SQL grossit ;
- **écrire séparément** depuis le service — ce qui rouvre exactement le problème de divergence que la fonction a résolu.

Écrire ces transitions sans décider, c'est reconstruire l'incohérence statut/audit.

Quatre transitions ne touchent que les interactions et sont faisables sans cet arbitrage : `en_qualification → a_recontacter`, `en_qualification → perdu`, `a_recontacter → perdu`, `a_recontacter → devis_a_envoyer`.

### Tracer un appel sans déplacer la carte

`applyTransition` écrit **toujours** `lead_status`, et `process()` exige une `Transition`. Le kanban n'a donc aucun moyen de journaliser une interaction sans mouvement — par exemple un appel qui n'aboutit à aucune décision.

Ce cas est aujourd'hui couvert par `POST /api/commercial/interactions`, qui insère sans toucher au statut. Tant que ce besoin existe, cet endpoint ne peut pas être supprimé au profit du kanban.

### Couverture de tests

Aucun test ne couvre le module. Les briques s'y prêtent pourtant : `validateAs` et les services de colonne sont des fonctions pures une fois `KanbanRepository` mocké. À poser avant de multiplier les transitions — le motif du premier test sera recopié douze fois.

---

## 10. Décisions passées

Une couche `domain/state` orchestrait auparavant les changements de statut : elle **dérivait** le statut du lead depuis l'issue d'un appel (`nrp → a_recontacter`) ou le statut d'un devis (`brouillon → devis_a_envoyer`), via une fonction Postgres `apply_lead_state_change`.

Elle a été supprimée. Ce qui a disparu avec elle :

- les dérivations automatiques appel → statut et devis → statut ;
- la règle « pas de rappel pour un lead jamais appelé » ;
- le vocabulaire concurrent `LeadStatus`, dont la valeur `intéressé` a été remplacée par `Column.EN_QUALIFICATION`.

Conséquence directe à connaître : **créer un devis ne déplace plus le lead**, et **un appel sans réponse ne bascule plus en « à recontacter »**. Ces comportements doivent être reportés dans des transitions kanban explicites si on les veut.

La création de devis exige désormais un lead en `en_qualification` (`CommercialQuotesService`).
