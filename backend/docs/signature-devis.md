# Signature électronique des devis

Ce document décrit la fonctionnalité telle qu'elle est réellement implémentée,
les routes qui la composent, ce qu'elle protège, ce qu'elle ne protège pas, et
la conduite à tenir en cas de litige ou de suspicion de falsification.

Code concerné : `backend/src/devis/signature/`, `backend/src/devis/documents/`,
`frontend/src/public/quotes/`.

## 1. Ce que c'est, juridiquement

Une **signature électronique simple** au sens du règlement eIDAS (UE) 910/2014,
établie au regard des articles 1366 et 1367 du Code civil.

Ce n'est ni une signature avancée, ni une signature qualifiée. La distinction
commande tout le reste :

|                                  | Présomption de fiabilité | Charge de la preuve en cas de contestation |
| -------------------------------- | ------------------------ | ------------------------------------------ |
| Signature qualifiée              | Oui                      | Au contestataire                           |
| **Signature simple (notre cas)** | **Non**                  | **À nous**                                 |

Autrement dit : si un client affirme n'avoir jamais signé, **c'est à nous de
démontrer qu'il a signé**. Le juge apprécie librement. Toute cette fonctionnalité
n'a qu'un objectif, constituer un faisceau d'indices assez dense pour emporter
cette conviction. Ce n'est pas un coffre-fort, c'est un dossier.

## 2. Le parcours, de bout en bout

1. **Création du devis** par un commercial. Le PDF est généré une fois et
   archivé. Il n'est jamais régénéré ni remplacé.
2. **Envoi du lien** de consultation au client, sous la forme d'un jeton opaque.
3. **Consultation** du devis par le client, journalisée.
4. **Identité déclarée** : nom et fonction du signataire.
5. **Consentement** : case à cocher, mention recopiée à la main reprenant le
   montant, tracé manuscrit sur un canvas.
6. **Signature** : l'empreinte SHA-256 du devis est figée, le devis passe en
   « signé », le lead avance dans le Kanban.
7. **Scellement** : production du devis signé et du dossier de preuve,
   horodatage, puis remise immédiate en téléchargement. Leur envoi par courriel
   est facultatif et ne bloque jamais le scellement.

Les étapes 1 à 6 sont bloquantes. L'étape 7 est tolérante à l'échec, voir la
section 9.

## 3. Les documents produits

| Document              | Contenu                                                                               | Emplacement                                                    |
| --------------------- | ------------------------------------------------------------------------------------- | -------------------------------------------------------------- |
| **Devis**             | Le devis seul, tel que présenté au signataire                                         | `quote-documents`, `{project_id}/{lead_id}/{devis_id}.pdf`     |
| **Devis signé**       | Le devis, avec la mention recopiée et le tracé apposés en bas de la dernière page     | `quote-documents`, `{lead_id}/{devis_id}/signe.pdf`            |
| **Dossier de preuve** | Identité, consentement, les deux empreintes, le journal d'audit complet, l'horodatage | `quote-documents`, `{lead_id}/{devis_id}/preuve.pdf`           |
| **Tracé manuscrit**   | Le PNG produit par le canvas                                                          | `quote-signature-assets`, `{lead_id}/{devis_id}/signature.png` |

Le devis pagine librement : un tableau de prestations long produit plusieurs
pages. La signature est toujours apposée en bas de la **dernière** page, sous les
totaux et les conditions, à des coordonnées fixes définies dans
`backend/src/devis/documents/document-layout.ts`. Ce fichier est le contrat entre
le générateur de devis, qui réserve la zone à la création, et le scellement, qui
la remplit plus tard.

Le devis signé ne porte volontairement que la mention et le tracé, plus une ligne
discrète avec l'identifiant de signature et l'adresse de vérification. Tout le
reste des éléments probants est dans le dossier de preuve. Ce choix est
délibéré : ces éléments n'ont pas leur place sur un document commercial que le
client classe, et ils ne doivent surtout pas être logés dans les métadonnées du
PDF, où ils seraient invisibles et modifiables en une commande.

## 4. Les routes

### Tunnel de signature, public, sans authentification

Le jeton opaque, aléatoire et expirant du lien contrôle l'accès au parcours. Les
actions d'identification et de confirmation restent limitées en fréquence.

| Méthode | Route                                                    | Rôle                  | Quota      |
| ------- | -------------------------------------------------------- | --------------------- | ---------- |
| `GET`   | `/api/public/quotes/:token`                              | Consulter le devis    | **aucun**  |
| `GET`   | `/api/public/quotes/:token/document`                     | Télécharger le devis  | **aucun**  |
| `POST`  | `/api/public/quotes/:token/reject`                       | Refuser le devis      | **aucun**  |
| `GET`   | `/api/public/quotes/:token/signature`                    | État du processus     | 30 / min   |
| `POST`  | `/api/public/quotes/:token/signature/start`              | Déclarer son identité | 10 / min   |
| `POST`  | `/api/public/quotes/:token/signature/confirm`            | Signer                | 10 / 5 min |
| `GET`   | `/api/public/quotes/:token/signature/documents/signed`   | Devis signé           | 30 / min   |
| `GET`   | `/api/public/quotes/:token/signature/documents/evidence` | Dossier de preuve     | 30 / min   |

`ThrottlerGuard` n'est appliqué que sur les contrôleurs de signature, jamais en
garde globale : limiter d'un coup toutes les routes de l'API changerait le
comportement de modules hors du périmètre. Conséquence, les trois routes de
consultation ci-dessus ne sont pas limitées. Le jeton fait 24 octets aléatoires,
donc non devinable, mais `/document` reste un téléchargement de PDF sans plafond
pour qui détient un lien.

### Vérification publique

Volontairement hors du chemin `:token` : ce lien est destiné à circuler (conseil,
expert-comptable, juridiction) et **ne donne jamais accès au devis**. Il ne
renvoie qu'un verdict et des empreintes.

| Méthode | Route                                        | Quota    |
| ------- | -------------------------------------------- | -------- |
| `GET`   | `/api/public/signatures/:signatureId/verify` | 12 / min |

Réponse :

```jsonc
{
  "signatureId": "...",
  "status": "signed",
  "signedAt": "2026-08-11T14:32:10.000Z",
  "signerFullName": "Camille Roux",
  "sourceDocumentSha256": "…64 caractères…",
  "signedDocumentSha256": "…64 caractères…",
  "sourceDocumentIntegrity": "intact", // intact | altered | missing | not_sealed
  "signedDocumentIntegrity": "intact",
  "chainValid": true,
  "eventCount": 7,
  "timestampAuthority": null,
}
```

Les deux champs `*Integrity` sont obtenus en **relisant le fichier archivé et en
recalculant son SHA-256** à chaque appel. Ce n'est pas une recopie de la base.

### Administration

| Méthode | Route                                       | Rôle requis |
| ------- | ------------------------------------------- | ----------- |
| `POST`  | `/api/admin/signatures/:signatureId/reseal` | `admin`     |

### Espace commercial

| Méthode | Route                                         | Rôle requis  |
| ------- | --------------------------------------------- | ------------ |
| `POST`  | `/api/commercial/quotes/leads/:leadId`        | `commercial` |
| `GET`   | `/api/commercial/quotes/:quoteId/document`    | `commercial` |
| `GET`   | `/api/commercial/quotes/:quoteId/public-link` | `commercial` |
| `GET`   | `/api/commercial/quotes/:quoteId/preview`     | `commercial` |

### Pages du front

| Route                                | Page                                | Accès                |
| ------------------------------------ | ----------------------------------- | -------------------- |
| `/devis/consult/:token`              | Consultation et tunnel de signature | Publique, jeton      |
| `/devis/verification/:signatureId`   | Vérification d'intégrité            | Publique, sans jeton |
| `/commercial/devis/:quoteId/preview` | Prévisualisation                    | Authentifiée         |

## 5. Ce qui est stocké

`quote_signatures` (une ligne par processus) : identité déclarée, texte du
consentement, mention recopiée, les trois chemins et les trois empreintes,
l'horodatage, le jeton d'horodatage et l'ancre de la chaîne d'audit. Les colonnes
historiques liées à l'OTP restent présentes mais ne sont plus alimentées.

`quote_signature_events` : le journal d'audit, une ligne par étape. Chaque
événement porte sa séquence, son type, sa date, l'adresse IP, le user-agent, un
payload JSON, l'empreinte du précédent et la sienne.

Types d'événements actifs : `link_generated`, `email_sent`, `document_viewed`,
`document_downloaded`, `identity_declared`, `consent_given`,
`signature_applied`, `evidence_sealed`, `timestamped`, `timestamp_skipped`,
`refused`, `legacy_acceptance`.

Les événements `otp_requested`, `otp_failed` et `otp_validated`, ainsi que les
colonnes `otp_*` et `signer_phone_last4`, sont conservés uniquement pour relire
les anciens dossiers de preuve. Ils ne sont plus produits par le parcours.

## 6. Ce qui nous protège

**Le journal d'audit chaîné.** Chaque étape est hachée avec l'empreinte de la
précédente. Modifier une ligne casse toutes les suivantes. La table est
append-only, imposée par le trigger `quote_signature_events_no_rewrite` : un
`UPDATE` ou un `DELETE` lève une exception, y compris avec la clé `service_role`
que le backend utilise et qui contourne la RLS.

Point décisif souvent négligé : **les empreintes des documents sont écrites dans
le journal lui-même**, pas seulement dans la fiche. `consent_given` porte
l'empreinte du devis, `evidence_sealed` celle du devis signé. Même si la fiche
était trafiquée, les valeurs d'origine survivent dans un journal qu'on ne peut ni
réécrire ni supprimer.

**Le scellement des colonnes probatoires.** Trigger
`quote_signatures_evidence_no_rewrite` : les six colonnes de chemin et
d'empreinte sont à écriture unique. Une colonne encore nulle peut être
renseignée, une colonne renseignée ne change plus jamais.

**Le dossier de preuve remis au client le jour même.** Le signataire détient sa
propre copie des empreintes et du journal. En cas de contestation, soit il
produit un document identique au nôtre et se contredit, soit il ne produit rien.
C'est l'élément le plus fort du dossier et le plus souvent sous-estimé.

**Le consentement capturé mot pour mot.** Le texte exact affiché à l'écran est
conservé, la mention est recopiée à la main avec le montant, le tracé est
archivé. Cela répond à l'argument « je ne savais pas à quoi je m'engageais ».

**La vérification qui contrôle réellement.** La page publique relit les fichiers
archivés et recalcule leur empreinte. Un document remplacé dans le stockage est
signalé immédiatement.

**Les fichiers non écrasables.** Les dépôts se font en `upsert: false` : un
document archivé ne peut pas être silencieusement remplacé.

## 7. Ce qui ne nous protège pas

**Aucun ancrage extérieur tant que `TSA_URL` n'est pas configuré.** C'est la
limite la plus sérieuse. Sans jeton d'horodatage d'une autorité tierce, la base,
les fichiers et les journaux sont **tous sous notre contrôle**. Un avocat adverse
objectera que nous sommes juge et partie. Le code sait le faire (RFC 3161,
`timestamp.service.ts`), la variable existe dans `.env.exemple`, elle est vide.
Le tunnel fonctionne quand même, en silence, et le dossier indique simplement
qu'aucun horodatage n'a eu lieu.

**L'identification reste déclarative.** Le nom et la fonction ne sont pas
vérifiés contre une pièce d'identité. La possession du lien sécurisé, la mention
recopiée, le consentement, le tracé, l'adresse IP et le journal forment un
faisceau d'indices, mais ne constituent ni une signature avancée ni une
signature qualifiée. Pour un engagement à risque élevé, il faut activer un
parcours renforcé auprès d'un prestataire de confiance.

**Un administrateur de la base reste hors de portée.** Tout repose sur la clé
`service_role`. Qui la détient, avec les droits suffisants, peut supprimer un
trigger puis réécrire. Les protections visent l'accident et l'extérieur, pas
l'insider déterminé. C'est encore l'horodatage externe qui répond à cela.

**`FRONTEND_URL` est gravé dans chaque document.** L'adresse de vérification est
construite à partir de cette variable **au moment de la signature**. Mal réglée,
tous les documents déjà émis pointent vers une adresse morte, définitivement. Le
code se contente d'un avertissement dans les logs.

## 8. En cas de litige

**Étape 1 : rassembler.** Depuis le lien du client, ou depuis le stockage :

- le devis signé (`signe.pdf`) ;
- le dossier de preuve (`preuve.pdf`), qui contient le journal complet ;
- la preuve d'envoi de ces deux documents au signataire le jour de la signature.

**Étape 2 : vérifier soi-même avant de produire quoi que ce soit.** Ouvrir
`https://<FRONTEND_URL>/devis/verification/<signatureId>`. L'identifiant figure
en bas du devis signé. Contrôler que :

- `chainValid` est vrai ;
- `signedDocumentIntegrity` vaut `intact` ;
- `sourceDocumentIntegrity` vaut `intact`.

**Étape 3 : recalculer l'empreinte du fichier détenu**, pour pouvoir l'affirmer
sans dépendre de notre propre interface :

```
# Windows
certutil -hashfile devis-signe.pdf SHA256

# macOS ou Linux
shasum -a 256 devis-signe.pdf
```

Cette valeur doit être identique à `signedDocumentSha256`.

**Étape 4 : produire le dossier.** Le dossier de preuve se suffit à lui-même : il
énonce l'identité déclarée, le texte exact du consentement, la mention recopiée,
les deux empreintes, et la totalité du journal horodaté avec les adresses IP.

**Étape 5 : ne rien modifier.** Ne pas régénérer les documents, ne pas rejouer le
scellement, ne pas toucher aux enregistrements. Toute écriture postérieure
affaiblit le dossier même si elle est techniquement refusée.

## 9. Exploitation courante

### Un scellement a échoué

Symptôme : la signature est en `signed` mais `signed_document_path` est nul. Le
client n'a reçu aucun document alors que son engagement est enregistré.

Détection : le log d'erreur porte le marqueur **`SIGNATURE_SEAL_FAILED`**, stable
et unique dans le code. C'est sur lui qu'il faut brancher une alerte.

Reprise : `POST /api/admin/signatures/:signatureId/reseal`, réservée au rôle
`admin`. Elle ne rejoue aucune étape du consentement. Identité, mention, tracé et
horodatage sont relus tels qu'ils ont été figés, seuls les documents sont
reproduits, et l'opération est tracée comme régénération dans le journal.

Elle refuse de s'exécuter si la signature est déjà scellée, ou si le devis
archivé ne correspond plus à l'empreinte enregistrée lors de la signature.

Requête de contrôle :

```sql
select s.id, s.signed_at, d.devis_number
from quote_signatures s
join devis d on d.id = s.devis_id
where s.status = 'signed' and s.signed_document_path is null
order by s.signed_at;
```

### Suspicion de falsification

Si la page de vérification renvoie `altered` ou `missing` :

1. Ne pas remplacer le fichier, ne pas relancer de scellement.
2. Relever l'empreinte attendue dans le journal d'audit, qui est inaltérable, et
   non dans la fiche `quote_signatures`.
3. Vérifier l'intégrité de la chaîne (`chainValid`). Si elle est valide alors que
   le document ne l'est pas, la substitution a eu lieu dans le stockage sans
   passer par l'application.
4. Conserver le fichier en l'état comme pièce.

## 10. Configuration

| Variable             | Effet si absente ou vide                                                                  |
| -------------------- | ----------------------------------------------------------------------------------------- |
| `FRONTEND_URL`       | Adresse de vérification inutilisable dans les documents émis, avertissement dans les logs |
| `TSA_URL`            | Pas d'horodatage tiers, aucun ancrage extérieur                                           |
| `TSA_AUTHORITY_NAME` | Nom de l'autorité remplacé par son URL                                                    |
| `SIGNATURE_MAIL_*`   | Pas de remise par courriel ; signature, scellement et téléchargements opérationnels       |

Attention : plusieurs variables sont lues avec `??`. Une variable **présente mais
vide** n'active pas la valeur de repli. Mieux vaut l'omettre que la laisser vide.

## 11. Recommandations, par ordre de priorité

1. **Configurer `TSA_URL`.** Meilleur rapport valeur juridique sur effort de
   toute la liste. Le code est écrit et testé, il ne manque que la configuration.
   Sans cela, le dossier reste attaquable sur le seul terrain qui compte : nous
   sommes juge et partie.
2. **Vérifier `FRONTEND_URL` en production.** Cinq minutes, et c'est
   irrattrapable après coup pour les documents déjà émis.
3. **Brancher une alerte sur `SIGNATURE_SEAL_FAILED`.** Le log existe, la
   notification non.
4. **Prévoir un parcours renforcé configurable** pour les devis à montant ou
   risque élevé, idéalement via un prestataire de signature avancée ou qualifiée.
5. **Poser un quota sur `/api/public/quotes/:token/document`.** Le jeton n'est
   pas devinable, mais qui détient un lien peut télécharger le PDF sans plafond.

## 12. Migrations concernées

- `database/migrations/20260805_quote_signature_evidence.sql` : tables, journal
  append-only, plafond de tentatives, bucket des tracés.
- `database/migrations/20260811_quote_signatures_evidence_immutability.sql` :
  scellement des colonnes probatoires.
- `database/test-data/quote_signatures_evidence_immutability_test.sql` : test de
  régression du scellement, à passer sur une base de test.
