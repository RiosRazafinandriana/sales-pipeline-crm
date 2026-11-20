# Insertion de leads par intégration

L'endpoint d'intégration permet à un service serveur d'insérer un lead dans un
projet actif. Il ne doit pas être appelé directement depuis un navigateur, car
la clé d'intégration y serait visible.

## Configuration

Générer une clé de 32 octets encodée en hexadécimal :

```bash
openssl rand -hex 32
```

Configurer ensuite le backend sans enregistrer la clé dans Git :

```dotenv
LEAD_INGESTION_API_KEY=<64 caractères hexadécimaux>
```

Une valeur absente ou mal formée empêche le backend de démarrer. La rotation
consiste à générer une nouvelle clé, à mettre à jour les services appelants,
puis à redéployer le backend avec la nouvelle valeur.

Les champs spécifiques au projet sont configurés dans `projects.custom_fields`.
Chaque clé décrit le type attendu lors de l'ingestion :

```json
{
  "nb_personnes": {
    "label": "Nombre de personnes",
    "type": "number",
    "required": true,
    "position": 0
  },
  "depart_prevue": {
    "label": "Date de départ",
    "type": "date",
    "required": true,
    "position": 1
  }
}
```

Les types disponibles sont `text`, `number`, `boolean` et `date`.

## Requête

```http
POST /api/integrations/projects/:projectSlug/leads
X-API-Key: <clé d'intégration>
Content-Type: application/json
```

```json
{
  "source": "landing-page",
  "fullName": "Ada Lovelace",
  "phone": "+261 34 00 000 00",
  "email": "ada@example.com",
  "score": 72,
  "customFields": {
    "nb_personnes": 4,
    "depart_prevue": "2027-02-15",
    "duree_du_sejour": 12
  }
}
```

Exemple avec `curl` :

```bash
curl -X POST "https://api.example.com/api/integrations/projects/cvm/leads" \
  -H "Content-Type: application/json" \
  -H "X-API-Key: $LEAD_INGESTION_API_KEY" \
  -d '{
    "source":"landing-page",
    "fullName":"Ada Lovelace",
    "phone":"+261 34 00 000 00",
    "email":"ada@example.com",
    "score":72,
    "customFields":{
      "nb_personnes":4,
      "depart_prevue":"2027-02-15",
      "duree_du_sejour":12
    }
  }'
```

## Validation

- `source`, `fullName`, `phone` et `email` sont obligatoires ;
- `score` est un entier compris entre 0 et 100 ;
- la qualification est calculée par le backend : `0–30` froid, `31–60` tiède,
  `61–100` chaud ;
- les clés de `customFields` doivent correspondre exactement aux clés de
  `projects.custom_fields` ;
- un champ configuré avec `required: true` doit être présent ;
- un champ configuré avec `required: false` peut être omis ;
- `text` exige une chaîne non vide ;
- `number` exige un nombre JSON fini : une chaîne comme `"12"` est refusée ;
- `boolean` exige la valeur JSON `true` ou `false` ;
- `date` exige une date calendaire valide au format `YYYY-MM-DD` ;
- aucune conversion implicite n'est appliquée.

Les anciennes configurations dont les valeurs sont `null` ou des scalaires
restent compatibles : leurs champs sont obligatoires et acceptent une chaîne
non vide, un nombre fini ou un booléen.

Le backend résout le projet actif à partir de `projectSlug`. PostgreSQL applique
les valeurs initiales de `lead_status`, `version`, des indicateurs et des dates.

## Réponses

| Code  | Signification                             |
| ----- | ----------------------------------------- |
| `201` | Lead créé                                 |
| `400` | Payload ou champs personnalisés invalides |
| `401` | Clé d'intégration absente ou invalide     |
| `404` | Projet inconnu ou archivé                 |
| `429` | Limite de requêtes dépassée               |
| `500` | Configuration interne du projet invalide  |

Réponse de succès :

```json
{
  "success": true,
  "data": {
    "accepted": true,
    "leadId": "uuid"
  }
}
```
