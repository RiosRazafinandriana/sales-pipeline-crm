# Jeu de donnees de demo pour captures commerciales

Ce pack sert a remplir le projet `celebrations-voyages` avec des donnees fictives et coherentes avant de prendre les captures du manuel.

Le vocabulaire reprend l'offre `Ouest sur mesure` visible dans le devis joint :

- baobabs mythiques
- pistes rouges
- hôtels et écolodges
- guide local privé
- transport privé et transferts
- assistance 7j/7

Contenu couvert:

- `Mes actions` avec des leads chauds, des rappels, des commentaires et un traitement actif.
- `Leads` avec une file lisible, des coordinations email/tel et plusieurs niveaux de qualification.
- `Pipeline commercial` avec les colonnes de progression et les cartes d’opportunités.
- `Devis` avec brouillon, envoye, signe, paye et refuse, tous rattaches a l'univers Celebrations Voyages.
- `Agenda` avec rendez-vous a venir, confirme, termine et planifie.
- `Relances` avec files `pending_approval`, `scheduled`, `sent` et `skipped`.
- `Parametres` avec un modele de devis, un mail devis, un mail de relance et quelques services de base.

Fichier principal:

- `database/test-data/commercial_demo_screens_seed.sql`

Seed complementaire pour les modeles:

- `database/test-data/commercial_demo_templates_seed.sql`

Ordre recommande:

1. Ouvrir la base de demo / Supabase SQL editor.
2. Executer le seed principal.
3. Executer le seed complementaire des modeles.
4. Verifier rapidement:
   - les leads dans le kanban commercial;
   - la vue Pipeline commercial;
   - la page devis;
   - l'agenda;
   - la file de relances.

Notes:

- Toutes les donnees sont fictives.
- Le seed s'appuie sur le projet `celebrations-voyages` et sur le compte commercial `demo@gmail.com` si celui-ci existe deja dans la base.
- Les lignes sont pensees pour produire des captures desktop propres et representatives.
