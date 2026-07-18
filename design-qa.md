# Design QA — restauration visuelle du dashboard

- Source visual truth: première capture du dashboard fournie par l’utilisateur dans la conversation (1918 × 977).
- Implementation screenshot: `frontend/.visual-qa/dashboard-lato-desktop.png`.
- Viewport: 1918 × 977, desktop, facteur d’échelle 1.
- State: espace client avec deux projets. Les états de données en erreur sont volontairement hors périmètre à la demande de l’utilisateur.

## Full-view comparison evidence

- La sidebar retrouve sa largeur CSS d’origine de 324 px et la densité visuelle de la capture de référence.
- La palette existante est conservée: fond bleu nuit, séparateurs bleus, sélection de projet bleu électrique et textes secondaires bleu-gris.
- La typographie globale est de nouveau Lato; les variantes 400 et 700 sont servies localement, sans dépendance réseau.
- Les liens de navigation ne présentent plus le soulignement natif du navigateur.

## Focused region comparison evidence

- Sidebar, navigation et profil: famille Lato, poids, couleurs, alignements et états sélectionnés contrôlés sur la capture finale.
- En-tête et titre du dashboard: hiérarchie et contraste contrôlés à la même résolution que la référence.
- Aucun contrôle de données ou composant métier n’a été modifié pendant cette passe visuelle.

## Findings

- Aucun écart P0, P1 ou P2 restant dans le périmètre demandé.
- Fonts and typography: Lato 400/700 restaurée globalement et sur le login; antialiasing explicite; fallback Helvetica/Arial conservé.
- Spacing and layout rhythm: aucune dimension du dashboard n’a été changée; le layout de référence est préservé.
- Colors and visual tokens: les couleurs du dashboard sont identiques aux valeurs précédentes du dépôt; aucune nouvelle palette n’a été introduite.
- Image quality and asset fidelity: logo existant inchangé.
- Copy and content: libellés métier et données inchangés par cette correction.

## Comparison history

1. Constat initial: le remplacement de l’ancienne feuille du login avait supprimé le chargement global de Lato; le navigateur affichait une police de secours. Les liens du menu conservaient également leur soulignement natif.
2. Correction: ajout de Lato 400/700 en fichiers locaux, application globale et sur le login, puis suppression du soulignement des liens de navigation.
3. Vérification finale: capture du dashboard en 1918 × 977; aucun écart P0/P1/P2 restant dans le périmètre typographie/couleurs.

## Implementation checklist

- [x] Restaurer Lato globalement.
- [x] Rendre les fontes indépendantes du réseau.
- [x] Conserver la palette originale du dashboard.
- [x] Restaurer l’apparence des liens du menu.
- [x] Vérifier lint, build et rendu desktop.

## Follow-up polish

- Aucun suivi nécessaire pour cette correction.

final result: passed
