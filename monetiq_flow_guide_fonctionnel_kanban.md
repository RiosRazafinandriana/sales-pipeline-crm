# Monetiq Flow — Guide fonctionnel du Kanban commercial

## Vues « Mes actions », « Pipeline commercial » et fiche lead

Ce document explique le fonctionnement du Kanban commercial de **Monetiq Flow**.

Il décrit :

- les différentes vues disponibles ;
- la signification des colonnes ;
- les informations affichées sur les cartes ;
- les règles de priorité ;
- les actions possibles sur un lead ;
- le fonctionnement du traitement exclusif ;
- les commentaires et l’historique ;
- les rendez-vous ;
- les badges automatiques et personnalisés ;
- les principaux parcours commerciaux.

Le document est destiné à toute personne amenée à utiliser, présenter, paramétrer ou superviser le parcours commercial.

---

# 1. Objectif du Kanban commercial

Le Kanban doit permettre de répondre immédiatement à deux questions :

```text
1. Où en est le lead dans le parcours commercial ?
2. Quelle action faut-il effectuer maintenant ?
```

Ces deux questions sont traitées par deux vues complémentaires :

```text
[ Mes actions ] [ Pipeline commercial ]
```

- **Mes actions** organise le travail à effectuer selon son urgence.
- **Pipeline commercial** organise les leads selon leur étape de vente.

Un même lead apparaît dans les deux vues, mais pas pour la même raison.

Exemple :

```text
Pipeline commercial : À recontacter
Mes actions          : Aujourd’hui
Action principale    : Appeler maintenant
Badge                : NRP 2×
```

Le Pipeline décrit donc la situation commerciale du lead.

Mes actions indique ce que l’utilisateur doit faire et à quel moment.

---

# 2. Principes généraux

## 2.1 Une carte représente un lead

Chaque carte correspond à un prospect ou à une opportunité commerciale.

À un instant donné :

- le lead occupe une seule colonne du Pipeline ;
- le lead possède une action principale recommandée ;
- cette action est placée dans une colonne temporelle de Mes actions ;
- des actions secondaires restent disponibles ;
- plusieurs badges peuvent expliquer son contexte.

## 2.2 Une seule action principale

La carte affiche une seule action principale afin de réduire l’hésitation.

Exemples :

```text
[ Prendre en charge ]
[ Appeler ]
[ Appeler maintenant ]
[ Créer le devis ]
[ Envoyer le devis ]
[ Vérifier et envoyer ]
[ Lire et traiter ]
[ Préparer le RDV ]
```

Les autres possibilités sont regroupées dans le menu d’actions secondaires.

## 2.3 Une carte doit rester compréhensible sans être ouverte

La lecture rapide doit permettre d’identifier :

1. la nature de l’action ;
2. l’échéance ;
3. le nom du lead ;
4. son projet ou son contexte ;
5. son score ;
6. ses badges importants ;
7. la raison de l’action ;
8. le bouton à utiliser.

## 2.4 Une action fait évoluer le parcours

Une carte ne change pas de colonne uniquement pour réorganiser visuellement le tableau.

Elle évolue lorsqu’un événement commercial est confirmé :

- prise en charge ;
- résultat d’appel ;
- rappel programmé ;
- devis créé ou envoyé ;
- relance validée ;
- réponse client reçue et traitée ;
- rendez-vous planifié ou réalisé ;
- opportunité gagnée ou perdue.

---

# 3. Organisation générale de la page

La page comporte quatre zones principales.

## 3.1 Sélecteur de vue

```text
[ Mes actions 24 ] [ Pipeline commercial 58 ]
```

Le compteur de **Mes actions** indique le nombre d’actions actives.

Le compteur du **Pipeline commercial** indique le nombre total de leads visibles.

## 3.2 Résumé des actions

Le résumé est visible dans Mes actions :

```text
En retard
Appels à effectuer
Devis à traiter
Relances à valider
Réponses clients
```

Chaque compteur est cliquable.

Un clic applique immédiatement le filtre correspondant.

## 3.3 Barre de recherche et filtres

La recherche permet de retrouver un lead à partir de son nom, de son adresse e-mail ou de son projet.

Les filtres disponibles dans Mes actions sont :

```text
Tous
Appels
Devis
Relances
Réponses clients
RDV
Autres tâches
```

Le filtre **Prioritaires** peut être combiné avec la recherche et les autres filtres.

## 3.4 Tableau Kanban

Le tableau affiche :

- quatre colonnes temporelles dans Mes actions ;
- neuf colonnes commerciales dans le Pipeline.

Chaque en-tête de colonne affiche le nombre de cartes correspondant aux filtres actifs.

---

# 4. Vue « Mes actions »

## 4.1 Objectif

Mes actions répond à la question :

```text
Que dois-je faire maintenant, pour quel lead et pourquoi ?
```

Cette vue est conçue comme une file de travail quotidienne.

Elle ne classe pas les cartes selon leur étape de vente, mais selon la date, l’heure et l’importance de leur prochaine action.

## 4.2 Colonnes

```text
En retard
À traiter maintenant
Aujourd’hui
Prochainement
```

### En retard

Cette colonne contient les actions dont l’échéance est dépassée.

Exemples :

- rappel non effectué ;
- relance encore en attente ;
- réponse client non traitée ;
- rendez-vous à préparer dont l’heure approche ou est dépassée ;
- action importante laissée sans traitement.

Règle de lecture :

```text
Cette colonne doit être consultée en premier.
```

### À traiter maintenant

Cette colonne contient :

- les actions arrivées à échéance ;
- les actions prévues dans les prochaines minutes ;
- les réponses clients importantes ;
- les leads prioritaires qui nécessitent une prise en charge immédiate ;
- les anomalies qui bloquent la prise de contact.

Exemples :

```text
Réponse client à traiter
Devis prêt à envoyer
Numéro à vérifier
Nouveau lead prioritaire
Appel prévu maintenant
```

### Aujourd’hui

Cette colonne contient les actions prévues plus tard dans la journée.

Exemples :

- appel à 11 h 30 ;
- rappel à 15 h ;
- devis à finaliser avant ce soir ;
- rendez-vous prévu en fin de journée.

### Prochainement

Cette colonne contient les actions prévues après aujourd’hui.

Exemples :

- rendez-vous demain ;
- rappel dans deux jours ;
- suivi futur d’un devis envoyé ;
- prochaine étape commerciale déjà planifiée.

## 4.3 Passage d’une colonne temporelle à une autre

La position d’une carte évolue avec le temps.

Exemple :

```text
Rappel prévu demain
        ↓
Prochainement
        ↓
Aujourd’hui
        ↓
À traiter maintenant
        ↓
En retard si aucune action n’est effectuée
```

Une nouvelle planification replace immédiatement la carte dans la colonne correspondant à la nouvelle échéance.

## 4.4 Ordre des cartes

Les cartes sont ordonnées selon deux niveaux :

1. l’urgence temporelle ;
2. l’importance commerciale.

À urgence égale, les situations les plus sensibles remontent en premier.

Ordre fonctionnel recommandé :

1. réponse client non traitée ;
2. coordonnées bloquantes ou invalides ;
3. rappel NRP ou rappel demandé ;
4. nouveau lead prioritaire ;
5. relance à valider ;
6. devis prêt à envoyer ;
7. rendez-vous à préparer ;
8. appel de qualification ;
9. devis à compléter ;
10. suivi d’un devis en attente.

---

# 5. Compteurs et filtres de Mes actions

## 5.1 Compteur « En retard »

Il affiche le nombre d’actions ayant dépassé leur échéance.

Un clic n’affiche que la colonne et les cartes en retard.

## 5.2 Compteur « Appels à effectuer »

Il regroupe notamment :

- premiers appels ;
- rappels NRP ;
- rappels après messagerie ;
- rappels demandés ;
- appels planifiés.

## 5.3 Compteur « Devis à traiter »

Il regroupe :

- devis à créer ;
- devis à compléter ;
- devis prêts à envoyer ;
- devis envoyés nécessitant un suivi.

## 5.4 Compteur « Relances à valider »

Il met en avant les relances commerciales préparées et en attente d’une décision humaine.

## 5.5 Compteur « Réponses clients »

Il affiche les réponses reçues qui nécessitent une lecture et une prochaine décision.

## 5.6 Combinaison des filtres

Exemples :

```text
Prioritaires + Appels
Prioritaires + Devis
Recherche « Madagascar » + RDV
Recherche « Lucas » + Réponses clients
```

La ligne de filtres actifs indique le nombre de résultats restants.

L’action **Réinitialiser** revient à la vue complète.

---

# 6. Vue « Pipeline commercial »

## 6.1 Objectif

Le Pipeline répond à la question :

```text
À quelle étape de la vente se trouve le lead ?
```

Cette vue sert à :

- comprendre la progression globale des opportunités ;
- repérer les étapes les plus chargées ;
- visualiser les leads bloqués ;
- préparer les points d’équipe ;
- suivre les ventes gagnées et perdues.

## 6.2 Colonnes du Pipeline

```text
Nouveaux
Intéressés / En qualification
Devis à envoyer
À recontacter
Devis envoyés
A répondu
À relancer
Acquis
Perdus
```

## 6.3 Signification des colonnes

| Colonne                           | Signification                                                | Action habituelle                     |
| --------------------------------- | ------------------------------------------------------------ | ------------------------------------- |
| **Nouveaux**                      | Le lead vient d’arriver et n’a pas encore été pris en charge | Prendre en charge                     |
| **Intéressés / En qualification** | Le besoin est en cours de découverte ou de qualification     | Appeler, échanger ou planifier un RDV |
| **Devis à envoyer**               | Une proposition doit être créée, complétée ou envoyée        | Créer, continuer ou envoyer le devis  |
| **À recontacter**                 | Un rappel ou une reprise de contact est prévu                | Appeler au moment recommandé          |
| **Devis envoyés**                 | La proposition a été transmise et une réponse est attendue   | Voir le suivi                         |
| **A répondu**                     | Une réponse du prospect doit être analysée                   | Lire et traiter                       |
| **À relancer**                    | Le devis est en cycle de relance, avec une échéance à venir ou à valider | Vérifier et envoyer          |
| **Acquis**                        | L’opportunité est gagnée                                     | Démarrer la suite du parcours         |
| **Perdus**                        | L’opportunité est clôturée sans vente                        | Consulter le motif et l’historique    |

## 6.4 Leads acquis et perdus

Les colonnes Acquis et Perdus sont des colonnes de clôture.

Une carte clôturée :

- reste consultable ;
- conserve ses commentaires ;
- conserve son historique ;
- conserve ses badges ;
- ne génère plus d’action commerciale ordinaire.

Une réouverture doit correspondre à une décision explicite et justifiée.

---

# 7. Relation entre Mes actions et le Pipeline

Les deux vues ne doivent jamais être confondues.

| Situation                      | Pipeline commercial           | Mes actions                       |
| ------------------------------ | ----------------------------- | --------------------------------- |
| Nouveau lead prioritaire       | Nouveaux                      | À traiter maintenant              |
| Appel prévu cet après-midi     | Intéressés / En qualification | Aujourd’hui                       |
| NRP avec rappel demain         | À recontacter                 | Prochainement                     |
| NRP dont le rappel est dépassé | À recontacter                 | En retard                         |
| Devis prêt                     | Devis à envoyer               | À traiter maintenant              |
| Devis envoyé sans réponse      | Devis envoyés                 | Prochainement                     |
| Relance arrivée à échéance     | À relancer                    | À traiter maintenant              |
| Réponse reçue                  | A répondu                     | À traiter maintenant              |
| RDV closing demain             | Étape commerciale actuelle    | Prochainement                     |

Principe :

```text
Le Pipeline change lorsqu’une étape commerciale change.
Mes actions change lorsqu’une action ou une échéance change.
```

---

# 8. Lecture d’une carte dans Mes actions

Une carte d’action est organisée dans l’ordre suivant.

## 8.1 Type d’action

Exemples :

```text
NOUVEAU LEAD À PRENDRE EN CHARGE
PREMIER CONTACT À EFFECTUER
RAPPEL NRP
RAPPEL APRÈS MESSAGERIE
DEVIS À COMPLÉTER
DEVIS À ENVOYER
RELANCE J+3 À VALIDER
RÉPONSE CLIENT À TRAITER
RDV À PRÉPARER
NUMÉRO À VÉRIFIER
```

## 8.2 Échéance

Exemples :

```text
Maintenant
Aujourd’hui · 15 h 30
Demain · 09 h 00
En retard · 2 h
```

## 8.3 Identité et contexte

La carte affiche :

- le nom du lead ;
- le projet ou le besoin principal ;
- le score commercial ;
- l’indication de priorité.

## 8.4 Badges

Les badges rendent les situations importantes visibles avant l’ouverture de la fiche.

Si le nombre de badges dépasse la place disponible, la carte affiche les premiers badges puis un compteur :

```text
+2
```

La fiche détaillée permet de voir l’ensemble des badges.

## 8.5 Signaux collaboratifs

La carte peut aussi afficher :

- le nombre de commentaires ;
- la personne qui traite actuellement le lead ;
- l’état verrouillé de l’action.

## 8.6 Raison de l’action

Une courte phrase explique pourquoi l’action est proposée.

Exemple :

```text
Le prospect n’a pas répondu à la dernière tentative.
```

## 8.7 Bouton principal

Le bouton principal lance l’action recommandée.

Le menu `…` contient les actions secondaires.

---

# 9. Lecture d’une carte dans le Pipeline commercial

Afin de permettre une action rapide et de réduire les changements de contexte, la vue **Pipeline commercial** utilise la même carte détaillée que la vue **Mes actions**.

Cette carte d'action unifiée permet de traiter un lead directement depuis la vue pipeline, en affichant toutes les informations nécessaires pour prendre une décision éclairée :

- Le type d'action principale et son échéance.
- L'identité du lead, son projet et son score.
- Les badges importants et les signaux collaboratifs.
- La raison de l'action et le bouton pour l'exécuter.

Cette approche garantit que l'utilisateur dispose du même niveau d'information et des mêmes capacités d'action, qu'il organise son travail par urgence (Mes actions) ou par étape de vente (Pipeline commercial).

La fiche détaillée reste le point central pour consulter toutes les informations.

---

# 10. Ouverture de la fiche lead

Un clic sur le nom, la carte ou le bouton d’ouverture affiche une fiche centrée inspirée du fonctionnement de Trello.

## 10.1 Organisation sur ordinateur

La fiche est divisée en deux zones :

```text
┌────────────────────────────────────┬──────────────────────┐
│ Informations et historique         │ Commentaires         │
│                                    │                      │
│ Badges                             │ Liste des échanges    │
│ Score et priorité                  │                      │
│ Prochaine action                   │ Zone de saisie        │
│ Coordonnées                        │                      │
│ Devis actif                        │                      │
│ Historique chronologique           │                      │
└────────────────────────────────────┴──────────────────────┘
```

## 10.2 Organisation sur mobile

Sur mobile, les sections sont affichées les unes sous les autres :

1. identité du lead ;
2. badges ;
3. score et priorité ;
4. prochaine action ;
5. informations utiles ;
6. devis actif ;
7. historique ;
8. commentaires.

## 10.3 En-tête de la fiche

L’en-tête contient :

- le nom du lead ;
- son étape commerciale ;
- sa source ;
- son score ;
- le bouton de traitement ;
- le bouton de fermeture.

---

# 11. Traitement exclusif d’un lead

## 11.1 Objectif

Le traitement exclusif évite que plusieurs utilisateurs exécutent en même temps une action sur la même carte.

Il ne masque pas le lead et ne change pas son étape commerciale.

## 11.2 Démarrer un traitement

Deux méthodes sont possibles :

1. cliquer sur **Démarrer le traitement** dans la fiche ;
2. lancer directement l’action principale d’une carte disponible.

Dans le second cas, le traitement démarre automatiquement avant l’ouverture de l’action.

## 11.3 État visible par l’utilisateur qui traite le lead

La fiche affiche :

```text
Traitement en cours par vous
```

Le bouton devient :

```text
[ Libérer le lead ]
```

## 11.4 État visible par les autres utilisateurs

Les autres utilisateurs voient :

```text
En traitement par Prénom Nom
```

Les actions commerciales de la carte deviennent temporairement indisponibles.

Ils peuvent toujours :

- consulter la fiche ;
- lire le contexte ;
- lire l’historique ;
- consulter les commentaires ;
- ajouter un commentaire utile.

## 11.5 Libérer le lead

L’utilisateur doit libérer le lead :

- après avoir terminé son action ;
- lorsqu’il décide de ne pas poursuivre immédiatement ;
- lorsqu’il transmet le lead à un collègue ;
- avant une absence ou une pause prolongée.

Après libération :

```text
La carte redevient disponible pour toute l’équipe.
```

## 11.6 Règles d’équipe

- Ne pas démarrer un traitement uniquement pour réserver un lead.
- Ne pas laisser une carte verrouillée après la fin de l’action.
- Ne pas contourner le traitement d’un collègue.
- Utiliser un commentaire pour transmettre un contexte important.
- Vérifier le nom de la personne affichée avant de demander une libération.

---

# 12. Commentaires collaboratifs

## 12.1 Objectif

Les commentaires permettent de partager un contexte qui ne correspond pas directement à une action commerciale.

Exemples :

- préférence exprimée par le prospect ;
- information transmise par un collègue ;
- point de vigilance ;
- détail utile pour le prochain appel ;
- raison d’un report ;
- demande interne.

## 12.2 Informations affichées

Chaque commentaire contient :

- le nom de l’auteur ;
- la date et l’heure ;
- le contenu du message.

## 12.3 Visibilité

Les commentaires sont visibles par l’équipe concernée par le lead.

Ils restent consultables même lorsque le lead est traité par une autre personne.

## 12.4 Bonnes pratiques

Un bon commentaire doit être :

- court ;
- factuel ;
- compréhensible sans explication orale ;
- utile pour la prochaine action ;
- distinct du résultat officiel d’un appel.

Exemple recommandé :

```text
Le prospect préfère être rappelé après 16 h.
La décision doit être validée avec son associé.
```

Exemple à éviter :

```text
À voir.
```

## 12.5 Commentaires et historique

Un commentaire apparaît également dans la chronologie du lead.

Il ne remplace pas :

- un résultat d’appel ;
- une planification ;
- un changement d’étape ;
- la validation d’un devis ;
- la clôture d’une opportunité.

---

# 13. Historique chronologique

## 13.1 Objectif

L’historique permet de comprendre tout le parcours du lead sans reconstituer manuellement les événements.

## 13.2 Événements visibles

La chronologie peut afficher :

- création du lead ;
- appel effectué ;
- résultat de l’appel ;
- tentative NRP ;
- passage sur messagerie ;
- commentaire ;
- devis créé ;
- devis envoyé ;
- message envoyé ;
- relance préparée ;
- rappel planifié ;
- rendez-vous planifié ;
- réponse client reçue ;
- évolution commerciale.

## 13.3 Ordre d’affichage

Les événements les plus récents apparaissent en premier.

Ils sont regroupés par période :

```text
Aujourd’hui
Cette semaine
Plus ancien
```

Chaque période peut être ouverte ou refermée.

## 13.4 Détail d’un événement

Un événement peut contenir :

- un titre ;
- une description ;
- sa date et son heure ;
- le résultat ;
- le canal utilisé ;
- une durée ;
- le numéro du devis ;
- le montant ;
- le type de rendez-vous ;
- le nombre de tentatives NRP.

---

# 14. Badges automatiques

## 14.1 Objectif

Les badges automatiques signalent une situation importante sans demander d’action de classement à l’utilisateur.

Ils évoluent lorsque la situation du lead évolue.

## 14.2 Badges disponibles

| Badge                       | Signification                                     |
| --------------------------- | ------------------------------------------------- |
| **Prioritaire**             | Lead à fort potentiel ou marqué comme prioritaire |
| **NRP 2×**                  | Deux tentatives sans réponse ont été enregistrées |
| **Messagerie**              | Le dernier appel a abouti sur la messagerie       |
| **Numéro non attribué**     | Le numéro doit être corrigé ou remplacé           |
| **RDV découverte**          | Un rendez-vous de découverte est planifié         |
| **RDV en approche**         | Un rendez-vous commercial est planifié            |
| **RDV closing en approche** | Un rendez-vous de décision est planifié           |
| **Relance J+x à valider**    | Une échéance configurée attend une validation      |
| **Relance J+x prévue**       | Une échéance future est déjà planifiée             |
| **Relance J+x envoyée**      | Une étape du cycle a été envoyée                   |
| **Cycle de relance terminé** | Toutes les étapes sont traitées sans réponse       |
| **Réponse reçue**           | Une réponse client doit être traitée              |
| **Devis prêt**              | Le devis peut être envoyé                         |
| **Devis à compléter**       | Le devis n’est pas encore finalisé                |
| **En retard**               | L’échéance de l’action est dépassée               |

## 14.3 Règles

- Un badge automatique ne doit pas être supprimé manuellement.
- Il disparaît lorsque sa condition n’est plus vraie.
- Plusieurs badges peuvent être affichés en même temps.
- Les cartes compactes montrent les badges les plus utiles.
- La fiche détaillée montre la liste complète.

---

# 15. Badges personnalisés

## 15.1 Objectif

Les badges personnalisés permettent à l’équipe d’ajouter une information métier propre à son organisation.

Exemples :

```text
Décideur identifié
Budget validé
À revoir en équipe
VIP
Partenaire
Urgence voyage
Documents manquants
```

## 15.2 Création

Depuis la fiche du lead :

```text
[ Ajouter un badge ]
        ↓
[ Créer un badge personnalisé ]
        ↓
Nom + couleur
        ↓
[ Créer et ajouter ]
```

## 15.3 Attribution et retrait

Un badge personnalisé existant peut être ajouté à une carte ou retiré de cette carte.

Le retrait du badge d’un lead ne doit pas modifier les autres leads qui utilisent le même badge.

## 15.4 Règles de nommage

Le nom doit décrire un état clair.

Recommandé :

```text
Budget validé
Décideur absent
Pièce d’identité reçue
```

À éviter :

```text
Important
Divers
À voir
Test
```

## 15.5 Règles de couleur recommandées

| Couleur        | Usage conseillé              |
| -------------- | ---------------------------- |
| Rouge          | Blocage ou risque            |
| Orange / jaune | Vigilance ou action attendue |
| Vert           | Avancement positif           |
| Bleu / cyan    | Information ou rendez-vous   |
| Violet         | Contexte particulier         |
| Gris           | Information neutre           |

La couleur ne doit jamais être la seule information : le texte du badge doit rester explicite.

---

# 16. Score, priorité et badges

Ces trois notions sont différentes.

## 16.1 Score

Le score représente le potentiel commercial du lead sur une échelle de 0 à 100.

Il aide à comparer les opportunités.

## 16.2 Priorité

La priorité est une décision opérationnelle.

Un lead prioritaire :

- est plus visible ;
- peut remonter dans Mes actions ;
- apparaît lorsque le filtre Prioritaires est activé.

## 16.3 Badge

Un badge explique une situation précise.

Exemple :

```text
Score      : 88/100
Priorité   : oui
Badges     : Réponse reçue · RDV closing en approche
```

Le score mesure le potentiel.

La priorité indique l’attention à donner.

Les badges expliquent le contexte.

---

# 17. Actions principales et secondaires

## 17.1 Action principale

L’action principale correspond à la prochaine décision recommandée.

Elle est visible directement sur la carte et dans la fiche.

## 17.2 Actions secondaires

Le menu `…` peut proposer :

- appeler ;
- envoyer un e-mail ;
- envoyer un message ;
- planifier un RDV ;
- créer ou modifier un devis ;
- reporter un rappel ;
- télécharger un devis ;
- consulter le suivi ;
- voir l’historique ;
- ouvrir la fiche ;
- classer comme perdu.

## 17.3 Règle de cohérence

Une action secondaire ne doit pas contredire une action déjà en cours.

Si le lead est traité par un autre utilisateur, les actions opérationnelles sont verrouillées.

---

# 18. Workflow d’un nouveau lead

## 18.1 Arrivée

```text
Pipeline    : Nouveaux
Mes actions : Aujourd’hui ou À traiter maintenant
Action      : Prendre en charge
```

Un lead prioritaire est placé plus haut dans la file de travail.

## 18.2 Prise en charge

L’utilisateur lance le traitement puis confirme la prise en charge.

Le lead entre en qualification.

```text
Pipeline    : Intéressés / En qualification
Action      : Appeler
```

## 18.3 Prochaines possibilités

Après le premier échange :

```text
Continuer la qualification
Créer un devis
Planifier un rappel
Planifier un RDV
Classer comme perdu
```

---

# 19. Workflow d’appel

## 19.1 Lancement

L’utilisateur clique sur :

```text
[ Appeler ]
ou
[ Appeler maintenant ]
```

Le lead passe automatiquement en traitement s’il était disponible.

L’action est accessible depuis **Mes actions**, la fiche du lead et les cartes
de la vue **Pipeline commercial**. Quel que soit le point d’entrée, Monetiq
Flow applique le mode de téléphonie configuré pour le projet actif.

## 19.2 Softphone de démonstration

Lorsque le projet utilise le softphone de démonstration, une interface visuelle
s’ouvre avec le numéro du prospect. Elle simule la sonnerie, la connexion et la
durée, mais n’émet aucun appel réel. Après avoir raccroché, Monetiq Flow affiche
le formulaire de résultat d’appel.

## 19.3 Mode casque avec enregistrement navigateur

Lorsque l’enregistrement navigateur est activé pour le projet, une fenêtre
d’enregistrement s’ouvre. Ce mode est prévu pour Chrome ou Edge sur ordinateur.

Le commercial doit :

1. informer son interlocuteur de l’enregistrement ;
2. cliquer sur **Autoriser et enregistrer** ;
3. autoriser le microphone ;
4. choisir l’onglet ou le logiciel utilisé pour l’appel et partager son audio ;
5. vérifier que **Microphone** et **Audio partagé** sont indiqués comme actifs ;
6. lancer l’appel dans l’outil sélectionné ;
7. cliquer sur **Appel terminé** à la fin de l’échange.

L’enregistrement commence dès que les sources sont autorisées. Les quelques
secondes de silence avant la prise d’appel peuvent rester dans le fichier : ce
choix évite les faux déclenchements et garantit que le début de la conversation
n’est pas perdu.

Le microphone enregistre la voix du commercial. L’audio partagé enregistre la
voix distante entendue dans le casque. Si une autorisation est refusée, l’appel
peut continuer sans enregistrement et son résultat reste saisissable.

Si le lead n’a pas encore d’identifiant exploitable au moment de l’appel, Monetiq Flow conserve quand même l’audio localement et permet de qualifier l’appel sans blocage. L’envoi serveur est tenté uniquement quand le lead peut être rattaché correctement.

Après l’arrêt, le fichier est sauvegardé dans un stockage privé et rattaché
à l’interaction correspondante. Il est consultable depuis l’historique du
lead par les utilisateurs autorisés sur le projet et supprimé automatiquement
après 90 jours.

## 19.4 Résultats possibles

Après l’appel, un résultat doit être choisi :

```text
A répondu
À recontacter
NRP
Messagerie
Numéro non attribué
Occupé
Mauvais contact
Pas intéressé
```

## 19.5 Si le prospect répond

L’utilisateur choisit la prochaine étape :

```text
Continuer la qualification
Créer un devis
Planifier un rappel
Planifier un RDV
Classer comme perdu
```

## 19.6 Fin de l’action

Après enregistrement du résultat :

1. la chronologie est complétée ;
2. la prochaine action est recalculée ;
3. la carte peut changer de colonne ;
4. l’utilisateur libère le lead lorsqu’il a terminé.
5. l’enregistrement disponible apparaît dans l’historique du lead.

---

# 20. Workflow NRP

NRP signifie **Ne répond pas**.

## 20.1 Première tentative

Après un appel sans réponse :

```text
Résultat : NRP
```

L’utilisateur choisit une nouvelle échéance :

```text
Dans 2 heures
Dans 4 heures
Demain
Après-demain
Choisir une date
```

## 20.2 Effet sur les vues

```text
Pipeline    : À recontacter
Mes actions : selon la date du rappel
Badge       : NRP 1×
```

## 20.3 Tentatives suivantes

À chaque nouvel appel sans réponse, le compteur augmente :

```text
NRP 1×
NRP 2×
NRP 3×
```

La carte indique également la progression :

```text
Tentative NRP : 3/5
```

## 20.4 Limite atteinte

La limite ne doit pas provoquer automatiquement une perte.

L’utilisateur choisit :

```text
Recontacter plus tard
Envoyer un dernier message
Continuer exceptionnellement
Classer comme perdu
```

---

# 21. Workflow « Messagerie »

Lorsque l’appel aboutit sur une messagerie :

```text
Résultat : Messagerie
Badge    : Messagerie
```

L’utilisateur peut :

```text
Rappeler plus tard
Envoyer un e-mail
Envoyer un message
Ne pas reprogrammer
```

Si un rappel est choisi, la carte est repositionnée dans Mes actions selon la nouvelle date.

Le badge NRP ne doit pas remplacer le badge Messagerie lorsque ce résultat est connu.

---

# 22. Workflow « Numéro non attribué »

Lorsqu’un numéro est absent ou invalide :

```text
Action : NUMÉRO À VÉRIFIER
Badge  : Numéro non attribué
```

Le bouton principal devient :

```text
[ Corriger le numéro ]
```

Actions secondaires :

```text
Envoyer un e-mail
Rechercher un autre contact
Ajouter un commentaire
Classer comme perdu
```

Règles :

- ne pas programmer automatiquement un nouvel appel sur le même numéro ;
- vérifier les autres moyens de contact ;
- ajouter un commentaire si une recherche est en cours ;
- ne classer le lead comme perdu qu’après une décision explicite.

---

# 23. Workflow des devis

## 23.1 Devis non créé

```text
Pipeline : Devis à envoyer
Action   : Créer le devis
```

## 23.2 Devis en cours

```text
Action : Devis à compléter
Bouton : Continuer le devis
Badge  : Devis à compléter
```

## 23.3 Devis prêt

```text
Action : Devis à envoyer
Bouton : Envoyer le devis
Badge  : Devis prêt
```

La préparation de l’envoi permet de vérifier :

- le destinataire ;
- l’objet ;
- le message ;
- le document joint.

## 23.4 Après l’envoi

```text
Pipeline : Devis envoyés
Action   : Voir le suivi
```

La carte reste en attente jusqu’à :

- une réponse ;
- une relance ;
- une demande de modification ;
- un rendez-vous ;
- une acceptation ;
- un refus.

---

# 24. Workflow des relances

## 24.1 Apparition

Une relance peut être proposée après l’envoi d’un devis. Le plan est configuré
par projet et les délais ne sont pas imposés par Monetiq Flow.

```text
Projet A : J+1, J+3, J+7
Projet B : J+2, J+10
```

Chaque délai est calculé depuis la date d’envoi initiale du devis. Une relance
« planifiée » est une échéance future déjà enregistrée ; elle ne nécessite pas
encore d’action. À l’heure configurée dans le fuseau du projet, elle devient
« à valider ».

## 24.2 Validation humaine

La carte affiche :

```text
RELANCE J+3 À VALIDER
[ Vérifier et envoyer ]
```

L’utilisateur peut :

```text
Modifier
Valider et envoyer
Reporter
Ignorer
```

## 24.3 Règles

- Le contenu doit être vérifié avant envoi.
- Toute relance à valider est prioritaire et apparaît en tête de liste.
- Une réponse client annule les relances actives devenues inutiles.
- Une opportunité acquise ou perdue ne doit plus être relancée.
- Un report doit créer une nouvelle échéance claire.
- Une étape ignorée exige un motif conservé dans l’historique de la relance.

## 24.4 Après validation

La chronologie indique l’envoi avec le libellé de l’étape. Le lead reste dans
`À relancer` et le devis reste `envoyé` : la relance est une étape commerciale,
pas un nouveau statut juridique du document.

L’étape suivante reste planifiée selon sa propre date. Après la dernière étape,
le badge `Cycle de relance terminé` apparaît ; le lead n’est jamais classé
automatiquement comme perdu.

---

# 25. Workflow d’une réponse client

## 25.1 Apparition

```text
Pipeline    : A répondu
Mes actions : À traiter maintenant
Badge       : Réponse reçue
Action      : Lire et traiter
```

La réponse peut venir de la consultation publique du devis (acceptation ou
refus), ou être signalée par une automatisation lorsqu’elle est reçue par
e-mail. Dans les deux cas, Monetiq Flow utilise la même transition et crée une
interaction `Réponse devis` dans l’historique.

## 25.2 Décisions possibles

Après lecture :

```text
Répondre par e-mail
Modifier le devis
Planifier un rappel
Planifier un RDV
Confirmer l’acceptation
Mettre à relancer
Classer comme perdu
```

## 25.3 Règle de priorité

Une réponse client non traitée est prioritaire sur :

- une relance prévue ;
- un rappel non urgent ;
- un simple suivi de devis ;
- une action future.

## 25.4 Effet sur les relances

Les relances `planifiées`, `à valider` ou `en cours d’envoi` sont annulées dès
que le lead passe à `A répondu`, `Acquis` ou `Perdu`, ou dès que le devis devient
`signé`, `refusé` ou `payé`.

Un même événement reçu deux fois ne crée pas deux interactions : le signalement
de réponse est idempotent lorsque le lead est déjà dans `A répondu`.

---

# 26. Planification des rendez-vous

## 26.1 Types de rendez-vous

Trois types sont disponibles.

### RDV découverte

Objectif :

- comprendre le besoin ;
- identifier les attentes ;
- qualifier le budget et le calendrier ;
- identifier les décideurs.

Badge :

```text
RDV découverte
```

### RDV

Objectif :

- poursuivre un échange commercial ;
- présenter une solution ;
- valider un point intermédiaire ;
- coordonner la prochaine étape.

Badge :

```text
RDV en approche
```

### RDV closing

Objectif :

- prendre une décision finale ;
- confirmer les dernières conditions ;
- obtenir un accord ;
- préparer une décision sur le devis.

Badge :

```text
RDV closing en approche
```

## 26.2 Planification

L’utilisateur choisit :

1. le type de rendez-vous ;
2. la date ;
3. l’heure.

Le rendez-vous apparaît dans Mes actions selon son échéance.

## 26.3 Avant le rendez-vous

La carte affiche :

```text
RDV À PRÉPARER
[ Préparer le RDV ]
```

La préparation doit permettre de vérifier :

- l’objectif ;
- les informations déjà connues ;
- les échanges précédents ;
- le devis éventuel ;
- les points de décision ;
- les commentaires de l’équipe.

## 26.4 Reporter un rendez-vous

Un report remplace l’ancienne échéance par une nouvelle date.

La chronologie doit conserver la trace du changement.

## 26.5 Après un RDV découverte

Possibilités :

```text
Continuer la qualification
Créer un devis
Planifier un nouveau RDV
Programmer un rappel
Classer comme perdu
```

## 26.6 Après un RDV standard

Possibilités :

```text
Envoyer ou modifier un devis
Planifier une relance
Planifier un RDV closing
Programmer un rappel
Classer comme perdu
```

## 26.7 Après un RDV closing

Possibilités :

```text
Confirmer l’accord
Modifier le devis
Planifier une dernière étape
Programmer un rappel
Classer comme perdu
```

---

# 27. Workflow d’une opportunité acquise

Une opportunité devient acquise lorsqu’un accord commercial est confirmé.

```text
Pipeline : Acquis
Action   : Démarrer la suite
```

Règles :

- les rappels commerciaux ordinaires sont arrêtés ;
- les relances de devis ne sont plus proposées ;
- l’historique reste disponible ;
- les commentaires restent disponibles ;
- les informations utiles restent consultables.

---

# 28. Workflow d’une opportunité perdue

Une opportunité ne doit être classée comme perdue qu’après une décision explicite.

Exemples de motifs :

- refus du prospect ;
- budget incompatible ;
- besoin annulé ;
- coordonnées définitivement invalides ;
- aucune suite après le nombre de tentatives décidé ;
- concurrence retenue ;
- projet reporté sans date.

```text
Pipeline : Perdus
Action   : Voir l’historique
```

Le motif doit être compréhensible dans la chronologie ou dans un commentaire.

---

# 29. Règles de collaboration

## 29.1 Avant d’agir

1. vérifier si la carte est déjà en traitement ;
2. lire la prochaine action ;
3. consulter les badges ;
4. ouvrir la fiche si le contexte est insuffisant ;
5. lire les commentaires récents.

## 29.2 Pendant l’action

1. conserver le traitement du lead ;
2. effectuer une seule action cohérente ;
3. enregistrer le résultat réel ;
4. planifier la prochaine étape si nécessaire ;
5. ajouter un commentaire uniquement pour le contexte complémentaire.

## 29.3 Après l’action

1. vérifier la nouvelle étape du Pipeline ;
2. vérifier la nouvelle colonne de Mes actions ;
3. vérifier les badges ;
4. compléter un commentaire de transmission si nécessaire ;
5. libérer le lead.

---

# 30. Routine quotidienne recommandée

## 30.1 Début de journée

Ordre recommandé :

```text
1. En retard
2. Réponses clients
3. À traiter maintenant
4. Nouveaux leads prioritaires
5. Actions prévues aujourd’hui
6. Préparation des rendez-vous
7. Prochainement
```

## 30.2 Pendant la journée

- Actualiser la vue après une absence prolongée.
- Utiliser les compteurs pour se concentrer sur un type d’action.
- Libérer les cartes terminées.
- Vérifier les commentaires avant une reprise de traitement.
- Ne pas repousser une action sans lui donner une nouvelle date.

## 30.3 Fin de journée

Vérifications :

- aucune carte personnelle inutilement verrouillée ;
- aucun rappel important sans date ;
- aucune réponse client laissée sans décision ;
- aucun devis prêt oublié ;
- aucune relance validée mais non traitée ;
- les rendez-vous du lendemain sont préparés.

---

# 31. Utilisation recommandée par un responsable commercial

Le responsable peut utiliser le Pipeline pour :

- observer la répartition des leads ;
- repérer une accumulation dans une étape ;
- identifier les opportunités sans progression ;
- analyser les leads acquis et perdus ;
- préparer les points de suivi.

Il peut utiliser Mes actions pour :

- vérifier le volume d’actions en retard ;
- identifier les réponses non traitées ;
- repérer les relances en attente ;
- contrôler la charge d’appels ;
- vérifier les traitements en cours.

Les commentaires et l’historique permettent de comprendre une situation avant d’intervenir.

---

# 32. Cas particuliers

## 32.1 Une carte est verrouillée depuis longtemps

- vérifier le nom affiché ;
- consulter les derniers événements ;
- ajouter un commentaire si une information doit être transmise ;
- demander à la personne concernée de libérer la carte ;
- ne pas exécuter une action concurrente.

## 32.2 Une carte n’a pas d’action visible

Cela peut être normal si le lead est acquis ou perdu.

Dans les autres cas :

- ouvrir la fiche ;
- vérifier l’étape commerciale ;
- vérifier les coordonnées ;
- vérifier qu’une prochaine date a été choisie.

## 32.3 Plusieurs badges semblent contradictoires

Les badges automatiques décrivent la situation courante.

Les badges personnalisés doivent être vérifiés et retirés lorsqu’ils ne sont plus pertinents.

Exemple :

```text
Badge automatique : Réponse reçue
Badge personnalisé : En attente client
```

Le badge personnalisé doit être retiré si la réponse met fin à l’attente.

## 32.4 Une échéance est dépassée mais l’action a été effectuée

Le résultat de l’action doit être enregistré.

Un simple commentaire ne suffit pas à terminer une action planifiée.

## 32.5 Le prospect demande un rappel sans heure précise

Une date et une heure doivent être choisies pour éviter une carte sans position temporelle claire.

---

# 33. Exemple complet de parcours

```text
1. Un nouveau lead arrive.
   Pipeline : Nouveaux
   Mes actions : Aujourd’hui
   Action : Prendre en charge

2. Le lead est prioritaire.
   Badge : Prioritaire
   Mes actions : À traiter maintenant

3. Léa démarre le traitement.
   Les autres utilisateurs voient :
   « En traitement par Léa »

4. Léa appelle le prospect.
   Résultat : NRP
   Rappel : dans 4 heures

5. La carte évolue.
   Pipeline : À recontacter
   Mes actions : Aujourd’hui
   Badge : NRP 1×

6. Quatre heures plus tard, Léa rappelle.
   Résultat : A répondu
   Prochaine étape : créer un devis

7. La carte évolue.
   Pipeline : Devis à envoyer
   Action : Créer le devis
   Badge : Devis à compléter

8. Le devis est finalisé.
   Action : Envoyer le devis
   Badge : Devis prêt

9. Le devis est envoyé.
   Pipeline : Devis envoyés
   Action : Voir le suivi

10. Une relance configurée arrive à échéance.
    Pipeline : À relancer
    Action : Vérifier et envoyer
    Badge : Relance J+3 à valider

11. Avant la relance, le client répond.
    Pipeline : A répondu
    Mes actions : À traiter maintenant
    Badge : Réponse reçue

12. Le client demande un rendez-vous.
    Type : RDV closing
    Date : demain à 14 h
    Badge : RDV closing en approche

13. Le lendemain, la carte apparaît dans Aujourd’hui,
    puis dans À traiter maintenant à l’approche du rendez-vous.

14. Le rendez-vous aboutit à un accord.
    Pipeline : Acquis

15. Léa ajoute un commentaire de transmission,
    vérifie l’historique et libère le lead.
```

---

# 34. Tableau de décision rapide

| Situation                  | Action principale   | Pipeline                      | Badge principal           |
| -------------------------- | ------------------- | ----------------------------- | ------------------------- |
| Lead reçu                  | Prendre en charge   | Nouveaux                      | Prioritaire si nécessaire |
| Qualification à poursuivre | Appeler             | Intéressés / En qualification | Prioritaire éventuel      |
| Appel sans réponse         | Appeler maintenant  | À recontacter                 | NRP n×                    |
| Messagerie                 | Appeler maintenant  | À recontacter                 | Messagerie                |
| Numéro invalide            | Corriger le numéro  | Étape actuelle                | Numéro non attribué       |
| Devis absent               | Créer le devis      | Devis à envoyer               | Devis à compléter         |
| Devis incomplet            | Continuer le devis  | Devis à envoyer               | Devis à compléter         |
| Devis prêt                 | Envoyer le devis    | Devis à envoyer               | Devis prêt                |
| Devis envoyé               | Voir le suivi       | Devis envoyés                 | Selon le contexte         |
| Relance future             | Consulter l’échéance | À relancer                   | Relance J+x prévue        |
| Relance à valider          | Vérifier et envoyer | À relancer                    | Relance J+x à valider     |
| Réponse reçue              | Lire et traiter     | A répondu                     | Réponse reçue             |
| RDV planifié               | Préparer le RDV     | Étape actuelle                | Badge du type de RDV      |
| Vente gagnée               | Démarrer la suite   | Acquis                        | Selon le contexte         |
| Vente perdue               | Voir l’historique   | Perdus                        | Selon le motif            |

---

# 35. Résumé opérationnel

## Mes actions

```text
En retard
À traiter maintenant
Aujourd’hui
Prochainement
```

## Pipeline commercial

```text
Nouveaux
Intéressés / En qualification
Devis à envoyer
À recontacter
Devis envoyés
A répondu
À relancer
Acquis
Perdus
```

## Principes à retenir

```text
Le Pipeline indique où en est le lead.
Mes actions indique quoi faire et quand.
Une carte affiche une seule action principale.
Les badges expliquent rapidement le contexte.
Le traitement évite les actions simultanées.
Les commentaires facilitent la collaboration.
L’historique raconte le parcours complet.
Une action terminée doit produire une prochaine étape claire.
Le lead doit être libéré lorsque le traitement est terminé.
```
