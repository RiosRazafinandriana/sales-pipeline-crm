# Backend Monetiq Flow

API NestJS responsable de l'authentification, des règles métier, des transitions
Kanban, des devis, des interactions, des relances, des rendez-vous et des
intégrations Google.

## Démarrage

```bash
npm install
npm run start:dev
```

L'API écoute par défaut sur `http://localhost:3000`.

## Commandes

```bash
npm run build
npm test
npm run test:e2e
npm run test:cov
```

Le script `npm run lint` applique `--fix`. Pour un contrôle sans modification,
utiliser directement ESLint sans l'option `--fix`.

## Principes d'architecture

- `src/domain/` contient les enums métier partagés.
- `src/kanban/columns/` porte une règle par colonne source.
- `KanbanTransitionService` vérifie le statut source et la version du lead.
- `kanban_apply_transition` écrit atomiquement le statut, les interactions et
  l'éventuel statut du devis.
- `src/follow-ups/` gère les plans par projet et la validation des relances.
- l'accès aux ressources doit toujours être contrôlé via le projet associé.

## Relances

Le cron des relances s'exécute au démarrage puis toutes les minutes. Il crée les
occurrences configurées, rend les échéances arrivées visibles dans la file de
validation et déclenche `devis_envoyé → a_relancer` par le service de colonne
standard. Aucun e-mail de relance ne part sans validation humaine.

Une réponse détectée hors de la consultation publique peut être enregistrée par
`POST /api/commercial/kanban/leads/:leadId/quote-response`. La route exige un
JWT commercial, vérifie le devis et le lead, puis choisit automatiquement la
transition depuis `devis_envoyé` ou `a_relancer`.

## Documentation

- [Kanban](docs/kanban.md)
- [Relances configurables](docs/follow-ups.md)
- [Authentification](docs/auth.md)
- [Insertion de leads par intégration](docs/lead-ingestion.md)
- [Compte Gmail et Google Calendar](docs/mail-account.md)
- [Dette technique](docs/debt.md)
