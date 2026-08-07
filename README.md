# Monetiq Flow

Monetiq Flow est un CRM commercial multi-projet centré sur la qualification des
leads, le Kanban collaboratif, les devis consultables en ligne, les relances
semi-automatiques, les interactions et les rendez-vous.

## Architecture

| Répertoire | Rôle |
|---|---|
| `frontend/` | Application React, portails client et commercial |
| `backend/` | API NestJS, règles métier et intégrations |
| `database/` | Schéma canonique, migrations et données de recette |

Le frontend appelle exclusivement l'API pour les mutations métier. Le backend
porte les règles de transition et utilise Supabase/Postgres comme source de
vérité. Les changements du Kanban sont diffusés par SSE pour synchroniser les
utilisateurs d'un même projet.

## Démarrage local

Installer les dépendances à la racine, dans `frontend/` et dans `backend/`, puis
lancer les deux applications :

```bash
npm run dev
```

- frontend : `http://localhost:5173`
- backend : `http://localhost:3000`

## Documentation

- [Guide fonctionnel du Kanban](monetiq_flow_guide_fonctionnel_kanban.md)
- [Architecture des transitions](backend/docs/kanban.md)
- [Cycle des relances configurables](backend/docs/follow-ups.md)
- [Authentification et rôles](backend/docs/auth.md)
- [Compte Gmail et Google Calendar](backend/docs/mail-account.md)
- [Dette technique connue](backend/docs/debt.md)
- [Scénarios de recette Kanban](database/test-data/kanban_test_scenarios.md)

## Relances et réponses au devis

Chaque projet peut définir ses propres échéances de relance. Une échéance est
préparée automatiquement, mais son envoi exige une validation commerciale. Le
lead reste dans `a_relancer`, le devis reste `envoyé`, et chaque envoi est tracé
dans les interactions.

Une signature, un refus public ou une réponse signalée par e-mail déplace le
lead vers `a_repondu` et annule les relances encore actives. Le signalement d'une
réponse externe est idempotent afin d'éviter les interactions en double.

## Base de données

`database/schema.sql` représente le schéma canonique. Les bases existantes
doivent recevoir les migrations de `database/migrations/` dans l'ordre. Les
scripts de `database/test-data/` sont réservés à la recette et ne doivent pas
être exécutés en production.
