export type HelpCategoryId =
  | "demarrer"
  | "actions"
  | "leads"
  | "pipeline"
  | "devis"
  | "agenda"
  | "repere";

export type HelpCapture = {
  src: string;
  alt: string;
  label: string;
};

export type HelpArticle = {
  id: string;
  categoryId: HelpCategoryId;
  title: string;
  summary: string;
  objective: string;
  prerequisites?: string;
  keywords: string[];
  steps: string[];
  expected: string;
  tip?: string;
  mobileNote?: string;
  appPath?: string;
  appLabel?: string;
  nextArticleId?: string;
  captures: HelpCapture[];
  isManagerResource?: boolean;
};

export const helpCategories: Array<{
  id: HelpCategoryId;
  label: string;
  description: string;
}> = [
  {
    id: "demarrer",
    label: "Bien démarrer",
    description: "Se repérer dès la première connexion.",
  },
  {
    id: "actions",
    label: "Mes actions",
    description: "Traiter les priorités, appels et rappels.",
  },
  {
    id: "leads",
    label: "Suivre les leads",
    description: "Qualifier une opportunité et collaborer.",
  },
  {
    id: "pipeline",
    label: "Pipeline commercial",
    description: "Lire les colonnes et faire avancer un lead.",
  },
  {
    id: "devis",
    label: "Gérer les devis",
    description: "Créer, envoyer et suivre une proposition.",
  },
  {
    id: "agenda",
    label: "Agenda & relances",
    description: "Préparer les rendez-vous et valider les relances.",
  },
  {
    id: "repere",
    label: "Repères rapides",
    description: "Adopter la bonne routine et savoir vers qui se tourner.",
  },
];

export const helpArticles: HelpArticle[] = [
  {
    id: "prise-en-main",
    categoryId: "demarrer",
    title: "Prendre en main votre espace commercial",
    summary: "Sélectionnez votre projet puis retrouvez les outils utiles à votre journée.",
    objective: "Arriver sur le bon projet et comprendre où chercher chaque information.",
    prerequisites: "Vous disposez de vos identifiants Monetiq Flow.",
    keywords: ["connexion", "projet", "navigation", "premiere connexion"],
    steps: [
      "Connectez-vous avec l’adresse e-mail professionnelle qui vous a été communiquée.",
      "Dans la barre latérale, vérifiez le nom affiché sous « Projet actif ».",
      "Si vous travaillez sur plusieurs projets, cliquez sur le projet puis choisissez le bon espace.",
      "Ouvrez « Mes actions » : c’est votre point de départ quotidien.",
    ],
    expected: "Vous consultez uniquement les leads, rendez-vous et devis liés au projet choisi.",
    tip: "Avant de saisir ou d’envoyer une information, vérifiez toujours le projet actif.",
    mobileNote: "Sur mobile, ouvrez d’abord la navigation pour changer de projet ou de rubrique.",
    appPath: "/commercial/dashboard",
    appLabel: "Ouvrir Mes actions",
    nextArticleId: "priorites-du-jour",
    captures: [
      {
        src: "/help-captures/prise-en-main-desktop.png",
        alt: "Capture du tableau de bord commercial montrant la navigation et le projet actif",
        label: "Capture bureau",
      },
    ],
  },
  {
    id: "priorites-du-jour",
    categoryId: "actions",
    title: "Traiter vos priorités du jour",
    summary: "Utilisez Mes actions pour savoir quoi faire maintenant et dans quel ordre.",
    objective: "Commencer la journée par les actions qui ont le plus d’impact commercial.",
    keywords: ["priorite", "retard", "mes actions", "aujourd hui", "filtre"],
    steps: [
      "Ouvrez « Mes actions » et consultez d’abord la colonne « En retard ».",
      "Traitez ensuite « À traiter maintenant », puis les actions prévues aujourd’hui.",
      "Utilisez les compteurs et filtres pour isoler les appels, devis, relances ou réponses clients.",
      "Ouvrez la carte du lead avant d’agir si vous avez besoin du contexte ou de l’historique.",
    ],
    expected: "Chaque action terminée est enregistrée et la prochaine action utile remonte dans votre file.",
    tip: "Ne déplacez pas une carte pour la ranger : confirmez toujours l’événement commercial réalisé.",
    appPath: "/commercial/dashboard",
    appLabel: "Voir Mes actions",
    nextArticleId: "traiter-un-appel",
    captures: [
      {
        src: "/help-captures/priorites-du-jour-desktop.png",
        alt: "Capture de Mes actions avec les priorités du jour et les cartes en retard",
        label: "Capture bureau",
      },
    ],
  },
  {
    id: "traiter-un-appel",
    categoryId: "actions",
    title: "Appeler un prospect et enregistrer le résultat",
    summary: "Lancez l’appel depuis Mes actions ou le Pipeline, enregistrez l’échange si le projet le permet, puis qualifiez son résultat.",
    objective: "Faire évoluer le parcours du lead à partir d’un échange réellement effectué.",
    prerequisites: "Pour l’enregistrement avec un casque, utilisez Chrome ou Edge sur ordinateur et informez votre interlocuteur avant de commencer.",
    keywords: ["appel", "nrp", "rappel", "telephone", "resultat appel", "enregistrement", "casque", "audio", "pipeline"],
    steps: [
      "Depuis Mes actions, la fiche lead ou une carte du Pipeline commercial, cliquez sur « Appeler ».",
      "Si Ringover est activé pour le projet, utilisez le dialer intégré. Sinon, cliquez sur « Autoriser et enregistrer » dans la fenêtre d’enregistrement.",
      "Autorisez le microphone, choisissez l’onglet ou le logiciel d’appel et activez le partage de son audio. Les indicateurs « Microphone » et « Audio partagé » deviennent verts lorsque les deux voix peuvent être enregistrées.",
      "Dès que les sources sont autorisées, l’enregistrement et le chronomètre commencent. Démarrez alors l’appel dans votre outil ; les quelques secondes de silence avant la réponse sont conservées sans empêcher l’enregistrement.",
      "À la fin, cliquez sur « Appel terminé ». En cas de refus d’autorisation ou si le lead n’a pas encore un identifiant exploitable, vous pouvez poursuivre sans envoi serveur et qualifier quand même l’appel.",
      "Choisissez ensuite le résultat qui correspond à la situation : réponse, absence de réponse, numéro incorrect ou rappel demandé.",
      "Si le prospect demande un rappel, indiquez une date et une heure précises.",
      "Ajoutez un commentaire bref avec l’information qui aidera le prochain commercial à reprendre le dossier.",
      "Retrouvez l’enregistrement dans l’historique du lead après la sauvegarde du résultat, lorsqu’un envoi serveur a été possible.",
    ],
    expected: "Le résultat et, lorsqu’il existe, l’enregistrement sont rattachés au bon lead ; la carte rejoint ensuite l’étape pertinente du Pipeline.",
    tip: "Dans Chrome ou Edge, cochez toujours « Partager également l’audio de l’onglet ». Un casque seul ne permet pas au microphone de capter la voix distante.",
    mobileNote: "L’enregistrement des deux voix n’est pas pris en charge sur mobile. Vous pouvez toujours saisir le résultat de l’appel.",
    appPath: "/commercial/dashboard",
    appLabel: "Traiter un appel",
    nextArticleId: "suivre-un-lead",
    captures: [
      {
        src: "/help-captures/traiter-un-appel-desktop.png",
        alt: "Capture de l’action d’appel avec le résultat de l’appel et le commentaire de suivi",
        label: "Capture bureau",
      },
    ],
  },
  {
    id: "suivre-un-lead",
    categoryId: "leads",
    title: "Lire et suivre la fiche d’un lead",
    summary: "Centralisez le contexte, les interactions et le statut d’une opportunité.",
    objective: "Prendre une décision en connaissant l’historique complet du prospect.",
    keywords: ["lead", "prospect", "fiche", "historique", "pipeline", "commentaire"],
    steps: [
      "Ouvrez « Leads » ou sélectionnez une carte dans le Pipeline commercial.",
      "Vérifiez les coordonnées, la qualification, le score et le potentiel du prospect.",
      "Lisez les derniers commentaires et interactions avant de contacter le prospect.",
      "Ajoutez votre commentaire puis réalisez l’action proposée depuis la fiche.",
    ],
    expected: "La fiche explique clairement la dernière action réalisée et la prochaine étape attendue.",
    tip: "Le Pipeline indique l’étape de vente ; Mes actions indique ce que vous devez faire maintenant.",
    appPath: "/commercial/leads",
    appLabel: "Ouvrir les Leads",
    nextArticleId: "comprendre-le-pipeline-commercial",
    captures: [
      {
        src: "/help-captures/suivre-un-lead-desktop.png",
        alt: "Capture de la fiche lead avec historique, commentaires et actions",
        label: "Capture bureau",
      },
    ],
  },
  {
    id: "comprendre-le-pipeline-commercial",
    categoryId: "pipeline",
    title: "Comprendre la vue Pipeline commercial",
    summary: "Lisez les colonnes du Pipeline pour savoir où se trouve chaque opportunité et quelle action faire ensuite.",
    objective: "Lire le Pipeline comme un tableau de bord commercial et repérer rapidement les leads à traiter.",
    keywords: ["pipeline", "kanban", "colonne", "lead", "opportunité", "stage", "qualifier"],
    steps: [
      "Ouvrez la vue « Pipeline commercial » depuis le tableau de bord.",
      "Lisez chaque colonne comme une étape du parcours commercial : nouveau, qualification, devis, relance, acquis ou perdu.",
      "Ouvrez une carte pour voir le score, les derniers échanges et l’action recommandée.",
      "Repérez si le lead doit être appelé, déplacé, converti en devis ou relancé.",
      "Utilisez le Pipeline pour suivre l’avancement, pas pour remplacer Mes actions.",
    ],
    expected: "Vous savez en une lecture où se situe chaque lead et quelle est la prochaine étape utile.",
    tip: "Le Pipeline montre l’état du dossier ; Mes actions montre le travail du jour. Les deux vues sont complémentaires.",
    appPath: "/commercial/dashboard?view=pipeline",
    appLabel: "Ouvrir le pipeline",
    nextArticleId: "utiliser-modele-devis",
    captures: [
      {
        src: "/help-captures/pipeline-commercial-debut-desktop.png",
        alt: "Début du Pipeline commercial avec les étapes Nouveaux, Qualification, Devis à envoyer et À recontacter",
        label: "Début du Pipeline",
      },
      {
        src: "/help-captures/pipeline-commercial-suite-desktop.png",
        alt: "Suite du Pipeline commercial avec les étapes Devis envoyés, A répondu, À relancer, Acquis et Perdus",
        label: "Suite du Pipeline",
      },
    ],
  },
  {
    id: "creer-et-envoyer-un-devis",
    categoryId: "devis",
    title: "Créer et envoyer un devis",
    summary: "Préparez une proposition cohérente, vérifiez-la, puis envoyez-la au prospect.",
    objective: "Envoyer un devis complet et traçable depuis le dossier commercial.",
    prerequisites: "Le prospect et son besoin ont été qualifiés ; les éléments à chiffrer sont connus.",
    keywords: ["devis", "proposition", "envoyer", "paiement", "signature", "prix"],
    steps: [
      "Depuis l’action « Créer le devis » ou la fiche lead, démarrez une nouvelle proposition.",
      "Renseignez les lignes, quantités, prix et conditions prévus pour le prospect.",
      "Prévisualisez le document et contrôlez le destinataire, les montants et les mentions avant envoi.",
      "Envoyez le devis, puis programmez ou confirmez la prochaine action de suivi.",
    ],
    expected: "Le devis est associé au lead et son état peut ensuite être suivi dans le parcours commercial.",
    tip: "Un devis prêt mais non envoyé reste une action à traiter : ne considérez pas l’étape terminée avant la confirmation d’envoi.",
    appPath: "/commercial/devis",
    appLabel: "Ouvrir les devis",
    nextArticleId: "envoyer-un-devis-variables-pieces-jointes",
    captures: [
      {
        src: "/help-captures/creer-et-envoyer-un-devis-desktop.png",
        alt: "Capture du studio de devis avec les lignes de prestations et l’aperçu PDF",
        label: "Capture bureau",
      },
      {
        src: "/help-captures/creer-et-envoyer-un-devis-zoom.png",
        alt: "Capture rapprochée de la zone de prévisualisation et des montants du devis",
        label: "Zoom procédure",
      },
    ],
  },
  {
    id: "utiliser-modele-devis",
    categoryId: "devis",
    title: "Utiliser un modèle de devis",
    summary: "Partez d’un modèle validé pour garder un devis homogène et gagner du temps.",
    objective: "Démarrer chaque devis avec la bonne base de mise en page, d’émetteur et de conditions.",
    keywords: ["modele devis", "template", "devis", "mise en page", "studio", "defaut"],
    steps: [
      "Ouvrez la création d’un devis depuis le dossier du lead ou la vue Devis.",
      "Vérifiez le modèle sélectionné dans le sélecteur du studio.",
      "Si le mauvais modèle apparaît, ouvrez les paramètres pour choisir le bon modèle par défaut.",
      "Conservez les informations d’émetteur, la TVA, la validité et le pied de page validés par l’équipe.",
      "Complétez uniquement les prestations propres au prospect avant l’aperçu final.",
    ],
    expected: "Le devis démarre sur une base propre et toutes les mentions communes restent cohérentes.",
    tip: "Ne recréez pas l’en-tête à la main à chaque dossier : partez toujours du modèle validé du projet.",
    appPath: "/commercial/devis",
    appLabel: "Ouvrir les devis",
    nextArticleId: "creer-et-envoyer-un-devis",
    captures: [
      {
        src: "/help-captures/creer-et-envoyer-un-devis-desktop.png",
        alt: "Studio de création d’un devis avec le modèle sélectionné en haut de l’écran",
        label: "Modèle sélectionné",
      },
    ],
  },
  {
    id: "envoyer-un-devis-variables-pieces-jointes",
    categoryId: "devis",
    title: "Envoyer un devis avec ses variables et ses pièces jointes",
    summary: "Contrôlez les données automatiques, le lien sécurisé et les documents ajoutés avant l’envoi.",
    objective: "Envoyer au bon prospect un message complet dont toutes les variables sont renseignées.",
    prerequisites: "Le devis est créé et rattaché au bon lead.",
    keywords: ["envoyer devis", "variables", "lien public", "piece jointe", "email", "quote number", "client name"],
    steps: [
      "Depuis la carte du lead ou le suivi du devis, ouvrez l’action d’envoi.",
      "Vérifiez le destinataire et l’objet du message.",
      "Dans « Variables du message », contrôlez que le numéro du devis, le nom du client, le lien public et le nom de l’émetteur sont marqués « Remplie ».",
      "Dans « Lien du devis en ligne », utilisez « Prévisualiser » si vous souhaitez contrôler la page que verra le client.",
      "Ajoutez uniquement les pièces jointes nécessaires. Le devis reste accessible automatiquement depuis son lien sécurisé.",
      "Affichez l’aperçu final, relisez le message puis cliquez sur « Envoyer le devis ».",
    ],
    expected: "Le prospect reçoit un message personnalisé, un lien fonctionnel vers le devis et les éventuelles pièces jointes choisies.",
    tip: "N’envoyez jamais un message contenant une variable vide ou le texte technique entre doubles accolades.",
    appPath: "/commercial/devis",
    appLabel: "Ouvrir les devis",
    nextArticleId: "planifier-un-rendez-vous",
    captures: [
      {
        src: "/help-captures/envoi-devis-variables-desktop.png",
        alt: "Fenêtre d’envoi du devis montrant les quatre variables du message renseignées",
        label: "Variables du message",
      },
      {
        src: "/help-captures/envoi-devis-lien-pieces-jointes-desktop.png",
        alt: "Fenêtre d’envoi montrant le lien sécurisé du devis et la zone d’ajout de pièces jointes",
        label: "Lien et pièces jointes",
      },
    ],
  },
  {
    id: "creer-modele-devis",
    categoryId: "devis",
    title: "Créer, dupliquer et mettre en page un modèle de devis",
    summary: "Gérez plusieurs modèles puis composez leurs pages dans le Studio de devis.",
    objective: "Mettre à disposition de l’équipe un modèle de devis stable, cohérent et adapté à la charte du projet.",
    prerequisites: "Réservé au responsable commercial ou à la personne qui gère les paramètres du projet.",
    keywords: ["modele devis", "parametres", "responsable", "charte", "mise en page", "studio", "dupliquer", "par défaut"],
    steps: [
      "Ouvrez « Paramètres » puis l’onglet « Modèle de devis ».",
      "Sélectionnez un modèle existant, cliquez sur « Nouveau modèle » ou utilisez « Dupliquer » pour conserver une base validée.",
      "Renseignez le nom, l’émetteur, les coordonnées, la devise, la TVA, la validité et les textes par défaut.",
      "Cliquez sur la commande de mise en page pour ouvrir le Studio de devis en plein écran.",
      "Ajoutez les composants utiles : titre, texte, variable, image, prestations, totaux et signature. Créez plusieurs pages si nécessaire.",
      "Positionnez et dimensionnez chaque bloc, prévisualisez toutes les pages puis enregistrez.",
      "Revenez à la liste, définissez le modèle validé « Par défaut » et testez-le sur un devis de démonstration.",
    ],
    expected: "Le modèle enregistré apparaît dans la liste et peut être sélectionné lors de la création d’un nouveau devis.",
    tip: "Dupliquez un modèle fonctionnel avant une refonte importante afin de conserver une version de référence.",
    appPath: "/commercial/settings/quotes",
    appLabel: "Gérer les modèles de devis",
    nextArticleId: "gerer-catalogue-prestations",
    captures: [
      {
        src: "/help-captures/modeles-devis-desktop.png",
        alt: "Paramètres des devis montrant plusieurs modèles et les actions Dupliquer et Par défaut",
        label: "Liste des modèles",
      },
      {
        src: "/help-captures/studio-modele-devis-desktop.png",
        alt: "Studio de devis en plein écran avec les composants, les pages, le canevas et les propriétés",
        label: "Mise en page du modèle",
      },
    ],
    isManagerResource: true,
  },
  {
    id: "gerer-catalogue-prestations",
    categoryId: "devis",
    title: "Gérer le catalogue de prestations",
    summary: "Préparez les prestations que les commerciaux pourront ajouter en un clic dans leurs devis.",
    objective: "Standardiser les intitulés, descriptions et prix proposés dans les devis du projet.",
    prerequisites: "Réservé au responsable commercial ou à la personne chargée des tarifs.",
    keywords: ["catalogue", "prestation", "prix", "tarif", "devis", "activer", "modifier"],
    steps: [
      "Ouvrez « Paramètres », puis « Modèle de devis » et descendez jusqu’au « Catalogue de prestations ».",
      "Pour ajouter une prestation, renseignez son nom, sa description et son prix HT, puis cliquez sur « Ajouter ».",
      "Utilisez le crayon pour corriger une prestation existante.",
      "Désactivez une prestation qui ne doit plus être proposée ; supprimez-la uniquement si elle n’a plus d’utilité.",
      "Créez un devis de démonstration pour vérifier le libellé, le prix et l’affichage dans le document.",
    ],
    expected: "Les commerciaux disposent d’un catalogue fiable et ajoutent les prestations au devis sans ressaisie.",
    tip: "Préférez la désactivation à la suppression lorsqu’une prestation a déjà été utilisée dans des devis.",
    appPath: "/commercial/settings/quotes",
    appLabel: "Ouvrir le catalogue",
    nextArticleId: "configurer-compte-email",
    captures: [
      {
        src: "/help-captures/catalogue-prestations-desktop.png",
        alt: "Catalogue de prestations avec les intitulés, descriptions, prix et actions de modification",
        label: "Catalogue du projet",
      },
    ],
    isManagerResource: true,
  },
  {
    id: "configurer-compte-email",
    categoryId: "repere",
    title: "Configurer les comptes e-mail du projet",
    summary: "Vérifiez le compte partagé, les comptes personnels et la répartition des usages Gmail et Google Calendar.",
    objective: "S’assurer que chaque type d’envoi utilise une adresse active et autorisée.",
    prerequisites: "Réservé au responsable autorisé à administrer la messagerie du projet.",
    keywords: ["gmail", "compte email", "compte partagé", "adresse personnelle", "google calendar", "envoi devis", "relance"],
    steps: [
      "Ouvrez « Paramètres » puis l’onglet « Compte e-mail ».",
      "Vérifiez que le compte partagé du projet est marqué « Actif ».",
      "Contrôlez dans « Qui fait quoi ? » l’adresse affectée aux messages généraux, à l’envoi des devis, aux relances et à Google Calendar.",
      "Utilisez un compte personnel uniquement comme solution de secours lorsqu’aucun compte partagé actif ne couvre l’usage.",
      "Si une adresse est signalée « À reconnecter », suivez la procédure de reconnexion avant tout nouvel envoi.",
    ],
    expected: "Les usages e-mail et calendrier sont couverts par des comptes actifs et clairement identifiés.",
    tip: "Après toute modification, effectuez un envoi de test et vérifiez l’apparition du rendez-vous dans Google Calendar si cette fonction est utilisée.",
    appPath: "/commercial/settings/mail",
    appLabel: "Ouvrir les comptes e-mail",
    nextArticleId: "reconnecter-compte-email",
    captures: [
      {
        src: "/help-captures/compte-email-desktop.png",
        alt: "Paramètres du compte e-mail avec le compte partagé, le compte personnel et la répartition des usages",
        label: "Comptes et usages",
      },
    ],
    isManagerResource: true,
  },
  {
    id: "reconnecter-compte-email",
    categoryId: "repere",
    title: "Reconnecter un compte Gmail en erreur invalid_grant",
    summary: "Rétablissez l’autorisation Google lorsqu’un compte ne peut plus envoyer de messages ou synchroniser l’agenda.",
    objective: "Remettre en service un compte signalé « À reconnecter ».",
    prerequisites: "Vous devez pouvoir vous connecter au compte Gmail concerné et autoriser Monetiq Flow.",
    keywords: ["invalid grant", "invalid_grant", "reconnecter", "gmail", "autorisation", "oauth", "erreur email"],
    steps: [
      "Dans « Paramètres > Compte e-mail », repérez l’adresse portant le badge « À reconnecter » et l’erreur « invalid_grant ».",
      "Cliquez sur « Reconnecter ».",
      "Dans la fenêtre Google, choisissez exactement l’adresse affichée dans Monetiq Flow.",
      "Acceptez les autorisations demandées pour l’envoi d’e-mails et, si nécessaire, la gestion des événements Calendar.",
      "Revenez dans Monetiq Flow, actualisez la page et vérifiez que l’erreur a disparu.",
      "Effectuez un envoi de test avant de reprendre les devis ou relances en attente.",
    ],
    expected: "Le compte redevient actif et peut de nouveau être affecté aux envois et au calendrier.",
    tip: "L’erreur invalid_grant signifie généralement que l’autorisation Google a expiré ou a été retirée ; il n’est pas nécessaire de supprimer le compte avant de tenter la reconnexion.",
    appPath: "/commercial/settings/mail",
    appLabel: "Reconnecter Gmail",
    nextArticleId: "creer-les-modeles-mail-et-relance",
    captures: [
      {
        src: "/help-captures/reconnecter-compte-email-desktop.png",
        alt: "Compte Gmail signalé À reconnecter avec le message d’erreur invalid_grant",
        label: "Erreur de connexion",
      },
    ],
    isManagerResource: true,
  },
  {
    id: "creer-les-modeles-mail-et-relance",
    categoryId: "devis",
    title: "Créer les modèles d’e-mail de devis et de relance",
    summary: "Composez les e-mails dans le Mail Studio, en mode simple ou avancé, avec les variables du projet.",
    objective: "Mettre à disposition de l’équipe des messages validés, cohérents et automatiquement personnalisés.",
    prerequisites: "Réservé au responsable commercial ou à la personne chargée des modèles.",
    keywords: ["modele email", "relance", "mail studio", "mode simple", "mode avancé", "variables", "html", "blocs"],
    steps: [
      "Ouvrez « Paramètres » puis « Modèles e-mail ».",
      "Choisissez « Envoi de devis » ou « Relance commerciale », puis renseignez l’objet du message.",
      "En mode simple, double-cliquez sur les textes du canevas et insérez les variables proposées : nom du client, numéro du devis, lien du devis ou nom de l’émetteur.",
      "Utilisez l’aperçu ordinateur, tablette ou mobile pour vérifier la lisibilité.",
      "Passez en « Mode avancé » uniquement si vous devez ajouter des blocs, organiser les calques, modifier finement le style ou gérer des variables personnalisées.",
      "En mode avancé, glissez les blocs sur le canevas puis réglez leurs dimensions, leur typographie et leurs variables dans l’inspecteur.",
      "Prévisualisez, enregistrez puis testez le modèle sur un devis ou une relance de démonstration.",
    ],
    expected: "Le modèle enregistré remplit automatiquement le message lors de l’envoi d’un devis ou de la préparation d’une relance.",
    tip: "Commencez en mode simple. Le mode avancé est destiné aux mises en page qui demandent un contrôle précis des blocs et des styles.",
    appPath: "/commercial/settings/mail-templates",
    appLabel: "Ouvrir le Mail Studio",
    captures: [
      {
        src: "/help-captures/modele-email-simple-desktop.png",
        alt: "Mail Studio en mode simple avec le canevas et les variables à insérer",
        label: "Mode simple",
      },
      {
        src: "/help-captures/modele-email-avance-desktop.png",
        alt: "Mail Studio en mode avancé avec les blocs, le canevas et l’inspecteur de styles",
        label: "Mode avancé",
      },
    ],
    isManagerResource: true,
  },
  {
    id: "planifier-un-rendez-vous",
    categoryId: "agenda",
    title: "Planifier un rendez-vous",
    summary: "Créez un rendez-vous à venir avec le bon créneau, le bon contact et le bon contexte.",
    objective: "Poser un rendez-vous clair dans l’agenda pour préparer la suite du suivi commercial.",
    prerequisites: "Le lead existe déjà et vous connaissez le créneau souhaité avec le prospect.",
    keywords: ["agenda", "planification", "rdv", "rendez vous", "créneau", "visio"],
    steps: [
      "Ouvrez « Agenda » puis placez-vous sur la bonne période de travail.",
      "Cliquez sur le créneau ou l’action qui permet de créer un nouveau rendez-vous.",
      "Choisissez le type de rendez-vous adapté : découverte, commercial ou closing.",
      "Renseignez la date, l’heure, la durée, le lieu ou le canal, puis l’objectif à préparer.",
      "Vérifiez le contact associé avant d’enregistrer le rendez-vous.",
    ],
    expected: "Le rendez-vous apparaît dans l’agenda avec le bon type, le bon horaire et le bon prospect.",
    tip: "Ajoutez toujours l’objectif du rendez-vous : cela aide à préparer l’échange et à reprendre le dossier plus vite.",
    mobileNote: "Sur mobile, gardez surtout l’horaire et le type de rendez-vous ; les détails peuvent être complétés plus tard.",
    appPath: "/commercial/agenda",
    appLabel: "Ouvrir l’agenda",
    nextArticleId: "preparer-un-rendez-vous",
    captures: [
      {
        src: "/help-captures/plannification_rendez_vous.png",
        alt: "Capture de la fenêtre de planification d’un rendez-vous avec le créneau, le type et l’objectif",
        label: "Capture bureau",
      },
    ],
  },
  {
    id: "preparer-un-rendez-vous",
    categoryId: "agenda",
    title: "Préparer et mettre à jour un rendez-vous",
    summary: "Retrouvez les rendez-vous à venir et consignez leur résultat dès la fin de l’échange.",
    objective: "Ne manquer aucune préparation et maintenir un agenda fiable pour l’équipe.",
    keywords: ["agenda", "rendez vous", "rdv", "planning", "reporter"],
    steps: [
      "Ouvrez « Agenda » et choisissez la vue qui vous convient : jour, semaine, mois ou planning.",
      "Ouvrez le rendez-vous pour relire son contexte, le contact et le créneau.",
      "Si le rendez-vous change, mettez à jour sa date, son heure ou son statut dès que l’information est confirmée.",
      "Après l’échange, consignez le résultat dans la fiche du lead et réalisez la prochaine action proposée.",
    ],
    expected: "L’agenda montre les rendez-vous réellement à préparer et le lead conserve la suite donnée à l’échange.",
    tip: "Un rendez-vous reporté doit toujours recevoir un nouveau créneau : évitez de le laisser sans date.",
    appPath: "/commercial/agenda",
    appLabel: "Ouvrir l’agenda",
    nextArticleId: "valider-une-relance",
    captures: [
      {
        src: "/help-captures/preparer-un-rendez-vous-desktop.png",
        alt: "Capture de l’agenda avec les rendez-vous à venir et la vue semaine",
        label: "Capture bureau",
      },
    ],
  },
  {
    id: "valider-une-relance",
    categoryId: "agenda",
    title: "Valider, reporter ou arrêter une relance",
    summary: "Les relances restent sous contrôle humain avant l’envoi au prospect.",
    objective: "Envoyer une relance pertinente, au bon moment et avec le bon contenu.",
    keywords: ["relance", "email", "valider", "reporter", "ignorer", "automatisation"],
    steps: [
      "Ouvrez « Relances » et commencez par l’onglet « À valider ».",
      "Lisez le contexte du lead, le devis concerné et la date de la prochaine échéance.",
      "Choisissez « Préparer et valider » pour relire puis envoyer, « Reporter » pour proposer un nouveau créneau, ou « Ignorer » si la relance n’est plus pertinente.",
      "Si vous ignorez une relance, indiquez toujours le motif demandé.",
    ],
    expected: "L’historique précise si la relance a été envoyée, reportée ou arrêtée, et pourquoi.",
    tip: "Une réponse client non traitée est prioritaire sur une relance programmée : consultez d’abord Mes actions.",
    appPath: "/commercial/automations",
    appLabel: "Ouvrir les relances",
    nextArticleId: "routine-quotidienne",
    captures: [
      {
        src: "/help-captures/valider-une-relance-desktop.png",
        alt: "Capture de la file de relances avec les actions de validation, report et suppression",
        label: "Capture bureau",
      },
    ],
  },
  {
    id: "routine-quotidienne",
    categoryId: "repere",
    title: "Suivre votre routine commerciale quotidienne",
    summary: "Une routine simple pour garder le Pipeline propre et ne laisser aucune opportunité sans suite.",
    objective: "Terminer la journée avec des prochaines actions datées et compréhensibles par l’équipe.",
    keywords: ["routine", "journee", "checklist", "erreur", "aide", "support"],
    steps: [
      "Le matin : traitez les retards puis les actions à faire maintenant.",
      "Pendant la journée : enregistrez le résultat de chaque appel, rendez-vous, devis ou relance au moment où il est réalisé.",
      "Avant de quitter l’outil : vérifiez que les rappels importants ont une date et une heure.",
      "En cas de doute ou de blocage, conservez le contexte dans un commentaire et contactez votre responsable commercial.",
    ],
    expected: "Aucun lead actif ne reste sans prochaine action compréhensible ou sans responsable identifié.",
    tip: "N’utilisez jamais de données client réelles dans un espace de démonstration ou une capture destinée à la formation.",
    captures: [
      {
        src: "/help-captures/routine-quotidienne-desktop.png",
        alt: "Capture de la checklist quotidienne commerciale",
        label: "Capture bureau",
      },
    ],
  },
  {
    id: "annexe-responsable",
    categoryId: "repere",
    title: "Annexe responsable : outils et modèles",
    summary: "Ressource de référence pour les responsables qui administrent les modèles et la messagerie.",
    objective: "Savoir quand orienter une demande vers la personne qui possède les droits de configuration.",
    prerequisites: "Réservé aux responsables autorisés à administrer les réglages commerciaux.",
    keywords: ["gmail", "modele email", "modele devis", "parametres", "responsable"],
    steps: [
      "Pour connecter ou vérifier une boîte Gmail, ouvrez Paramètres puis « Messagerie ».",
      "Pour créer ou corriger un modèle d’e-mail, utilisez « Modèles d’e-mails ».",
      "Pour modifier l’apparence ou le contenu d’un devis, utilisez « Modèles de devis ».",
      "Informez les commerciaux concernés après toute modification qui change le message ou le document envoyé aux prospects.",
    ],
    expected: "Les réglages avancés sont confiés à une personne identifiée et les commerciaux utilisent des modèles validés.",
    tip: "Les modifications de modèle ont un impact sur les futurs envois ; effectuez toujours une vérification avant de les diffuser.",
    appPath: "/commercial/settings/quotes",
    appLabel: "Ouvrir les paramètres",
    nextArticleId: "gerer-catalogue-prestations",
    captures: [
      {
        src: "/help-captures/annexe-responsable-desktop.png",
        alt: "Capture des réglages commerciaux avec modèles de devis et de mail",
        label: "Capture bureau",
      },
    ],
    isManagerResource: true,
  },
];

export function getHelpArticle(id: string | null) {
  return helpArticles.find((article) => article.id === id) ?? null;
}
